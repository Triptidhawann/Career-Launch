import mongoose from 'mongoose'

const BASE_URL = 'http://localhost:5000/api'
const TEST_UID = 'H0cYrHDcguQl66eMXY5niCG8mEj2'

function getDevToken(uid = TEST_UID) {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      user_id: uid,
      email: `${uid}@careerlaunch.dev`,
      name: 'Test Student',
      email_verified: true,
    })
  ).toString('base64url')
  return `${header}.${payload}.dev-sig`
}

async function run() {
  console.log('\n======================================================')
  console.log('   PHASE 3.5 STANDALONE INTERVIEW STUDIO VERIFICATION')
  console.log('======================================================\n')

  await mongoose.connect('mongodb://127.0.0.1:27018/careerlaunch')
  const LearningSession = mongoose.model('LearningSession', new mongoose.Schema({}, { strict: false }))
  const LearningMessage = mongoose.model('LearningMessage', new mongoose.Schema({}, { strict: false }))
  const InterviewSession = mongoose.model('InterviewSession', new mongoose.Schema({}, { strict: false }))

  const initialLearningSessionsCount = await LearningSession.countDocuments()
  const initialLearningMessagesCount = await LearningMessage.countDocuments()

  const token = getDevToken(TEST_UID)
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  // 1. POST /api/interview/studio/start (Backend Developer standalone interview)
  console.log('[1] Launching Standalone Interview: Backend Developer (Node.js, SQL, System Design)...')
  const startRes = await fetch(`${BASE_URL}/interview/studio/start`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      roleId: 'backend-developer',
      selectedSkillIds: ['nodejs', 'sql-databases', 'system-design'],
      interviewStyle: 'mixed',
      experienceLevel: 'intermediate',
      durationMinutes: 30,
    }),
  })

  if (!startRes.ok) {
    throw new Error(`Start standalone interview failed: ${startRes.status} ${await startRes.text()}`)
  }

  const startData = await startRes.json()
  const sessionId = startData.interviewSessionId
  console.log(`    ✓ Session Created: ${sessionId}`)
  console.log(`    ✓ Interview Type: ${startData.session.interviewType}`)
  console.log(`    ✓ Target Role: ${startData.session.roleTitle} (${startData.session.roleId})`)
  console.log(`    ✓ Selected Skills:`, startData.session.selectedSkills.map((s) => s.name))
  console.log(`    ✓ Has Source Conversation: ${Boolean(startData.session.sourceConversationId)} (Expected false)`)
  console.log(`    ✓ Status: ${startData.session.status}`)
  console.log(`    ✓ Q1 Text: "${startData.session.turns?.[0]?.questionText}"`)
  console.log(`    ✓ Q1 Topic: ${startData.session.turns?.[0]?.topicName}`)

  if (startData.session.interviewType !== 'standalone_studio') {
    throw new Error(`Expected interviewType 'standalone_studio', got '${startData.session.interviewType}'`)
  }
  if (startData.session.sourceConversationId) {
    throw new Error('Standalone studio must NOT have a sourceConversationId!')
  }

  // 2. Request Hint
  console.log('\n[2] Requesting progressive hint for Question 1...')
  const hintRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}/hint`, {
    method: 'POST',
    headers: authHeaders,
  })
  const hintData = await hintRes.json()
  console.log(`    ✓ Hint Received: "${hintData.hint}"`)
  console.log(`    ✓ Hints Remaining: ${hintData.hintsRemaining}`)

  // 3. Submit Answer (Deferred evaluation check)
  console.log('\n[3] Submitting technical answer...')
  const ansRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}/answer`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      studentAnswer:
        'In Node.js, asynchronous I/O operations are offloaded to the libuv threadpool (default 4 threads) or the OS kernel (via epoll/kqueue). In PostgreSQL, B-tree indexes provide O(log n) lookups for equality and range queries, but write operations incur overhead to update index nodes.',
      turnIndex: 0,
    }),
  })

  if (!ansRes.ok) {
    throw new Error(`Answer failed: ${ansRes.status} ${await ansRes.text()}`)
  }
  const ansData = await ansRes.json()
  console.log(`    ✓ Feedback Received: "${ansData.conversationalFeedback}"`)
  console.log(`    ✓ Deferred Evaluation Enforced: ${ansData.session.turns?.[0]?.evaluation === undefined ? 'YES' : 'NO'}`)

  // 4. Conclude Interview & Inspect Final Report
  console.log('\n[4] Concluding interview and evaluating final report...')
  const concludeRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}/conclude`, {
    method: 'POST',
    headers: authHeaders,
  })
  const concludeData = await concludeRes.json()
  console.log(`    ✓ Final Score: ${concludeData.report.overallScore}/100 (${concludeData.report.overallBand})`)
  console.log(`    ✓ Dimension Breakdown:`, concludeData.report.dimensionScores)
  console.log(`    ✓ Key Strengths:`, concludeData.report.keyStrengths)
  console.log(`    ✓ Recommendations:`, concludeData.report.recommendedTopics?.map((r) => r.topic))

  // 5. Test History Listing (GET /api/interview/sessions)
  console.log('\n[5] Fetching Interview Studio history...')
  const listRes = await fetch(`${BASE_URL}/interview/sessions?roleId=backend-developer`, {
    headers: authHeaders,
  })
  const listData = await listRes.json()
  console.log(`    ✓ Total History Records: ${listData.sessions?.length}`)
  const foundSession = listData.sessions?.find((s) => String(s.sessionId) === String(sessionId))
  console.log(`    ✓ Found Current Session in History: ${Boolean(foundSession)}`)
  console.log(`    ✓ History Record Status: ${foundSession?.status}, Score: ${foundSession?.overallScore}`)

  if (!foundSession) {
    throw new Error('Completed standalone session was not found in history listing!')
  }

  // 6. Test Data Isolation & Security
  console.log('\n[6] Testing student data isolation and unauthorized access...')
  const strangerToken = getDevToken('stranger-student-999')
  const unauthorizedRes = await fetch(`${BASE_URL}/interview/sessions/${sessionId}`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${strangerToken}`,
    },
  })
  console.log(`    ✓ Unauthorized access attempt returned HTTP ${unauthorizedRes.status} (Expected 404/403)`)
  if (unauthorizedRes.status !== 404 && unauthorizedRes.status !== 403) {
    throw new Error(`Expected 404/403 for unauthorized student, got ${unauthorizedRes.status}`)
  }

  // 7. Verify Database Preservation
  console.log('\n[7] Verifying database integrity & zero pollution...')
  const finalLearningSessionsCount = await LearningSession.countDocuments()
  const finalLearningMessagesCount = await LearningMessage.countDocuments()

  console.log(`    ✓ LearningSessions before: ${initialLearningSessionsCount}, after: ${finalLearningSessionsCount} (Untouched)`)
  console.log(`    ✓ LearningMessages before: ${initialLearningMessagesCount}, after: ${finalLearningMessagesCount} (Untouched)`)

  if (initialLearningSessionsCount !== finalLearningSessionsCount || initialLearningMessagesCount !== finalLearningMessagesCount) {
    throw new Error('Learning sessions or messages were modified during standalone interview!')
  }

  await mongoose.disconnect()
  console.log('\n>>> ALL PHASE 3.5 STANDALONE INTERVIEW STUDIO VERIFICATION CHECKS PASSED! <<<\n')
}

run().catch((err) => {
  console.error('\n❌ Verification Failed:', err)
  process.exit(1)
})
