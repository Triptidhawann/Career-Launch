/**
 * Phase 3.3.8 — Session Audit & Safe Cleanup Script
 * Audits all learning sessions and their message counts.
 * Safe: only logs data, never deletes without explicit confirmation.
 */
import mongoose from 'mongoose'

const MONGO_URI = 'mongodb://127.0.0.1:27018/careerlaunch'

const SessionSchema = new mongoose.Schema({
  firebaseUid: String,
  roleId: String,
  title: String,
  isCustomTitle: Boolean,
  status: String,
  createdAt: Date,
  lastActivityAt: Date,
}, { strict: false })

const MessageSchema = new mongoose.Schema({
  sessionId: mongoose.Schema.Types.ObjectId,
  role: String,
}, { strict: false })

const LearningSession = mongoose.model('LearningSession', SessionSchema)
const LearningMessage = mongoose.model('LearningMessage', MessageSchema)

await mongoose.connect(MONGO_URI)

const sessions = await LearningSession.find({ status: { $ne: 'deleted' } })
  .sort({ createdAt: -1 })
  .lean()

console.log(`\nTotal active sessions: ${sessions.length}\n`)

const rows = []
for (const s of sessions) {
  const count = await LearningMessage.countDocuments({ sessionId: s._id })
  rows.push({
    id: String(s._id),
    title: s.title || 'New Chat',
    msgs: count,
    isCustom: Boolean(s.isCustomTitle),
    created: s.createdAt,
  })
}

// Print summary
console.log('ID                       | Msgs | Custom | Title')
console.log('-'.repeat(90))
for (const r of rows) {
  const flag = r.isCustom ? 'YES' : 'no'
  console.log(`${r.id} | ${String(r.msgs).padStart(4)} | ${flag.padEnd(6)} | ${r.title}`)
}

// Stats
const empty = rows.filter(r => r.msgs === 0)
const single = rows.filter(r => r.msgs > 0 && r.msgs <= 2)
const real = rows.filter(r => r.msgs > 2)

console.log(`\n--- SUMMARY ---`)
console.log(`Empty sessions (0 msgs):     ${empty.length}  → safe to delete`)
console.log(`Single-exchange (1-2 msgs):  ${single.length}  → candidate for cleanup`)
console.log(`Real conversations (3+ msgs):${real.length}  → preserved`)

// Title duplicates
const titleMap = {}
for (const r of rows) {
  if (!titleMap[r.title]) titleMap[r.title] = []
  titleMap[r.title].push(r)
}
const dupes = Object.entries(titleMap).filter(([, arr]) => arr.length > 1)
if (dupes.length > 0) {
  console.log(`\n--- DUPLICATE TITLES (${dupes.length}) ---`)
  for (const [title, arr] of dupes) {
    console.log(`"${title}" appears ${arr.length}x:`)
    for (const r of arr) {
      console.log(`  ${r.id}  msgs=${r.msgs}  created=${r.created}`)
    }
  }
}

await mongoose.disconnect()
console.log('\nAudit complete.')
