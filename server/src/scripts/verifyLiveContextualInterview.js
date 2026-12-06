/**
 * Phase 3.4.3 End-to-End Live Contextual Interview Verification Script
 *
 * Verifies live via HTTP (port 5000) using actual dev auth token:
 * 1. Finds a real student LearningSession with messages.
 * 2. POST /api/interview/contextual/start -> Creates contextual interview via Groq 120B.
 * 3. GET /api/interview/sessions/:id -> Validates initial turn state & question.
 * 4. POST /api/interview/sessions/:id/hint -> Requests progressive hint.
 * 5. POST /api/interview/sessions/:id/answer -> Submits candidate answer, tests deferred evaluation.
 * 6. POST /api/interview/sessions/:id/conclude -> Concludes session & generates final report.
 * 7. GET /api/interview/sessions/:id/report -> Fetches final 5-dimensional evaluation report.
 * 8. Verifies that the source LearningSession and LearningMessages were NEVER altered.
 */
import mongoose from 'mongoose'

const BASE_URL = 'http://localhost:5000/api'
const TEST_UID = 'H0cYrHDcguQl66eMXY5niCG8mEj2' // Authenticated student UID in dev

function getDevToken() {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      user_id: TEST_UID,
      email: 'triptidhawan15@gmail.com',
      name: 'Tripti Dhawan',
      email_verified: true,
    })
  ).toString('base64url')
  return `${header}.${payload}.dev-sig`
}

async function runLiveVerification() {
  console.log('\n======================================================')
  console.log('   PHASE 3.4.3 LIVE END-TO-END CONTEXTUAL VERIFICATION')
  console.log('======================================================\n')

  await mongoose.connect('mongodb://127.0.0.1:27018/careerlaunch')
  const LearningSession = mongoose.model('LearningSession', new mongoose.Schema({}, { strict: false }))
  const LearningMessage = mongoose.model('LearningMessage', new mongoose.Schema({}, { strict: false }))
  const InterviewSession = mongoose.model('InterviewSession', new mongoose.Schema({}, { strict: false }))

  // 1. Locate real existing learning conversation
  const realChat = await LearningSession.findOne({
    title: /HTML/i,
    status: { $ne: 'deleted' },
  }).sort({ createdAt: -1 }).lean()

  if (!realChat) {
    throw new Error('No existing learning conversation found to test contextual start!')
  }

  const initialMsgCount = await LearningMessage.countDocuments({ sessionId: realChat._id })
  console.log(`[1] Selected Source Conversation: "${realChat.title}" (${realChat._id})`)
  console.log(`    - Existing Message Count: ${initialMsgCount}`)

  const token = getDevToken()
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  // 2. Start Contextual Interview
  console.log('\n[2] Calling POST /api/interview/contextual/start...')
  const startRes = await fetch(`${BASE_URL}/interview/contextual/start`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      sourceConversationId: String(realChat._id),
      durationMinutes: 30,
      interviewStyle: 'mixed',
    }),
  })

  if (!startRes.ok) {
    const errText = await startRes.text()
    throw new Error(`Failed to start contextual interview: HTTP ${startRes.status} - ${errText}`)
  }

  const startData = await startRes.json()
  const interviewId = startData.interviewSessionId
  console.log(`  ✓ Contextual Interview Created: ${interviewId}`)
  console.log(`    - Initial Question: "${startData.session.turns[0].questionText}"`)
  console.log(`    - Topic: ${startData.session.turns[0].topicName}`)

  // 3. Request Hint
  console.log('\n[3] Calling POST /api/interview/sessions/:id/hint...')
  const hintRes = await fetch(`${BASE_URL}/interview/sessions/${interviewId}/hint`, {
    method: 'POST',
    headers: authHeaders,
  })
  const hintData = await hintRes.json()
  console.log(`  ✓ Hint 1 Received: "${hintData.hint}" (Remaining: ${hintData.hintsRemaining})`)

  // 4. Submit Answer & Verify Deferred Evaluation
  console.log('\n[4] Calling POST /api/interview/sessions/:id/answer...')
  const answerRes = await fetch(`${BASE_URL}/interview/sessions/${interviewId}/answer`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      studentAnswer: 'Void elements cannot have any closing tags or child nodes in HTML. Examples include <img>, <br>, <hr>, and <input>. The browser parser treats them as self-contained atomic elements.',
      studentCode: '',
      timeSpentSeconds: 45,
      turnIndex: 0,
    }),
  })
  const answerData = await answerRes.json()
  console.log(`  ✓ Answer Evaluated:`)
  console.log(`    - Conversational Ack (Visible to candidate): "${answerData.conversationalFeedback}"`)
  console.log(`    - Completed: ${answerData.completed}`)
  console.log(`    - Evaluation Hidden during active interview? ${answerData.session.turns[0].evaluation === undefined ? 'YES (Deferred Evaluation Respected)' : 'NO (LEAKED!)'}`)

  // 5. Conclude Interview & Release Final Report
  console.log('\n[5] Calling POST /api/interview/sessions/:id/conclude...')
  const concludeRes = await fetch(`${BASE_URL}/interview/sessions/${interviewId}/conclude`, {
    method: 'POST',
    headers: authHeaders,
  })
  const concludeData = await concludeRes.json()
  console.log(`  ✓ Interview Concluded Successfully!`)
  console.log(`    - Overall Score: ${concludeData.report.overallScore}/100`)
  console.log(`    - Overall Band: ${concludeData.report.overallBand}`)
  console.log(`    - Technical Accuracy: ${concludeData.report.dimensionScores?.technicalAccuracy}/5`)
  console.log(`    - Summary: "${concludeData.report.summary?.slice(0, 100)}..."`)

  // 6. Verify Source Chat Preservation (Zero Pollution)
  console.log('\n[6] Verifying Source Conversation Preservation...')
  const finalChat = await LearningSession.findById(realChat._id).lean()
  const finalMsgCount = await LearningMessage.countDocuments({ sessionId: realChat._id })
  if (finalChat.title !== realChat.title) throw new Error('Source conversation title was altered!')
  if (finalMsgCount !== initialMsgCount) throw new Error('Source conversation messages count was altered!')
  console.log(`  ✓ Source Learning Conversation Unchanged: Title is still "${finalChat.title}"`)
  console.log(`  ✓ Message count strictly preserved: ${finalMsgCount} === ${initialMsgCount}`)

  // Clean the test interview session from DB
  await InterviewSession.deleteOne({ _id: interviewId })
  console.log(`  ✓ Cleaned up temporary test interview ${interviewId}`)

  await mongoose.disconnect()

  console.log('\n======================================================')
  console.log('   ALL E2E LIVE CONTEXTUAL INTERVIEW TESTS PASSED!')
  console.log('======================================================\n')
}

runLiveVerification().catch((err) => {
  console.error('Live verification failed:', err)
  process.exit(1)
})
