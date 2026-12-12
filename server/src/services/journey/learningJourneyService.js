import { LearningJourney } from '../../models/LearningJourney.js'
import { PersonalizedRoadmap } from '../../models/PersonalizedRoadmap.js'
import { SkillAssessment } from '../../models/SkillAssessment.js'
import { getSkillsByRoleId } from '../../data/roleSkillTaxonomy.js'

export const VALID_ROLE_IDS = [
  'frontend-developer',
  'backend-developer',
  'full-stack-developer',
  'software-engineer',
  'data-analyst',
  'data-scientist',
  'devops-engineer',
  'mobile-app-developer',
]

export function normalizeRoleId(roleId = 'frontend-developer') {
  return roleId === 'fullstack-developer' ? 'full-stack-developer' : roleId
}

export function slugifySkill(name) {
  return (
    String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'custom-skill'
  )
}

export function resolveSkillIdentity(roleId, skillId, skillName) {
  const normalizedRoleId = normalizeRoleId(roleId)
  const roleData = getSkillsByRoleId(normalizedRoleId)
  const matched = (roleData?.skills || []).find(
    (s) =>
      s.id === skillId ||
      (skillName && s.name.toLowerCase() === String(skillName).trim().toLowerCase()),
  )
  return {
    roleId: normalizedRoleId,
    roleTitle: roleData?.roleTitle || 'Frontend Developer',
    skillId: matched?.id || skillId || slugifySkill(skillName),
    skillName: matched?.name || String(skillName || skillId || 'Custom Skill').trim(),
  }
}

function normalizeTitleTokens(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2)
}

function areTitlesCompatible(a = '', b = '') {
  const na = String(a).trim().toLowerCase()
  const nb = String(b).trim().toLowerCase()
  if (!na || !nb) return false
  if (na === nb) return true

  const ta = new Set(normalizeTitleTokens(na))
  const tb = new Set(normalizeTitleTokens(nb))
  if (ta.size === 0 || tb.size === 0) return false

  let overlap = 0
  for (const tok of ta) {
    if (tb.has(tok)) overlap++
  }
  const similarity = overlap / Math.max(ta.size, tb.size)
  return similarity >= 0.65
}

/**
 * Computes stage and topic summary counters from a roadmap document.
 */
export function computeRoadmapMetrics(roadmap) {
  if (!roadmap) {
    return {
      totalStages: 0,
      completedStages: 0,
      totalTopics: 0,
      completedTopicsCount: 0,
      remainingTopicsCount: 0,
      progressPercent: 0,
      currentStageTitle: null,
      activeTopic: null,
      completedTopicItems: [],
    }
  }

  let totalStages = 0
  let completedStages = 0
  let totalTopics = 0
  let completedTopicsCount = 0
  let currentStageTitle = null
  let activeTopic = null
  const completedTopicItems = []

  const lastVisitedId = roadmap.lastVisitedTopicId || roadmap.recommendedTopicId

  for (const st of roadmap.stages || []) {
    const topics = st.topics || []
    if (topics.length > 0) totalStages++
    let stageDone = topics.length > 0

    if (st.stageId === roadmap.currentStageId) {
      currentStageTitle = st.title
    }

    for (const t of topics) {
      totalTopics++
      if (t.status === 'completed') {
        completedTopicsCount++
        completedTopicItems.push({
          topicId: t.topicId,
          title: t.title,
          concept: t.concept || '',
          completedAt: t.completedAt || new Date(),
        })
      } else {
        stageDone = false
      }

      if (lastVisitedId && t.topicId === lastVisitedId) {
        activeTopic = {
          topicId: t.topicId,
          title: t.title,
          concept: t.concept || '',
          status: t.status,
          stageTitle: st.title,
        }
      }
    }

    if (stageDone) completedStages++
  }

  if (!activeTopic && roadmap.stages?.[0]?.topics?.[0]) {
    const first = roadmap.stages[0].topics[0]
    activeTopic = {
      topicId: first.topicId,
      title: first.title,
      concept: first.concept || '',
      status: first.status,
      stageTitle: roadmap.stages[0].title,
    }
  }

  const progressPercent =
    totalTopics > 0 ? Math.round((completedTopicsCount / totalTopics) * 100) : 0

  return {
    totalStages,
    completedStages,
    totalTopics,
    completedTopicsCount,
    remainingTopicsCount: Math.max(0, totalTopics - completedTopicsCount),
    progressPercent,
    currentStageTitle,
    activeTopic,
    completedTopicItems,
  }
}

/**
 * Reconciles previous completed/in-progress topic states onto a newly regenerated roadmap,
 * identifying preserved completed topics as well as added, removed, and reordered topics.
 */
export function reconcileRoadmapProgress({
  previousRoadmap = null,
  newRoadmapData,
  journeyCompletedTopics = [],
}) {
  const prevTopics = []
  if (previousRoadmap?.stages) {
    previousRoadmap.stages.forEach((st, sIdx) => {
      ;(st.topics || []).forEach((t, tIdx) => {
        prevTopics.push({
          topicId: t.topicId,
          title: t.title,
          concept: t.concept || '',
          status: t.status || 'not_started',
          startedAt: t.startedAt || null,
          completedAt: t.completedAt || null,
          linkedSessionId: t.linkedSessionId || null,
          orderKey: sIdx * 100 + tIdx,
        })
      })
    })
  }

  const completedHistoryMap = new Map()
  for (const item of journeyCompletedTopics || []) {
    if (item?.title) {
      completedHistoryMap.set(item.title.trim().toLowerCase(), item)
    }
  }

  const matchedPrevIds = new Set()
  const preservedTopics = []
  const addedTopics = []
  const reorderedTopics = []

  const reconciledStages = (newRoadmapData.stages || []).map((st, sIdx) => {
    const updatedTopics = (st.topics || []).map((t, tIdx) => {
      const newOrderKey = sIdx * 100 + tIdx

      let prevMatch = prevTopics.find(
        (p) => !matchedPrevIds.has(p.topicId) && p.topicId === t.topicId,
      )
      if (!prevMatch) {
        prevMatch = prevTopics.find(
          (p) =>
            !matchedPrevIds.has(p.topicId) &&
            (areTitlesCompatible(p.title, t.title) ||
              (p.concept && t.concept && areTitlesCompatible(p.concept, t.concept))),
        )
      }

      if (prevMatch) {
        matchedPrevIds.add(prevMatch.topicId)
        if (prevMatch.orderKey !== newOrderKey) {
          reorderedTopics.push(t.title)
        }
        if (prevMatch.status === 'completed') {
          preservedTopics.push(t.title)
          return {
            ...t,
            status: 'completed',
            startedAt: prevMatch.startedAt || new Date(),
            completedAt: prevMatch.completedAt || new Date(),
            linkedSessionId: prevMatch.linkedSessionId || null,
          }
        }
        if (prevMatch.status === 'in_progress') {
          return {
            ...t,
            status: 'in_progress',
            startedAt: prevMatch.startedAt || new Date(),
            linkedSessionId: prevMatch.linkedSessionId || null,
          }
        }
        return t
      }

      // Also check journey's canonical completedTopics history
      const histMatch = Array.from(completedHistoryMap.values()).find((h) =>
        areTitlesCompatible(h.title, t.title),
      )
      if (histMatch) {
        preservedTopics.push(t.title)
        return {
          ...t,
          status: 'completed',
          startedAt: histMatch.completedAt || new Date(),
          completedAt: histMatch.completedAt || new Date(),
        }
      }

      addedTopics.push(t.title)
      return t
    })

    return {
      ...st,
      topics: updatedTopics,
    }
  })

  const removedTopics = prevTopics
    .filter((p) => !matchedPrevIds.has(p.topicId))
    .map((p) => p.title)

  // Recompute recommendedTopicId & progressPercent cleanly on reconciled stages
  let total = 0
  let done = 0
  let nextRec = null
  let nextStage = reconciledStages[0]?.stageId || null
  for (const st of reconciledStages) {
    for (const t of st.topics) {
      total++
      if (t.status === 'completed') {
        done++
      } else if (!nextRec) {
        nextRec = t.topicId
        nextStage = st.stageId
      }
    }
  }

  return {
    reconciledRoadmapData: {
      ...newRoadmapData,
      stages: reconciledStages,
      progressPercent: total > 0 ? Math.round((done / total) * 100) : 0,
      recommendedTopicId: nextRec || reconciledStages[0]?.topics?.[0]?.topicId || null,
      currentStageId: nextStage,
    },
    reconciliationSummary: {
      preservedCompletedCount: preservedTopics.length,
      preservedTopics,
      addedTopics,
      removedTopics,
      reorderedTopics,
    },
  }
}

/**
 * Keeps parent LearningJourney synchronized when a roadmap's progress or active topic updates.
 */
export async function syncJourneyWithRoadmap(roadmapDoc, sessionDoc = null) {
  if (!roadmapDoc) return null

  const query = roadmapDoc.journeyId
    ? { _id: roadmapDoc.journeyId, firebaseUid: roadmapDoc.firebaseUid }
    : {
        firebaseUid: roadmapDoc.firebaseUid,
        roleId: roadmapDoc.roleId,
        skillId: roadmapDoc.skillId,
        activeRoadmapId: roadmapDoc._id,
      }

  const journey = await LearningJourney.findOne(query)
  if (!journey) return null

  const metrics = computeRoadmapMetrics(roadmapDoc)
  journey.currentStageId = roadmapDoc.currentStageId || journey.currentStageId
  if (metrics.activeTopic) {
    journey.currentTopicId = metrics.activeTopic.topicId
    journey.currentTopicTitle = metrics.activeTopic.title
  }
  journey.completedTopics = metrics.completedTopicItems
  if (sessionDoc?._id) {
    journey.activeSessionId = sessionDoc._id
  }
  journey.lastAccessedAt = new Date()

  // Never mark completed merely because roadmap exists; mark completed only if all topics completed
  if (metrics.totalTopics > 0 && metrics.completedTopicsCount === metrics.totalTopics) {
    journey.status = 'completed'
  } else if (journey.status === 'completed' || journey.status === 'onboarding_in_progress') {
    journey.status = 'active'
  }

  await journey.save()
  return journey
}

/**
 * Ensures pre-existing PersonalizedRoadmap / SkillAssessment records from before LearningJourney
 * are cleanly wrapped into a persistent LearningJourney document so returning students never lose history.
 */
export async function backfillLegacyJourneyIfNeeded(firebaseUid, roleId, skillId, skillName) {
  const existing = await LearningJourney.findOne({
    firebaseUid,
    roleId,
    skillId,
    status: { $ne: 'archived' },
  }).sort({ updatedAt: -1 })

  if (existing) return existing

  const legacyRoadmap = await PersonalizedRoadmap.findOne({
    firebaseUid,
    roleId,
    skillId,
  }).sort({ updatedAt: -1 })

  if (!legacyRoadmap) return null

  const legacyAssessment = legacyRoadmap.assessmentId
    ? await SkillAssessment.findById(legacyRoadmap.assessmentId)
    : await SkillAssessment.findOne({ firebaseUid, roleId, skillId }).sort({ updatedAt: -1 })

  const metrics = computeRoadmapMetrics(legacyRoadmap)
  const existingCount = await LearningJourney.countDocuments({ firebaseUid, roleId, skillId })

  // Look for any linked LearningSession from roadmap topics
  let linkedSessionId = null
  for (const st of legacyRoadmap.stages || []) {
    const withSess = (st.topics || []).find((t) => t.linkedSessionId)
    if (withSess) {
      linkedSessionId = withSess.linkedSessionId
      break
    }
  }

  const journey = await LearningJourney.create({
    firebaseUid,
    roleId,
    roleTitle: legacyRoadmap.roleTitle,
    skillId,
    skillName: legacyRoadmap.skillName || skillName,
    journeyNumber: existingCount + 1,
    status:
      metrics.totalTopics > 0 && metrics.completedTopicsCount === metrics.totalTopics
        ? 'completed'
        : 'active',
    onboardingResponses: {
      familiarity: legacyAssessment?.selfAssessment?.familiarity || null,
      projectExperience: legacyAssessment?.selfAssessment?.projectExperience || null,
      primaryObjective: legacyAssessment?.selfAssessment?.primaryObjective || null,
      dailyTime: legacyAssessment?.selfAssessment?.dailyTime || null,
      preferredDirection: legacyAssessment?.selfAssessment?.preferredDirection || null,
      updatedAt: legacyAssessment?.selfAssessment?.completedAt || legacyRoadmap.createdAt,
    },
    interpretedProfile: legacyAssessment?.interpretedProfile || {},
    activeAssessmentId: legacyAssessment?._id || null,
    activeRoadmapId: legacyRoadmap._id,
    roadmapVersion: legacyRoadmap.roadmapVersion || 1,
    activeSessionId: linkedSessionId,
    currentStageId: legacyRoadmap.currentStageId || null,
    currentTopicId: metrics.activeTopic?.topicId || null,
    currentTopicTitle: metrics.activeTopic?.title || null,
    completedTopics: metrics.completedTopicItems,
    lastAccessedAt: legacyRoadmap.updatedAt || new Date(),
  })

  legacyRoadmap.journeyId = journey._id
  await legacyRoadmap.save()
  if (legacyAssessment) {
    legacyAssessment.journeyId = journey._id
    await legacyAssessment.save()
  }

  return journey
}

export function serializeJourney(journeyDoc, roadmapDoc = null) {
  if (!journeyDoc) return null
  const metrics = computeRoadmapMetrics(roadmapDoc)
  const obj = typeof journeyDoc.toObject === 'function' ? journeyDoc.toObject() : journeyDoc

  return {
    journeyId: obj._id,
    roleId: obj.roleId,
    roleTitle: obj.roleTitle,
    skillId: obj.skillId,
    skillName: obj.skillName,
    journeyNumber: obj.journeyNumber || 1,
    status: obj.status,
    onboardingResponses: obj.onboardingResponses || {},
    interpretedProfile: obj.interpretedProfile || {},
    activeAssessmentId: obj.activeAssessmentId || null,
    activeRoadmapId: obj.activeRoadmapId || null,
    roadmapVersion: obj.roadmapVersion || 1,
    roadmapHistory: obj.roadmapHistory || [],
    activeSessionId: obj.activeSessionId || null,
    currentStageId: obj.currentStageId || metrics.currentStageTitle,
    currentTopicId: obj.currentTopicId || metrics.activeTopic?.topicId || null,
    currentTopicTitle: obj.currentTopicTitle || metrics.activeTopic?.title || null,
    completedTopics: obj.completedTopics || metrics.completedTopicItems,
    lastReconciliation: obj.lastReconciliation || null,
    lastAccessedAt: obj.lastAccessedAt || obj.updatedAt,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    metrics: {
      totalStages: metrics.totalStages,
      completedStages: metrics.completedStages,
      totalTopics: metrics.totalTopics,
      completedTopicsCount: metrics.completedTopicsCount,
      remainingTopicsCount: metrics.remainingTopicsCount,
      progressPercent: roadmapDoc ? metrics.progressPercent : 0,
      currentStageTitle: metrics.currentStageTitle,
      activeTopic: metrics.activeTopic,
    },
    roadmap: roadmapDoc
      ? { ...(typeof roadmapDoc.toObject === 'function' ? roadmapDoc.toObject() : roadmapDoc), roadmapId: roadmapDoc._id }
      : null,
  }
}
