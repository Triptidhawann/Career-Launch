import mongoose from 'mongoose'
import { SkillAssessment } from '../models/SkillAssessment.js'
import { PersonalizedRoadmap } from '../models/PersonalizedRoadmap.js'
import { StudentSkillSelection } from '../models/StudentSkillSelection.js'
import { LearningSession } from '../models/LearningSession.js'
import { StudentProfile } from '../models/StudentProfile.js'
import { getSkillsByRoleId } from '../data/roleSkillTaxonomy.js'
import {
  evaluateAssessmentAttempt,
  generateDiagnosticQuestions,
  generatePersonalizedRoadmap,
  interpretOnboardingAndBuildRoadmap,
  sanitizeQuestionForClient,
} from '../services/assessment/skillAssessmentService.js'
import { syncJourneyWithRoadmap } from '../services/journey/learningJourneyService.js'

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

function slugifySkill(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'custom-skill'
}

function serializeAssessment(assessment) {
  const isCompleted = assessment.status === 'completed'
  const isOnboarded = assessment.status === 'onboarded'
  return {
    assessmentId: assessment._id,
    roleId: assessment.roleId,
    roleTitle: assessment.roleTitle,
    skillId: assessment.skillId,
    skillName: assessment.skillName,
    status: assessment.status,
    selfAssessment: assessment.selfAssessment || {},
    interpretedProfile: assessment.interpretedProfile || {},
    currentQuestionIndex: assessment.currentQuestionIndex || 0,
    questionSource: assessment.questionSource || null,
    questions: (assessment.questions || []).map((q) =>
      sanitizeQuestionForClient(q, isCompleted),
    ),
    skillProfile: isCompleted
      ? assessment.skillProfile
      : {
          overallLevel: isOnboarded
            ? assessment.interpretedProfile?.inferredLevel || 'unassessed'
            : 'unassessed',
          overallScore: null,
          summary: isOnboarded
            ? assessment.interpretedProfile?.summary ||
              'Personalized using your 5 onboarding responses (no technical exam).'
            : 'Onboarding not completed yet.',
          conceptResults: [],
          strongAreas: [],
          weakAreas: [],
          unassessedConcepts: [],
          recommendedPriorities: [],
          suggestedNextSteps: [],
        },
    completedAt: assessment.completedAt || null,
    postponedAt: assessment.postponedAt || null,
    updatedAt: assessment.updatedAt,
  }
}

async function loadOwnedAssessment(req, res) {
  const firebaseUid = req.user?.uid
  const { assessmentId } = req.params

  if (!firebaseUid) {
    res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    return null
  }
  if (!mongoose.isValidObjectId(assessmentId)) {
    res.status(404).json({ error: 'Skill assessment not found.' })
    return null
  }

  const assessment = await SkillAssessment.findById(assessmentId)
  if (!assessment) {
    res.status(404).json({ error: 'Skill assessment not found.' })
    return null
  }
  if (assessment.firebaseUid !== firebaseUid) {
    res.status(403).json({ error: 'Forbidden: You do not have access to this assessment.' })
    return null
  }

  return { assessment, firebaseUid }
}

async function loadOwnedRoadmap(req, res) {
  const firebaseUid = req.user?.uid
  const { roadmapId } = req.params

  if (!firebaseUid) {
    res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    return null
  }
  if (!mongoose.isValidObjectId(roadmapId)) {
    res.status(404).json({ error: 'Personalized roadmap not found.' })
    return null
  }

  const roadmap = await PersonalizedRoadmap.findById(roadmapId)
  if (!roadmap) {
    res.status(404).json({ error: 'Personalized roadmap not found.' })
    return null
  }
  if (roadmap.firebaseUid !== firebaseUid) {
    res.status(403).json({ error: 'Forbidden: You do not have access to this roadmap.' })
    return null
  }

  return { roadmap, firebaseUid }
}

/**
 * GET /api/assessment/overview/:roleId
 * Returns selected skills for the role together with each skill's assessment and roadmap status.
 */
export async function getRoleAssessmentOverview(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { roleId } = req.params

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }
    if (!VALID_ROLE_IDS.includes(roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${roleId}'.` })
    }

    const roleData = getSkillsByRoleId(roleId)
    const selection = await StudentSkillSelection.findOne({ firebaseUid, roleId }).lean()

    const skills = []
    if (selection?.selectedSkills?.length) {
      for (const s of selection.selectedSkills) {
        skills.push({ skillId: s.skillId, skillName: s.name, isCustom: false })
      }
    }
    if (selection?.customSkills?.length) {
      for (const c of selection.customSkills) {
        skills.push({ skillId: slugifySkill(c.name), skillName: c.name, isCustom: true })
      }
    }

    if (skills.length === 0 && roleData?.skills?.length) {
      for (const s of roleData.skills.slice(0, 4)) {
        skills.push({ skillId: s.id, skillName: s.name, isCustom: false })
      }
    }

    const [assessments, roadmaps] = await Promise.all([
      SkillAssessment.find({ firebaseUid, roleId }).sort({ updatedAt: -1 }).lean(),
      PersonalizedRoadmap.find({ firebaseUid, roleId }).sort({ updatedAt: -1 }).lean(),
    ])

    const latestAssessmentBySkill = new Map()
    for (const a of assessments) {
      if (!latestAssessmentBySkill.has(a.skillId)) {
        latestAssessmentBySkill.set(a.skillId, a)
      }
    }

    const latestRoadmapBySkill = new Map()
    for (const r of roadmaps) {
      if (!latestRoadmapBySkill.has(r.skillId)) {
        latestRoadmapBySkill.set(r.skillId, r)
      }
    }

    const skillOverview = skills.map((sk) => {
      const a = latestAssessmentBySkill.get(sk.skillId) || null
      const r = latestRoadmapBySkill.get(sk.skillId) || null

      return {
        skillId: sk.skillId,
        skillName: sk.skillName,
        isCustom: sk.isCustom,
        assessmentStatus: a ? a.status : 'not_started',
        assessmentId: a?._id || null,
        overallLevel:
          a?.status === 'completed'
            ? a.skillProfile?.overallLevel
            : a?.status === 'onboarded'
              ? a.interpretedProfile?.inferredLevel || 'unassessed'
              : 'unassessed',
        overallScore: a?.status === 'completed' ? a.skillProfile?.overallScore : null,
        interpretedProfile: a?.interpretedProfile || null,
        roadmapId: r?._id || null,
        roadmapProgress: r ? r.progressPercent : null,
      }
    })

    return res.status(200).json({
      success: true,
      roleId,
      roleTitle: roleData?.roleTitle || 'Frontend Developer',
      hasSavedSelection: Boolean(selection),
      skills: skillOverview,
    })
  } catch (error) {
    console.error('[AssessmentController] getRoleAssessmentOverview error:', error)
    return res.status(500).json({ error: 'Failed to load skill assessment overview.' })
  }
}

/**
 * POST /api/assessment/self-assessment
 * Saves Step 3 self-assessment answers (all optional) and prepares a SkillAssessment record.
 */
export async function saveSelfAssessment(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const {
      roleId = 'frontend-developer',
      skillId,
      skillName,
      familiarity = null,
      projectExperience = null,
      primaryObjective = null,
      dailyTime = null,
      preferredDirection = null,
      forceNew = false,
    } = req.body || {}

    if (!VALID_ROLE_IDS.includes(roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${roleId}'.` })
    }
    if (!skillName && !skillId) {
      return res.status(400).json({ error: 'skillId or skillName is required.' })
    }

    const roleData = getSkillsByRoleId(roleId)
    const matchedSkill = (roleData?.skills || []).find(
      (s) => s.id === skillId || s.name.toLowerCase() === String(skillName || '').toLowerCase(),
    )
    const resolvedSkillId = matchedSkill?.id || skillId || slugifySkill(skillName)
    const resolvedSkillName = matchedSkill?.name || String(skillName || skillId).trim()

    let assessment = null
    if (!forceNew) {
      assessment = await SkillAssessment.findOne({
        firebaseUid,
        roleId,
        skillId: resolvedSkillId,
        status: { $in: ['self_assessment', 'onboarded', 'diagnostic_in_progress', 'postponed'] },
      }).sort({ updatedAt: -1 })
    }

    const selfData = {
      familiarity: familiarity || null,
      projectExperience: projectExperience || null,
      primaryObjective: primaryObjective || null,
      dailyTime: dailyTime || null,
      preferredDirection: preferredDirection || null,
      completedAt: new Date(),
    }

    if (assessment) {
      assessment.selfAssessment = selfData
      assessment.status = 'onboarded'
      await assessment.save()
    } else {
      assessment = await SkillAssessment.create({
        firebaseUid,
        roleId,
        roleTitle: roleData?.roleTitle || 'Frontend Developer',
        skillId: resolvedSkillId,
        skillName: resolvedSkillName,
        status: 'onboarded',
        selfAssessment: selfData,
      })
    }

    return res.status(200).json({
      success: true,
      assessment: serializeAssessment(assessment),
    })
  } catch (error) {
    console.error('[AssessmentController] saveSelfAssessment error:', error)
    return res.status(500).json({ error: 'Failed to save self-assessment.' })
  }
}

/**
 * POST /api/assessment/:assessmentId/diagnostic/start
 * Generates 4-6 adaptive questions (or resumes existing active set).
 */
export async function startSkillDiagnostic(req, res) {
  try {
    const owned = await loadOwnedAssessment(req, res)
    if (!owned) return
    const { assessment } = owned

    if (assessment.status === 'completed') {
      return res.status(200).json({
        success: true,
        assessment: serializeAssessment(assessment),
      })
    }

    if (assessment.questions && assessment.questions.length >= 4) {
      if (assessment.status !== 'diagnostic_in_progress') {
        assessment.status = 'diagnostic_in_progress'
        await assessment.save()
      }
      return res.status(200).json({
        success: true,
        assessment: serializeAssessment(assessment),
      })
    }

    const { questions, questionSource } = await generateDiagnosticQuestions({ assessment })
    assessment.questions = questions
    assessment.questionSource = questionSource
    assessment.currentQuestionIndex = 0
    assessment.status = 'diagnostic_in_progress'
    await assessment.save()

    return res.status(200).json({
      success: true,
      assessment: serializeAssessment(assessment),
    })
  } catch (error) {
    console.error('[AssessmentController] startSkillDiagnostic error:', error)
    return res.status(500).json({ error: 'Failed to generate diagnostic questions.' })
  }
}

/**
 * PUT /api/assessment/:assessmentId/answer
 * Saves student answer for a question as they proceed (never reveals correct answer yet).
 */
export async function saveDiagnosticAnswer(req, res) {
  try {
    const owned = await loadOwnedAssessment(req, res)
    if (!owned) return
    const { assessment } = owned

    if (assessment.status === 'completed') {
      return res.status(400).json({ error: 'Cannot modify answers on a completed assessment.' })
    }

    const { questionId, studentAnswer, currentQuestionIndex } = req.body || {}
    if (!questionId) {
      return res.status(400).json({ error: 'questionId is required.' })
    }

    const target = (assessment.questions || []).find((q) => q.questionId === questionId)
    if (!target) {
      return res.status(404).json({ error: 'Question not found in this assessment.' })
    }

    target.studentAnswer = studentAnswer ?? null
    target.answeredAt = new Date()

    if (Number.isInteger(currentQuestionIndex) && currentQuestionIndex >= 0) {
      assessment.currentQuestionIndex = Math.min(
        currentQuestionIndex,
        Math.max(0, assessment.questions.length - 1),
      )
    }

    await assessment.save()

    return res.status(200).json({
      success: true,
      questionId,
      savedAt: target.answeredAt,
      currentQuestionIndex: assessment.currentQuestionIndex,
    })
  } catch (error) {
    console.error('[AssessmentController] saveDiagnosticAnswer error:', error)
    return res.status(500).json({ error: 'Failed to save diagnostic answer.' })
  }
}

/**
 * POST /api/assessment/:assessmentId/postpone
 * Postpones an assessment so the student can return later; keeps skill clearly unassessed.
 */
export async function postponeSkillAssessment(req, res) {
  try {
    const owned = await loadOwnedAssessment(req, res)
    if (!owned) return
    const { assessment } = owned

    if (assessment.status === 'completed') {
      return res.status(200).json({
        success: true,
        assessment: serializeAssessment(assessment),
      })
    }

    assessment.status = 'postponed'
    assessment.postponedAt = new Date()
    await assessment.save()

    return res.status(200).json({
      success: true,
      assessment: serializeAssessment(assessment),
    })
  } catch (error) {
    console.error('[AssessmentController] postponeSkillAssessment error:', error)
    return res.status(500).json({ error: 'Failed to postpone assessment.' })
  }
}

/**
 * POST /api/assessment/:assessmentId/submit
 * Evaluates all answers, synthesizes concept-wise skill profile, and persists results idempotently.
 */
export async function submitSkillAssessment(req, res) {
  try {
    const owned = await loadOwnedAssessment(req, res)
    if (!owned) return
    const { assessment } = owned

    if (assessment.status === 'completed') {
      return res.status(200).json({
        success: true,
        alreadySubmitted: true,
        assessment: serializeAssessment(assessment),
      })
    }

    if (!assessment.questions || assessment.questions.length === 0) {
      return res.status(400).json({ error: 'Assessment has no questions to evaluate.' })
    }

    // Apply any final batch answers sent along with submit
    const answersMap = req.body?.answers
    if (answersMap && typeof answersMap === 'object') {
      for (const q of assessment.questions) {
        if (Object.prototype.hasOwnProperty.call(answersMap, q.questionId)) {
          q.studentAnswer = answersMap[q.questionId]
          q.answeredAt = new Date()
        }
      }
    }

    await evaluateAssessmentAttempt({ assessment })
    await assessment.save()

    return res.status(200).json({
      success: true,
      alreadySubmitted: false,
      assessment: serializeAssessment(assessment),
    })
  } catch (error) {
    console.error('[AssessmentController] submitSkillAssessment error:', error)
    return res.status(500).json({ error: 'Failed to evaluate and submit assessment.' })
  }
}

/**
 * GET /api/assessment/:assessmentId
 * Retrieves an assessment attempt and any existing linked roadmap.
 */
export async function getSkillAssessment(req, res) {
  try {
    const owned = await loadOwnedAssessment(req, res)
    if (!owned) return
    const { assessment, firebaseUid } = owned

    const roadmap = await PersonalizedRoadmap.findOne({
      firebaseUid,
      assessmentId: assessment._id,
    }).lean()

    return res.status(200).json({
      success: true,
      assessment: serializeAssessment(assessment),
      roadmap: roadmap ? { ...roadmap, roadmapId: roadmap._id } : null,
    })
  } catch (error) {
    console.error('[AssessmentController] getSkillAssessment error:', error)
    return res.status(500).json({ error: 'Failed to load assessment.' })
  }
}

/**
 * POST /api/assessment/:assessmentId/roadmap/generate
 * Generates or retrieves the personalized learning roadmap for a completed assessment.
 */
export async function generateSkillRoadmap(req, res) {
  try {
    const owned = await loadOwnedAssessment(req, res)
    if (!owned) return
    const { assessment, firebaseUid } = owned

    if (!['onboarded', 'completed'].includes(assessment.status)) {
      return res.status(400).json({
        error: 'Please complete the onboarding questions before generating your personalized roadmap.',
      })
    }

    const forceRegenerate = Boolean(req.body?.forceRegenerate)
    if (!forceRegenerate) {
      const existing = await PersonalizedRoadmap.findOne({
        firebaseUid,
        assessmentId: assessment._id,
      }).sort({ updatedAt: -1 })
      if (existing) {
        return res.status(200).json({
          success: true,
          assessment: serializeAssessment(assessment),
          roadmap: { ...existing.toObject(), roadmapId: existing._id },
        })
      }
    }

    const [studentProfile, selection] = await Promise.all([
      StudentProfile.findOne({ firebaseUid }).lean(),
      StudentSkillSelection.findOne({ firebaseUid, roleId: assessment.roleId }).lean(),
    ])
    const selectedSkills = [
      ...(selection?.selectedSkills || []),
      ...(selection?.customSkills || []),
    ]

    let roadmapPayload
    if (assessment.status === 'onboarded') {
      const { interpretedProfile, roadmapData } = await interpretOnboardingAndBuildRoadmap({
        assessment,
        studentProfile: studentProfile || { name: req.user?.name },
        selectedSkills,
      })
      assessment.interpretedProfile = interpretedProfile
      await assessment.save()
      roadmapPayload = roadmapData
    } else {
      roadmapPayload = await generatePersonalizedRoadmap({
        assessment,
        studentProfile: studentProfile || { name: req.user?.name },
        selectedSkills,
      })
    }

    const created = await PersonalizedRoadmap.create({
      firebaseUid,
      ...roadmapPayload,
    })

    return res.status(201).json({
      success: true,
      assessment: serializeAssessment(assessment),
      roadmap: { ...created.toObject(), roadmapId: created._id },
    })
  } catch (error) {
    console.error('[AssessmentController] generateSkillRoadmap error:', error)
    const status = error.statusCode === 503 ? 503 : 500
    return res.status(status).json({
      error: error.message || 'Failed to generate personalized roadmap.',
    })
  }
}

/**
 * POST /api/assessment/onboarding/complete
 * Saves the 5 onboarding answers and immediately generates a personalized AI roadmap (no quiz).
 */
export async function completeOnboardingAndRoadmap(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const {
      roleId = 'frontend-developer',
      skillId,
      skillName,
      familiarity = null,
      projectExperience = null,
      primaryObjective = null,
      dailyTime = null,
      preferredDirection = null,
      forceRegenerate = true,
    } = req.body || {}

    if (!VALID_ROLE_IDS.includes(roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${roleId}'.` })
    }
    if (!skillName && !skillId) {
      return res.status(400).json({ error: 'skillId or skillName is required.' })
    }

    const roleData = getSkillsByRoleId(roleId)
    const matchedSkill = (roleData?.skills || []).find(
      (s) => s.id === skillId || s.name.toLowerCase() === String(skillName || '').toLowerCase(),
    )
    const resolvedSkillId = matchedSkill?.id || skillId || slugifySkill(skillName)
    const resolvedSkillName = matchedSkill?.name || String(skillName || skillId).trim()

    let assessment = await SkillAssessment.findOne({
      firebaseUid,
      roleId,
      skillId: resolvedSkillId,
      status: { $in: ['self_assessment', 'onboarded', 'diagnostic_in_progress', 'postponed'] },
    }).sort({ updatedAt: -1 })

    const selfData = {
      familiarity: familiarity || null,
      projectExperience: projectExperience || null,
      primaryObjective: primaryObjective || null,
      dailyTime: dailyTime || null,
      preferredDirection: preferredDirection || null,
      completedAt: new Date(),
    }

    if (assessment) {
      assessment.selfAssessment = selfData
      assessment.status = 'onboarded'
    } else {
      assessment = new SkillAssessment({
        firebaseUid,
        roleId,
        roleTitle: roleData?.roleTitle || 'Frontend Developer',
        skillId: resolvedSkillId,
        skillName: resolvedSkillName,
        status: 'onboarded',
        selfAssessment: selfData,
      })
    }

    const [studentProfile, selection] = await Promise.all([
      StudentProfile.findOne({ firebaseUid }).lean(),
      StudentSkillSelection.findOne({ firebaseUid, roleId }).lean(),
    ])
    const selectedSkills = [
      ...(selection?.selectedSkills || []),
      ...(selection?.customSkills || []),
    ]

    const { interpretedProfile, roadmapData } = await interpretOnboardingAndBuildRoadmap({
      assessment,
      studentProfile: studentProfile || { name: req.user?.name },
      selectedSkills,
    })

    assessment.interpretedProfile = interpretedProfile
    await assessment.save()

    if (!forceRegenerate) {
      const existing = await PersonalizedRoadmap.findOne({
        firebaseUid,
        assessmentId: assessment._id,
      }).sort({ updatedAt: -1 })
      if (existing) {
        return res.status(200).json({
          success: true,
          assessment: serializeAssessment(assessment),
          roadmap: { ...existing.toObject(), roadmapId: existing._id },
        })
      }
    }

    const created = await PersonalizedRoadmap.create({
      firebaseUid,
      ...roadmapData,
      assessmentId: assessment._id,
    })

    return res.status(201).json({
      success: true,
      assessment: serializeAssessment(assessment),
      roadmap: { ...created.toObject(), roadmapId: created._id },
    })
  } catch (error) {
    console.error('[AssessmentController] completeOnboardingAndRoadmap error:', error)
    const status = error.statusCode === 503 ? 503 : 500
    return res.status(status).json({
      error: error.message || 'Failed to complete onboarding and generate roadmap.',
    })
  }
}

/**
 * GET /api/assessment/roadmap/:roadmapId
 */
export async function getPersonalizedRoadmap(req, res) {
  try {
    const owned = await loadOwnedRoadmap(req, res)
    if (!owned) return
    const { roadmap } = owned

    return res.status(200).json({
      success: true,
      roadmap: { ...roadmap.toObject(), roadmapId: roadmap._id },
    })
  } catch (error) {
    console.error('[AssessmentController] getPersonalizedRoadmap error:', error)
    return res.status(500).json({ error: 'Failed to retrieve personalized roadmap.' })
  }
}

/**
 * GET /api/assessment/roadmaps/:roleId
 */
export async function listRoleRoadmaps(req, res) {
  try {
    const firebaseUid = req.user?.uid
    const { roleId } = req.params
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const roadmaps = await PersonalizedRoadmap.find({ firebaseUid, roleId })
      .sort({ updatedAt: -1 })
      .lean()

    return res.status(200).json({
      success: true,
      roadmaps: roadmaps.map((r) => ({ ...r, roadmapId: r._id })),
    })
  } catch (error) {
    console.error('[AssessmentController] listRoleRoadmaps error:', error)
    return res.status(500).json({ error: 'Failed to load personalized roadmaps.' })
  }
}

function recalculateRoadmapProgress(roadmap) {
  let totalTopics = 0
  let completedTopics = 0
  let nextRecommended = null
  let nextStageId = roadmap.stages[0]?.stageId || null

  for (const st of roadmap.stages || []) {
    for (const t of st.topics || []) {
      totalTopics++
      if (t.status === 'completed') {
        completedTopics++
      } else if (!nextRecommended && (t.priority === 'high' || t.priority === 'medium')) {
        nextRecommended = t.topicId
        nextStageId = st.stageId
      }
    }
  }

  if (!nextRecommended) {
    for (const st of roadmap.stages || []) {
      const pending = (st.topics || []).find((t) => t.status !== 'completed')
      if (pending) {
        nextRecommended = pending.topicId
        nextStageId = st.stageId
        break
      }
    }
  }

  roadmap.progressPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0
  roadmap.recommendedTopicId = nextRecommended
  roadmap.currentStageId = nextStageId
}

/**
 * PATCH /api/assessment/roadmap/:roadmapId/topics/:topicId/status
 * Updates topic progress; requires topic to have been started or explicitly confirmed practiced.
 */
export async function updateRoadmapTopicStatus(req, res) {
  try {
    const owned = await loadOwnedRoadmap(req, res)
    if (!owned) return
    const { roadmap } = owned

    const { topicId } = req.params
    const { status, confirmPracticed = false } = req.body || {}
    if (!['not_started', 'in_progress', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid topic status.' })
    }

    let foundTopic = null
    for (const st of roadmap.stages || []) {
      const match = (st.topics || []).find((t) => t.topicId === topicId)
      if (match) {
        foundTopic = match
        break
      }
    }

    if (!foundTopic) {
      return res.status(404).json({ error: 'Topic not found in roadmap.' })
    }

    if (
      status === 'completed' &&
      foundTopic.status === 'not_started' &&
      !foundTopic.linkedSessionId &&
      !confirmPracticed
    ) {
      return res.status(400).json({
        error: 'Start learning this topic with the AI Mentor or confirm practice before marking it completed.',
      })
    }

    if (status === 'in_progress' && !foundTopic.startedAt) {
      foundTopic.startedAt = new Date()
    }
    if (status === 'completed') {
      if (!foundTopic.startedAt) foundTopic.startedAt = new Date()
      foundTopic.completedAt = new Date()
    } else {
      foundTopic.completedAt = null
    }
    foundTopic.status = status

    recalculateRoadmapProgress(roadmap)
    await roadmap.save()
    await syncJourneyWithRoadmap(roadmap)

    return res.status(200).json({
      success: true,
      roadmap: { ...roadmap.toObject(), roadmapId: roadmap._id },
      completedTopicContext:
        status === 'completed'
          ? {
              roleId: roadmap.roleId,
              roleTitle: roadmap.roleTitle,
              skillId: roadmap.skillId,
              skillName: roadmap.skillName,
              topicId: foundTopic.topicId,
              topicTitle: foundTopic.title,
              roadmapId: roadmap._id,
              journeyId: roadmap.journeyId || null,
            }
          : null,
    })
  } catch (error) {
    console.error('[AssessmentController] updateRoadmapTopicStatus error:', error)
    return res.status(500).json({ error: 'Failed to update topic progress.' })
  }
}

/**
 * POST /api/assessment/roadmap/:roadmapId/topics/:topicId/start-learning
 * Marks topic in_progress, links a LearningSession with roadmap/assessment context,
 * and returns { sessionId, initialPrompt } for the AI Learning Assistant.
 */
export async function startLearningFromTopic(req, res) {
  try {
    const owned = await loadOwnedRoadmap(req, res)
    if (!owned) return
    const { roadmap, firebaseUid } = owned
    const { topicId } = req.params

    let foundStage = null
    let foundTopic = null
    const resolveRecommended = !topicId || topicId === 'recommended' || topicId === 'first'
    const targetTopicId = resolveRecommended
      ? roadmap.recommendedTopicId || roadmap.stages?.[0]?.topics?.[0]?.topicId
      : topicId

    for (const st of roadmap.stages || []) {
      const match = (st.topics || []).find((t) => t.topicId === targetTopicId)
      if (match) {
        foundStage = st
        foundTopic = match
        break
      }
    }

    if (!foundTopic && roadmap.stages?.[0]?.topics?.[0]) {
      foundStage = roadmap.stages[0]
      foundTopic = roadmap.stages[0].topics[0]
    }

    if (!foundTopic) {
      return res.status(404).json({ error: 'Topic not found in roadmap.' })
    }

    const selection = await StudentSkillSelection.findOne({
      firebaseUid,
      roleId: roadmap.roleId,
    }).lean()

    const resolvedSkills =
      selection?.selectedSkills?.length > 0
        ? selection.selectedSkills.map((s) => ({
            skillId: s.skillId,
            name: s.name,
            officialTopicId: s.officialTopicId || null,
            knowledgeSupportStatus: s.knowledgeSupportStatus || 'roadmap_topic',
          }))
        : [
            {
              skillId: roadmap.skillId,
              name: roadmap.skillName,
              officialTopicId: null,
              knowledgeSupportStatus: 'roadmap_topic',
            },
          ]

    const assessment = roadmap.assessmentId
      ? await SkillAssessment.findById(roadmap.assessmentId).lean()
      : null

    let session = null
    if (foundTopic.linkedSessionId) {
      session = await LearningSession.findOne({
        _id: foundTopic.linkedSessionId,
        firebaseUid,
        status: { $ne: 'deleted' },
      })
    }

    const selfStatedLevel = assessment?.interpretedProfile?.inferredLevel
      ? [`${roadmap.skillName}: self-reported ${assessment.interpretedProfile.inferredLevel}`]
      : assessment?.skillProfile?.strongAreas || []

    if (!session) {
      session = await LearningSession.create({
        firebaseUid,
        roleId: roadmap.roleId,
        roleTitle: roadmap.roleTitle,
        journeyId: roadmap.journeyId || null,
        title: `${roadmap.skillName}: ${foundTopic.title}`.slice(0, 100),
        isCustomTitle: false,
        status: 'active',
        lastActivityAt: new Date(),
        selectedSkills: resolvedSkills,
        customSkills: selection?.customSkills || [],
        active: true,
        currentLearningContext: {
          activeSkill: roadmap.skillName,
          currentMilestone: foundStage?.title || null,
          currentTopic: foundTopic.title,
          statedKnowledge: selfStatedLevel,
          demonstratedCompetencies:
            assessment?.status === 'completed' ? assessment?.skillProfile?.strongAreas || [] : [],
          generatedRoadmap: {
            roadmapId: roadmap._id,
            title: roadmap.title,
            currentStageId: foundStage?.stageId,
            recommendedTopicId: foundTopic.topicId,
          },
        },
      })
    }

    if (foundTopic.status === 'not_started') {
      foundTopic.status = 'in_progress'
      foundTopic.startedAt = new Date()
    }
    foundTopic.linkedSessionId = session._id
    roadmap.lastVisitedTopicId = foundTopic.topicId
    roadmap.currentStageId = foundStage?.stageId || roadmap.currentStageId
    recalculateRoadmapProgress(roadmap)
    await roadmap.save()
    await syncJourneyWithRoadmap(roadmap, session)

    return res.status(200).json({
      success: true,
      sessionId: session._id,
      roleId: roadmap.roleId,
      topicId: foundTopic.topicId,
      topicTitle: foundTopic.title,
      stageTitle: foundStage?.title || null,
      roadmap: { ...roadmap.toObject(), roadmapId: roadmap._id },
    })
  } catch (error) {
    console.error('[AssessmentController] startLearningFromTopic error:', error)
    return res.status(500).json({ error: 'Failed to launch learning session for topic.' })
  }
}
