import { GroqProvider } from '../ai/groqProvider.js'
import {
  aggregateReportDimensions,
  computeOverallScoreFromTurns,
  getPerformanceBand,
  sanitizeEvaluation,
} from './interviewEvaluationRubric.js'
import {
  buildConversationAnalysisPrompt,
  buildGroundedQuestionPrompt,
  buildStandaloneInitialQuestionPrompt,
  buildAnswerEvaluationAndNextTurnPrompt,
  buildHintPrompt,
  buildFinalReportPrompt,
} from './interviewPromptTemplates.js'

/**
 * High-Level Service coordinating AI Interview Operations via Groq
 * Supports Contextual Cross-Questioning + Personalized Mock Interview Studio
 * (Skill Technical, Project Defence, HR, Mixed, and Topic-Specific — zero DSA rounds).
 */
export class InterviewAIService {
  constructor(provider = null) {
    this.provider = provider || (process.env.GROQ_API_KEY ? new GroqProvider() : null)
  }

  _hasLiveProvider() {
    return Boolean(this.provider || process.env.GROQ_API_KEY)
  }

  _getProvider() {
    if (!this.provider && process.env.GROQ_API_KEY) {
      this.provider = new GroqProvider()
    }
    return this.provider
  }

  async _callGroqJSON({ system, user, maxTokens = 3000, temperature = 0.2 }) {
    const provider = this._getProvider()
    if (!provider) {
      const err = new Error('GROQ_API_KEY is not configured for live AI interviews.')
      err.statusCode = 503
      err.code = 'GROQ_NOT_CONFIGURED'
      throw err
    }

    const messages = [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]

    try {
      const result = await provider.chatCompletion({
        messages,
        responseFormat: { type: 'json_object' },
        temperature,
        maxTokens,
      })

      let parsed = result.content
      if (typeof parsed === 'string') {
        parsed = JSON.parse(parsed)
      }
      return parsed
    } catch (err) {
      const wrapped = new Error(`AI interview provider unavailable: ${err.message}`)
      wrapped.statusCode = 503
      wrapped.code = 'AI_PROVIDER_UNAVAILABLE'
      throw wrapped
    }
  }

  /**
   * Phase 1: Deep conversation learning evidence analysis (Contextual Cross-Questioning)
   */
  async analyzeConversationEvidence({ sessionTitle, roleTitle, selectedSkills, messages }) {
    const { system, user } = buildConversationAnalysisPrompt({
      sessionTitle,
      roleTitle,
      selectedSkills,
      messages,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 3000, temperature: 0.1 })

    const hasSufficientContext = Boolean(data.hasSufficientContext !== false)
    const insufficientContextReason = data.insufficientContextReason || null

    return {
      isAnalyzed: true,
      hasSufficientContext,
      insufficientContextReason,
      topicsDiscussed: Array.isArray(data.topicsDiscussed) ? data.topicsDiscussed : [],
      conceptsExplainedByAI: Array.isArray(data.conceptsExplainedByAI)
        ? data.conceptsExplainedByAI.map((c) => ({
            concept: String(c.concept || ''),
            summary: String(c.summary || ''),
          }))
        : [],
      studentUnderstandingEvidence: {
        explainedCorrectly: Array.isArray(data.studentUnderstandingEvidence?.explainedCorrectly)
          ? data.studentUnderstandingEvidence.explainedCorrectly
          : [],
        appearedToUnderstand: Array.isArray(data.studentUnderstandingEvidence?.appearedToUnderstand)
          ? data.studentUnderstandingEvidence.appearedToUnderstand
          : [],
        questionsAsked: Array.isArray(data.studentUnderstandingEvidence?.questionsAsked)
          ? data.studentUnderstandingEvidence.questionsAsked
          : [],
        struggledOrNeededClarification: Array.isArray(data.studentUnderstandingEvidence?.struggledOrNeededClarification)
          ? data.studentUnderstandingEvidence.struggledOrNeededClarification
          : [],
        misconceptionsIdentified: Array.isArray(data.studentUnderstandingEvidence?.misconceptionsIdentified)
          ? data.studentUnderstandingEvidence.misconceptionsIdentified
          : [],
        explicitlyClaimedToKnow: Array.isArray(data.studentUnderstandingEvidence?.explicitlyClaimedToKnow)
          ? data.studentUnderstandingEvidence.explicitlyClaimedToKnow
          : [],
      },
      practicalEvidence: {
        codeDiscussedOrWritten: Array.isArray(data.practicalEvidence?.codeDiscussedOrWritten)
          ? data.practicalEvidence.codeDiscussedOrWritten
          : [],
        debuggingOrProblemSolving: Array.isArray(data.practicalEvidence?.debuggingOrProblemSolving)
          ? data.practicalEvidence.debuggingOrProblemSolving
          : [],
      },
      unverifiedKnowledge: Array.isArray(data.unverifiedKnowledge) ? data.unverifiedKnowledge : [],
      proposedInterviewFocus: Array.isArray(data.proposedInterviewFocus) ? data.proposedInterviewFocus : [],
      analysisSummary: typeof data.analysisSummary === 'string' ? data.analysisSummary : 'Conversation analyzed.',
    }
  }

  /**
   * Generates question demonstrably grounded in conversation evidence
   */
  async generateGroundedQuestion({ roleTitle, conversationAnalysis, sessionTitle, questionIndex = 1 }) {
    const { system, user } = buildGroundedQuestionPrompt({
      roleTitle,
      conversationAnalysis,
      sessionTitle,
      questionIndex,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 2000, temperature: 0.2 })
    const rawQ = data.question || {}

    return {
      questionId: `q-${Date.now()}-${questionIndex - 1}`,
      questionText:
        rawQ.questionText ||
        `Let's discuss what was covered in ${sessionTitle}. Can you explain its mechanics and how you would apply it?`,
      questionType: rawQ.questionType || 'conceptual',
      topicName: rawQ.topicName || conversationAnalysis?.topicsDiscussed?.[0] || sessionTitle,
      difficulty: rawQ.difficulty || 'intermediate',
      reasoningForQuestion: rawQ.reasoningForQuestion || 'Grounded inquiry based on conversation evidence.',
      conversationalIntro: rawQ.conversationalIntro || `Let's examine the concepts discussed in ${sessionTitle}.`,
      groundingEvidence: {
        sourceMessageSnippet: rawQ.groundingEvidence?.sourceMessageSnippet || 'Conversation transcript discussion',
        groundingType: rawQ.groundingEvidence?.groundingType || 'tested_understanding',
        relatedConcept: rawQ.groundingEvidence?.relatedConcept || rawQ.topicName || sessionTitle,
        intendedVerification: rawQ.groundingEvidence?.intendedVerification || 'Verify practical comprehension',
      },
    }
  }

  /**
   * Generates calibrated opening question for Personalized Mock Interview Studio
   */
  async generateStandaloneInitialQuestion({
    roleTitle,
    selectedSkills,
    targetTopics,
    interviewStyle,
    experienceLevel,
    interviewCategory = 'mixed',
    specificTopic = null,
    selectedProject = null,
    interviewObjective = null,
    knowledgeProfile = null,
    quickContextAnswers = null,
  }) {
    if (!this._hasLiveProvider()) {
      return buildOfflineMockInitialQuestion({
        roleTitle,
        selectedSkills,
        experienceLevel,
        interviewCategory,
        specificTopic,
        selectedProject,
      })
    }

    const { system, user } = buildStandaloneInitialQuestionPrompt({
      roleTitle,
      selectedSkills,
      targetTopics,
      interviewStyle,
      experienceLevel,
      interviewCategory,
      specificTopic,
      selectedProject,
      interviewObjective,
      knowledgeProfile,
      quickContextAnswers,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 2000 })
    const rawQ = data.initialQuestion || {}

    return {
      isSimulated: false,
      questionId: `q-${Date.now()}-0`,
      questionText:
        rawQ.questionText ||
        `Let's get started with ${specificTopic || selectedSkills[0]?.name || roleTitle}. Can you walk me through how you approach it in practice?`,
      questionType: rawQ.questionType || (interviewCategory === 'hr' ? 'behavioral' : 'conceptual'),
      topicName: rawQ.topicName || specificTopic || targetTopics?.[0] || selectedSkills[0]?.name || 'General',
      skillName: rawQ.skillName || selectedSkills[0]?.name || 'Core Engineering',
      difficulty:
        rawQ.difficulty ||
        (experienceLevel === 'beginner'
          ? 'beginner'
          : experienceLevel === 'advanced'
            ? 'advanced'
            : 'intermediate'),
      reasoningForQuestion: rawQ.reasoningForQuestion || 'Personalized opening calibration question.',
      conversationalIntro:
        rawQ.conversationalIntro ||
        `Welcome! Let's make this a focused, realistic practice session for ${roleTitle}.`,
    }
  }

  /**
   * Evaluates candidate response, produces natural conversational transition,
   * and adaptively determines difficulty + follow-up or next question.
   */
  async evaluateAnswerAndDetermineNextTurn({
    session,
    currentTurn,
    studentAnswer,
    studentCode,
  }) {
    const category = session.interviewCategory || 'mixed'
    const isMainQuestionTargetMet =
      (session.mainQuestionsCount || 0) >= (session.targetMainQuestions || 7)

    if (!this._hasLiveProvider()) {
      return buildOfflineMockTurnEvaluation({
        session,
        currentTurn,
        studentAnswer,
        isMainQuestionTargetMet,
      })
    }

    const { system, user } = buildAnswerEvaluationAndNextTurnPrompt({
      session,
      currentTurn,
      studentAnswer,
      studentCode,
      isMainQuestionTargetMet,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 2500 })

    const evaluation = sanitizeEvaluation(data.evaluation, category)
    const conversationalFeedback = sanitizeConversationalFeedback(data.conversationalFeedback)
    const decision = data.decision === 'CONCLUDE' ? 'CONCLUDE' : 'CONTINUE'

    let nextQuestion = null
    if (decision === 'CONTINUE' && data.nextQuestion) {
      const nq = data.nextQuestion
      const isFollowUp = Boolean(nq.isFollowUp)
      nextQuestion = {
        questionId: `q-${Date.now()}-${(session.turns?.length || 0) + 1}`,
        questionText: nq.questionText || 'Let us explore a practical scenario around that idea.',
        questionType: nq.questionType || (category === 'hr' ? 'behavioral' : 'conceptual'),
        isFollowUp,
        parentTurnIndex: isFollowUp ? currentTurn.turnIndex : null,
        topicName: nq.topicName || currentTurn.topicName,
        skillName: nq.skillName || currentTurn.skillName,
        difficulty: ['beginner', 'intermediate', 'advanced'].includes(nq.difficulty)
          ? nq.difficulty
          : currentTurn.difficulty,
        reasoningForQuestion: nq.reasoningForQuestion || 'Adaptive progression based on previous response.',
      }
    }

    return {
      isSimulated: false,
      evaluation,
      conversationalFeedback,
      decision,
      nextQuestion,
    }
  }

  async generateHint({ questionText, topicName, hintsPreviouslyGiven }) {
    if (!this._hasLiveProvider()) {
      return `[Simulated Hint Mode] Break down what happens step by step in ${topicName} and consider edge cases before writing your full answer.`
    }

    const { system, user } = buildHintPrompt({
      questionText,
      topicName,
      hintsPreviouslyGiven,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 800, temperature: 0.3 })
    return (
      data.hint ||
      'Think through the lifecycle order, edge cases, and concrete cause-and-effect in this scenario.'
    )
  }

  /**
   * Synthesizes comprehensive final performance report using strictly computed rubric scores
   * rather than invented numerical scores.
   */
  async generateFinalReport({ session }) {
    const category = session.interviewCategory || 'mixed'
    const computedDimensions = aggregateReportDimensions(session.turns, category)
    const computedScore = computeOverallScoreFromTurns(session.turns, category)
    const computedBand = getPerformanceBand(computedScore)

    const primarySkill = session.selectedSkills?.[0] || null
    const recommendedPracticeAction = {
      skillId: primarySkill?.skillId || null,
      skillName: primarySkill?.name || session.specificTopic || null,
      topicTitle: session.specificTopic || primarySkill?.name || session.roleTitle,
      mode: computedScore < 65 ? 'quick_practice' : 'practical_challenge',
      difficulty:
        computedScore >= 80
          ? 'advanced'
          : computedScore >= 55
            ? 'intermediate'
            : 'beginner',
    }

    if (!this._hasLiveProvider() || session.isSimulated) {
      return buildOfflineMockFinalReport({
        session,
        computedDimensions,
        computedScore,
        computedBand,
        recommendedPracticeAction,
      })
    }

    const { system, user } = buildFinalReportPrompt({ session })
    const data = await this._callGroqJSON({ system, user, maxTokens: 3500, temperature: 0.2 })
    const rawR = data.report || {}

    return {
      overallScore: computedScore,
      overallBand: computedBand,
      summary:
        rawR.summary ||
        `Practice session completed (${computedScore}% overall based on answered questions). Review the turn-by-turn breakdown and missed points below.`,
      dimensionScores: computedDimensions,
      practiceDisclaimer:
        'These scores reflect practice evidence from this session for self-improvement and are not official recruiter assessments.',
      recommendedPracticeAction,
      keyStrengths: Array.isArray(rawR.keyStrengths) ? rawR.keyStrengths : [],
      keyWeaknesses: Array.isArray(rawR.keyWeaknesses) ? rawR.keyWeaknesses : [],
      misconceptionsSummary: Array.isArray(rawR.misconceptionsSummary) ? rawR.misconceptionsSummary : [],
      conversationComparison: rawR.conversationComparison
        ? {
            conceptsDiscussedInChat: Array.isArray(rawR.conversationComparison.conceptsDiscussedInChat)
              ? rawR.conversationComparison.conceptsDiscussedInChat
              : [],
            conceptsDemonstratedInInterview: Array.isArray(rawR.conversationComparison.conceptsDemonstratedInInterview)
              ? rawR.conversationComparison.conceptsDemonstratedInInterview
              : [],
            conceptsRemainingUncertain: Array.isArray(rawR.conversationComparison.conceptsRemainingUncertain)
              ? rawR.conversationComparison.conceptsRemainingUncertain
              : [],
            misconceptionsIdentified: Array.isArray(rawR.conversationComparison.misconceptionsIdentified)
              ? rawR.conversationComparison.misconceptionsIdentified
              : [],
            practicalApplicationAbility: String(rawR.conversationComparison.practicalApplicationAbility || ''),
          }
        : undefined,
      recommendedTopics: Array.isArray(rawR.recommendedTopics)
        ? rawR.recommendedTopics.map((item) => ({
            topic: String(item.topic || 'Core Engineering'),
            reason: String(item.reason || 'Recommended for focused revision.'),
          }))
        : [],
      generatedAt: new Date(),
    }
  }
}

function sanitizeConversationalFeedback(raw) {
  const txt = typeof raw === 'string' ? raw.trim() : ''
  if (!txt || /your answer has been evaluated/i.test(txt)) {
    return "Got it — let's explore how that plays out in the next question."
  }
  return txt
}

function buildOfflineMockInitialQuestion({
  roleTitle,
  selectedSkills,
  experienceLevel,
  interviewCategory,
  specificTopic,
  selectedProject,
}) {
  const skill = selectedSkills?.[0]?.name || 'Web Engineering'
  let questionText
  let topicName = specificTopic || skill
  let questionType = 'conceptual'

  if (interviewCategory === 'project_defence') {
    const pTitle = selectedProject?.title || 'your recent project'
    topicName = pTitle
    questionType = 'project_architecture'
    questionText = `[Simulated Offline Mode] Walk me through how you designed "${pTitle}" using ${(selectedProject?.technologies || [skill]).join(', ')} — what core technical challenge did you run into and why did you choose that approach?`
  } else if (interviewCategory === 'hr') {
    topicName = 'Collaboration & Ownership'
    questionType = 'behavioral'
    questionText = `[Simulated Offline Mode] Tell me about a team project, hackathon, or coursework assignment you are proud of as a ${roleTitle} student — how did you handle a disagreement or unexpected blocker?`
  } else {
    questionText = `[Simulated Offline Mode] Focusing on ${specificTopic || skill} (${experienceLevel}), explain a common pitfall developers hit in production or daily work and how you diagnose it.`
  }

  return {
    isSimulated: true,
    questionId: `sim-q-${Date.now()}-0`,
    questionText,
    questionType,
    topicName,
    skillName: skill,
    difficulty: experienceLevel,
    reasoningForQuestion: 'Offline simulated prompt (GROQ_API_KEY absent).',
    conversationalIntro: `[Simulated Mock Mode — GROQ_API_KEY not configured] Let's practice for ${roleTitle}.`,
  }
}

function buildOfflineMockTurnEvaluation({ session, currentTurn, studentAnswer, isMainQuestionTargetMet }) {
  const category = session.interviewCategory || 'mixed'
  const words = String(studentAnswer || '').trim().split(/\s+/).filter(Boolean).length
  const verdict = words >= 20 ? 'correct' : words >= 8 ? 'partially_correct' : 'incorrect'
  const dimScore = words >= 20 ? 4 : words >= 8 ? 3 : 2

  const isHR = category === 'hr'
  const rawEval = {
    verdict,
    dimensions: {
      technicalAccuracy: isHR ? null : dimScore,
      conceptualUnderstanding: isHR ? null : dimScore,
      practicalApplication: isHR ? null : dimScore,
      problemSolving: dimScore,
      communication: Math.min(5, dimScore + 1),
      projectUnderstanding: category === 'project_defence' ? dimScore : null,
      behavioralQuality: isHR ? dimScore : null,
    },
    positiveEvidence: words >= 8 ? ['Provided a structured response addressing the prompt'] : [],
    improvementEvidence: words < 20 ? ['Add deeper concrete details, trade-offs, or examples'] : [],
    misconceptionsIdentified: [],
    evaluatorNotes: '[Simulated Offline Mode] Heuristic evaluation (configure GROQ_API_KEY for live Groq evaluation).',
  }

  const nextDiff =
    verdict === 'correct'
      ? currentTurn.difficulty === 'beginner'
        ? 'intermediate'
        : 'advanced'
      : verdict === 'incorrect'
        ? 'beginner'
        : currentTurn.difficulty

  const decision = isMainQuestionTargetMet || session.turns.length >= 4 ? 'CONCLUDE' : 'CONTINUE'

  return {
    isSimulated: true,
    evaluation: sanitizeEvaluation(rawEval, category),
    conversationalFeedback:
      verdict === 'incorrect'
        ? `[Simulated Mode] Let's break down the fundamentals of ${currentTurn.topicName} together in a quick follow-up.`
        : `[Simulated Mode] Thanks for walking through that — let's build on ${currentTurn.topicName} next.`,
    decision,
    nextQuestion:
      decision === 'CONTINUE'
        ? {
            questionId: `sim-q-${Date.now()}-${session.turns.length}`,
            questionText:
              verdict === 'incorrect'
                ? `[Simulated Follow-up] What is the core purpose of ${currentTurn.topicName} at its simplest level, and when would you reach for it?`
                : `[Simulated Next (${nextDiff})] How would you handle edge cases or trade-offs when applying ${currentTurn.topicName} in a larger app?`,
            questionType: isHR ? 'behavioral' : 'scenario',
            isFollowUp: verdict !== 'correct',
            parentTurnIndex: verdict !== 'correct' ? currentTurn.turnIndex : null,
            topicName: currentTurn.topicName,
            skillName: currentTurn.skillName,
            difficulty: nextDiff,
            reasoningForQuestion: 'Offline simulated adaptive turn.',
          }
        : null,
  }
}

function buildOfflineMockFinalReport({
  session,
  computedDimensions,
  computedScore,
  computedBand,
  recommendedPracticeAction,
}) {
  return {
    overallScore: computedScore,
    overallBand: computedBand,
    summary: `[Simulated Offline Mode] Completed ${session.turns.length} turn(s) at ${computedScore}% based on heuristic offline scoring. Configure GROQ_API_KEY in server/.env for live AI critique.`,
    dimensionScores: computedDimensions,
    practiceDisclaimer:
      'Simulated offline practice feedback — scores are for self-improvement only and not official recruiter assessments.',
    recommendedPracticeAction,
    keyStrengths: ['Completed structured practice turn(s) in CareerLaunch Studio'],
    keyWeaknesses: ['Run with live Groq API enabled for deeper technical nuance analysis'],
    misconceptionsSummary: [],
    recommendedTopics: [
      {
        topic: session.specificTopic || session.selectedSkills?.[0]?.name || 'Core Practice',
        reason: 'Continue reinforcing concepts with Quick Practice & Practical Challenges.',
      },
    ],
    generatedAt: new Date(),
  }
}

export const interviewAIService = new InterviewAIService()
