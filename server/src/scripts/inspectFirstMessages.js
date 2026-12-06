import mongoose from 'mongoose'

const MONGO_URI = 'mongodb://127.0.0.1:27018/careerlaunch'

const SessionSchema = new mongoose.Schema({
  title: String,
  status: String,
  createdAt: Date
}, { strict: false })

const MessageSchema = new mongoose.Schema({
  sessionId: mongoose.Schema.Types.ObjectId,
  role: String,
  content: String,
  createdAt: Date
}, { strict: false })

const LearningSession = mongoose.model('LearningSession', SessionSchema)
const LearningMessage = mongoose.model('LearningMessage', MessageSchema)

await mongoose.connect(MONGO_URI)

const sessions = await LearningSession.find({ status: { $ne: 'deleted' } }).sort({ createdAt: 1 }).lean()

console.log('Total active sessions:', sessions.length)
for (const s of sessions) {
  const count = await LearningMessage.countDocuments({ sessionId: s._id })
  const firstUserMsg = await LearningMessage.findOne({ sessionId: s._id, role: 'user' }).sort({ createdAt: 1 }).lean()
  console.log(`[${s._id}] (msgs: ${count}) [Title: ${s.title}] -> 1st: "${(firstUserMsg?.content || '').slice(0, 60)}"`)
}

await mongoose.disconnect()
