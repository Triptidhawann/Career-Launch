import { GroqProvider } from '../ai/groqProvider.js'
import { AI_CONFIG } from '../ai/aiConfig.js'
import { retrieveKnowledge } from '../retrieval/hybridRetriever.js'
import {
  getConceptCatalogForSkill,
  selectValidatedFallbackQuestions,
} from './validatedSkillQuestionBank.js'

const DIFFICULTY_WEIGHT = {
  beginner: 1.0,
  intermediate: 1.5,
  advanced: 2.0,
}

const VALID_QUESTION_TYPES = [
  'mcq',
  'predict_output',
  'identify_bug',
  'short_answer',
  'code_scenario',
]

function getGroqInstance() {
  if (!process.env.GROQ_API_KEY) return null
  return new GroqProvider({
    model: process.env.GROQ_MODEL || AI_CONFIG.groq.defaultModel,
  })
}

/**
 * Strips server-only expected answers/explanations until assessment is completed.
 */
export function sanitizeQuestionForClient(question, includeSolution = false) {
  if (!question) return null
  const base = {
    questionId: question.questionId,
    skill: question.skill,
    concept: question.concept,
    difficulty: question.difficulty,
    questionType: question.questionType,
    prompt: question.prompt,
    codeSnippet: question.codeSnippet || '',
    codeLanguage: question.codeLanguage || 'javascript',
    options: Array.isArray(question.options) ? question.options : [],
    weight: question.weight || 1,
    studentAnswer: question.studentAnswer ?? null,
    answeredAt: question.answeredAt || null,
  }

  if (includeSolution) {
    base.correctOptionIndex = question.correctOptionIndex ?? null
    base.expectedAnswer = question.expectedAnswer
    base.explanation = question.explanation
    base.evaluationCriteria = question.evaluationCriteria || []
    base.isCorrect = question.isCorrect
    base.scoreRatio = question.scoreRatio
    base.earnedScore = question.earnedScore
    base.evaluationFeedback = question.evaluationFeedback || ''
    base.evaluatedBy = question.evaluatedBy || null
  }

  return base
}

/**
 * Determines calibrated difficulty distribution from claimed self-assessment.
 */
function getDifficultyPlan(selfAssessment = {}) {
  const familiarity = selfAssessment.familiarity || 'basics'
  const projects = selfAssessment.projectExperience || 'none'

  if (familiarity === 'advanced' || projects === 'production') {
    return ['intermediate', 'intermediate', 'advanced', 'advanced', 'advanced']
  }
  if (familiarity === 'small_apps' || projects === 'college_personal') {
    return ['beginner', 'intermediate', 'intermediate', 'intermediate', 'advanced']
  }
  if (familiarity === 'basics' || projects === 'practice') {
    return ['beginner', 'beginner', 'intermediate', 'intermediate', 'advanced']
  }
  return ['beginner', 'beginner', 'beginner', 'intermediate', 'intermediate']
}

/**
 * Validates generated diagnostic questions before exposing them to students.
 */
function validateGeneratedQuestions(rawQuestions, skillName) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length < 4) {
    return { valid: false, questions: [] }
  }

  const normalized = []
  for (let i = 0; i < Math.min(rawQuestions.length, 6); i++) {
    const q = rawQuestions[i]
    if (!q || typeof q !== 'object') return { valid: false, questions: [] }

    const prompt = String(q.prompt || '').trim()
    const concept = String(q.concept || '').trim()
    const expectedAnswer = String(q.expectedAnswer || '').trim()
    const explanation = String(q.explanation || '').trim()
    const difficulty = ['beginner', 'intermediate', 'advanced'].includes(q.difficulty)
      ? q.difficulty
      : 'intermediate'
    const questionType = VALID_QUESTION_TYPES.includes(q.questionType)
      ? q.questionType
      : 'short_answer'

    if (!prompt || !concept || !expectedAnswer || !explanation) {
      return { valid: false, questions: [] }
    }

    const options = Array.isArray(q.options)
      ? q.options.map((o) => String(o || '').trim()).filter(Boolean)
      : []

    let correctOptionIndex = null
    if (questionType === 'mcq') {
      if (options.length < 3 || options.length > 5) return { valid: false, questions: [] }
      const idx = Number(q.correctOptionIndex)
      if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) {
        return { valid: false, questions: [] }
      }
      correctOptionIndex = idx
    } else if (options.length >= 2) {
      const idx = Number(q.correctOptionIndex)
      if (Number.isInteger(idx) && idx >= 0 && idx < options.length) {
        correctOptionIndex = idx
      } else {
        return { valid: false, questions: [] }
      }
    }

    const codeSnippet = String(q.codeSnippet || '').trim()
    if ((questionType === 'predict_output' || questionType === 'identify_bug') && !codeSnippet) {
      return { valid: false, questions: [] }
    }

    normalized.push({
      questionId: String(q.questionId || `ai-${Date.now()}-${i + 1}`),
      skill: skillName,
      concept,
      difficulty,
      questionType,
      prompt,
      codeSnippet,
      codeLanguage: String(q.codeLanguage || 'javascript'),
      options: correctOptionIndex !== null ? options : [],
      correctOptionIndex,
      expectedAnswer,
      explanation,
      evaluationCriteria: Array.isArray(q.evaluationCriteria)
        ? q.evaluationCriteria.map((c) => String(c).trim()).filter(Boolean)
        : [expectedAnswer],
      weight: DIFFICULTY_WEIGHT[difficulty] || 1.5,
      studentAnswer: null,
      answeredAt: null,
      isCorrect: null,
      scoreRatio: null,
      earnedScore: 0,
      evaluationFeedback: '',
      evaluatedBy: null,
    })
  }

  return { valid: true, questions: normalized }
}

/**
 * Generates 5 calibrated diagnostic questions for the target skill using Groq + RAG,
 * falling back explicitly to the validated bank if Groq is unavailable or invalid.
 */
export async function generateDiagnosticQuestions({ assessment }) {
  const { roleId, roleTitle, skillId, skillName, selfAssessment = {} } = assessment
  const concepts = getConceptCatalogForSkill(skillId, skillName)
  const difficultyPlan = getDifficultyPlan(selfAssessment)

  const groq = getGroqInstance()
  if (!groq) {
    const fallback = selectValidatedFallbackQuestions({
      skillId,
      skillName,
      familiarity: selfAssessment.familiarity || 'basics',
      count: 5,
    })
    return { questions: fallback, questionSource: 'validated_bank' }
  }

  let ragContext = ''
  try {
    const searchRes = await retrieveKnowledge({ query: skillName, roleId, limit: 3 })
    if (searchRes?.results?.length > 0) {
      ragContext = searchRes.results
        .map((r, idx) => `[Ref ${idx + 1}] ${r.sourceTitle || ''}: ${(r.chunkText || '').slice(0, 450)}`)
        .join('\n')
    }
  } catch {
    // Proceed without RAG if unavailable
  }

  const systemPrompt = `You are CareerLaunch's Technical Assessment Architect for ${roleTitle}.
Generate a strictly valid JSON object with key "questions" containing exactly 5 diagnostic questions for the skill "${skillName}".

STUDENT CONTEXT:
- Claimed familiarity: ${selfAssessment.familiarity || 'not specified'}
- Project experience: ${selfAssessment.projectExperience || 'not specified'}
- Primary objective: ${selfAssessment.primaryObjective || 'not specified'}

TARGET CONCEPTS TO COVER (cover at least 4 distinct concepts):
${concepts.map((c, idx) => `${idx + 1}. ${c}`).join('\n')}

REQUIRED DIFFICULTY DISTRIBUTION across the 5 questions:
${difficultyPlan.map((d, i) => `Q${i + 1}: ${d}`).join(', ')}

REQUIRED QUESTION TYPE VARIETY:
Include a mix of at least 3 different questionType values from:
- "mcq" (4 unambiguous options, correctOptionIndex 0..3)
- "predict_output" (MUST include realistic codeSnippet; can have 4 options OR empty options [] for open-ended output)
- "identify_bug" (MUST include realistic codeSnippet with an actual bug; open-ended options: [])
- "short_answer" (conceptual engineering explanation, options: [])
- "code_scenario" (practical debugging/architecture scenario, options: [])

SCHEMA PER QUESTION:
{
  "questionId": "q1",
  "concept": "exact concept name from TARGET CONCEPTS",
  "difficulty": "beginner" | "intermediate" | "advanced",
  "questionType": "mcq" | "predict_output" | "identify_bug" | "short_answer" | "code_scenario",
  "prompt": "clear, unambiguous technical question",
  "codeSnippet": "code string if predict_output/identify_bug/code_scenario else empty string",
  "codeLanguage": "javascript" | "jsx" | "typescript" | "html" | "css" | "python" | "sql" | "bash",
  "options": ["..."] (4 items if choice-based, [] if open-ended),
  "correctOptionIndex": number (0-3 if options provided, null if open-ended),
  "expectedAnswer": "authoritative reference answer",
  "explanation": "clear teaching explanation of why the answer is right",
  "evaluationCriteria": ["criterion 1", "criterion 2"]
}

${ragContext ? `REFERENCE EVIDENCE:\n${ragContext}` : ''}
Respond ONLY with valid JSON.`

  try {
    const completion = await groq.chatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Create a 5-question ${skillName} diagnostic tailored for a ${roleTitle} candidate.`,
        },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0.25,
      maxTokens: 2800,
    })

    const rawQuestions = completion?.content?.questions
    const { valid, questions } = validateGeneratedQuestions(rawQuestions, skillName)
    if (valid) {
      return { questions, questionSource: 'groq_rag' }
    }
    console.warn('[SkillAssessmentService] Generated questions failed validation; using validated bank.')
  } catch (err) {
    console.warn('[SkillAssessmentService] Groq question generation failed; using validated bank:', err.message)
  }

  const fallback = selectValidatedFallbackQuestions({
    skillId,
    skillName,
    familiarity: selfAssessment.familiarity || 'basics',
    count: 5,
  })
  return { questions: fallback, questionSource: 'validated_bank' }
}

/**
 * Evaluates open-ended answers via Groq structured rubric contract, with deterministic
 * multi-criteria fallback if Groq is unavailable.
 */
async function evaluateOpenEndedBatch({ skillName, openQuestions }) {
  if (openQuestions.length === 0) return new Map()

  const groq = getGroqInstance()
  const resultMap = new Map()

  // Immediately score blank or trivial (< 4 char) answers as 0
  const gradable = []
  for (const q of openQuestions) {
    const ans = String(q.studentAnswer || '').trim()
    if (!ans || ans.length < 4) {
      resultMap.set(q.questionId, {
        scoreRatio: 0,
        isCorrect: false,
        feedback: ans ? 'Answer is too brief to demonstrate understanding.' : 'No answer submitted.',
        evaluatedBy: 'deterministic',
      })
    } else {
      gradable.push(q)
    }
  }

  if (gradable.length === 0) return resultMap

  if (groq) {
    try {
      const promptPayload = gradable.map((q) => ({
        questionId: q.questionId,
        concept: q.concept,
        difficulty: q.difficulty,
        prompt: q.prompt,
        codeSnippet: q.codeSnippet || '',
        expectedAnswer: q.expectedAnswer,
        evaluationCriteria: q.evaluationCriteria || [],
        studentAnswer: String(q.studentAnswer).trim(),
      }))

      const completion = await groq.chatCompletion({
        messages: [
          {
            role: 'system',
            content: `You are an objective senior ${skillName} technical interviewer grading student diagnostic answers.
Evaluate each studentAnswer strictly against expectedAnswer and evaluationCriteria.
Do NOT award marks to vague, off-topic, or placeholder text (e.g. "I don't know", "test", "yes").
Return valid JSON:
{
  "evaluations": [
    {
      "questionId": "string",
      "scoreRatio": number between 0 and 1 (0 = wrong/missing, 0.5 = partial, 1 = complete & accurate),
      "isCorrect": boolean (true if scoreRatio >= 0.65),
      "feedback": "1-2 sentences explaining what was right and what was missing"
    }
  ]
}`,
          },
          {
            role: 'user',
            content: JSON.stringify(promptPayload),
          },
        ],
        responseFormat: { type: 'json_object' },
        temperature: 0.1,
        maxTokens: 1500,
      })

      const evals = completion?.content?.evaluations
      if (Array.isArray(evals)) {
        for (const item of evals) {
          if (!item?.questionId) continue
          const ratio = Math.max(0, Math.min(1, Number(item.scoreRatio) || 0))
          resultMap.set(item.questionId, {
            scoreRatio: ratio,
            isCorrect: typeof item.isCorrect === 'boolean' ? item.isCorrect : ratio >= 0.65,
            feedback: String(item.feedback || '').trim() || 'Evaluated against technical rubric.',
            evaluatedBy: 'groq',
          })
        }
      }
    } catch (err) {
      console.warn('[SkillAssessmentService] Groq evaluation failed, falling back to rubric:', err.message)
    }
  }

  // Transparent rubric fallback for any ungraded open-ended answers
  for (const q of gradable) {
    if (resultMap.has(q.questionId)) continue
    const ansLower = String(q.studentAnswer || '').toLowerCase()
    const criteriaText = `${q.expectedAnswer} ${(q.evaluationCriteria || []).join(' ')}`.toLowerCase()
    const keywords = Array.from(
      new Set(
        criteriaText
          .split(/[^a-z0-9_]+/)
          .filter((w) => w.length >= 4 && !['this', 'that', 'with', 'from', 'when', 'what', 'which', 'because'].includes(w)),
      ),
    ).slice(0, 10)

    const matched = keywords.filter((kw) => ansLower.includes(kw))
    const ratio = keywords.length > 0 ? Math.min(1, Number((matched.length / Math.min(keywords.length, 4)).toFixed(2))) : 0.4
    resultMap.set(q.questionId, {
      scoreRatio: ratio,
      isCorrect: ratio >= 0.65,
      feedback:
        ratio >= 0.65
          ? `Solid answer covering key concepts (${matched.slice(0, 3).join(', ')}). ${q.explanation}`
          : `Partially addressed the prompt. Key expected points: ${q.expectedAnswer}`,
      evaluatedBy: 'rubric',
    })
  }

  return resultMap
}

/**
 * Evaluates all questions in an assessment attempt and synthesizes the student's Skill Profile.
 */
export async function evaluateAssessmentAttempt({ assessment }) {
  const questions = assessment.questions || []
  const openEnded = []

  for (const q of questions) {
    const hasOptions = Array.isArray(q.options) && q.options.length >= 2 && q.correctOptionIndex !== null
    if (hasOptions) {
      if (q.studentAnswer === null || q.studentAnswer === undefined || q.studentAnswer === '') {
        q.isCorrect = false
        q.scoreRatio = 0
        q.earnedScore = 0
        q.evaluationFeedback = `No option selected. Correct answer: "${q.options[q.correctOptionIndex]}".`
        q.evaluatedBy = 'deterministic'
      } else {
        const picked = Number(q.studentAnswer)
        const correct = Number.isInteger(picked) && picked === q.correctOptionIndex
        q.isCorrect = correct
        q.scoreRatio = correct ? 1 : 0
        q.earnedScore = correct ? q.weight : 0
        q.evaluationFeedback = correct
          ? `Correct. ${q.explanation}`
          : `Incorrect (selected "${q.options[picked] || 'invalid'}"; correct was "${q.options[q.correctOptionIndex]}"). ${q.explanation}`
        q.evaluatedBy = 'deterministic'
      }
    } else {
      openEnded.push(q)
    }
  }

  const openEvals = await evaluateOpenEndedBatch({
    skillName: assessment.skillName,
    openQuestions: openEnded,
  })

  for (const q of openEnded) {
    const evalRes = openEvals.get(q.questionId) || {
      scoreRatio: 0,
      isCorrect: false,
      feedback: 'No answer submitted.',
      evaluatedBy: 'deterministic',
    }
    q.scoreRatio = evalRes.scoreRatio
    q.isCorrect = evalRes.isCorrect
    q.earnedScore = Number((evalRes.scoreRatio * q.weight).toFixed(2))
    q.evaluationFeedback = evalRes.feedback
    q.evaluatedBy = evalRes.evaluatedBy
  }

  // Calculate overall weighted score
  let totalWeight = 0
  let totalEarned = 0
  const conceptAgg = new Map()

  for (const q of questions) {
    const w = q.weight || 1
    totalWeight += w
    totalEarned += q.earnedScore || 0

    const entry = conceptAgg.get(q.concept) || { earned: 0, weight: 0, count: 0 }
    entry.earned += q.earnedScore || 0
    entry.weight += w
    entry.count += 1
    conceptAgg.set(q.concept, entry)
  }

  const overallScore = totalWeight > 0 ? Math.round((totalEarned / totalWeight) * 100) : 0
  let overallLevel = 'foundational'
  if (overallScore >= 80) overallLevel = 'advanced'
  else if (overallScore >= 60) overallLevel = 'proficient'
  else if (overallScore >= 40) overallLevel = 'developing'

  // Build concept-wise breakdown across the canonical concept catalog
  const allConcepts = getConceptCatalogForSkill(assessment.skillId, assessment.skillName)
  for (const c of conceptAgg.keys()) {
    if (!allConcepts.includes(c)) allConcepts.push(c)
  }

  const conceptResults = []
  const strongAreas = []
  const weakAreas = []
  const unassessedConcepts = []

  for (const concept of allConcepts) {
    const stats = conceptAgg.get(concept)
    if (!stats || stats.count === 0) {
      unassessedConcepts.push(concept)
      conceptResults.push({
        concept,
        status: 'not_assessed',
        scorePercent: null,
        assessedCount: 0,
        notes: 'Not covered in this diagnostic session.',
      })
      continue
    }

    const pct = Math.round((stats.earned / stats.weight) * 100)
    let status = 'moderate'
    if (pct >= 80) {
      status = 'strong'
      strongAreas.push(concept)
    } else if (pct >= 55) {
      status = 'moderate'
    } else if (pct >= 35) {
      status = 'needs_improvement'
      weakAreas.push(concept)
    } else {
      status = 'weak'
      weakAreas.push(concept)
    }

    conceptResults.push({
      concept,
      status,
      scorePercent: pct,
      assessedCount: stats.count,
      notes:
        status === 'strong'
          ? 'Demonstrated solid command in diagnostic questions.'
          : status === 'moderate'
            ? 'Partial understanding shown; targeted practice recommended.'
            : 'Priority gap identified; focus here before advancing.',
    })
  }

  const recommendedPriorities =
    weakAreas.length > 0
      ? weakAreas.map((c) => `Strengthen ${c} through guided examples and debugging drills`)
      : unassessedConcepts.length > 0
        ? [`Explore unassessed area: ${unassessedConcepts[0]}`]
        : [`Apply ${assessment.skillName} in real-world architecture and interview scenarios`]

  const suggestedNextSteps = [
    weakAreas.length > 0
      ? `Start your personalized roadmap with ${weakAreas[0]} (highest-priority gap).`
      : `Review your personalized ${assessment.skillName} roadmap and advance to applied projects.`,
    strongAreas.length > 0
      ? `Skip beginner repetition on ${strongAreas.slice(0, 2).join(' and ')} — marked as revision.`
      : `Build foundational confidence step by step with your AI Mentor.`,
  ]

  assessment.skillProfile = {
    overallLevel,
    overallScore,
    summary: `Assessed ${questions.length} questions on ${assessment.skillName} with an overall score of ${overallScore}% (${overallLevel}).${
      strongAreas.length > 0 ? ` Strong in: ${strongAreas.join(', ')}.` : ''
    }${weakAreas.length > 0 ? ` Focus needed in: ${weakAreas.join(', ')}.` : ''}`,
    conceptResults,
    strongAreas,
    weakAreas,
    unassessedConcepts,
    recommendedPriorities,
    suggestedNextSteps,
  }

  assessment.status = 'completed'
  assessment.completedAt = new Date()

  return assessment
}

const FAMILIARITY_LABELS = {
  beginner: 'Complete beginner (no prior hands-on fluency)',
  complete_beginner: 'Complete beginner (no prior hands-on fluency)',
  basics: 'Knows the basics / syntax',
  small_apps: 'Can build small applications independently',
  advanced: 'Comfortable with advanced concepts and architecture',
}

const PROJECT_EXPERIENCE_LABELS = {
  none: 'No projects yet',
  practice: 'Small practice exercises or tutorials',
  college_personal: 'College or personal projects',
  production: 'Real-world or production-level projects',
}

const OBJECTIVE_LABELS = {
  from_scratch: 'Learn from scratch with strong foundations',
  fundamentals: 'Strengthen core fundamentals and fill gaps',
  strengthen_fundamentals: 'Strengthen core fundamentals and fill gaps',
  build_projects: 'Build real-world projects end-to-end',
  interview_prep: 'Prepare for technical interviews',
  master_advanced: 'Master advanced patterns, internals, and performance',
}

const DAILY_TIME_LABELS = {
  '30m': '30 minutes daily',
  '1h': '1 hour daily',
  '2h': '2 hours daily',
  '2h_plus': 'More than 2 hours daily',
}

const DIRECTION_LABELS = {
  concepts_first: 'Understand core concepts deeply before coding',
  examples_first: 'Learn through practical examples and annotated code',
  project_driven: 'Build hands-on projects while learning',
  interview_focused: 'Focus on real-world trade-offs and interview readiness',
}

function resolveDailyMinutes(dailyTime) {
  if (dailyTime === '2h_plus') return 150
  if (dailyTime === '2h') return 120
  if (dailyTime === '1h') return 60
  return 30
}

/**
 * Uses Groq to interpret the student's 5 onboarding responses (no technical quiz)
 * along with role, selected skill, student profile, and peer selected skills,
 * then builds a deeply tailored, technology-specific learning roadmap.
 */
export async function interpretOnboardingAndBuildRoadmap({
  assessment,
  studentProfile = {},
  selectedSkills = [],
}) {
  const groq = getGroqInstance()
  if (!groq) {
    const err = new Error(
      'AI personalization service is unavailable because GROQ_API_KEY is not configured. Please try again once AI inference is configured.'
    )
    err.statusCode = 503
    throw err
  }

  const { roleId, roleTitle, skillId, skillName, selfAssessment = {} } = assessment
  const dailyMinutes = resolveDailyMinutes(selfAssessment.dailyTime)
  const canonicalConcepts = getConceptCatalogForSkill(skillId, skillName)

  const otherSkills = Array.isArray(selectedSkills)
    ? selectedSkills
        .map((s) => (typeof s === 'string' ? s : s?.name || s?.skillName))
        .filter((name) => name && name.toLowerCase() !== skillName.toLowerCase())
    : []

  const onboardingContext = {
    familiarity: FAMILIARITY_LABELS[selfAssessment.familiarity] || 'Not specified',
    projectExperience: PROJECT_EXPERIENCE_LABELS[selfAssessment.projectExperience] || 'Not specified',
    primaryObjective: OBJECTIVE_LABELS[selfAssessment.primaryObjective] || 'Not specified',
    dailyTime: DAILY_TIME_LABELS[selfAssessment.dailyTime] || `${dailyMinutes} minutes daily`,
    preferredDirection:
      DIRECTION_LABELS[selfAssessment.preferredDirection] || 'Balanced concept + hands-on examples',
  }

  const studentContextSummary = [
    studentProfile?.name ? `Student Name: ${studentProfile.name}` : null,
    studentProfile?.currentRole ? `Current Background: ${studentProfile.currentRole}` : null,
    studentProfile?.experienceLevel ? `Account Experience Level: ${studentProfile.experienceLevel}` : null,
    otherSkills.length > 0 ? `Other Selected Role Skills: ${otherSkills.join(', ')}` : null,
  ]
    .filter(Boolean)
    .join('\n')

  const systemPrompt = `You are CareerLaunch's Curriculum & Personalization Architect.
Interpret the student's self-reported onboarding responses (WITHOUT pretending a technical quiz was taken and WITHOUT inventing any score or tested proficiency) and design a personalized, technology-specific ${skillName} learning roadmap for their target ${roleTitle} career path.

STUDENT ONBOARDING PROFILE:
- Target Career Role: ${roleTitle}
- Selected Technology / Skill: ${skillName}
- Familiarity: ${onboardingContext.familiarity}
- Practical Project Experience: ${onboardingContext.projectExperience}
- Primary Learning Objective: ${onboardingContext.primaryObjective}
- Available Daily Time: ${onboardingContext.dailyTime} (~${dailyMinutes} mins/day)
- Preferred Learning Direction: ${onboardingContext.preferredDirection}
${studentContextSummary ? `\nADDITIONAL STUDENT CONTEXT:\n${studentContextSummary}` : ''}

REFERENCE CONCEPT AREAS FOR ${skillName.toUpperCase()}:
${canonicalConcepts.join(', ')}

PERSONALIZATION RULES (CRITICAL):
1. Respect self-reported reality honestly: never invent diagnostic scores or claim tested mastery.
2. Beginner / Complete beginner + No projects yet -> start cleanly from foundational mental models, gradually build through core usage, hands-on mini-projects, and finish with practical interview preparation. Keep pacing approachable for ~${dailyMinutes} mins/day.
3. Intermediate (basics / small_apps) -> compress pure Day-1 syntax into brief alignment or skip beginner repetition completely; emphasize real architecture, debugging patterns, integrated projects, and interview trade-offs.
4. Advanced / production experience / master_advanced / interview_prep -> SKIP beginner fundamentals completely; focus on internals, performance optimization, scaling patterns, architectural trade-offs, and senior-level interview prep.
5. Make every stage, topic, learning objective, practical milestone, and recommended project strictly focused on ${skillName} itself and aligned with ${roleTitle}. Do NOT drift Stage 1 into teaching separate prerequisite tracks (e.g., if generating a React roadmap, start directly with React mental models, Components & JSX — not generic HTML/CSS lessons).
6. Order stages logically from where the student actually is right now toward their objective. Provide 4 to 6 stages, each with 2 to 4 concrete topics.

Return STRICT valid JSON with this schema:
{
  "interpretedProfile": {
    "inferredLevel": "beginner" | "developing" | "intermediate" | "advanced",
    "learningPace": "focused_daily" | "steady" | "accelerated",
    "focusRecommendation": "Concise 1-sentence recommendation for how the AI Mentor should teach them",
    "summary": "2-sentence natural summary interpreting their background, goals, and starting point without inventing scores"
  },
  "roadmap": {
    "title": "${skillName} Personalized Learning Roadmap",
    "summary": "2-sentence roadmap overview explicitly referencing their self-reported starting point and target role",
    "targetExperienceLevel": "beginner" | "developing" | "intermediate" | "advanced",
    "estimatedTotalHours": 24,
    "personalizationNotes": [
      "How the starting stage was calibrated to their familiarity & project experience",
      "How daily study time (~${dailyMinutes}m) and preferred direction shaped the plan"
    ],
    "recommendedProjects": [
      "Concrete ${skillName} project idea #1 calibrated to their level",
      "Concrete ${skillName} project idea #2 calibrated to their goal"
    ],
    "stages": [
      {
        "stageId": "stage-1",
        "stageNumber": 1,
        "title": "Stage Title",
        "difficulty": "beginner" | "intermediate" | "advanced",
        "priority": "priority" | "core" | "revision" | "optional",
        "rationale": "Why this stage belongs here based on their 5 onboarding answers",
        "learningObjectives": ["Objective 1", "Objective 2"],
        "practicalMilestone": "Concrete hands-on milestone to finish this stage",
        "topics": [
          {
            "topicId": "topic-1-1",
            "title": "Specific Topic Title",
            "concept": "Core Concept Name",
            "description": "1-2 sentence practical explanation of what the student will learn here",
            "estimatedMinutes": 35,
            "priority": "high" | "medium" | "revision" | "optional"
          }
        ]
      }
    ]
  }
}`

  let completion
  try {
    completion = await groq.chatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Interpret this student's onboarding preferences and build their personalized ${skillName} roadmap for ${roleTitle}.`,
        },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0.25,
      maxTokens: 3200,
    })
  } catch (err) {
    const wrapped = new Error(
      `AI personalization failed while generating your ${skillName} roadmap (${err?.message || 'provider error'}). Please retry.`
    )
    wrapped.statusCode = 503
    throw wrapped
  }

  const raw = completion?.content
  const rawRoadmap = raw?.roadmap || raw
  if (!Array.isArray(rawRoadmap?.stages) || rawRoadmap.stages.length === 0) {
    const err = new Error(
      `AI personalization returned an incomplete ${skillName} roadmap structure. Please try generating again.`
    )
    err.statusCode = 503
    throw err
  }

  const rawInterp = raw?.interpretedProfile || {}
  const inferredLevel = ['beginner', 'developing', 'intermediate', 'advanced'].includes(rawInterp.inferredLevel)
    ? rawInterp.inferredLevel
    : selfAssessment.familiarity === 'advanced'
      ? 'advanced'
      : selfAssessment.familiarity === 'small_apps'
        ? 'intermediate'
        : selfAssessment.familiarity === 'basics'
          ? 'developing'
          : 'beginner'

  const interpretedProfile = {
    inferredLevel,
    learningPace: ['focused_daily', 'steady', 'accelerated'].includes(rawInterp.learningPace)
      ? rawInterp.learningPace
      : dailyMinutes >= 120
        ? 'accelerated'
        : dailyMinutes >= 60
          ? 'steady'
          : 'focused_daily',
    focusRecommendation:
      String(rawInterp.focusRecommendation || '').trim() ||
      `Teach ${skillName} at a ${inferredLevel} level tailored to ${onboardingContext.preferredDirection.toLowerCase()}.`,
    summary:
      String(rawInterp.summary || '').trim() ||
      `Self-reported ${inferredLevel} profile in ${skillName} with ~${dailyMinutes} minutes/day focusing on ${onboardingContext.primaryObjective.toLowerCase()}.`,
  }

  const stages = rawRoadmap.stages.map((st, sIdx) => ({
    stageId: String(st.stageId || `stage-${sIdx + 1}`),
    stageNumber: Number(st.stageNumber) || sIdx + 1,
    title: String(st.title || `Stage ${sIdx + 1}`),
    difficulty: ['beginner', 'intermediate', 'advanced'].includes(st.difficulty)
      ? st.difficulty
      : inferredLevel === 'advanced'
        ? 'advanced'
        : inferredLevel === 'intermediate'
          ? 'intermediate'
          : 'beginner',
    priority: ['priority', 'core', 'revision', 'optional'].includes(st.priority) ? st.priority : 'core',
    rationale: String(st.rationale || ''),
    learningObjectives: Array.isArray(st.learningObjectives)
      ? st.learningObjectives.map((item) => String(item)).filter(Boolean)
      : [],
    practicalMilestone: String(st.practicalMilestone || ''),
    topics: Array.isArray(st.topics)
      ? st.topics.map((t, tIdx) => ({
          topicId: String(t.topicId || `topic-${sIdx + 1}-${tIdx + 1}`),
          title: String(t.title || `${skillName} Topic ${tIdx + 1}`),
          concept: String(t.concept || ''),
          description: String(t.description || ''),
          estimatedMinutes: Math.max(15, Math.min(180, Number(t.estimatedMinutes) || Math.min(45, dailyMinutes))),
          priority: ['high', 'medium', 'revision', 'optional'].includes(t.priority) ? t.priority : 'medium',
          status: 'not_started',
        }))
      : [],
  })).filter((st) => st.topics.length > 0)

  if (stages.length === 0) {
    const err = new Error(`AI personalization returned no roadmap topics for ${skillName}. Please retry.`)
    err.statusCode = 503
    throw err
  }

  const totalTopicMinutes = stages.reduce(
    (sum, st) => sum + st.topics.reduce((inner, t) => inner + (t.estimatedMinutes || 30), 0),
    0
  )
  const computedHours = Math.max(2, Math.round(totalTopicMinutes / 60))

  const currentStageId = stages[0].stageId
  const recommendedTopicId = stages[0].topics[0].topicId

  return {
    interpretedProfile,
    roadmapData: {
      roleId,
      roleTitle,
      skillId,
      skillName,
      assessmentId: assessment._id,
      basedOnSelfReport: true,
      targetExperienceLevel: ['beginner', 'developing', 'intermediate', 'advanced'].includes(
        rawRoadmap.targetExperienceLevel
      )
        ? rawRoadmap.targetExperienceLevel
        : inferredLevel,
      estimatedTotalHours: Number(rawRoadmap.estimatedTotalHours) || computedHours,
      title: String(rawRoadmap.title || `${skillName} Personalized Learning Roadmap`),
      summary:
        String(rawRoadmap.summary || '').trim() ||
        `Personalized ${skillName} roadmap for ${roleTitle} built from your onboarding profile (${onboardingContext.dailyTime}).`,
      personalizationNotes: Array.isArray(rawRoadmap.personalizationNotes)
        ? rawRoadmap.personalizationNotes.map((n) => String(n)).filter(Boolean)
        : [],
      recommendedProjects: Array.isArray(rawRoadmap.recommendedProjects)
        ? rawRoadmap.recommendedProjects
            .map((p) =>
              typeof p === 'string'
                ? p
                : p && typeof p === 'object'
                  ? [p.title, p.description].filter(Boolean).join(': ')
                  : ''
            )
            .filter(Boolean)
        : [],
      stages,
      currentStageId,
      recommendedTopicId,
      lastVisitedTopicId: null,
      progressPercent: 0,
      generationSource: 'groq_onboarding',
    },
  }
}

/**
 * Generates an assessment-driven personalized learning roadmap.
 * Prioritizes weak/needs-improvement concepts and marks strong concepts as revision/optional.
 */
export async function generatePersonalizedRoadmap({ assessment, studentProfile, selectedSkills }) {
  if (!assessment?.skillProfile?.overallScore && assessment?.skillProfile?.overallScore !== 0) {
    const { roadmapData } = await interpretOnboardingAndBuildRoadmap({
      assessment,
      studentProfile,
      selectedSkills,
    })
    return roadmapData
  }

  const { roleId, roleTitle, skillId, skillName, skillProfile, selfAssessment = {} } = assessment
  const strongAreas = skillProfile?.strongAreas || []
  const weakAreas = skillProfile?.weakAreas || []
  const unassessedConcepts = skillProfile?.unassessedConcepts || []
  const moderateAreas = (skillProfile?.conceptResults || [])
    .filter((c) => c.status === 'moderate')
    .map((c) => c.concept)

  const dailyMinutes = resolveDailyMinutes(selfAssessment.dailyTime)

  const groq = getGroqInstance()
  let stages = null
  let title = `${skillName} Personalized Learning Roadmap`
  let summary = ''
  let personalizationNotes = []
  let generationSource = 'adaptive_blueprint'

  if (groq) {
    try {
      const systemPrompt = `You are CareerLaunch's Curriculum Architect.
Generate a personalized ${skillName} learning roadmap for a ${roleTitle} student based STRICTLY on their diagnostic assessment results.

ASSESSMENT PROFILE:
- Overall level: ${skillProfile?.overallLevel} (${skillProfile?.overallScore}%)
- Strong concepts (DO NOT repeat beginner lessons; put in "revision" or "optional" stage): ${strongAreas.join(', ') || 'None'}
- Moderate concepts: ${moderateAreas.join(', ') || 'None'}
- Weak / Needs Improvement concepts (PRIORITIZE FIRST as "priority" stages with "high" priority topics): ${weakAreas.join(', ') || 'None'}
- Unassessed concepts (include in "core" exploration stage): ${unassessedConcepts.join(', ') || 'None'}
- Student objective: ${selfAssessment.primaryObjective || 'interview_prep'}
- Daily study time: ~${dailyMinutes} minutes/day

Return valid JSON:
{
  "title": "${skillName} Personalized Learning Roadmap",
  "summary": "2-sentence overview tailored to their gaps and goals",
  "personalizationNotes": ["why stage 1 is prioritized...", "which strong concepts were moved to revision..."],
  "stages": [
    {
      "stageId": "stage-1",
      "stageNumber": 1,
      "title": "Stage title",
      "priority": "priority" | "core" | "revision" | "optional",
      "rationale": "Why this stage has this priority based on assessment",
      "topics": [
        {
          "topicId": "t-1-1",
          "title": "Topic title",
          "concept": "matching concept name",
          "description": "1-2 sentence practical learning goal",
          "estimatedMinutes": 35,
          "priority": "high" | "medium" | "revision" | "optional"
        }
      ]
    }
  ]
}
Include 4 to 5 well-structured stages with 2 to 4 concrete topics per stage.`

      const completion = await groq.chatCompletion({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Generate the personalized ${skillName} roadmap.` },
        ],
        responseFormat: { type: 'json_object' },
        temperature: 0.2,
        maxTokens: 2400,
      })

      const data = completion?.content
      if (Array.isArray(data?.stages) && data.stages.length >= 3) {
        title = String(data.title || title)
        summary = String(data.summary || '')
        personalizationNotes = Array.isArray(data.personalizationNotes)
          ? data.personalizationNotes.map((n) => String(n))
          : []
        stages = data.stages.map((st, sIdx) => ({
          stageId: String(st.stageId || `stage-${sIdx + 1}`),
          stageNumber: Number(st.stageNumber) || sIdx + 1,
          title: String(st.title || `Stage ${sIdx + 1}`),
          priority: ['priority', 'core', 'revision', 'optional'].includes(st.priority)
            ? st.priority
            : 'core',
          rationale: String(st.rationale || ''),
          topics: Array.isArray(st.topics)
            ? st.topics.map((t, tIdx) => ({
                topicId: String(t.topicId || `topic-${sIdx + 1}-${tIdx + 1}`),
                title: String(t.title || 'Core Topic'),
                concept: String(t.concept || ''),
                description: String(t.description || ''),
                estimatedMinutes: Math.max(15, Math.min(180, Number(t.estimatedMinutes) || 35)),
                priority: ['high', 'medium', 'revision', 'optional'].includes(t.priority)
                  ? t.priority
                  : 'medium',
                status: 'not_started',
              }))
            : [],
        }))
        generationSource = 'groq'
      }
    } catch (err) {
      console.warn('[SkillAssessmentService] Groq roadmap generation failed, using adaptive blueprint:', err.message)
    }
  }

  // Deterministic adaptive blueprint fallback if Groq was unavailable or failed validation
  if (!stages) {
    stages = []
    let stageCounter = 1

    if (weakAreas.length > 0) {
      stages.push({
        stageId: `stage-${stageCounter}`,
        stageNumber: stageCounter++,
        title: `Priority Focus: Close ${skillName} Gaps`,
        priority: 'priority',
        rationale: `Targeted first because your diagnostic flagged gaps in: ${weakAreas.join(', ')}.`,
        topics: weakAreas.map((concept, idx) => ({
          topicId: `topic-gap-${idx + 1}`,
          title: `Master ${concept}`,
          concept,
          description: `Deep-dive into mental models, edge cases, and debugging patterns for ${concept}.`,
          estimatedMinutes: Math.min(60, Math.max(25, dailyMinutes)),
          priority: 'high',
          status: 'not_started',
        })),
      })
    }

    const coreTargets = [...moderateAreas, ...unassessedConcepts]
    if (coreTargets.length > 0) {
      stages.push({
        stageId: `stage-${stageCounter}`,
        stageNumber: stageCounter++,
        title: `Core Mastery & Unassessed Topics`,
        priority: 'core',
        rationale: 'Covers concepts with moderate scores and areas not yet evaluated in the diagnostic.',
        topics: coreTargets.map((concept, idx) => ({
          topicId: `topic-core-${idx + 1}`,
          title: concept,
          concept,
          description: `Build practical fluency and interview readiness in ${concept}.`,
          estimatedMinutes: 35,
          priority: 'medium',
          status: 'not_started',
        })),
      })
    }

    stages.push({
      stageId: `stage-${stageCounter}`,
      stageNumber: stageCounter++,
      title: `Real-World Application & Interview Readiness`,
      priority: 'core',
      rationale: 'Apply concepts in integrated coding tasks and realistic interview scenarios.',
      topics: [
        {
          topicId: `topic-proj-1`,
          title: `Build a Focused ${skillName} Mini-Project`,
          concept: 'Applied Architecture',
          description: `Combine your target ${skillName} concepts into a clean, testable implementation.`,
          estimatedMinutes: 60,
          priority: 'medium',
          status: 'not_started',
        },
        {
          topicId: `topic-int-1`,
          title: `${skillName} Interview Trade-Offs & Mock Cross-Questioning`,
          concept: 'Interview Readiness',
          description: `Practice articulating architectural trade-offs and edge-case reasoning under interview probing.`,
          estimatedMinutes: 40,
          priority: 'high',
          status: 'not_started',
        },
      ],
    })

    if (strongAreas.length > 0) {
      stages.push({
        stageId: `stage-${stageCounter}`,
        stageNumber: stageCounter++,
        title: `Quick Revision (Already Strong)`,
        priority: 'revision',
        rationale: `Skipped from mandatory beginner lessons because you scored strong in: ${strongAreas.join(', ')}.`,
        topics: strongAreas.map((concept, idx) => ({
          topicId: `topic-rev-${idx + 1}`,
          title: `${concept} Quick Refresher`,
          concept,
          description: `Optional rapid interview checklist for ${concept}.`,
          estimatedMinutes: 15,
          priority: 'revision',
          status: 'not_started',
        })),
      })
    }

    summary = `Personalized ${skillName} roadmap calibrated to your ${skillProfile?.overallLevel || 'current'} level (${dailyMinutes} mins/day).`
    personalizationNotes = [
      weakAreas.length > 0
        ? `Prioritized ${weakAreas.join(', ')} at the top of your plan.`
        : `Focused on advancing into applied ${skillName} architecture and interviews.`,
      strongAreas.length > 0
        ? `Moved ${strongAreas.join(', ')} to optional quick revision so you do not repeat basics.`
        : `Includes structured foundational reinforcement before projects.`,
    ]
  }

  // Pick first high-priority uncompleted topic as recommendedTopicId
  let recommendedTopicId = null
  let currentStageId = stages[0]?.stageId || null
  for (const st of stages) {
    const highTopic = st.topics.find((t) => t.priority === 'high' && t.status !== 'completed')
    if (highTopic) {
      recommendedTopicId = highTopic.topicId
      currentStageId = st.stageId
      break
    }
  }
  if (!recommendedTopicId && stages[0]?.topics?.[0]) {
    recommendedTopicId = stages[0].topics[0].topicId
  }

  return {
    roleId,
    roleTitle,
    skillId,
    skillName,
    assessmentId: assessment._id,
    title,
    summary,
    personalizationNotes,
    stages,
    currentStageId,
    recommendedTopicId,
    progressPercent: 0,
    generationSource,
  }
}
