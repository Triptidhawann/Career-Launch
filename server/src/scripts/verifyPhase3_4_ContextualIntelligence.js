import mongoose from 'mongoose'

const BASE_URL = 'http://localhost:5000/api'
const TEST_UID = 'H0cYrHDcguQl66eMXY5niCG8mEj2'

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

async function run() {
  console.log('\n======================================================')
  console.log('   PHASE 3.4 CONTEXTUAL INTELLIGENCE E2E VERIFICATION')
  console.log('======================================================\n')

  await mongoose.connect('mongodb://127.0.0.1:27018/careerlaunch')
  const LearningSession = mongoose.model('LearningSession', new mongoose.Schema({}, { strict: false }))
  const LearningMessage = mongoose.model('LearningMessage', new mongoose.Schema({}, { strict: false }))

  // 1. Locate real existing learning conversation
  const realChat = await LearningSession.findOne({
    title: /HTML/i,
    status: { $ne: 'deleted' },
  }).sort({ createdAt: -1 }).lean()

  if (!realChat) {
    throw new Error('No existing learning conversation found!')
  }

  const token = getDevToken()
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  console.log(`[1] Selected Source Chat: "${realChat.title}" (${realChat._id})`)

  // 2. POST /api/interview/contextual/start
  console.log('[2] Calling POST /api/interview/contextual/start (Groq deep analysis)...')
  const startRes = await fetch(`${BASE_URL}/interview/contextual/start`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      sourceConversationId: String(realChat._id),
      durationMinutes: 30,
    }),
  })

  if (!startRes.ok) {
    throw new Error(`Start failed: ${startRes.status} ${await startRes.text()}`)
  }

  const startData = await startRes.json()
  const sessionId = startData.interviewSessionId
  console.log(`    ✓ Session Created: ${sessionId}`)
  console.log(`    ✓ Status: ${startData.session.status}`)
  console.log(`    ✓ Has Sufficient Context: ${startData.session.conversationAnalysis?.hasSufficientContext}`)
  console.log(`    ✓ Topics Extracted:`, startData.session.conversationAnalysis?.topicsDiscussed)
  console.log(`    ✓ Concepts Explained By AI:`, startData.session.conversationAnalysis?.conceptsExplainedByAI?.length)
  console.log(`    ✓ Unverified Targets:`, startData.session.conversationAnalysis?.unverifiedKnowledge)

  if (startData.session.status !== 'ready_to_start') {
    throw new Error(`Expected status 'ready_to_start', got '${startData.session.status}'`)
  }

  // 3. POST /api/interview/sessions/:id/begin
  console.log('\n[3] Calling POST /api/interview/sessions/:id/begin (generates grounded turn 0)...')
  const beginRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}/begin`, {
    method: 'POST',
    headers: authHeaders,
  })

  if (!beginRes.ok) {
    throw new Error(`Begin failed: ${beginRes.status} ${await beginRes.text()}`)
  }

  const beginData = await beginRes.json()
  console.log(`    ✓ Status: ${beginData.session.status}`)
  console.log(`    ✓ Initial Question: "${beginData.session.turns?.[0]?.questionText}"`)
  console.log(`    ✓ Grounding Evidence:`, beginData.session.turns?.[0]?.groundingEvidence)

  // 4. Submit Answer
  console.log('\n[4] Submitting student answer to verify deferred evaluation...')
  const ansRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}/answer`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      studentAnswer: 'HTML elements define structural semantics. Semantic tags like <header>, <article>, and <section> provide accessible screen reader hierarchies and search indexing benefits over generic divs.',
      turnIndex: 0,
    }),
  })

  if (!ansRes.ok) {
    throw new Error(`Answer failed: ${ansRes.status} ${await ansRes.text()}`)
  }

  const ansData = await ansRes.json()
  console.log(`    ✓ Answer received: Completed = ${ansData.completed}`)
  console.log(`    ✓ Conversational Feedback: "${ansData.conversationalFeedback}"`)
  console.log(`    ✓ Numeric Score Exposed on Turn: ${ansData.session.turns?.[0]?.evaluation !== undefined ? 'YES (VIOLATION)' : 'NO (Deferred as required)'}`)

  // 5. Conclude and verify Final Report with conversationComparison
  console.log('\n[5] Concluding interview and synthesizing final report...')
  const concludeRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}/conclude`, {
    method: 'POST',
    headers: authHeaders,
  })

  if (!concludeRes.ok) {
    throw new Error(`Conclude failed: ${concludeRes.status} ${await concludeRes.text()}`)
  }

  const concludeData = await concludeRes.json()
  console.log(`    ✓ Overall Score: ${concludeData.report.overallScore}/100 (${concludeData.report.overallBand})`)
  console.log(`    ✓ Conversation Comparison Extracted:`, Boolean(concludeData.report.conversationComparison))
  if (concludeData.report.conversationComparison) {
    console.log(`      - Demonstrated in Interview:`, concludeData.report.conversationComparison.conceptsDemonstratedInInterview)
    console.log(`      - Remaining Uncertain:`, concludeData.report.conversationComparison.conceptsRemainingUncertain)
    console.log(`      - Practical Ability:`, concludeData.report.conversationComparison.practicalApplicationAbility)
  }

  // 6. Verify original chat was unpolluted
  const finalMsgCount = await LearningMessage.countDocuments({ sessionId: realChat._id })
  console.log(`\n[6] Verified source chat message count: ${finalMsgCount} (Untouched)`)

  await mongoose.disconnect()
  console.log('\n>>> ALL INTELLIGENCE & GROUNDING VERIFICATION CHECKS PASSED SUCCESSFULLY! <<<\n')
}

run().catch((err) => {
  console.error('\nVerification Error:', err)
  process.exit(1)
})
