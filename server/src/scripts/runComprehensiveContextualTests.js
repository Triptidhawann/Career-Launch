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

async function runAllTests() {
  console.log('\n=================================================================')
  console.log('   CAREERLAUNCH COMPREHENSIVE CONTEXTUAL INTERVIEW TEST SUITE')
  console.log('=================================================================\n')

  await mongoose.connect('mongodb://127.0.0.1:27018/careerlaunch')
  const LearningSession = mongoose.model('LearningSession', new mongoose.Schema({}, { strict: false }))
  const LearningMessage = mongoose.model('LearningMessage', new mongoose.Schema({}, { strict: false }))
  const InterviewSession = mongoose.model('InterviewSession', new mongoose.Schema({}, { strict: false }))

  const token = getDevToken()
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  const createdSessionIds = []

  try {
    // -------------------------------------------------------------------------
    // TEST 1: REACT CONVERSATION (Grounding in React concepts & examples)
    // -------------------------------------------------------------------------
    console.log('▶ TEST 1: React Conversation Contextual Grounding...')

    const reactSession = await LearningSession.create({
      firebaseUid: TEST_UID,
      title: 'React Hooks: useState Batching and useEffect Stale Closures',
      roleId: 'frontend-developer',
      roleTitle: 'Frontend Developer',
      selectedSkills: [{ skillId: 'react', name: 'React' }],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    createdSessionIds.push(reactSession._id)

    await LearningMessage.create([
      {
        sessionId: reactSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content: 'Can you explain why React 18 batches state updates and how useState updater function works?',
        createdAt: new Date(Date.now() - 30000),
      },
      {
        sessionId: reactSession._id,
        firebaseUid: TEST_UID,
        role: 'assistant',
        content:
          'In React 18, automatic batching groups multiple state updates (even inside setTimeout or promises) into a single re-render for performance. If you write setCount(c => c + 1), it passes the latest pending state to the updater function rather than the snapshot from the current render.',
        createdAt: new Date(Date.now() - 25000),
      },
      {
        sessionId: reactSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content:
          'I also ran into a bug with useEffect with setInterval where the count state is always 0 inside the timer callback. Why does that stale closure happen?',
        createdAt: new Date(Date.now() - 20000),
      },
      {
        sessionId: reactSession._id,
        firebaseUid: TEST_UID,
        role: 'assistant',
        content:
          'That is a classic stale closure! The effect callback captured the count value from the initial render when the dependency array was empty []. To fix it, either pass count into the dependency array or use the functional updater setCount(prev => prev + 1).',
        createdAt: new Date(Date.now() - 15000),
      },
      {
        sessionId: reactSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content:
          'Got it! So functional state updates eliminate the need to put count in the dependency array for timers.',
        createdAt: new Date(Date.now() - 10000),
      },
    ])

    // Call start
    const startReactRes = await fetch(`${BASE_URL}/interview/contextual/start`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ sourceConversationId: String(reactSession._id), durationMinutes: 30 }),
    })
    const startReactData = await startReactRes.json()

    if (!startReactRes.ok || startReactData.session.status !== 'ready_to_start') {
      throw new Error(`React start failed: ${JSON.stringify(startReactData)}`)
    }

    console.log('  ✓ Analysis status: ready_to_start')
    console.log('  ✓ Extracted React Topics:', startReactData.session.conversationAnalysis?.topicsDiscussed)
    const reactTopicsStr = JSON.stringify(startReactData.session.conversationAnalysis?.topicsDiscussed).toLowerCase()
    const hasReactKeywords =
      reactTopicsStr.includes('state') ||
      reactTopicsStr.includes('batch') ||
      reactTopicsStr.includes('effect') ||
      reactTopicsStr.includes('closure')
    if (!hasReactKeywords) {
      throw new Error('Analysis failed to identify React concepts discussed!')
    }
    console.log('  ✓ Verified React topics accurately extracted.')

    // Begin interview (generate grounded Q1)
    const beginReactRes = await fetch(`${BASE_URL}/interview/sessions/${startReactData.interviewSessionId}/begin`, {
      method: 'POST',
      headers,
    })
    const beginReactData = await beginReactRes.json()
    const q1React = beginReactData.session?.turns?.[0]

    console.log(`  ✓ Q1 Generated: "${q1React?.questionText}"`)
    console.log(`  ✓ Q1 Grounding Snippet: "${q1React?.groundingEvidence?.sourceMessageSnippet}"`)
    console.log(`  ✓ Q1 Related Concept: "${q1React?.groundingEvidence?.relatedConcept}"`)

    const q1ReactText = (q1React?.questionText + ' ' + q1React?.groundingEvidence?.relatedConcept).toLowerCase()
    const mentionsReactConcept =
      q1ReactText.includes('state') ||
      q1ReactText.includes('batch') ||
      q1ReactText.includes('closure') ||
      q1ReactText.includes('effect') ||
      q1ReactText.includes('render') ||
      q1ReactText.includes('updater')
    if (!mentionsReactConcept) {
      throw new Error('Q1 does not reference actual React concepts discussed in the chat!')
    }
    console.log('  ✓ TEST 1 PASSED: React interview question demonstrably grounded in conversation!\n')

    // -------------------------------------------------------------------------
    // TEST 2: JAVASCRIPT CONVERSATION (Grounding in actual code & responses)
    // -------------------------------------------------------------------------
    console.log('▶ TEST 2: JavaScript Conversation Contextual Grounding...')

    const jsSession = await LearningSession.create({
      firebaseUid: TEST_UID,
      title: 'JavaScript Event Loop Microtasks and Execution Order',
      roleId: 'frontend-developer',
      roleTitle: 'Frontend Developer',
      selectedSkills: [{ skillId: 'javascript', name: 'JavaScript' }],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    createdSessionIds.push(jsSession._id)

    await LearningMessage.create([
      {
        sessionId: jsSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content: 'Look at this code snippet:\nconsole.log(1);\nsetTimeout(() => console.log(2), 0);\nPromise.resolve().then(() => console.log(3));\nconsole.log(4);\nWhat is the exact order of output and why?',
        createdAt: new Date(Date.now() - 25000),
      },
      {
        sessionId: jsSession._id,
        firebaseUid: TEST_UID,
        role: 'assistant',
        content:
          'The exact output is: 1, 4, 3, 2. Synchronous code logs 1 and 4 first. Promise.then queues a microtask, while setTimeout queues a macrotask in the timer phase. The event loop always empties the microtask queue before processing the next macrotask.',
        createdAt: new Date(Date.now() - 20000),
      },
      {
        sessionId: jsSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content:
          'I see! So if a microtask schedules another microtask, can it starve the event loop and prevent setTimeout from ever firing?',
        createdAt: new Date(Date.now() - 15000),
      },
      {
        sessionId: jsSession._id,
        firebaseUid: TEST_UID,
        role: 'assistant',
        content:
          'Yes, exactly! Recursively queuing microtasks will starve the event loop and freeze UI rendering and macrotasks because the microtask queue must be completely drained before moving to rendering or macrotasks.',
        createdAt: new Date(Date.now() - 10000),
      },
    ])

    const startJsRes = await fetch(`${BASE_URL}/interview/contextual/start`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ sourceConversationId: String(jsSession._id), durationMinutes: 30 }),
    })
    const startJsData = await startJsRes.json()

    if (!startJsRes.ok || startJsData.session.status !== 'ready_to_start') {
      throw new Error(`JavaScript start failed: ${JSON.stringify(startJsData)}`)
    }

    console.log('  ✓ Analysis status: ready_to_start')
    console.log('  ✓ Extracted JS Topics:', startJsData.session.conversationAnalysis?.topicsDiscussed)

    const beginJsRes = await fetch(`${BASE_URL}/interview/sessions/${startJsData.interviewSessionId}/begin`, {
      method: 'POST',
      headers,
    })
    const beginJsData = await beginJsRes.json()
    const q1Js = beginJsData.session?.turns?.[0]

    console.log(`  ✓ Q1 Generated: "${q1Js?.questionText}"`)
    console.log(`  ✓ Q1 Grounding Snippet: "${q1Js?.groundingEvidence?.sourceMessageSnippet}"`)
    console.log(`  ✓ Q1 Related Concept: "${q1Js?.groundingEvidence?.relatedConcept}"`)

    const q1JsText = (q1Js?.questionText + ' ' + q1Js?.groundingEvidence?.relatedConcept).toLowerCase()
    const mentionsJsConcept =
      q1JsText.includes('microtask') ||
      q1JsText.includes('macrotask') ||
      q1JsText.includes('event loop') ||
      q1JsText.includes('promise') ||
      q1JsText.includes('settimeout') ||
      q1JsText.includes('starve')
    if (!mentionsJsConcept) {
      throw new Error('Q1 does not reference actual JavaScript event loop concepts discussed in the chat!')
    }
    console.log('  ✓ TEST 2 PASSED: JavaScript interview question demonstrably grounded in conversation!\n')

    // -------------------------------------------------------------------------
    // TEST 3: INSUFFICIENT CONVERSATION (Greeting-only / trivial rejection)
    // -------------------------------------------------------------------------
    console.log('▶ TEST 3: Insufficient Conversation Rejection...')

    const greetingSession = await LearningSession.create({
      firebaseUid: TEST_UID,
      title: 'Quick Greeting',
      roleId: 'frontend-developer',
      roleTitle: 'Frontend Developer',
      selectedSkills: [{ skillId: 'react', name: 'React' }],
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    createdSessionIds.push(greetingSession._id)

    await LearningMessage.create([
      {
        sessionId: greetingSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content: 'Hi there',
        createdAt: new Date(Date.now() - 15000),
      },
      {
        sessionId: greetingSession._id,
        firebaseUid: TEST_UID,
        role: 'assistant',
        content: 'Hello! Welcome to CareerLaunch. How can I assist you with your frontend interview preparation today?',
        createdAt: new Date(Date.now() - 10000),
      },
      {
        sessionId: greetingSession._id,
        firebaseUid: TEST_UID,
        role: 'user',
        content: 'Just saying hello',
        createdAt: new Date(Date.now() - 5000),
      },
    ])

    const startGreetingRes = await fetch(`${BASE_URL}/interview/contextual/start`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ sourceConversationId: String(greetingSession._id), durationMinutes: 15 }),
    })
    const startGreetingData = await startGreetingRes.json()

    console.log(`  ✓ Start Response Status: ${startGreetingRes.status}`)
    console.log(`  ✓ Session Status: '${startGreetingData.session.status}'`)
    console.log(`  ✓ Has Sufficient Context: ${startGreetingData.session.conversationAnalysis?.hasSufficientContext}`)
    console.log(`  ✓ Insufficient Reason: "${startGreetingData.session.conversationAnalysis?.insufficientContextReason}"`)
    console.log(`  ✓ Turns Count: ${startGreetingData.session.turns?.length || 0}`)

    if (startGreetingData.session.status !== 'insufficient_context') {
      throw new Error(`Expected status 'insufficient_context', got '${startGreetingData.session.status}'`)
    }
    if (startGreetingData.session.conversationAnalysis?.hasSufficientContext !== false) {
      throw new Error('hasSufficientContext should be false for greeting-only conversation')
    }
    if ((startGreetingData.session.turns?.length || 0) > 0) {
      throw new Error('Turns should NOT be created for insufficient conversations')
    }

    // Verify begin is rejected
    const beginGreetingRes = await fetch(`${BASE_URL}/interview/sessions/${startGreetingData.interviewSessionId}/begin`, {
      method: 'POST',
      headers,
    })
    console.log(`  ✓ Attempting /begin returned HTTP ${beginGreetingRes.status} (Properly blocked)`)
    if (beginGreetingRes.status !== 400) {
      throw new Error(`Expected /begin to return 400, got ${beginGreetingRes.status}`)
    }
    console.log('  ✓ TEST 3 PASSED: Greeting-only conversation safely rejected without fabricating interview!\n')

    // -------------------------------------------------------------------------
    // TEST 4: DIFFERENT CONVERSATIONS PRODUCE DIFFERENT ANALYSES & QUESTIONS
    // -------------------------------------------------------------------------
    console.log('▶ TEST 4: Divergent Analysis & Distinct Question Verification...')

    const reactTopics = startReactData.session.conversationAnalysis?.topicsDiscussed || []
    const jsTopics = startJsData.session.conversationAnalysis?.topicsDiscussed || []

    console.log('  React Topics Count:', reactTopics.length)
    console.log('  JS Topics Count:', jsTopics.length)
    console.log('  React Q1 Topic:', q1React?.topicName)
    console.log('  JS Q1 Topic:', q1Js?.topicName)

    if (q1React?.questionText === q1Js?.questionText) {
      throw new Error('React and JS conversations generated identical question text!')
    }
    if (q1React?.topicName === q1Js?.topicName) {
      throw new Error('React and JS conversations assigned identical topic name!')
    }
    if (q1React?.groundingEvidence?.sourceMessageSnippet === q1Js?.groundingEvidence?.sourceMessageSnippet) {
      throw new Error('React and JS conversations shared the same source snippet!')
    }

    console.log('  ✓ Confirmed: Analyses and initial questions are genuinely divergent and conversation-specific.')
    console.log('  ✓ TEST 4 PASSED!\n')

    // -------------------------------------------------------------------------
    // TEST 5: REFRESH RECOVERY (Preservation across reloads)
    // -------------------------------------------------------------------------
    console.log('▶ TEST 5: Refresh Recovery & State Persistence...')

    const activeSessionId = startReactData.interviewSessionId

    // 1. Submit an answer in the active React session
    console.log('  1. Submitting answer for Question 1...')
    const ansRes = await fetch(`${BASE_URL}/interview/sessions/${activeSessionId}/answer`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        studentAnswer:
          'React 18 automatic batching queues multiple setState calls inside microtasks, promises, or timeouts into one single render pass to prevent intermediate component paints.',
        turnIndex: 0,
      }),
    })
    const ansData = await ansRes.json()
    if (!ansRes.ok) {
      throw new Error(`Answer submission failed: ${JSON.stringify(ansData)}`)
    }
    console.log('  ✓ Answer submitted successfully.')

    // 2. Simulate page refresh by fetching GET /api/interview/sessions/:id
    console.log('  2. Simulating browser reload (GET /api/interview/sessions/:id)...')
    const refreshRes = await fetch(`${BASE_URL}/interview/sessions/${activeSessionId}`, {
      headers,
    })
    const refreshData = await refreshRes.json()
    if (!refreshRes.ok) {
      throw new Error(`Refresh fetch failed: ${JSON.stringify(refreshData)}`)
    }

    const reloadedSession = refreshData.session
    console.log(`  ✓ Reloaded Session Status: '${reloadedSession.status}'`)
    console.log(`  ✓ Total Turns Preserved: ${reloadedSession.turns?.length}`)
    console.log(`  ✓ Turn 0 Answer Preserved: "${reloadedSession.turns?.[0]?.studentAnswer?.slice(0, 50)}..."`)
    console.log(`  ✓ Turn 0 Grounding Snippet Preserved: "${reloadedSession.turns?.[0]?.groundingEvidence?.sourceMessageSnippet?.slice(0, 50)}..."`)
    console.log(`  ✓ Conversation Analysis Intact: ${Boolean(reloadedSession.conversationAnalysis?.analysisSummary)}`)
    console.log(`  ✓ Analysis Summary: "${reloadedSession.conversationAnalysis?.analysisSummary?.slice(0, 80)}..."`)

    if (reloadedSession.status !== 'in_progress') {
      throw new Error(`Expected status 'in_progress', got '${reloadedSession.status}'`)
    }
    if (!reloadedSession.turns?.[0]?.studentAnswer) {
      throw new Error('Student answer was not preserved on reload!')
    }
    if (!reloadedSession.turns?.[0]?.groundingEvidence) {
      throw new Error('Grounding evidence was lost on reload!')
    }
    if (!reloadedSession.conversationAnalysis?.topicsDiscussed?.length) {
      throw new Error('conversationAnalysis was lost on reload!')
    }

    console.log('  ✓ TEST 5 PASSED: Full refresh recovery validated without data loss!\n')

    console.log('=================================================================')
    console.log('   ALL 5 ADDITIONAL CONTEXTUAL TESTS PASSED WITH 100% SUCCESS!')
    console.log('=================================================================\n')
  } finally {
    // Clean up test sessions created for this test run
    if (createdSessionIds.length > 0) {
      await LearningSession.deleteMany({ _id: { $in: createdSessionIds } })
      await LearningMessage.deleteMany({ sessionId: { $in: createdSessionIds } })
    }
    await mongoose.disconnect()
  }
}

runAllTests().catch((err) => {
  console.error('\n❌ Test Suite Failed:', err)
  process.exit(1)
})
