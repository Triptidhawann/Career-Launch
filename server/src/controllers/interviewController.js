import mongoose from 'mongoose'
import { InterviewSession } from '../models/InterviewSession.js'
import { LearningSession } from '../models/LearningSession.js'
import { LearningMessage } from '../models/LearningMessage.js'
import { StudentProfile } from '../models/StudentProfile.js'
import { interviewAIService } from '../services/interview/interviewAIService.js'
import { getSkillsByRoleId } from '../data/roleSkillTaxonomy.js'
import {
  buildAdaptiveKnowledgeProfile,
  recordKnowledgeEvidenceBatch,
} from '../services/profile/studentKnowledgeProfileService.js'

const VALID_CATEGORIES = [
  'skill_technical',
  'project_defence',
  'hr',
  'mixed',
  'topic_specific',
]

const FORBIDDEN_DSA_RE = /\b(dsa|data[_\s-]?structures[_\s-]?(?:and|&)?[_\s-]?algorithms|leetcode|competitive[_\s-]?programming)\b/i

const VALID_ROLE_IDS = [
  'frontend-developer',
  'backend-developer',
  'full-stack-developer',
  'fullstack-developer',
  'software-engineer',
  'data-analyst',
  'data-scientist',
  'devops-engineer',
  'mobile-app-developer',
]

const DURATION_TARGETS = {
  15: 4,
  30: 7,
  45: 10,
}

/**
 * POST /api/interview/contextual/start
 * Analyzes the source conversation for learning evidence and initializes the session.
 * Enters 'ready_to_start' state (or 'insufficient_context') for student review.
 */
export async function startContextualInterview(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { sourceConversationId, durationMinutes = 30, interviewStyle = 'mixed' } = req.body

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    if (!sourceConversationId || !mongoose.isValidObjectId(sourceConversationId)) {
      return res.status(400).json({ error: 'Valid sourceConversationId is required.' })
    }

    // Strict ownership verification: cannot read another student's conversation
    const learningSession = await LearningSession.findOne({
      _id: sourceConversationId,
      firebaseUid,
      status: { $ne: 'deleted' },
    })

    if (!learningSession) {
      return res.status(404).json({ error: 'Source learning conversation not found or access denied.' })
    }

    // Retrieve recent messages from this specific conversation only (context isolation)
    const recentMessages = await LearningMessage.find({
      sessionId: learningSession._id,
      firebaseUid,
    })
      .sort({ createdAt: -1 })
      .limit(20)

    if (recentMessages.length === 0) {
      return res.status(400).json({
        error: 'Cannot start contextual interview: source conversation has no messages yet. Chat first!',
      })
    }

    const messagesInOrder = recentMessages.reverse()

    // Phase 1: Deep conversation analysis using Groq 120B
    const analysis = await interviewAIService.analyzeConversationEvidence({
      sessionTitle: learningSession.title || 'Technical Fundamentals',
      roleTitle: learningSession.roleTitle || 'Software Engineer',
      selectedSkills: learningSession.selectedSkills || [],
      messages: messagesInOrder,
    })

    const duration = [15, 30, 45].includes(Number(durationMinutes)) ? Number(durationMinutes) : 30
    const targetMainQuestions = DURATION_TARGETS[duration] || 7

    const status = analysis.hasSufficientContext ? 'ready_to_start' : 'insufficient_context'

    const interviewSession = await InterviewSession.create({
      firebaseUid,
      interviewType: 'contextual',
      sourceConversationId: learningSession._id,
      sourceConversationTitle: learningSession.title,
      roleId: learningSession.roleId,
      roleTitle: learningSession.roleTitle,
      selectedSkills: learningSession.selectedSkills,
      targetTopics: analysis.topicsDiscussed || [],
      interviewStyle,
      durationMinutes: duration,
      targetMainQuestions,
      status,
      currentTurnIndex: 0,
      mainQuestionsCount: 0,
      followUpQuestionsCount: 0,
      conversationAnalysis: analysis,
      turns: [],
    })

    return res.status(201).json({
      success: true,
      interviewSessionId: interviewSession._id,
      session: sanitizeSessionForClient(interviewSession),
    })
  } catch (error) {
    console.error('[InterviewController] startContextualInterview error:', error)
    return res.status(500).json({
      error: 'Failed to start contextual interview.',
      details: error.message,
    })
  }
}

/**
 * POST /api/interview/sessions/:id/begin
 * Transitions session from 'ready_to_start' to 'in_progress', generating the first grounded question.
 */
export async function beginContextualInterview(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }

    if (session.status === 'in_progress') {
      return res.status(200).json({
        success: true,
        session: sanitizeSessionForClient(session),
      })
    }

    if (session.status !== 'ready_to_start') {
      return res.status(400).json({
        error: `Cannot begin interview in status '${session.status}'.`,
      })
    }

    // Phase 3: Generate grounded first question
    const initialQuestion = await interviewAIService.generateGroundedQuestion({
      roleTitle: session.roleTitle,
      conversationAnalysis: session.conversationAnalysis,
      sessionTitle: session.sourceConversationTitle || 'Learning Session',
      questionIndex: 1,
    })

    const firstTurn = {
      turnIndex: 0,
      questionId: initialQuestion.questionId,
      questionText: initialQuestion.questionText,
      questionType: initialQuestion.questionType,
      isFollowUp: false,
      topicName: initialQuestion.topicName,
      skillName: initialQuestion.skillName || session.selectedSkills?.[0]?.name,
      difficulty: initialQuestion.difficulty || 'intermediate',
      hintsGiven: [],
      reasoningForQuestion: initialQuestion.reasoningForQuestion,
      conversationalFeedback: initialQuestion.conversationalIntro,
      groundingEvidence: initialQuestion.groundingEvidence,
    }

    session.status = 'in_progress'
    session.startedAt = new Date()
    session.lastActivityAt = new Date()
    session.currentTurnIndex = 0
    session.mainQuestionsCount = 1
    session.followUpQuestionsCount = 0
    session.turns = [firstTurn]

    await session.save()

    return res.status(200).json({
      success: true,
      session: sanitizeSessionForClient(session),
    })
  } catch (error) {
    console.error('[InterviewController] beginContextualInterview error:', error)
    return res.status(500).json({
      error: 'Failed to begin contextual interview.',
      details: error.message,
    })
  }
}

/**
 * GET /api/interview/studio/context
 * Pre-populates Mock Interview Studio setup with StudentProfile, LearningJourneys,
 * completed lessons, recent Practice outcomes, saved Projects, and adaptive calibration.
 */
export async function getInterviewStudioContext(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const { roleId = null, skillId = null, skillName = null, topicTitle = null } = req.query
    const normalizedRole =
      roleId === 'fullstack-developer' ? 'full-stack-developer' : roleId

    const knowledgeProfile = await buildAdaptiveKnowledgeProfile({
      firebaseUid,
      roleId: normalizedRole,
      skillId,
      skillName,
      topicTitle,
    })

    return res.status(200).json({
      success: true,
      knowledgeProfile,
      savedProjects: knowledgeProfile.practicalExperience.projects,
      recommendedDifficulty: knowledgeProfile.calibration.recommendedDifficulty,
      weakConcepts: knowledgeProfile.demonstratedKnowledge.weakConcepts,
      missingContextPrompts: knowledgeProfile.missingContextPrompts,
    })
  } catch (error) {
    console.error('[InterviewController] getInterviewStudioContext error:', error)
    return res.status(500).json({ error: 'Failed to load interview knowledge profile.' })
  }
}

/**
 * POST /api/interview/studio/start
 * Starts a Personalized Mock Interview across 5 categories:
 * skill_technical | project_defence | hr | mixed | topic_specific.
 */
export async function startStandaloneInterview(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const {
      roleId: rawRoleId = 'frontend-developer',
      interviewCategory = 'mixed',
      selectedSkillIds = [],
      targetTopics = [],
      specificTopic = null,
      interviewObjective = null,
      selectedProjectId = null,
      selectedProject: inlineProject = null,
      quickContextAnswers = null,
      retryOfSessionId = null,
      interviewStyle = 'mixed',
      experienceLevel = null,
      durationMinutes = 30,
    } = req.body || {}

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    if (FORBIDDEN_DSA_RE.test(String(interviewCategory)) || FORBIDDEN_DSA_RE.test(String(interviewStyle))) {
      return res.status(400).json({
        error: 'DSA interview rounds are intentionally excluded from CareerLaunch Mock Interview Studio.',
      })
    }

    if (!VALID_CATEGORIES.includes(interviewCategory)) {
      return res.status(400).json({
        error: `Unsupported interviewCategory '${interviewCategory}'. Allowed: ${VALID_CATEGORIES.join(', ')}`,
      })
    }

    const roleId = rawRoleId === 'fullstack-developer' ? 'full-stack-developer' : rawRoleId
    if (!VALID_ROLE_IDS.includes(roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${rawRoleId}'.` })
    }

    const roleData = getSkillsByRoleId(roleId)
    const skillsById = new Map((roleData?.skills || []).map((s) => [s.id, s]))

    let resolvedSkills = []
    if (Array.isArray(selectedSkillIds) && selectedSkillIds.length > 0) {
      resolvedSkills = selectedSkillIds
        .map((id) => skillsById.get(id) || { id: String(id), name: String(id) })
        .filter(Boolean)
        .map((s) => ({ skillId: s.id, name: s.name }))
    }

    if (resolvedSkills.length === 0 && interviewCategory !== 'hr') {
      resolvedSkills = (roleData?.skills || []).slice(0, 2).map((s) => ({
        skillId: s.id,
        name: s.name,
      }))
    }

    const primarySkill = resolvedSkills[0] || null
    const knowledgeProfile = await buildAdaptiveKnowledgeProfile({
      firebaseUid,
      roleId,
      skillId: primarySkill?.skillId || null,
      skillName: primarySkill?.name || null,
      topicTitle: specificTopic || targetTopics?.[0] || null,
      requestedDifficulty: experienceLevel,
    })

    // Resolve saved project cleanly for Project Defence or Mixed rounds
    let resolvedProject = null
    if (interviewCategory === 'project_defence' || selectedProjectId || inlineProject?.title) {
      if (selectedProjectId) {
        const prof = await StudentProfile.findOne({ firebaseUid }).lean()
        const match = (prof?.projects || []).find(
          (p, idx) => String(p._id || `proj-${idx}`) === String(selectedProjectId),
        )
        if (match) {
          resolvedProject = {
            projectId: String(match._id || selectedProjectId),
            title: match.title,
            description: match.description || '',
            technologies: match.technologies || [],
            roleContribution: inlineProject?.roleContribution || '',
            challenges: inlineProject?.challenges || '',
          }
        }
      } else if (inlineProject?.title) {
        resolvedProject = {
          projectId: inlineProject.projectId || 'custom',
          title: String(inlineProject.title).trim(),
          description: String(inlineProject.description || '').trim(),
          technologies: Array.isArray(inlineProject.technologies) ? inlineProject.technologies : [],
          roleContribution: String(inlineProject.roleContribution || '').trim(),
          challenges: String(inlineProject.challenges || '').trim(),
        }
      } else if (knowledgeProfile.practicalExperience.projects.length > 0) {
        const firstProj = knowledgeProfile.practicalExperience.projects[0]
        resolvedProject = {
          projectId: firstProj.projectId,
          title: firstProj.title,
          description: firstProj.description,
          technologies: firstProj.technologies,
          roleContribution: '',
          challenges: '',
        }
      }

      if (interviewCategory === 'project_defence' && !resolvedProject?.title) {
        return res.status(400).json({
          error: 'Please select or add at least one project before starting a Project Defence interview.',
        })
      }
    }

    if (interviewCategory === 'topic_specific' && !specificTopic && !targetTopics?.[0] && !primarySkill?.name) {
      return res.status(400).json({
        error: 'Please choose a topic or technology for your Topic-Specific Interview.',
      })
    }

    const calibratedLevel = ['beginner', 'intermediate', 'advanced'].includes(experienceLevel)
      ? experienceLevel
      : knowledgeProfile.calibration.recommendedDifficulty

    const duration = [15, 30, 45].includes(Number(durationMinutes)) ? Number(durationMinutes) : 30
    const targetMainQuestions = DURATION_TARGETS[duration] || 7

    const initialQuestion = await interviewAIService.generateStandaloneInitialQuestion({
      roleTitle: roleData?.roleTitle || 'Software Engineer',
      selectedSkills: resolvedSkills,
      targetTopics: Array.isArray(targetTopics) ? targetTopics : [],
      interviewStyle,
      experienceLevel: calibratedLevel,
      interviewCategory,
      specificTopic: specificTopic ? String(specificTopic).trim() : null,
      selectedProject: resolvedProject,
      interviewObjective: interviewObjective ? String(interviewObjective).trim() : null,
      knowledgeProfile,
      quickContextAnswers,
    })

    const firstTurn = {
      turnIndex: 0,
      questionId: initialQuestion.questionId,
      questionText: initialQuestion.questionText,
      questionType: initialQuestion.questionType,
      isFollowUp: false,
      topicName: initialQuestion.topicName,
      skillName: initialQuestion.skillName || primarySkill?.name || null,
      difficulty: initialQuestion.difficulty || calibratedLevel,
      hintsGiven: [],
      reasoningForQuestion: initialQuestion.reasoningForQuestion,
      conversationalFeedback: initialQuestion.conversationalIntro,
    }

    const interviewSession = await InterviewSession.create({
      firebaseUid,
      interviewType: 'standalone_studio',
      interviewCategory,
      specificTopic: specificTopic ? String(specificTopic).trim() : null,
      interviewObjective: interviewObjective ? String(interviewObjective).trim() : null,
      selectedProject: resolvedProject,
      quickContextAnswers: quickContextAnswers || null,
      knowledgeProfileSnapshot: {
        inferredOnboardingLevel: knowledgeProfile.selfReportedKnowledge.inferredOnboardingLevel,
        completedLessonsCount: knowledgeProfile.roadmapExposure.completedLessonsCount,
        recentPracticeAverage: knowledgeProfile.demonstratedKnowledge.recentPracticeAverage,
        weakConcepts: knowledgeProfile.demonstratedKnowledge.weakConcepts,
        demonstratedStrengths: knowledgeProfile.demonstratedKnowledge.demonstratedStrengths,
        calibrationReason: knowledgeProfile.calibration.reason,
      },
      retryOfSessionId:
        retryOfSessionId && mongoose.isValidObjectId(retryOfSessionId) ? retryOfSessionId : null,
      isSimulated: Boolean(initialQuestion.isSimulated),
      roleId,
      roleTitle: roleData?.roleTitle || 'Software Engineer',
      selectedSkills: resolvedSkills,
      targetTopics: Array.isArray(targetTopics) ? targetTopics : [],
      interviewStyle,
      experienceLevel: calibratedLevel,
      durationMinutes: duration,
      targetMainQuestions,
      status: 'in_progress',
      startedAt: new Date(),
      lastActivityAt: new Date(),
      currentTurnIndex: 0,
      mainQuestionsCount: 1,
      followUpQuestionsCount: 0,
      turns: [firstTurn],
    })

    return res.status(201).json({
      success: true,
      interviewSessionId: interviewSession._id,
      session: sanitizeSessionForClient(interviewSession),
    })
  } catch (error) {
    console.error('[InterviewController] startStandaloneInterview error:', error)
    const status = error.statusCode === 503 ? 503 : 500
    return res.status(status).json({
      error: error.message || 'Failed to start personalized interview.',
      details: error.message,
    })
  }
}

/**
 * GET /api/interview/sessions
 * Lists student's interview sessions history
 */
export async function listInterviewSessions(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { roleId, limit = 20 } = req.query

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const query = { firebaseUid, status: { $ne: 'abandoned' } }
    if (roleId && VALID_ROLE_IDS.includes(roleId)) {
      query.roleId = roleId
    }

    const sessions = await InterviewSession.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit, 10) || 20, 50))
      .select('-turns.evaluation -extractedContext')
      .lean()

    return res.status(200).json({
      success: true,
      sessions: sessions.map((s) => ({
        sessionId: s._id,
        interviewType: s.interviewType,
        interviewCategory: s.interviewCategory || 'mixed',
        specificTopic: s.specificTopic || null,
        selectedProjectTitle: s.selectedProject?.title || null,
        isSimulated: Boolean(s.isSimulated),
        retryOfSessionId: s.retryOfSessionId || null,
        sourceConversationTitle: s.sourceConversationTitle,
        roleId: s.roleId,
        roleTitle: s.roleTitle,
        selectedSkills: s.selectedSkills,
        interviewStyle: s.interviewStyle,
        durationMinutes: s.durationMinutes,
        status: s.status,
        turnCount: s.turns?.length || 0,
        overallScore: s.finalReport?.overallScore ?? null,
        overallBand: s.finalReport?.overallBand || null,
        summary: s.finalReport?.summary || null,
        createdAt: s.createdAt,
        completedAt: s.completedAt,
      })),
    })
  } catch (error) {
    console.error('[InterviewController] listInterviewSessions error:', error)
    return res.status(500).json({ error: 'Failed to list interviews.', details: error.message })
  }
}

/**
 * GET /api/interview/sessions/:id
 * Loads full interview state (resumes active interview or inspects completed)
 */
export async function getInterviewSession(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found or access denied.' })
    }

    return res.status(200).json({
      success: true,
      session: sanitizeSessionForClient(session),
    })
  } catch (error) {
    console.error('[InterviewController] getInterviewSession error:', error)
    return res.status(500).json({ error: 'Failed to retrieve interview session.', details: error.message })
  }
}

/**
 * POST /api/interview/sessions/:id/answer
 * Submits an answer to the current question turn, executes evaluation, and advances to next turn.
 * Implements strict idempotency and duplicate answer prevention.
 */
export async function submitInterviewAnswer(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params
    const { studentAnswer = '', studentCode = '', timeSpentSeconds = 0, turnIndex } = req.body

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }

    if (session.status === 'completed') {
      return res.status(400).json({ error: 'Interview has already been completed.' })
    }

    const currentTurn = session.turns[session.currentTurnIndex]
    if (!currentTurn) {
      return res.status(400).json({ error: 'No active question found to answer.' })
    }

    // Idempotency: verify turnIndex match if client sent it
    if (typeof turnIndex === 'number' && turnIndex !== session.currentTurnIndex) {
      return res.status(409).json({
        error: `Turn index mismatch. Expected turn ${session.currentTurnIndex}, received ${turnIndex}.`,
        currentTurnIndex: session.currentTurnIndex,
      })
    }

    // Duplicate answer prevention: if this turn already has an answer, return existing
    if (currentTurn.answeredAt) {
      return res.status(200).json({
        success: true,
        alreadyProcessed: true,
        message: 'This question has already been answered.',
        session: sanitizeSessionForClient(session),
      })
    }

    // Resume from paused state seamlessly if student submits again
    if (session.status === 'paused') {
      session.status = 'in_progress'
    }

    const trimmedAnswer = studentAnswer.trim()
    const trimmedCode = studentCode.trim()

    if (!trimmedAnswer && !trimmedCode) {
      return res.status(400).json({ error: 'Please provide an answer explanation or code before submitting.' })
    }

    // Save last draft answer cleanly BEFORE calling AI so interrupted sessions never lose text
    currentTurn.studentAnswer = trimmedAnswer || null
    currentTurn.studentCode = trimmedCode || null
    currentTurn.timeSpentSeconds = Math.max(0, parseInt(timeSpentSeconds, 10) || 0)

    let evalResult
    try {
      evalResult = await interviewAIService.evaluateAnswerAndDetermineNextTurn({
        session,
        currentTurn,
        studentAnswer: trimmedAnswer,
        studentCode: trimmedCode,
      })
    } catch (aiErr) {
      session.status = 'paused'
      session.lastActivityAt = new Date()
      await session.save().catch(() => {})
      return res.status(aiErr.statusCode === 503 ? 503 : 500).json({
        error: aiErr.message || 'AI interviewer temporarily interrupted. Your session and answer draft were safely paused.',
        interruptedSaved: true,
        session: sanitizeSessionForClient(session),
      })
    }

    const { evaluation, conversationalFeedback, decision, nextQuestion } = evalResult

    currentTurn.answeredAt = new Date()
    currentTurn.evaluation = evaluation
    currentTurn.evaluationStatus = 'evaluated'
    currentTurn.conversationalFeedback = conversationalFeedback
    if (evalResult.isSimulated) {
      session.isSimulated = true
    }

    // Update main/follow-up question count
    if (currentTurn.isFollowUp) {
      session.followUpQuestionsCount = (session.followUpQuestionsCount || 0) + 1
    } else {
      session.mainQuestionsCount = (session.mainQuestionsCount || 0) + 1
    }

    session.lastActivityAt = new Date()

    // Handle Conclusion or Progression
    const shouldConclude =
      decision === 'CONCLUDE' ||
      !nextQuestion ||
      (session.mainQuestionsCount >= session.targetMainQuestions && !nextQuestion.isFollowUp)

    if (shouldConclude) {
      session.status = 'completed'
      session.completedAt = new Date()

      // Synthesize Final Performance Report
      const finalReport = await interviewAIService.generateFinalReport({ session })
      session.finalReport = {
        ...finalReport,
        mainQuestionsAnswered: session.mainQuestionsCount,
        followUpsAnswered: session.followUpQuestionsCount,
        questionsSkipped: session.turns.filter((t) => t.isSkipped).length,
        hintsUsedTotal: session.turns.reduce((acc, t) => acc + (t.hintsGiven?.length || 0), 0),
      }
      await recordInterviewEvidence(session)
    } else if (nextQuestion) {
      // Append next turn
      const nextTurnIndex = session.turns.length
      const newTurn = {
        turnIndex: nextTurnIndex,
        questionId: nextQuestion.questionId,
        questionText: nextQuestion.questionText,
        questionType: nextQuestion.questionType,
        isFollowUp: Boolean(nextQuestion.isFollowUp),
        parentTurnIndex: nextQuestion.parentTurnIndex,
        topicName: nextQuestion.topicName,
        skillName: nextQuestion.skillName,
        difficulty: nextQuestion.difficulty,
        reasoningForQuestion: nextQuestion.reasoningForQuestion,
        hintsGiven: [],
      }
      session.turns.push(newTurn)
      session.currentTurnIndex = nextTurnIndex
    }

    await session.save()

    return res.status(200).json({
      success: true,
      completed: session.status === 'completed',
      conversationalFeedback,
      session: sanitizeSessionForClient(session),
    })
  } catch (error) {
    console.error('[InterviewController] submitInterviewAnswer error:', error)
    return res.status(500).json({ error: 'Failed to evaluate answer.', details: error.message })
  }
}

/**
 * POST /api/interview/sessions/:id/hint
 * Requests a progressive, non-revealing hint for current question.
 */
export async function requestInterviewHint(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session || session.status === 'completed') {
      return res.status(404).json({ error: 'Active interview session not found.' })
    }

    const currentTurn = session.turns[session.currentTurnIndex]
    if (!currentTurn || currentTurn.answeredAt) {
      return res.status(400).json({ error: 'Current question has already been answered.' })
    }

    if ((currentTurn.hintsGiven?.length || 0) >= 2) {
      return res.status(400).json({ error: 'Maximum hints (2) reached for this question.' })
    }

    const hintText = await interviewAIService.generateHint({
      questionText: currentTurn.questionText,
      topicName: currentTurn.topicName,
      hintsPreviouslyGiven: currentTurn.hintsGiven.map((h) => h.hintText),
    })

    currentTurn.hintsGiven.push({
      hintText,
      givenAt: new Date(),
    })
    session.lastActivityAt = new Date()
    await session.save()

    return res.status(200).json({
      success: true,
      hint: hintText,
      hintsRemaining: 2 - currentTurn.hintsGiven.length,
    })
  } catch (error) {
    console.error('[InterviewController] requestInterviewHint error:', error)
    return res.status(500).json({ error: 'Failed to generate hint.', details: error.message })
  }
}

/**
 * POST /api/interview/sessions/:id/skip
 * Skips the active question and pivots gracefully to the next topic.
 */
export async function skipInterviewQuestion(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session || session.status === 'completed') {
      return res.status(404).json({ error: 'Active interview session not found.' })
    }

    const currentTurn = session.turns[session.currentTurnIndex]
    if (!currentTurn || currentTurn.answeredAt) {
      return res.status(400).json({ error: 'Current question has already been answered.' })
    }

    currentTurn.isSkipped = true
    currentTurn.answeredAt = new Date()
    currentTurn.evaluationStatus = 'skipped'
    currentTurn.conversationalFeedback = "No problem! Let's move on to the next topic."

    // Generate lateral next question
    const { decision, nextQuestion } = await interviewAIService.evaluateAnswerAndDetermineNextTurn({
      session,
      currentTurn,
      studentAnswer: '(Candidate skipped this question)',
      studentCode: '',
    })

    session.lastActivityAt = new Date()

    if (decision === 'CONCLUDE' || !nextQuestion) {
      session.status = 'completed'
      session.completedAt = new Date()
      const finalReport = await interviewAIService.generateFinalReport({ session })
      session.finalReport = finalReport
    } else {
      const nextTurnIndex = session.turns.length
      session.turns.push({
        turnIndex: nextTurnIndex,
        questionId: nextQuestion.questionId,
        questionText: nextQuestion.questionText,
        questionType: nextQuestion.questionType,
        isFollowUp: false, // always lateral reset on skip
        topicName: nextQuestion.topicName,
        skillName: nextQuestion.skillName,
        difficulty: nextQuestion.difficulty,
        reasoningForQuestion: 'Lateral pivot after skipped question.',
        hintsGiven: [],
      })
      session.currentTurnIndex = nextTurnIndex
    }

    await session.save()

    return res.status(200).json({
      success: true,
      completed: session.status === 'completed',
      session: sanitizeSessionForClient(session),
    })
  } catch (error) {
    console.error('[InterviewController] skipInterviewQuestion error:', error)
    return res.status(500).json({ error: 'Failed to skip question.', details: error.message })
  }
}

/**
 * POST /api/interview/sessions/:id/conclude
 * Gracefully concludes the interview early and generates final report.
 */
export async function concludeInterview(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }

    if (session.status !== 'completed') {
      session.status = 'completed'
      session.completedAt = new Date()
      session.lastActivityAt = new Date()

      const finalReport = await interviewAIService.generateFinalReport({ session })
      session.finalReport = {
        ...finalReport,
        mainQuestionsAnswered: session.mainQuestionsCount,
        followUpsAnswered: session.followUpQuestionsCount,
        questionsSkipped: session.turns.filter((t) => t.isSkipped).length,
        hintsUsedTotal: session.turns.reduce((acc, t) => acc + (t.hintsGiven?.length || 0), 0),
      }
      await session.save()
      await recordInterviewEvidence(session)
    }

    return res.status(200).json({
      success: true,
      report: session.finalReport,
      session: sanitizeSessionForClient(session),
    })
  } catch (error) {
    console.error('[InterviewController] concludeInterview error:', error)
    return res.status(500).json({ error: 'Failed to conclude interview.', details: error.message })
  }
}

/**
 * GET /api/interview/sessions/:id/report
 * Retrieves the comprehensive final report of a completed interview.
 */
export async function getInterviewReport(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }

    if (session.status !== 'completed' || !session.finalReport) {
      return res.status(400).json({ error: 'Interview has not been completed yet.' })
    }

    return res.status(200).json({
      success: true,
      report: session.finalReport,
      sessionSummary: {
        sessionId: session._id,
        roleTitle: session.roleTitle,
        interviewType: session.interviewType,
        interviewStyle: session.interviewStyle,
        durationMinutes: session.durationMinutes,
        startedAt: session.startedAt,
        completedAt: session.completedAt,
        totalTurns: session.turns.length,
      },
    })
  } catch (error) {
    console.error('[InterviewController] getInterviewReport error:', error)
    return res.status(500).json({ error: 'Failed to retrieve report.', details: error.message })
  }
}

/**
 * POST /api/interview/sessions/:id/pause
 * Explicitly pauses an active interview so the student can safely resume later without losing progress.
 */
export async function pauseInterviewSession(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }
    const session = await InterviewSession.findOne({ _id: id, firebaseUid })
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' })
    }
    if (session.status !== 'completed') {
      session.status = 'paused'
      session.lastActivityAt = new Date()
      await session.save()
    }
    return res.status(200).json({
      success: true,
      session: sanitizeSessionForClient(session),
    })
  } catch (error) {
    console.error('[InterviewController] pauseInterviewSession error:', error)
    return res.status(500).json({ error: 'Failed to pause interview session.' })
  }
}

/**
 * POST /api/interview/sessions/:id/retry
 * Creates a fresh personalized interview repeating the same configuration with retry lineage.
 */
export async function retryInterviewSession(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { id } = req.params
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }
    const prev = await InterviewSession.findOne({ _id: id, firebaseUid }).lean()
    if (!prev) {
      return res.status(404).json({ error: 'Previous interview session not found.' })
    }

    req.body = {
      roleId: prev.roleId,
      interviewCategory: prev.interviewCategory || 'mixed',
      selectedSkillIds: (prev.selectedSkills || []).map((s) => s.skillId),
      targetTopics: prev.targetTopics || [],
      specificTopic: prev.specificTopic || null,
      interviewObjective: prev.interviewObjective || null,
      selectedProject: prev.selectedProject?.title ? prev.selectedProject : null,
      quickContextAnswers: prev.quickContextAnswers || null,
      retryOfSessionId: prev._id,
      interviewStyle: prev.interviewStyle || 'mixed',
      experienceLevel: prev.experienceLevel || 'intermediate',
      durationMinutes: prev.durationMinutes || 30,
    }
    return startStandaloneInterview(req, res)
  } catch (error) {
    console.error('[InterviewController] retryInterviewSession error:', error)
    return res.status(500).json({ error: 'Failed to initialize interview retry.' })
  }
}

async function recordInterviewEvidence(session) {
  try {
    const items = (session.turns || [])
      .filter((t) => t.evaluationStatus === 'evaluated' && !t.isSkipped)
      .map((t) => {
        const v = t.evaluation?.verdict
        const outcome =
          v === 'correct'
            ? 'strong'
            : v === 'partially_correct'
              ? 'moderate'
              : v === 'incorrect'
                ? 'weak'
                : 'unverified_exposure'
        return {
          concept: t.topicName || t.skillName || 'General',
          outcome,
          scorePercent: t.evaluation?.scoreTotal ?? null,
          notes: t.evaluation?.evaluatorNotes || '',
        }
      })

    if (items.length === 0) return
    const primarySkill = session.selectedSkills?.[0]
    await recordKnowledgeEvidenceBatch({
      firebaseUid: session.firebaseUid,
      roleId: session.roleId,
      skillId: primarySkill?.skillId || session.specificTopic || 'general',
      skillName: primarySkill?.name || session.specificTopic || session.roleTitle,
      evidenceSource: 'interview',
      sourceId: session._id,
      items,
    })
  } catch (err) {
    console.warn('[InterviewController] Non-fatal knowledge evidence sync error:', err.message)
  }
}

/**
 * Client Sanitizer:
 * In accordance with Deferred Evaluation, numeric scores and internal evaluation grades
 * remain strictly hidden during an active interview until status === 'completed'.
 */
function sanitizeSessionForClient(session) {
  const isCompleted = session.status === 'completed'
  const doc = session.toObject ? session.toObject() : session

  return {
    sessionId: doc._id,
    interviewType: doc.interviewType,
    interviewCategory: doc.interviewCategory || 'mixed',
    specificTopic: doc.specificTopic || null,
    interviewObjective: doc.interviewObjective || null,
    selectedProject: doc.selectedProject || null,
    knowledgeProfileSnapshot: doc.knowledgeProfileSnapshot || null,
    retryOfSessionId: doc.retryOfSessionId || null,
    isSimulated: Boolean(doc.isSimulated),
    sourceConversationId: doc.sourceConversationId,
    sourceConversationTitle: doc.sourceConversationTitle,
    roleId: doc.roleId,
    roleTitle: doc.roleTitle,
    selectedSkills: doc.selectedSkills,
    targetTopics: doc.targetTopics,
    interviewStyle: doc.interviewStyle,
    experienceLevel: doc.experienceLevel,
    durationMinutes: doc.durationMinutes,
    targetMainQuestions: doc.targetMainQuestions,
    status: doc.status,
    currentTurnIndex: doc.currentTurnIndex,
    mainQuestionsCount: doc.mainQuestionsCount,
    followUpQuestionsCount: doc.followUpQuestionsCount,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    conversationAnalysis: doc.conversationAnalysis,
    turns: (doc.turns || []).map((t) => ({
      turnIndex: t.turnIndex,
      questionId: t.questionId,
      questionText: t.questionText,
      questionType: t.questionType,
      isFollowUp: t.isFollowUp,
      topicName: t.topicName,
      skillName: t.skillName,
      difficulty: t.difficulty,
      studentAnswer: t.studentAnswer,
      studentCode: t.studentCode,
      answeredAt: t.answeredAt,
      isSkipped: t.isSkipped,
      hintsCount: t.hintsGiven?.length || 0,
      hintsGiven: t.hintsGiven?.map((h) => h.hintText) || [],
      conversationalFeedback: t.conversationalFeedback,
      groundingEvidence: t.groundingEvidence,
      evaluation: isCompleted ? t.evaluation : undefined,
    })),
    finalReport: isCompleted ? doc.finalReport : undefined,
  }
}
