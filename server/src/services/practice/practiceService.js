import { GroqProvider } from '../ai/groqProvider.js'
import { AI_CONFIG } from '../ai/aiConfig.js'
import { retrieveKnowledge } from '../retrieval/hybridRetriever.js'
import { selectValidatedFallbackQuestions } from '../assessment/validatedSkillQuestionBank.js'
import { LearningMessage } from '../../models/LearningMessage.js'
import { recordKnowledgeEvidenceBatch } from '../profile/studentKnowledgeProfileService.js'

export const QUICK_PRACTICE_TYPES = [
  'mcq',
  'multi_select',
  'true_false',
  'predict_output',
  'identify_bug',
  'code_interpretation',
  'concept_understanding',
  'scenario',
]

export const PRACTICAL_CHALLENGE_TYPES = [
  'fix_bug',
  'complete_code',
  'predict_output',
  'identify_incorrect',
  'choose_implementation',
  'build_component_or_function',
  'explain_snippet',
  'identify_performance_issue',
]

const CODE_REQUIRED_TYPES = new Set([
  'predict_output',
  'identify_bug',
  'code_interpretation',
  'fix_bug',
  'complete_code',
  'identify_incorrect',
  'explain_snippet',
  'identify_performance_issue',
])

const DIFFICULTY_LEVELS = ['beginner', 'intermediate', 'advanced']

function getLiveGroq() {
  if (!process.env.GROQ_API_KEY) return null
  return new GroqProvider({
    model: process.env.GROQ_MODEL || AI_CONFIG.groq.defaultModel,
  })
}

/**
 * Validates every AI-generated or bank question before saving or serving to the student.
 * Prevents broken answer keys, missing code blocks on code questions, or duplicate options.
 */
export function validateStructuredPracticeItem(raw, { skillName, topicTitle, mode, index = 0 }) {
  if (!raw || typeof raw !== 'object') return null

  const allowedTypes = mode === 'practical_challenge' ? PRACTICAL_CHALLENGE_TYPES : QUICK_PRACTICE_TYPES
  const questionType = allowedTypes.includes(raw.questionType)
    ? raw.questionType
    : mode === 'practical_challenge'
      ? 'fix_bug'
      : 'mcq'

  const prompt = String(raw.prompt || raw.question || raw.questionText || '').trim()
  const concept = String(raw.concept || topicTitle || skillName).trim()
  const topicAssociation = String(raw.topicAssociation || raw.topic || topicTitle || concept).trim()
  const difficulty = DIFFICULTY_LEVELS.includes(raw.difficulty) ? raw.difficulty : 'intermediate'
  let expectedAnswer = String(raw.expectedAnswer || raw.correctAnswer || raw.answer || '').trim()
  const explanation = String(raw.explanation || raw.rationale || '').trim()
  const codeSnippet = String(raw.codeSnippet || raw.code || '').trim()
  const starterCode = String(raw.starterCode || '').trim()
  const codeLanguage = String(raw.codeLanguage || (skillName.toLowerCase().includes('python') ? 'python' : skillName.toLowerCase().includes('sql') ? 'sql' : 'javascript')).trim()

  let options = Array.isArray(raw.options)
    ? Array.from(new Set(raw.options.map((o) => String(o || '').trim()).filter(Boolean)))
    : []

  if (!expectedAnswer && Array.isArray(options) && Number.isInteger(Number(raw.correctOptionIndex))) {
    const idxVal = Number(raw.correctOptionIndex)
    if (options[idxVal]) expectedAnswer = options[idxVal]
  }
  if (!expectedAnswer && Array.isArray(raw.correctOptionIndices) && options.length > 0) {
    expectedAnswer = raw.correctOptionIndices
      .map((i) => options[Number(i)])
      .filter(Boolean)
      .join('; ')
  }

  if (prompt.length < 10 || !concept || !expectedAnswer || explanation.length < 8) {
    return null
  }

  if (CODE_REQUIRED_TYPES.has(questionType) && !codeSnippet && !starterCode) {
    return null
  }

  let correctOptionIndex = null
  let correctOptionIndices = []

  if (questionType === 'true_false') {
    options = ['True', 'False']
    const tfIdx = Number(raw.correctOptionIndex)
    if (tfIdx === 0 || tfIdx === 1) {
      correctOptionIndex = tfIdx
    } else if (/^true\b/i.test(expectedAnswer)) {
      correctOptionIndex = 0
    } else if (/^false\b/i.test(expectedAnswer)) {
      correctOptionIndex = 1
    } else {
      return null
    }
  } else if (questionType === 'multi_select') {
    if (options.length < 3 || options.length > 6) return null
    const idxs = Array.isArray(raw.correctOptionIndices)
      ? Array.from(new Set(raw.correctOptionIndices.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0 && n < options.length)))
      : []
    if (idxs.length === 0 || idxs.length === options.length) return null
    correctOptionIndices = idxs.sort((a, b) => a - b)
  } else if (questionType === 'mcq' || questionType === 'choose_implementation') {
    if (options.length < 3 || options.length > 5) return null
    const idx = Number(raw.correctOptionIndex)
    if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) return null
    correctOptionIndex = idx
  } else if (options.length >= 2) {
    const idx = Number(raw.correctOptionIndex)
    if (Number.isInteger(idx) && idx >= 0 && idx < options.length) {
      correctOptionIndex = idx
    } else {
      options = []
      correctOptionIndex = null
    }
  } else {
    options = []
  }

  const evaluationCriteria = Array.isArray(raw.evaluationCriteria)
    ? raw.evaluationCriteria.map((c) => String(c || '').trim()).filter(Boolean).slice(0, 5)
    : []
  if (evaluationCriteria.length === 0) {
    evaluationCriteria.push(expectedAnswer)
  }

  const testCases = Array.isArray(raw.testCases)
    ? raw.testCases
        .filter((tc) => tc && tc.input !== undefined && tc.expectedOutput !== undefined)
        .map((tc, tIdx) => ({
          label: String(tc.label || `Case ${tIdx + 1}`),
          input: String(tc.input),
          expectedOutput: String(tc.expectedOutput),
          notes: String(tc.notes || ''),
        }))
        .slice(0, 4)
    : []

  return {
    questionId: String(raw.questionId || `pr-${Date.now()}-${index + 1}`),
    topicAssociation,
    concept,
    difficulty,
    questionType,
    prompt,
    codeSnippet,
    starterCode: starterCode || (['fix_bug', 'complete_code'].includes(questionType) ? codeSnippet : ''),
    codeLanguage,
    options,
    correctOptionIndex,
    correctOptionIndices,
    expectedAnswer,
    explanation,
    evaluationCriteria,
    testCases,
    studentAnswer: null,
    studentCode: null,
    answeredAt: null,
    markedForReview: false,
    isCorrect: null,
    scoreRatio: null,
    evaluationFeedback: '',
    missingPoints: [],
    evaluatedBy: null,
  }
}

/**
 * Strips server-only solution fields from a practice question while session is in_progress.
 */
export function sanitizePracticeQuestion(q, includeSolution = false) {
  if (!q) return null
  const out = {
    questionId: q.questionId,
    topicAssociation: q.topicAssociation,
    concept: q.concept,
    difficulty: q.difficulty,
    questionType: q.questionType,
    prompt: q.prompt,
    codeSnippet: q.codeSnippet || '',
    starterCode: q.starterCode || '',
    codeLanguage: q.codeLanguage || 'javascript',
    options: Array.isArray(q.options) ? q.options : [],
    testCases: Array.isArray(q.testCases) ? q.testCases : [],
    evaluationCriteria: includeSolution ? (q.evaluationCriteria || []) : [],
    studentAnswer: q.studentAnswer ?? null,
    studentCode: q.studentCode ?? null,
    answeredAt: q.answeredAt || null,
    markedForReview: Boolean(q.markedForReview),
  }
  if (includeSolution) {
    out.correctOptionIndex = q.correctOptionIndex ?? null
    out.correctOptionIndices = Array.isArray(q.correctOptionIndices) ? q.correctOptionIndices : []
    out.expectedAnswer = q.expectedAnswer
    out.explanation = q.explanation
    out.evaluationCriteria = q.evaluationCriteria || []
    out.isCorrect = q.isCorrect
    out.scoreRatio = q.scoreRatio
    out.evaluationFeedback = q.evaluationFeedback || ''
    out.missingPoints = q.missingPoints || []
    out.evaluatedBy = q.evaluatedBy || null
  }
  return out
}

export function serializePracticeSession(session) {
  const doc = session.toObject ? session.toObject() : session
  const includeSolution = doc.status === 'completed'
  return {
    practiceSessionId: doc._id,
    mode: doc.mode,
    roleId: doc.roleId,
    roleTitle: doc.roleTitle,
    skillId: doc.skillId,
    skillName: doc.skillName,
    topicId: doc.topicId,
    topicTitle: doc.topicTitle,
    journeyId: doc.journeyId,
    roadmapId: doc.roadmapId,
    learningSessionId: doc.learningSessionId,
    retryOfAttemptId: doc.retryOfAttemptId,
    retryNumber: doc.retryNumber || 0,
    selectedDifficulty: doc.selectedDifficulty,
    adaptiveDifficulty: doc.adaptiveDifficulty,
    difficultyAdjustmentReason: doc.difficultyAdjustmentReason,
    questionSource: doc.questionSource,
    isSimulated: Boolean(doc.isSimulated),
    executionNotice: doc.executionNotice,
    status: doc.status,
    currentQuestionIndex: doc.currentQuestionIndex || 0,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    durationSeconds: doc.durationSeconds || 0,
    results: includeSolution ? doc.results : undefined,
    questions: (doc.questions || []).map((q) => sanitizePracticeQuestion(q, includeSolution)),
  }
}

/**
 * Generates topic- and profile-grounded practice questions (Quick Practice or Practical Challenges)
 * using Groq + lesson transcript excerpts + RAG retrieval + strict structural validation.
 */
export async function generateAdaptivePracticeSet({
  firebaseUid,
  mode = 'quick_practice',
  knowledgeProfile,
  roleId,
  roleTitle,
  skillId,
  skillName,
  topicTitle = null,
  learningSessionId = null,
  count = 5,
}) {
  const calibratedDifficulty = knowledgeProfile?.calibration?.recommendedDifficulty || 'intermediate'
  const weakConcepts = knowledgeProfile?.demonstratedKnowledge?.weakConcepts || []
  const strongConcepts = knowledgeProfile?.demonstratedKnowledge?.demonstratedStrengths || []
  const onboardingLevel = knowledgeProfile?.selfReportedKnowledge?.inferredOnboardingLevel || 'developing'

  // Optional lesson excerpt grounding from linked AI Mentor session
  let lessonExcerpt = ''
  if (learningSessionId) {
    try {
      const msgs = await LearningMessage.find({
        sessionId: learningSessionId,
        firebaseUid,
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean()
      if (msgs.length > 0) {
        lessonExcerpt = msgs
          .reverse()
          .map((m) => `[${m.role.toUpperCase()}]: ${String(m.content || '').slice(0, 380)}`)
          .join('\n')
      }
    } catch {
      // non-fatal
    }
  }

  let ragContext = ''
  try {
    const rag = await retrieveKnowledge({
      query: topicTitle ? `${skillName} ${topicTitle}` : skillName,
      roleId,
      limit: 3,
    })
    if (rag?.results?.length > 0) {
      ragContext = rag.results
        .map((r, i) => `[Doc ${i + 1}] ${r.sourceTitle || ''}: ${(r.chunkText || '').slice(0, 400)}`)
        .join('\n')
    }
  } catch {
    // non-fatal
  }

  const groq = getLiveGroq()
  if (!groq) {
    if (mode === 'quick_practice') {
      const bank = selectValidatedFallbackQuestions({
        skillId,
        skillName,
        familiarity: onboardingLevel === 'beginner' ? 'beginner' : onboardingLevel === 'advanced' ? 'advanced' : 'basics',
        count: Math.min(5, Math.max(4, count)),
      }).map((q, idx) =>
        validateStructuredPracticeItem(
          {
            ...q,
            topicAssociation: topicTitle || q.concept,
          },
          { skillName, topicTitle, mode, index: idx },
        ),
      ).filter(Boolean)

      return {
        questions: bank,
        questionSource: 'validated_bank',
        isSimulated: false,
      }
    }

    // Minimal honest simulated practical challenge set only when GROQ_API_KEY is absent
    const simChallenges = buildOfflineSimulatedChallenges({ skillName, topicTitle, difficulty: calibratedDifficulty })
    return {
      questions: simChallenges,
      questionSource: 'simulated_mock',
      isSimulated: true,
    }
  }

  const isPractical = mode === 'practical_challenge'
  const itemCount = isPractical ? Math.min(3, Math.max(2, count)) : Math.min(6, Math.max(5, count))

  const systemPrompt = isPractical
    ? `You are CareerLaunch's Practical Engineering Challenge Architect for ${roleTitle}.
Design ${itemCount} applied ${skillName} practical coding/debugging exercises tightly aligned with "${topicTitle || skillName}".
CRITICAL RULES:
- Use realistic code directly scoped to ${skillName}${topicTitle ? ` and specifically ${topicTitle}` : ''}. NEVER emit unrelated backend or DSA puzzles.
- Supported questionType values: "fix_bug", "complete_code", "predict_output", "identify_incorrect", "choose_implementation", "build_component_or_function", "explain_snippet", "identify_performance_issue".
- Include non-empty "codeSnippet" (and "starterCode" for coding tasks).
- Include 2-3 "testCases" ({ label, input, expectedOutput }) and 2-3 "evaluationCriteria".

RESPOND STRICTLY AS VALID JSON:
{
  "questions": [
    {
      "questionType": "fix_bug | complete_code | explain_snippet | identify_performance_issue | choose_implementation",
      "concept": "string",
      "topicAssociation": "${topicTitle || skillName}",
      "difficulty": "${calibratedDifficulty}",
      "prompt": "Clear practical prompt string",
      "codeLanguage": "javascript",
      "codeSnippet": "multi-line code snippet",
      "starterCode": "starter code for editing",
      "options": [],
      "correctOptionIndex": null,
      "expectedAnswer": "Canonical reference solution and key mechanics",
      "explanation": "Clear educational explanation",
      "evaluationCriteria": ["Criterion 1", "Criterion 2"],
      "testCases": [
        { "label": "Case 1", "input": "...", "expectedOutput": "..." }
      ]
    }
  ]
}`
    : `You are CareerLaunch's Adaptive Technical Practice Architect for ${roleTitle}.
Design ${itemCount} adaptive practice questions for ${skillName}${topicTitle ? ` focused on "${topicTitle}"` : ''}.
STRICT RULES:
- Stay strictly inside ${skillName}${topicTitle ? ` (${topicTitle})` : ''}. NEVER drift into unrelated stacks or DSA puzzles.
- Mix questionType across: "mcq", "multi_select", "true_false", "predict_output", "identify_bug", "concept_understanding", "scenario".
- Calibration: difficulty="${calibratedDifficulty}", onboarding="${onboardingLevel}". Weak areas: ${weakConcepts.join(', ') || 'None'}.
- For "mcq": provide 4 unique "options" and integer "correctOptionIndex" (0..3).
- For "multi_select": provide 4 unique "options" and array "correctOptionIndices" (e.g. [0, 2]).
- For "true_false": set "options": ["True", "False"] and "correctOptionIndex": 0 or 1.
- For "predict_output" or "identify_bug": ALWAYS include non-empty "codeSnippet".

RESPOND STRICTLY AS VALID JSON:
{
  "questions": [
    {
      "questionType": "mcq | multi_select | true_false | predict_output | identify_bug | concept_understanding | scenario",
      "concept": "Specific sub-concept",
      "topicAssociation": "${topicTitle || skillName}",
      "difficulty": "${calibratedDifficulty}",
      "prompt": "Full question text",
      "codeSnippet": "",
      "codeLanguage": "javascript",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctOptionIndex": 0,
      "correctOptionIndices": [],
      "expectedAnswer": "Exact expected answer",
      "explanation": "Clear educational explanation of why this is right and why wrong options fail",
      "evaluationCriteria": ["Key concept criterion"]
    }
  ]
}`

  const userPrompt = `TARGET TRACK: ${roleTitle} | TECHNOLOGY: ${skillName}
TOPIC FOCUS: ${topicTitle || `Core ${skillName} Mastery`}
CALIBRATED DIFFICULTY: ${calibratedDifficulty}
${lessonExcerpt ? `\nRECENT LESSON EXCERPT (ground questions in what was just taught):\n${lessonExcerpt}\n` : ''}
${ragContext ? `\nCURRICULUM REFERENCE:\n${ragContext}\n` : ''}
Generate ${itemCount} strictly validated items now.`

  const res = await groq.chatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    responseFormat: { type: 'json_object' },
    temperature: 0.25,
    maxTokens: 4000,
  })

  const parsed = typeof res.content === 'string' ? JSON.parse(res.content) : res.content
  const rawList = Array.isArray(parsed?.questions) ? parsed.questions : []
  const validated = rawList
    .map((item, idx) => validateStructuredPracticeItem(item, { skillName, topicTitle, mode, index: idx }))
    .filter(Boolean)

  if (validated.length < (isPractical ? 2 : 3)) {
    console.warn('[PracticeService] Validation rejected items:', {
      rawCount: rawList.length,
      validCount: validated.length,
      sample: rawList[0] ? Object.keys(rawList[0]) : null,
    })
    const err = new Error('Generated practice questions failed structural validation. Please retry.')
    err.statusCode = 502
    throw err
  }

  return {
    questions: validated,
    questionSource: 'groq_adaptive',
    isSimulated: false,
  }
}

function buildOfflineSimulatedChallenges({ skillName, topicTitle, difficulty }) {
  const focus = topicTitle || skillName
  const items = [
    {
      questionId: `sim-ch-1-${Date.now()}`,
      topicAssociation: focus,
      concept: focus,
      difficulty,
      questionType: 'fix_bug',
      prompt: `[Simulated Offline Challenge] Inspect this ${focus} snippet, identify the bug causing stale state/incorrect behavior, and provide the corrected implementation.`,
      codeSnippet: `// ${focus} stale update example\nfunction incrementTwice(count, setCount) {\n  setCount(count + 1);\n  setCount(count + 1);\n}`,
      starterCode: `function incrementTwice(count, setCount) {\n  // Fix functional update below\n  setCount(count + 1);\n  setCount(count + 1);\n}`,
      codeLanguage: 'javascript',
      expectedAnswer: 'Use functional state updates: setCount(prev => prev + 1) twice so each update receives the latest queued state rather than closing over stale count.',
      explanation: 'Batched state updates read the same render snapshot if given direct values. Functional updaters compose sequentially.',
      evaluationCriteria: [
        'Replaces direct value updates with functional updater callback (prev => prev + 1)',
        'Explains batching / stale closure snapshot reasoning',
      ],
      testCases: [
        { label: 'Initial 0', input: 'incrementTwice called once from count=0', expectedOutput: 'count becomes 2 after re-render' },
      ],
    },
    {
      questionId: `sim-ch-2-${Date.now()}`,
      topicAssociation: focus,
      concept: focus,
      difficulty,
      questionType: 'explain_snippet',
      prompt: `[Simulated Offline Challenge] Explain what happens if an object reference is mutated directly instead of creating a new reference in ${focus}, and how to fix it.`,
      codeSnippet: `const items = stateItems;\nitems.push(newItem);\nsetItems(items);`,
      codeLanguage: 'javascript',
      expectedAnswer: 'Mutating the array keeps the same object reference, so Object.is comparison fails to detect a change and triggers bugs or skipped re-renders. Return a shallow copy [...stateItems, newItem].',
      explanation: 'Immutability ensures predictable change detection and avoids hidden side effects.',
      evaluationCriteria: [
        'Identifies same-reference mutation issue (Object.is equality)',
        'Shows immutable update using spread or array copy',
      ],
      testCases: [
        { label: 'Reference check', input: 'prevItems !== nextItems', expectedOutput: 'New array reference created, UI updates cleanly' },
      ],
    },
  ]
  return items.map((x, idx) => validateStructuredPracticeItem(x, { skillName, topicTitle, mode: 'practical_challenge', index: idx })).filter(Boolean)
}

/**
 * Scores a completed or submitted practice/challenge session with deterministic checks
 * for objective items and Groq rubric evaluation for code/open-ended answers.
 */
export async function evaluatePracticeSessionAttempt({ session }) {
  const groq = getLiveGroq()
  const openItems = []

  let earnedTotal = 0
  let attemptedCount = 0

  for (const q of session.questions) {
    const hasAnswer =
      (q.questionType === 'multi_select' && Array.isArray(q.studentAnswer) && q.studentAnswer.length > 0) ||
      (typeof q.studentAnswer === 'number' && !Number.isNaN(q.studentAnswer)) ||
      (typeof q.studentAnswer === 'string' && q.studentAnswer.trim().length > 0) ||
      (typeof q.studentCode === 'string' && q.studentCode.trim().length > 0)

    if (!hasAnswer) {
      q.isCorrect = false
      q.scoreRatio = 0
      q.evaluationFeedback = 'Not answered during this practice attempt.'
      q.missingPoints = ['Provide an answer before submitting']
      q.evaluatedBy = 'deterministic'
      continue
    }

    attemptedCount++

    if (q.questionType === 'multi_select' && Array.isArray(q.correctOptionIndices) && q.correctOptionIndices.length > 0) {
      const selectedSet = new Set(Array.isArray(q.studentAnswer) ? q.studentAnswer.map(Number) : [])
      const targetSet = new Set(q.correctOptionIndices.map(Number))
      let correctPicked = 0
      let wrongPicked = 0
      for (const s of selectedSet) {
        if (targetSet.has(s)) correctPicked++
        else wrongPicked++
      }
      const ratio = Math.max(0, (correctPicked - wrongPicked * 0.5) / Math.max(1, targetSet.size))
      const exactMatch = correctPicked === targetSet.size && wrongPicked === 0
      q.isCorrect = exactMatch
      q.scoreRatio = Number(ratio.toFixed(2))
      q.evaluationFeedback = exactMatch ? 'All correct options selected accurately.' : q.explanation
      q.missingPoints = exactMatch ? [] : ['Review each condition in the explanation carefully']
      q.evaluatedBy = 'deterministic'
      earnedTotal += q.scoreRatio
    } else if (Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctOptionIndex === 'number') {
      const matched = Number(q.studentAnswer) === q.correctOptionIndex
      q.isCorrect = matched
      q.scoreRatio = matched ? 1 : 0
      q.evaluationFeedback = matched ? 'Correct answer.' : q.explanation
      q.missingPoints = matched ? [] : [q.expectedAnswer]
      q.evaluatedBy = 'deterministic'
      earnedTotal += q.scoreRatio
    } else {
      openItems.push(q)
    }
  }

  // Evaluate code/text submissions via Groq rubric if any
  if (openItems.length > 0) {
    if (groq) {
      const evalPrompt = `Evaluate these ${session.skillName} student submissions strictly against each question's expectedAnswer, evaluationCriteria, and testCases.
ITEMS:
${JSON.stringify(
  openItems.map((q) => ({
    questionId: q.questionId,
    questionType: q.questionType,
    prompt: q.prompt,
    expectedAnswer: q.expectedAnswer,
    evaluationCriteria: q.evaluationCriteria,
    testCases: q.testCases,
    studentAnswer: q.studentAnswer || '',
    studentCode: q.studentCode || '',
  })),
  null,
  2,
)}

RETURN JSON STRICTLY:
{
  "evaluations": [
    {
      "questionId": "string",
      "scoreRatio": 0.0,
      "isCorrect": false,
      "feedback": "string",
      "missingPoints": ["string"]
    }
  ]
}`

      try {
        const aiRes = await groq.chatCompletion({
          messages: [
            { role: 'system', content: 'You are a supportive yet rigorous technical mentor evaluating practice code and explanations against explicit test cases and rubrics. Respond strictly with valid JSON.' },
            { role: 'user', content: evalPrompt },
          ],
          responseFormat: { type: 'json_object' },
          temperature: 0.1,
          maxTokens: 2500,
        })
        const parsed = typeof aiRes.content === 'string' ? JSON.parse(aiRes.content) : aiRes.content
        const evalMap = new Map((parsed?.evaluations || []).map((e) => [e.questionId, e]))

        for (const q of openItems) {
          const ev = evalMap.get(q.questionId)
          if (ev && typeof ev.scoreRatio === 'number') {
            q.scoreRatio = Math.max(0, Math.min(1, Number(ev.scoreRatio)))
            q.isCorrect = q.scoreRatio >= 0.7 || Boolean(ev.isCorrect)
            q.evaluationFeedback = String(ev.feedback || q.explanation)
            q.missingPoints = Array.isArray(ev.missingPoints) ? ev.missingPoints.map(String) : []
            q.evaluatedBy = 'groq'
          } else {
            applyTokenHeuristicEvaluation(q, 'deterministic')
          }
          earnedTotal += q.scoreRatio || 0
        }
      } catch {
        for (const q of openItems) {
          applyTokenHeuristicEvaluation(q, 'deterministic')
          earnedTotal += q.scoreRatio || 0
        }
      }
    } else {
      session.isSimulated = true
      for (const q of openItems) {
        applyTokenHeuristicEvaluation(q, 'simulated_mock')
        earnedTotal += q.scoreRatio || 0
      }
    }
  }

  const totalQuestions = Math.max(1, session.questions.length)
  const correctCount = session.questions.filter((q) => q.isCorrect).length
  const incorrectCount = totalQuestions - correctCount
  const actualScore = Math.round((earnedTotal / totalQuestions) * 100)

  // Topic/concept aggregation
  const conceptStats = new Map()
  for (const q of session.questions) {
    const key = q.concept || q.topicAssociation || session.skillName
    const cur = conceptStats.get(key) || {
      concept: key,
      topic: q.topicAssociation || key,
      attempted: 0,
      correct: 0,
      earned: 0,
    }
    cur.attempted++
    if (q.isCorrect) cur.correct++
    cur.earned += q.scoreRatio || 0
    conceptStats.set(key, cur)
  }

  const topicUnderstanding = []
  const strongConcepts = []
  const conceptsRequiringRevision = []

  for (const c of conceptStats.values()) {
    const acc = Math.round((c.earned / Math.max(1, c.attempted)) * 100)
    const status = acc >= 75 ? 'strong' : acc >= 45 ? 'moderate' : 'needs_revision'
    if (status === 'strong') strongConcepts.push(c.concept)
    if (status === 'needs_revision') conceptsRequiringRevision.push(c.concept)
    topicUnderstanding.push({
      concept: c.concept,
      topic: c.topic,
      attempted: c.attempted,
      correct: c.correct,
      accuracyPercent: acc,
      status,
      notes:
        status === 'strong'
          ? 'Solid applied grasp demonstrated.'
          : status === 'moderate'
            ? 'Core idea understood, minor edge cases missed.'
            : 'Review fundamentals and retry incorrect items.',
    })
  }

  const focusTopic = conceptsRequiringRevision[0] || session.topicTitle || session.skillName
  let recommendedNextPractice
  if (actualScore < 60) {
    recommendedNextPractice = {
      mode: session.mode === 'practical_challenge' ? 'quick_practice' : 'quick_practice',
      title: `Revise ${focusTopic} Fundamentals`,
      difficulty: 'beginner',
      topicTitle: focusTopic,
      reason: `Scoring ${actualScore}% shows gaps in ${focusTopic}. Reinforce concepts with explanations or retry the incorrect questions before advancing.`,
    }
  } else if (actualScore < 85) {
    recommendedNextPractice = {
      mode: 'practical_challenge',
      title: `Apply ${session.topicTitle || session.skillName} in Practical Scenarios`,
      difficulty: session.adaptiveDifficulty === 'advanced' ? 'advanced' : 'intermediate',
      topicTitle: session.topicTitle || session.skillName,
      reason: `Good progress (${actualScore}%). A practical debugging or code-completion challenge will lock in long-term retention.`,
    }
  } else {
    recommendedNextPractice = {
      mode: 'topic_interview',
      title: `Test ${session.topicTitle || session.skillName} in a Topic Mock Interview`,
      difficulty: session.adaptiveDifficulty === 'beginner' ? 'intermediate' : session.adaptiveDifficulty,
      topicTitle: session.topicTitle || session.skillName,
      reason: `Strong mastery (${actualScore}%). You are ready to explain and defend ${session.topicTitle || session.skillName} live in an adaptive Topic-Specific Interview.`,
    }
  }

  session.results = {
    attemptedCount,
    correctCount,
    incorrectCount,
    actualScore,
    summary:
      actualScore >= 80
        ? `Strong performance (${actualScore}%) across ${session.topicTitle || session.skillName}. Practice is calibrated for steady upward growth.`
        : actualScore >= 55
          ? `Solid working progress (${actualScore}%). Reviewing the missed concepts below will sharpen your precision.`
          : `Foundational practice checkpoint (${actualScore}%). Mistakes are part of learning — review the explanations and retry your missed questions.`,
    topicUnderstanding,
    conceptsRequiringRevision,
    strongConcepts,
    recommendedNextPractice,
    generatedAt: new Date(),
  }

  session.status = 'completed'
  session.completedAt = new Date()

  // Persist Knowledge Evidence entries asynchronously
  await recordKnowledgeEvidenceBatch({
    firebaseUid: session.firebaseUid,
    roleId: session.roleId,
    skillId: session.skillId,
    skillName: session.skillName,
    evidenceSource: session.mode,
    sourceId: session._id,
    items: topicUnderstanding.map((tu) => ({
      concept: tu.concept,
      outcome: tu.status === 'strong' ? 'strong' : tu.status === 'needs_revision' ? 'weak' : 'moderate',
      scorePercent: tu.accuracyPercent,
      notes: tu.notes,
    })),
  })
}

function applyTokenHeuristicEvaluation(q, evaluatorName) {
  const combined = `${q.studentAnswer || ''} ${q.studentCode || ''}`.toLowerCase()
  const tokens = String(q.expectedAnswer || '')
    .toLowerCase()
    .replace(/[^a-z0-9_ ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4)

  const uniqueTokens = Array.from(new Set(tokens)).slice(0, 10)
  const hits = uniqueTokens.filter((t) => combined.includes(t)).length
  const ratio = uniqueTokens.length > 0 ? Math.min(1, hits / Math.max(2, Math.ceil(uniqueTokens.length * 0.5))) : 0

  q.scoreRatio = Number(ratio.toFixed(2))
  q.isCorrect = ratio >= 0.65
  q.evaluationFeedback =
    evaluatorName === 'simulated_mock'
      ? `[Simulated Rubric Check] Matched ${hits} key concept indicator(s). Configure GROQ_API_KEY for full AI code critique.`
      : `Evaluated against expected rubric points (${Math.round(ratio * 100)}% key concept match).`
  q.missingPoints = q.isCorrect ? [] : q.evaluationCriteria.slice(0, 2)
  q.evaluatedBy = evaluatorName
}
