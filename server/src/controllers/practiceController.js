import mongoose from 'mongoose'
import { PracticeSession } from '../models/PracticeSession.js'
import { LearningJourney } from '../models/LearningJourney.js'
import { PersonalizedRoadmap } from '../models/PersonalizedRoadmap.js'
import { resolveSkillIdentity } from '../services/journey/learningJourneyService.js'
import { buildAdaptiveKnowledgeProfile } from '../services/profile/studentKnowledgeProfileService.js'
import {
  evaluatePracticeSessionAttempt,
  generateAdaptivePracticeSet,
  serializePracticeSession,
} from '../services/practice/practiceService.js'

const VALID_ROLE_IDS = [
  'frontend-developer',
  'backend-developer',
  'full-stack-developer',
  'software-engineer',
  'data-analyst',
  'data-scientist',
  'devops-engineer',
  'mobile-app-developer',
]

async function loadOwnedPracticeSession(req, res) {
  const firebaseUid = req.user?.uid
  if (!firebaseUid) {
    res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    return null
  }
  const { practiceSessionId } = req.params
  if (!mongoose.isValidObjectId(practiceSessionId)) {
    res.status(404).json({ error: 'Practice session not found.' })
    return null
  }
  const session = await PracticeSession.findOne({ _id: practiceSessionId, firebaseUid })
  if (!session) {
    res.status(404).json({ error: 'Practice session not found or access denied.' })
    return null
  }
  return { session, firebaseUid }
}

/**
 * GET /api/practice/profile
 * Returns adaptive difficulty recommendation & student knowledge context for practice setup.
 */
export async function getPracticeAdaptiveContext(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }
    const {
      roleId = 'frontend-developer',
      skillId = 'react',
      skillName = '',
      topicTitle = null,
      difficulty = null,
    } = req.query

    const identity = resolveSkillIdentity(roleId, skillId, skillName || skillId)
    const profile = await buildAdaptiveKnowledgeProfile({
      firebaseUid,
      roleId: VALID_ROLE_IDS.includes(identity.roleId) ? identity.roleId : 'frontend-developer',
      skillId: identity.skillId,
      skillName: identity.skillName,
      topicTitle: topicTitle ? String(topicTitle) : null,
      requestedDifficulty: difficulty ? String(difficulty) : null,
    })

    return res.status(200).json({
      success: true,
      knowledgeProfile: profile,
    })
  } catch (error) {
    console.error('[PracticeController] getPracticeAdaptiveContext error:', error)
    return res.status(500).json({ error: 'Failed to load adaptive practice profile.' })
  }
}

/**
 * POST /api/practice/start
 * Starts an adaptive Quick Practice or Practical Challenge session.
 */
export async function startPracticeSession(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const {
      mode = 'quick_practice',
      roleId: rawRoleId = 'frontend-developer',
      skillId = 'react',
      skillName = '',
      topicId = null,
      topicTitle = null,
      roadmapId = null,
      journeyId = null,
      learningSessionId = null,
      difficulty = null,
      count = 5,
    } = req.body || {}

    if (!['quick_practice', 'practical_challenge'].includes(mode)) {
      return res.status(400).json({ error: `Unsupported practice mode '${mode}'.` })
    }

    const identity = resolveSkillIdentity(rawRoleId, skillId, skillName || skillId)
    if (!VALID_ROLE_IDS.includes(identity.roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${rawRoleId}'.` })
    }

    // Verify optional roadmap ownership
    let verifiedRoadmapId = null
    if (roadmapId && mongoose.isValidObjectId(roadmapId)) {
      const rm = await PersonalizedRoadmap.findOne({ _id: roadmapId, firebaseUid }).lean()
      if (rm) verifiedRoadmapId = rm._id
    }

    const knowledgeProfile = await buildAdaptiveKnowledgeProfile({
      firebaseUid,
      roleId: identity.roleId,
      skillId: identity.skillId,
      skillName: identity.skillName,
      topicTitle,
      requestedDifficulty: difficulty,
    })

    const selectedDifficulty = ['beginner', 'intermediate', 'advanced'].includes(difficulty)
      ? difficulty
      : knowledgeProfile.calibration.recommendedDifficulty

    const { questions, questionSource, isSimulated } = await generateAdaptivePracticeSet({
      firebaseUid,
      mode,
      knowledgeProfile,
      roleId: identity.roleId,
      roleTitle: identity.roleTitle,
      skillId: identity.skillId,
      skillName: identity.skillName,
      topicTitle: topicTitle ? String(topicTitle).trim() : null,
      learningSessionId:
        learningSessionId && mongoose.isValidObjectId(learningSessionId) ? learningSessionId : null,
      count,
    })

    const session = await PracticeSession.create({
      firebaseUid,
      mode,
      roleId: identity.roleId,
      roleTitle: identity.roleTitle,
      skillId: identity.skillId,
      skillName: identity.skillName,
      topicId: topicId || null,
      topicTitle: topicTitle ? String(topicTitle).trim() : null,
      journeyId: journeyId && mongoose.isValidObjectId(journeyId) ? journeyId : null,
      roadmapId: verifiedRoadmapId,
      learningSessionId:
        learningSessionId && mongoose.isValidObjectId(learningSessionId) ? learningSessionId : null,
      selectedDifficulty,
      adaptiveDifficulty: knowledgeProfile.calibration.recommendedDifficulty,
      difficultyAdjustmentReason: knowledgeProfile.calibration.reason,
      questionSource,
      isSimulated,
      status: 'in_progress',
      startedAt: new Date(),
      currentQuestionIndex: 0,
      questions,
    })

    return res.status(201).json({
      success: true,
      session: serializePracticeSession(session),
      adaptiveCalibration: knowledgeProfile.calibration,
    })
  } catch (error) {
    console.error('[PracticeController] startPracticeSession error:', error)
    const status = error.statusCode === 502 || error.statusCode === 503 ? 503 : 500
    return res.status(status).json({
      error: error.message || 'Failed to generate adaptive practice session.',
    })
  }
}

/**
 * PUT /api/practice/:practiceSessionId/answer
 * Autosaves student answer, code snippet, mark-for-review flag, or current question index.
 */
export async function savePracticeAnswer(req, res) {
  try {
    const owned = await loadOwnedPracticeSession(req, res)
    if (!owned) return
    const { session } = owned

    if (session.status === 'completed') {
      return res.status(400).json({ error: 'Practice session is already completed.' })
    }

    const { questionId, studentAnswer, studentCode, markedForReview, currentQuestionIndex } = req.body || {}
    if (typeof currentQuestionIndex === 'number' && currentQuestionIndex >= 0 && currentQuestionIndex < session.questions.length) {
      session.currentQuestionIndex = currentQuestionIndex
    }

    if (questionId) {
      const target = session.questions.find((q) => q.questionId === questionId)
      if (!target) {
        return res.status(404).json({ error: 'Question not found in this session.' })
      }
      if (studentAnswer !== undefined) {
        target.studentAnswer = studentAnswer
        target.answeredAt = new Date()
      }
      if (studentCode !== undefined) {
        target.studentCode = studentCode === null ? null : String(studentCode)
        target.answeredAt = new Date()
      }
      if (typeof markedForReview === 'boolean') {
        target.markedForReview = markedForReview
      }
    }

    await session.save()
    return res.status(200).json({
      success: true,
      session: serializePracticeSession(session),
    })
  } catch (error) {
    console.error('[PracticeController] savePracticeAnswer error:', error)
    return res.status(500).json({ error: 'Failed to save practice progress.' })
  }
}

/**
 * POST /api/practice/:practiceSessionId/submit
 * Idempotently evaluates the practice attempt and persists full structured results.
 */
export async function submitPracticeSession(req, res) {
  try {
    const owned = await loadOwnedPracticeSession(req, res)
    if (!owned) return
    const { session, firebaseUid } = owned

    if (session.status === 'completed') {
      return res.status(200).json({
        success: true,
        alreadySubmitted: true,
        session: serializePracticeSession(session),
      })
    }

    const { answers, codeAnswers, durationSeconds } = req.body || {}
    if (answers && typeof answers === 'object') {
      for (const q of session.questions) {
        if (Object.prototype.hasOwnProperty.call(answers, q.questionId)) {
          q.studentAnswer = answers[q.questionId]
          q.answeredAt = q.answeredAt || new Date()
        }
      }
    }
    if (codeAnswers && typeof codeAnswers === 'object') {
      for (const q of session.questions) {
        if (Object.prototype.hasOwnProperty.call(codeAnswers, q.questionId)) {
          q.studentCode = codeAnswers[q.questionId]
          q.answeredAt = q.answeredAt || new Date()
        }
      }
    }

    const computedDuration =
      typeof durationSeconds === 'number' && durationSeconds > 0
        ? Math.round(durationSeconds)
        : Math.max(10, Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000))
    session.durationSeconds = computedDuration

    await evaluatePracticeSessionAttempt({ session })
    await session.save()

    // Touch linked LearningJourney activity timestamp without auto-completing topics prematurely
    if (session.journeyId) {
      await LearningJourney.updateOne(
        { _id: session.journeyId, firebaseUid },
        { $set: { lastAccessedAt: new Date() } },
      ).catch(() => {})
    }

    return res.status(200).json({
      success: true,
      alreadySubmitted: false,
      session: serializePracticeSession(session),
    })
  } catch (error) {
    console.error('[PracticeController] submitPracticeSession error:', error)
    return res.status(500).json({ error: 'Failed to evaluate practice submission.' })
  }
}

/**
 * POST /api/practice/:practiceSessionId/retry-incorrect
 * Creates a targeted retry PracticeSession strictly containing previously missed items.
 */
export async function retryIncorrectPractice(req, res) {
  try {
    const owned = await loadOwnedPracticeSession(req, res)
    if (!owned) return
    const { session, firebaseUid } = owned

    if (session.status !== 'completed') {
      return res.status(400).json({ error: 'Complete this session before retrying missed questions.' })
    }

    const missed = (session.questions || []).filter((q) => !q.isCorrect)
    if (missed.length === 0) {
      return res.status(400).json({ error: 'All questions were answered correctly in this attempt.' })
    }

    const clonedQuestions = missed.map((q, idx) => ({
      questionId: `${q.questionId}-retry-${Date.now()}-${idx}`,
      topicAssociation: q.topicAssociation,
      concept: q.concept,
      difficulty: q.difficulty,
      questionType: q.questionType,
      prompt: q.prompt,
      codeSnippet: q.codeSnippet,
      starterCode: q.starterCode,
      codeLanguage: q.codeLanguage,
      options: q.options,
      correctOptionIndex: q.correctOptionIndex,
      correctOptionIndices: q.correctOptionIndices,
      expectedAnswer: q.expectedAnswer,
      explanation: q.explanation,
      evaluationCriteria: q.evaluationCriteria,
      testCases: q.testCases,
      studentAnswer: null,
      studentCode: null,
      answeredAt: null,
      markedForReview: false,
      isCorrect: null,
      scoreRatio: null,
      evaluationFeedback: '',
      missingPoints: [],
      evaluatedBy: null,
    }))

    const retrySession = await PracticeSession.create({
      firebaseUid,
      mode: session.mode,
      roleId: session.roleId,
      roleTitle: session.roleTitle,
      skillId: session.skillId,
      skillName: session.skillName,
      topicId: session.topicId,
      topicTitle: session.topicTitle,
      journeyId: session.journeyId,
      roadmapId: session.roadmapId,
      learningSessionId: session.learningSessionId,
      retryOfAttemptId: session._id,
      retryNumber: (session.retryNumber || 0) + 1,
      selectedDifficulty: session.selectedDifficulty,
      adaptiveDifficulty: session.adaptiveDifficulty,
      difficultyAdjustmentReason: 'Targeted retry of missed concepts from your previous attempt.',
      questionSource: 'retry_subset',
      isSimulated: session.isSimulated,
      status: 'in_progress',
      startedAt: new Date(),
      currentQuestionIndex: 0,
      questions: clonedQuestions,
    })

    return res.status(201).json({
      success: true,
      session: serializePracticeSession(retrySession),
    })
  } catch (error) {
    console.error('[PracticeController] retryIncorrectPractice error:', error)
    return res.status(500).json({ error: 'Failed to initialize targeted retry session.' })
  }
}

/**
 * GET /api/practice/history
 * Returns authenticated user's practice history.
 */
export async function listPracticeHistory(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }
    const { skillId, mode, limit = 30 } = req.query
    const query = { firebaseUid, status: { $ne: 'abandoned' } }
    if (skillId) query.skillId = String(skillId)
    if (mode && ['quick_practice', 'practical_challenge'].includes(mode)) {
      query.mode = mode
    }

    const list = await PracticeSession.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(50, Number(limit) || 30))
      .lean()

    return res.status(200).json({
      success: true,
      sessions: list.map((s) => ({
        practiceSessionId: s._id,
        mode: s.mode,
        roleId: s.roleId,
        roleTitle: s.roleTitle,
        skillId: s.skillId,
        skillName: s.skillName,
        topicTitle: s.topicTitle,
        status: s.status,
        selectedDifficulty: s.selectedDifficulty,
        adaptiveDifficulty: s.adaptiveDifficulty,
        retryNumber: s.retryNumber || 0,
        retryOfAttemptId: s.retryOfAttemptId || null,
        isSimulated: Boolean(s.isSimulated),
        questionCount: s.questions?.length || 0,
        durationSeconds: s.durationSeconds || 0,
        actualScore: s.results?.actualScore ?? null,
        correctCount: s.results?.correctCount ?? null,
        incorrectCount: s.results?.incorrectCount ?? null,
        summary: s.results?.summary || '',
        createdAt: s.createdAt,
        completedAt: s.completedAt,
      })),
    })
  } catch (error) {
    console.error('[PracticeController] listPracticeHistory error:', error)
    return res.status(500).json({ error: 'Failed to load practice history.' })
  }
}

/**
 * GET /api/practice/:practiceSessionId
 * Loads full owned practice session or report.
 */
export async function getPracticeSession(req, res) {
  try {
    const owned = await loadOwnedPracticeSession(req, res)
    if (!owned) return
    return res.status(200).json({
      success: true,
      session: serializePracticeSession(owned.session),
    })
  } catch (error) {
    console.error('[PracticeController] getPracticeSession error:', error)
    return res.status(500).json({ error: 'Failed to load practice session.' })
  }
}
