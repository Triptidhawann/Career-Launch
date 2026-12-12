import mongoose from 'mongoose'
import { LearningJourney } from '../models/LearningJourney.js'
import { PersonalizedRoadmap } from '../models/PersonalizedRoadmap.js'
import { SkillAssessment } from '../models/SkillAssessment.js'
import { StudentProfile } from '../models/StudentProfile.js'
import { StudentSkillSelection } from '../models/StudentSkillSelection.js'
import { LearningSession } from '../models/LearningSession.js'
import { InterviewSession } from '../models/InterviewSession.js'
import { interpretOnboardingAndBuildRoadmap } from '../services/assessment/skillAssessmentService.js'
import {
  VALID_ROLE_IDS,
  backfillLegacyJourneyIfNeeded,
  computeRoadmapMetrics,
  reconcileRoadmapProgress,
  resolveSkillIdentity,
  serializeJourney,
} from '../services/journey/learningJourneyService.js'

async function loadOwnedJourney(req, res) {
  const firebaseUid = req.user?.uid
  const { journeyId } = req.params

  if (!firebaseUid) {
    res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    return null
  }
  if (!mongoose.isValidObjectId(journeyId)) {
    res.status(404).json({ error: 'Learning journey not found.' })
    return null
  }

  const journey = await LearningJourney.findById(journeyId)
  if (!journey) {
    res.status(404).json({ error: 'Learning journey not found.' })
    return null
  }
  if (journey.firebaseUid !== firebaseUid) {
    res.status(403).json({ error: 'Forbidden: You do not have access to this learning journey.' })
    return null
  }

  return { journey, firebaseUid }
}

/**
 * GET /api/journeys/overview
 * Returns the student's complete genuine learning overview across roles:
 * active/paused journeys, archived journey history, recent AI Mentor conversations,
 * selected role skills, and recent Interview Studio sessions.
 */
export async function getJourneyOverview(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const [journeys, selections, recentSessions, recentInterviews] = await Promise.all([
      LearningJourney.find({ firebaseUid }).sort({ lastAccessedAt: -1, updatedAt: -1 }).lean(),
      StudentSkillSelection.find({ firebaseUid }).sort({ updatedAt: -1 }).lean(),
      LearningSession.find({ firebaseUid, status: { $ne: 'deleted' } })
        .sort({ lastActivityAt: -1, updatedAt: -1 })
        .limit(8)
        .lean(),
      InterviewSession.find({ firebaseUid })
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
    ])

    const roadmapIds = journeys.map((j) => j.activeRoadmapId).filter(Boolean)
    const roadmaps = roadmapIds.length
      ? await PersonalizedRoadmap.find({ _id: { $in: roadmapIds } }).lean()
      : []
    const roadmapMap = new Map(roadmaps.map((r) => [r._id.toString(), r]))

    const serializedJourneys = journeys.map((j) =>
      serializeJourney(j, j.activeRoadmapId ? roadmapMap.get(j.activeRoadmapId.toString()) || null : null),
    )

    const activeJourneys = serializedJourneys.filter((j) =>
      ['active', 'paused', 'onboarding_in_progress', 'completed'].includes(j.status),
    )
    const archivedJourneys = serializedJourneys.filter((j) => j.status === 'archived')

    return res.status(200).json({
      success: true,
      activeJourneys,
      archivedJourneys,
      skillSelections: selections.map((sel) => ({
        roleId: sel.roleId,
        roleTitle: sel.roleTitle,
        selectedSkills: sel.selectedSkills || [],
        customSkills: sel.customSkills || [],
        updatedAt: sel.updatedAt,
      })),
      recentSessions: recentSessions.map((s) => ({
        sessionId: s._id,
        roleId: s.roleId,
        roleTitle: s.roleTitle,
        title: s.title,
        activeSkill: s.currentLearningContext?.activeSkill || s.selectedSkills?.[0]?.name || null,
        currentTopic: s.currentLearningContext?.currentTopic || null,
        lastActivityAt: s.lastActivityAt || s.updatedAt,
      })),
      recentInterviews: recentInterviews.map((iv) => ({
        interviewSessionId: iv._id,
        roleId: iv.roleId,
        roleTitle: iv.roleTitle,
        difficulty: iv.difficulty,
        status: iv.status,
        overallScore: iv.overallReport?.overallScore ?? null,
        updatedAt: iv.updatedAt,
      })),
    })
  } catch (error) {
    console.error('[JourneyController] getJourneyOverview error:', error)
    return res.status(500).json({ error: 'Failed to load learning overview.' })
  }
}

/**
 * GET /api/journeys/skill/:roleId/:skillId
 * Checks whether the returning student already has an active/paused/incomplete or archived journey
 * for (roleId, skillId), returning full decision context without auto-repeating onboarding.
 */
export async function getSkillJourney(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const { roleId: rawRoleId, skillId: rawSkillId } = req.params
    const skillNameHint = req.query?.skillName || null
    const identity = resolveSkillIdentity(rawRoleId, rawSkillId, skillNameHint)

    if (!VALID_ROLE_IDS.includes(identity.roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${rawRoleId}'.` })
    }

    // Ensure pre-migration roadmaps appear smoothly as a persistent journey
    await backfillLegacyJourneyIfNeeded(
      firebaseUid,
      identity.roleId,
      identity.skillId,
      identity.skillName,
    )

    const allForSkill = await LearningJourney.find({
      firebaseUid,
      roleId: identity.roleId,
      skillId: identity.skillId,
    }).sort({ lastAccessedAt: -1, updatedAt: -1 })

    const activeDoc =
      allForSkill.find((j) =>
        ['active', 'paused', 'completed'].includes(j.status),
      ) ||
      allForSkill.find((j) => j.status === 'onboarding_in_progress') ||
      null

    const archivedDocs = allForSkill.filter(
      (j) => j.status === 'archived' && (!activeDoc || !j._id.equals(activeDoc._id)),
    )

    const roadmapIds = allForSkill.map((j) => j.activeRoadmapId).filter(Boolean)
    const roadmaps = roadmapIds.length
      ? await PersonalizedRoadmap.find({ _id: { $in: roadmapIds } })
      : []
    const rmMap = new Map(roadmaps.map((r) => [r._id.toString(), r]))

    const activeJourney = activeDoc
      ? serializeJourney(
          activeDoc,
          activeDoc.activeRoadmapId ? rmMap.get(activeDoc.activeRoadmapId.toString()) || null : null,
        )
      : null

    const archivedJourneys = archivedDocs.map((doc) =>
      serializeJourney(
        doc,
        doc.activeRoadmapId ? rmMap.get(doc.activeRoadmapId.toString()) || null : null,
      ),
    )

    return res.status(200).json({
      success: true,
      roleId: identity.roleId,
      roleTitle: identity.roleTitle,
      skillId: identity.skillId,
      skillName: identity.skillName,
      hasExistingJourney: Boolean(activeJourney && activeJourney.activeRoadmapId),
      hasIncompleteOnboarding: Boolean(
        activeJourney && activeJourney.status === 'onboarding_in_progress',
      ),
      activeJourney,
      archivedJourneys,
    })
  } catch (error) {
    console.error('[JourneyController] getSkillJourney error:', error)
    return res.status(500).json({ error: 'Failed to inspect learning journey state.' })
  }
}

/**
 * POST /api/journeys/start-new
 * Explicitly starts a brand-new learning journey for (roleId, skillId).
 * Archives any prior active journey cleanly so historical journeys remain accessible.
 * Guards against rapid duplicate creation on double-click.
 */
export async function startNewJourney(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const { roleId: rawRoleId = 'frontend-developer', skillId, skillName, archiveExisting = true } = req.body || {}
    if (!skillId && !skillName) {
      return res.status(400).json({ error: 'skillId or skillName is required.' })
    }

    const identity = resolveSkillIdentity(rawRoleId, skillId, skillName)
    if (!VALID_ROLE_IDS.includes(identity.roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${rawRoleId}'.` })
    }

    // Duplicate double-click protection: reuse an empty onboarding_in_progress journey created within last 10s
    const tenSecondsAgo = new Date(Date.now() - 10000)
    const recentDraft = await LearningJourney.findOne({
      firebaseUid,
      roleId: identity.roleId,
      skillId: identity.skillId,
      status: 'onboarding_in_progress',
      activeRoadmapId: null,
      createdAt: { $gte: tenSecondsAgo },
    }).sort({ createdAt: -1 })

    if (recentDraft) {
      return res.status(200).json({
        success: true,
        deduplicated: true,
        journey: serializeJourney(recentDraft, null),
      })
    }

    if (archiveExisting) {
      await LearningJourney.updateMany(
        {
          firebaseUid,
          roleId: identity.roleId,
          skillId: identity.skillId,
          status: { $in: ['active', 'paused', 'onboarding_in_progress'] },
        },
        { $set: { status: 'archived' } },
      )
    }

    const totalPrior = await LearningJourney.countDocuments({
      firebaseUid,
      roleId: identity.roleId,
      skillId: identity.skillId,
    })

    const journey = await LearningJourney.create({
      firebaseUid,
      roleId: identity.roleId,
      roleTitle: identity.roleTitle,
      skillId: identity.skillId,
      skillName: identity.skillName,
      journeyNumber: totalPrior + 1,
      status: 'onboarding_in_progress',
      onboardingResponses: {
        familiarity: null,
        projectExperience: null,
        primaryObjective: null,
        dailyTime: null,
        preferredDirection: null,
        updatedAt: null,
      },
      lastAccessedAt: new Date(),
    })

    const assessment = await SkillAssessment.create({
      firebaseUid,
      roleId: identity.roleId,
      roleTitle: identity.roleTitle,
      skillId: identity.skillId,
      skillName: identity.skillName,
      journeyId: journey._id,
      status: 'self_assessment',
      selfAssessment: {},
    })

    journey.activeAssessmentId = assessment._id
    await journey.save()

    return res.status(201).json({
      success: true,
      journey: serializeJourney(journey, null),
    })
  } catch (error) {
    console.error('[JourneyController] startNewJourney error:', error)
    return res.status(500).json({ error: 'Failed to create a new learning journey.' })
  }
}

/**
 * PUT /api/journeys/:journeyId/onboarding-draft
 * Saves interrupted onboarding answers cleanly so they persist across refreshes/logouts.
 */
export async function saveJourneyOnboardingDraft(req, res) {
  try {
    const owned = await loadOwnedJourney(req, res)
    if (!owned) return
    const { journey } = owned

    const {
      familiarity = null,
      projectExperience = null,
      primaryObjective = null,
      dailyTime = null,
      preferredDirection = null,
    } = req.body || {}

    journey.onboardingResponses = {
      familiarity: familiarity ?? journey.onboardingResponses?.familiarity ?? null,
      projectExperience: projectExperience ?? journey.onboardingResponses?.projectExperience ?? null,
      primaryObjective: primaryObjective ?? journey.onboardingResponses?.primaryObjective ?? null,
      dailyTime: dailyTime ?? journey.onboardingResponses?.dailyTime ?? null,
      preferredDirection: preferredDirection ?? journey.onboardingResponses?.preferredDirection ?? null,
      updatedAt: new Date(),
    }
    journey.lastAccessedAt = new Date()
    await journey.save()

    if (journey.activeAssessmentId) {
      await SkillAssessment.updateOne(
        { _id: journey.activeAssessmentId, firebaseUid: journey.firebaseUid },
        {
          $set: {
            selfAssessment: {
              ...journey.onboardingResponses,
              completedAt: new Date(),
            },
          },
        },
      )
    }

    return res.status(200).json({
      success: true,
      journey: serializeJourney(journey, null),
    })
  } catch (error) {
    console.error('[JourneyController] saveJourneyOnboardingDraft error:', error)
    return res.status(500).json({ error: 'Failed to save onboarding progress.' })
  }
}

/**
 * POST /api/journeys/complete-onboarding
 * Persists the 5 onboarding preferences first (so AI failures allow instant retry without losing answers),
 * generates the personalized roadmap via Groq, and creates/activates the persistent LearningJourney.
 */
export async function completeJourneyOnboarding(req, res) {
  let journey = null
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const {
      journeyId = null,
      roleId: rawRoleId = 'frontend-developer',
      skillId,
      skillName,
      familiarity = null,
      projectExperience = null,
      primaryObjective = null,
      dailyTime = null,
      preferredDirection = null,
    } = req.body || {}

    if (journeyId && mongoose.isValidObjectId(journeyId)) {
      journey = await LearningJourney.findOne({ _id: journeyId, firebaseUid })
      if (!journey) {
        return res.status(404).json({ error: 'Learning journey not found.' })
      }
    }

    const identity = journey
      ? {
          roleId: journey.roleId,
          roleTitle: journey.roleTitle,
          skillId: journey.skillId,
          skillName: journey.skillName,
        }
      : resolveSkillIdentity(rawRoleId, skillId, skillName)

    if (!VALID_ROLE_IDS.includes(identity.roleId)) {
      return res.status(400).json({ error: `Invalid roleId '${rawRoleId}'.` })
    }

    if (!journey) {
      // Check if an onboarding_in_progress journey already exists for this skill; otherwise create new
      journey = await LearningJourney.findOne({
        firebaseUid,
        roleId: identity.roleId,
        skillId: identity.skillId,
        status: 'onboarding_in_progress',
      }).sort({ updatedAt: -1 })

      if (!journey) {
        const totalPrior = await LearningJourney.countDocuments({
          firebaseUid,
          roleId: identity.roleId,
          skillId: identity.skillId,
        })
        journey = new LearningJourney({
          firebaseUid,
          roleId: identity.roleId,
          roleTitle: identity.roleTitle,
          skillId: identity.skillId,
          skillName: identity.skillName,
          journeyNumber: totalPrior + 1,
          status: 'onboarding_in_progress',
        })
      }
    }

    const onboardingData = {
      familiarity: familiarity || null,
      projectExperience: projectExperience || null,
      primaryObjective: primaryObjective || null,
      dailyTime: dailyTime || null,
      preferredDirection: preferredDirection || null,
      updatedAt: new Date(),
    }

    // Persist submitted onboarding answers immediately BEFORE AI call (safe retry on failure)
    journey.onboardingResponses = onboardingData
    journey.lastAccessedAt = new Date()

    let assessment = journey.activeAssessmentId
      ? await SkillAssessment.findById(journey.activeAssessmentId)
      : null

    if (!assessment) {
      assessment = new SkillAssessment({
        firebaseUid,
        roleId: identity.roleId,
        roleTitle: identity.roleTitle,
        skillId: identity.skillId,
        skillName: identity.skillName,
        journeyId: journey._id,
      })
    }

    assessment.selfAssessment = { ...onboardingData, completedAt: new Date() }
    assessment.status = 'onboarded'
    assessment.journeyId = journey._id
    await assessment.save()

    journey.activeAssessmentId = assessment._id
    await journey.save()

    // Anti-duplicate safeguard: if roadmap was already generated in the last 10s with identical responses
    if (journey.activeRoadmapId && journey.status === 'active') {
      const existingRm = await PersonalizedRoadmap.findById(journey.activeRoadmapId)
      if (existingRm && Date.now() - new Date(existingRm.createdAt).getTime() < 10000) {
        return res.status(200).json({
          success: true,
          deduplicated: true,
          journey: serializeJourney(journey, existingRm),
          roadmap: { ...existingRm.toObject(), roadmapId: existingRm._id },
        })
      }
    }

    const [studentProfile, selection] = await Promise.all([
      StudentProfile.findOne({ firebaseUid }).lean(),
      StudentSkillSelection.findOne({ firebaseUid, roleId: identity.roleId }).lean(),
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

    const createdRoadmap = await PersonalizedRoadmap.create({
      firebaseUid,
      ...roadmapData,
      assessmentId: assessment._id,
      journeyId: journey._id,
      roadmapVersion: journey.roadmapVersion || 1,
    })

    const metrics = computeRoadmapMetrics(createdRoadmap)
    journey.interpretedProfile = interpretedProfile
    journey.activeRoadmapId = createdRoadmap._id
    journey.status = 'active' // Never mark completed merely because roadmap was generated
    journey.currentStageId = createdRoadmap.currentStageId
    journey.currentTopicId = metrics.activeTopic?.topicId || createdRoadmap.recommendedTopicId
    journey.currentTopicTitle = metrics.activeTopic?.title || null
    journey.lastAccessedAt = new Date()
    await journey.save()

    return res.status(201).json({
      success: true,
      journey: serializeJourney(journey, createdRoadmap),
      roadmap: { ...createdRoadmap.toObject(), roadmapId: createdRoadmap._id },
    })
  } catch (error) {
    console.error('[JourneyController] completeJourneyOnboarding error:', error)
    const status = error.statusCode === 503 ? 503 : 500
    return res.status(status).json({
      error: error.message || 'Failed to generate personalized roadmap. Your preferences were saved — please retry.',
      preferencesSaved: Boolean(journey?._id),
      journeyId: journey?._id || null,
    })
  }
}

/**
 * PUT /api/journeys/:journeyId/preferences
 * Updates the 5 onboarding preferences for an existing journey, regenerates a new versioned roadmap,
 * reconciles compatible completed topics cleanly, and preserves historical roadmap snapshots.
 */
export async function updateJourneyPreferences(req, res) {
  let journey = null
  try {
    const owned = await loadOwnedJourney(req, res)
    if (!owned) return
    journey = owned.journey
    const firebaseUid = owned.firebaseUid

    const {
      familiarity = null,
      projectExperience = null,
      primaryObjective = null,
      dailyTime = null,
      preferredDirection = null,
    } = req.body || {}

    const updatedResponses = {
      familiarity: familiarity || null,
      projectExperience: projectExperience || null,
      primaryObjective: primaryObjective || null,
      dailyTime: dailyTime || null,
      preferredDirection: preferredDirection || null,
      updatedAt: new Date(),
    }

    // Save preferences FIRST so failed AI calls don't lose student edits
    journey.onboardingResponses = updatedResponses
    journey.lastAccessedAt = new Date()

    let assessment = journey.activeAssessmentId
      ? await SkillAssessment.findById(journey.activeAssessmentId)
      : null
    if (!assessment) {
      assessment = new SkillAssessment({
        firebaseUid,
        roleId: journey.roleId,
        roleTitle: journey.roleTitle,
        skillId: journey.skillId,
        skillName: journey.skillName,
        journeyId: journey._id,
      })
    }
    assessment.selfAssessment = { ...updatedResponses, completedAt: new Date() }
    assessment.status = 'onboarded'
    await assessment.save()
    journey.activeAssessmentId = assessment._id
    await journey.save()

    const [studentProfile, selection, previousRoadmap] = await Promise.all([
      StudentProfile.findOne({ firebaseUid }).lean(),
      StudentSkillSelection.findOne({ firebaseUid, roleId: journey.roleId }).lean(),
      journey.activeRoadmapId ? PersonalizedRoadmap.findById(journey.activeRoadmapId) : null,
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

    const { reconciledRoadmapData, reconciliationSummary } = reconcileRoadmapProgress({
      previousRoadmap,
      newRoadmapData: roadmapData,
      journeyCompletedTopics: journey.completedTopics || [],
    })

    // Preserve previous roadmap in history cleanly
    if (previousRoadmap) {
      journey.roadmapHistory = journey.roadmapHistory || []
      journey.roadmapHistory.push({
        version: journey.roadmapVersion || 1,
        roadmapId: previousRoadmap._id,
        title: previousRoadmap.title,
        generatedAt: previousRoadmap.createdAt || new Date(),
        onboardingResponses: journey.onboardingResponses,
        reconciliationSummary,
      })
    }

    const nextVersion = (journey.roadmapVersion || 1) + (previousRoadmap ? 1 : 0)
    const newRoadmap = await PersonalizedRoadmap.create({
      firebaseUid,
      ...reconciledRoadmapData,
      assessmentId: assessment._id,
      journeyId: journey._id,
      roadmapVersion: nextVersion,
    })

    const metrics = computeRoadmapMetrics(newRoadmap)
    journey.interpretedProfile = interpretedProfile
    journey.activeRoadmapId = newRoadmap._id
    journey.roadmapVersion = nextVersion
    journey.status =
      metrics.totalTopics > 0 && metrics.completedTopicsCount === metrics.totalTopics
        ? 'completed'
        : 'active'
    journey.currentStageId = newRoadmap.currentStageId
    journey.currentTopicId = metrics.activeTopic?.topicId || newRoadmap.recommendedTopicId
    journey.currentTopicTitle = metrics.activeTopic?.title || null
    journey.completedTopics = metrics.completedTopicItems
    journey.lastReconciliation = {
      ...reconciliationSummary,
      reconciledAt: new Date(),
      version: nextVersion,
    }
    journey.lastAccessedAt = new Date()
    await journey.save()

    // Sync active LearningSession context if one exists
    if (journey.activeSessionId) {
      await LearningSession.updateOne(
        { _id: journey.activeSessionId, firebaseUid },
        {
          $set: {
            'currentLearningContext.generatedRoadmap': {
              roadmapId: newRoadmap._id,
              title: newRoadmap.title,
              currentStageId: newRoadmap.currentStageId,
              recommendedTopicId: newRoadmap.recommendedTopicId,
            },
            'currentLearningContext.currentTopic': journey.currentTopicTitle,
          },
        },
      )
    }

    return res.status(200).json({
      success: true,
      reconciliation: reconciliationSummary,
      journey: serializeJourney(journey, newRoadmap),
      roadmap: { ...newRoadmap.toObject(), roadmapId: newRoadmap._id },
    })
  } catch (error) {
    console.error('[JourneyController] updateJourneyPreferences error:', error)
    const status = error.statusCode === 503 ? 503 : 500
    return res.status(status).json({
      error: error.message || 'Failed to update roadmap preferences. Saved preferences retained for retry.',
      preferencesSaved: Boolean(journey?._id),
    })
  }
}

/**
 * POST /api/journeys/:journeyId/resume
 * Resumes an existing journey: restores roadmap, active topic, completed topics,
 * and linked LearningSession without repeating onboarding.
 */
export async function resumeJourney(req, res) {
  try {
    const owned = await loadOwnedJourney(req, res)
    if (!owned) return
    const { journey, firebaseUid } = owned

    // If resuming an archived journey, archive other active ones for the same skill first
    if (journey.status === 'archived') {
      await LearningJourney.updateMany(
        {
          firebaseUid,
          roleId: journey.roleId,
          skillId: journey.skillId,
          _id: { $ne: journey._id },
          status: { $in: ['active', 'paused'] },
        },
        { $set: { status: 'archived' } },
      )
      journey.status = 'active'
    }

    const roadmap = journey.activeRoadmapId
      ? await PersonalizedRoadmap.findById(journey.activeRoadmapId)
      : null

    let session = null
    if (journey.activeSessionId) {
      session = await LearningSession.findOne({
        _id: journey.activeSessionId,
        firebaseUid,
        status: { $ne: 'deleted' },
      })
    }

    journey.lastAccessedAt = new Date()
    await journey.save()

    return res.status(200).json({
      success: true,
      journey: serializeJourney(journey, roadmap),
      roadmap: roadmap ? { ...roadmap.toObject(), roadmapId: roadmap._id } : null,
      sessionId: session?._id || null,
    })
  } catch (error) {
    console.error('[JourneyController] resumeJourney error:', error)
    return res.status(500).json({ error: 'Failed to resume learning journey.' })
  }
}

/**
 * PATCH /api/journeys/:journeyId/archive
 * Archives a journey without deleting its historical roadmap or AI Mentor conversations.
 */
export async function archiveJourney(req, res) {
  try {
    const owned = await loadOwnedJourney(req, res)
    if (!owned) return
    const { journey } = owned

    journey.status = 'archived'
    await journey.save()

    return res.status(200).json({
      success: true,
      journey: serializeJourney(journey, null),
    })
  } catch (error) {
    console.error('[JourneyController] archiveJourney error:', error)
    return res.status(500).json({ error: 'Failed to archive journey.' })
  }
}
