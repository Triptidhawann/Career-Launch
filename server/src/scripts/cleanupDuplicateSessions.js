/**
 * Phase 3.3.8 — Safe Session Cleanup Script
 *
 * Strategy (preserves ALL real conversation data):
 *   1. Hard-delete all empty sessions (0 messages) — purely orphaned ghost records
 *   2. Soft-delete (status: 'deleted') duplicate-titled sessions that have only 1-2 messages,
 *      keeping the MOST RECENT copy of each title group
 *   3. NEVER touch sessions with 3+ messages (real conversations)
 *   4. NEVER touch isCustomTitle sessions
 */
import mongoose from 'mongoose'

const MONGO_URI = 'mongodb://127.0.0.1:27018/careerlaunch'

const SessionSchema = new mongoose.Schema({
  firebaseUid: String, roleId: String, title: String,
  isCustomTitle: Boolean, status: String, createdAt: Date,
}, { strict: false })
const MessageSchema = new mongoose.Schema({ sessionId: mongoose.Schema.Types.ObjectId, role: String }, { strict: false })

const LearningSession = mongoose.model('LearningSession', SessionSchema)
const LearningMessage  = mongoose.model('LearningMessage',  MessageSchema)

await mongoose.connect(MONGO_URI)
console.log('\n=== Phase 3.3.8 Session Cleanup ===\n')

// ── Step 1: Hard-delete all truly empty sessions (0 messages) ───────────────
const emptySessions = await LearningSession.find({
  status: { $ne: 'deleted' },
  title: 'New Chat',
  isCustomTitle: { $ne: true },
}).lean()

let emptyDeleted = 0
for (const s of emptySessions) {
  const count = await LearningMessage.countDocuments({ sessionId: s._id })
  if (count === 0) {
    await LearningSession.deleteOne({ _id: s._id })
    console.log(`[HARD-DELETE] Empty ghost session: ${s._id}`)
    emptyDeleted++
  }
}
console.log(`\n✓ Deleted ${emptyDeleted} empty ghost sessions\n`)

// ── Step 2: Soft-delete duplicate-titled sessions with ≤ 2 messages ─────────
// Keep the one with the MOST messages; on tie, keep the most recent.
const activeSessions = await LearningSession.find({ status: { $ne: 'deleted' } })
  .sort({ createdAt: -1 }).lean()

// Build message counts
const msgCounts = {}
for (const s of activeSessions) {
  msgCounts[String(s._id)] = await LearningMessage.countDocuments({ sessionId: s._id })
}

// Group by title (excluding custom-titled and 3+ message sessions)
const titleGroups = {}
for (const s of activeSessions) {
  const count = msgCounts[String(s._id)]
  if (s.isCustomTitle) continue        // never touch custom titles
  if (count >= 3) continue             // never touch real conversations
  const key = (s.title || 'New Chat').trim()
  if (!titleGroups[key]) titleGroups[key] = []
  titleGroups[key].push({ ...s, _msgCount: count })
}

let softDeleted = 0
for (const [title, group] of Object.entries(titleGroups)) {
  if (group.length <= 1) continue  // no duplicates

  // Sort: most messages first, then most recent first
  group.sort((a, b) => {
    if (b._msgCount !== a._msgCount) return b._msgCount - a._msgCount
    return new Date(b.createdAt) - new Date(a.createdAt)
  })

  // Keep the first (best); soft-delete the rest
  const [keep, ...remove] = group
  console.log(`[KEEP]   "${title}" → ${keep._id} (msgs=${keep._msgCount})`)
  for (const s of remove) {
    await LearningSession.updateOne({ _id: s._id }, { $set: { status: 'deleted', active: false } })
    console.log(`[REMOVE] "${title}" → ${s._id} (msgs=${s._msgCount})`)
    softDeleted++
  }
}
console.log(`\n✓ Soft-deleted ${softDeleted} duplicate low-value sessions\n`)

// ── Step 3: Final count ─────────────────────────────────────────────────────
const remaining = await LearningSession.countDocuments({ status: { $ne: 'deleted' } })
console.log(`=== Remaining active sessions: ${remaining} ===\n`)

await mongoose.disconnect()
console.log('Cleanup complete.')
