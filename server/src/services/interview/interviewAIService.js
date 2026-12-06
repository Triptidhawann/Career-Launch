import { GroqProvider } from '../ai/groqProvider.js'
import { sanitizeEvaluation, calculateTurnScore, getPerformanceBand } from './interviewEvaluationRubric.js'
import {
  buildConversationAnalysisPrompt,
  buildGroundedQuestionPrompt,
  buildStandaloneInitialQuestionPrompt,
  buildAnswerEvaluationAndNextTurnPrompt,
  buildHintPrompt,
  buildFinalReportPrompt,
} from './interviewPromptTemplates.js'

/**
 * High-Level Service coordinating AI Interview Operations via Groq openai/gpt-oss-120b
 */
export class InterviewAIService {
  constructor(provider = null) {
    this.provider = provider || new GroqProvider()
  }

  /**
   * Helper to safely call Groq with JSON formatting and fallback handling
   */
  async _callGroqJSON({ system, user, maxTokens = 3000, temperature = 0.2 }) {
    const messages = [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]

    const result = await this.provider.chatCompletion({
      messages,
      responseFormat: { type: 'json_object' },
      temperature,
      maxTokens,
    })

    let parsed = result.content
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed)
      } catch (err) {
        console.error('[InterviewAIService] Failed to parse raw JSON:', err, result.rawText)
        throw new Error('AI Interview Service returned an unparseable response structure.')
      }
    }

    return parsed
  }

  /**
   * Phase 1: Deep conversation learning evidence analysis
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
   * Phase 3: Generates question demonstrably grounded in conversation evidence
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
      questionText: rawQ.questionText || `Let's discuss what was covered in ${sessionTitle}. Can you explain its mechanics and how you would implement it?`,
      questionType: rawQ.questionType || 'conceptual',
      topicName: rawQ.topicName || conversationAnalysis?.topicsDiscussed?.[0] || sessionTitle,
      difficulty: rawQ.difficulty || 'intermediate',
      reasoningForQuestion: rawQ.reasoningForQuestion || 'Grounded inquiry based on conversation evidence.',
      conversationalIntro: rawQ.conversationalIntro || `Let's examine the concepts you discussed in ${sessionTitle}.`,
      groundingEvidence: {
        sourceMessageSnippet: rawQ.groundingEvidence?.sourceMessageSnippet || 'Conversation transcript discussion',
        groundingType: rawQ.groundingEvidence?.groundingType || 'tested_understanding',
        relatedConcept: rawQ.groundingEvidence?.relatedConcept || rawQ.topicName || sessionTitle,
        intendedVerification: rawQ.groundingEvidence?.intendedVerification || 'Verify practical comprehension of concept',
      },
    }
  }

  /**
   * Type B: Generates calibrated opening question for Standalone Interview Studio
   */
  async generateStandaloneInitialQuestion({
    roleTitle,
    selectedSkills,
    targetTopics,
    interviewStyle,
    experienceLevel,
  }) {
    const { system, user } = buildStandaloneInitialQuestionPrompt({
      roleTitle,
      selectedSkills,
      targetTopics,
      interviewStyle,
      experienceLevel,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 2000 })
    const rawQ = data.initialQuestion || {}

    return {
      questionId: `q-${Date.now()}-0`,
      questionText: rawQ.questionText || `Let's begin your ${roleTitle} interview. Explain a critical architectural challenge you have faced in ${selectedSkills[0]?.name || 'software engineering'}.`,
      questionType: rawQ.questionType || 'conceptual',
      topicName: rawQ.topicName || targetTopics?.[0] || selectedSkills[0]?.name || 'General',
      skillName: rawQ.skillName || selectedSkills[0]?.name || 'Core Engineering',
      difficulty: rawQ.difficulty || (experienceLevel === 'beginner' ? 'beginner' : experienceLevel === 'advanced' ? 'advanced' : 'intermediate'),
      reasoningForQuestion: rawQ.reasoningForQuestion || 'Opening calibration question.',
      conversationalIntro: rawQ.conversationalIntro || `Welcome! We'll explore your experience across ${selectedSkills.map((s) => s.name).join(', ')}. Let's begin.`,
    }
  }

  /**
   * Evaluates candidate response, produces conversational feedback, and determines next turn.
   */
  async evaluateAnswerAndDetermineNextTurn({
    session,
    currentTurn,
    studentAnswer,
    studentCode,
  }) {
    const isMainQuestionTargetMet =
      (session.mainQuestionsCount || 0) >= (session.targetMainQuestions || 7)

    const { system, user } = buildAnswerEvaluationAndNextTurnPrompt({
      session,
      currentTurn,
      studentAnswer,
      studentCode,
      isMainQuestionTargetMet,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 2500 })

    const evaluation = sanitizeEvaluation(data.evaluation)
    const conversationalFeedback =
      typeof data.conversationalFeedback === 'string' && data.conversationalFeedback.trim()
        ? data.conversationalFeedback.trim()
        : 'Thank you for explaining your approach.'

    const decision = data.decision === 'CONCLUDE' ? 'CONCLUDE' : 'CONTINUE'

    let nextQuestion = null
    if (decision === 'CONTINUE' && data.nextQuestion) {
      const nq = data.nextQuestion
      const isFollowUp = Boolean(nq.isFollowUp)
      nextQuestion = {
        questionId: `q-${Date.now()}-${(session.turns?.length || 0) + 1}`,
        questionText: nq.questionText || 'Let us explore another aspect of this topic.',
        questionType: nq.questionType || 'conceptual',
        isFollowUp,
        parentTurnIndex: isFollowUp ? currentTurn.turnIndex : null,
        topicName: nq.topicName || currentTurn.topicName,
        skillName: nq.skillName || currentTurn.skillName,
        difficulty: nq.difficulty || currentTurn.difficulty,
        reasoningForQuestion: nq.reasoningForQuestion || 'Adaptive progression based on previous response.',
      }
    }

    return {
      evaluation,
      conversationalFeedback,
      decision,
      nextQuestion,
    }
  }

  /**
   * Generates a non-revealing progressive hint
   */
  async generateHint({ questionText, topicName, hintsPreviouslyGiven }) {
    const { system, user } = buildHintPrompt({
      questionText,
      topicName,
      hintsPreviouslyGiven,
    })

    const data = await this._callGroqJSON({ system, user, maxTokens: 800, temperature: 0.3 })
    return (
      data.hint ||
      'Consider the order in which the runtime processes microtasks and timers, and how state changes queue between render cycles.'
    )
  }

  /**
   * Synthesizes comprehensive final performance report
   */
  async generateFinalReport({ session }) {
    const { system, user } = buildFinalReportPrompt({ session })

    const data = await this._callGroqJSON({ system, user, maxTokens: 3500, temperature: 0.2 })
    const rawR = data.report || {}

    const overallScore = Math.max(0, Math.min(100, Math.round(Number(rawR.overallScore) || 50)))
    const overallBand = rawR.overallBand || getPerformanceBand(overallScore)

    return {
      overallScore,
      overallBand,
      summary: rawR.summary || 'Interview concluded. Detailed analysis prepared below.',
      dimensionScores: {
        technicalAccuracy: Number(rawR.dimensionScores?.technicalAccuracy) || 3,
        conceptualUnderstanding: Number(rawR.dimensionScores?.conceptualUnderstanding) || 3,
        practicalApplication: Number(rawR.dimensionScores?.practicalApplication) || 3,
        problemSolving: Number(rawR.dimensionScores?.problemSolving) || 3,
        communication: Number(rawR.dimensionScores?.communication) || 3,
      },
      keyStrengths: Array.isArray(rawR.keyStrengths) ? rawR.keyStrengths : [],
      keyWeaknesses: Array.isArray(rawR.keyWeaknesses) ? rawR.keyWeaknesses : [],
      misconceptionsSummary: Array.isArray(rawR.misconceptionsSummary)
        ? rawR.misconceptionsSummary
        : [],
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
            reason: String(item.reason || 'Recommended for foundational review.'),
          }))
        : [],
      generatedAt: new Date(),
    }
  }
}

export const interviewAIService = new InterviewAIService()
