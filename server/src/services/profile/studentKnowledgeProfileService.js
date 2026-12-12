import { StudentProfile } from '../../models/StudentProfile.js'
import { StudentSkillSelection } from '../../models/StudentSkillSelection.js'
import { LearningJourney } from '../../models/LearningJourney.js'
import { PersonalizedRoadmap } from '../../models/PersonalizedRoadmap.js'
import { LearningSession } from '../../models/LearningSession.js'
import { PracticeSession } from '../../models/PracticeSession.js'
import { InterviewSession } from '../../models/InterviewSession.js'
import { StudentKnowledgeEvidence } from '../../models/StudentKnowledgeEvidence.js'
import { getSkillsByRoleId } from '../../data/roleSkillTaxonomy.js'

const VALID_DIFFICULTIES = ['beginner', 'intermediate', 'advanced']

/**
 * Computes calibrated difficulty recommendation from onboarding level,
 * recent practice performance, repeated mistakes, and student manual preference.
 */
export function computeCalibratedDifficulty({
  requestedDifficulty = null,
  onboardingLevel = null,
  recentPracticeAvg = null,
  repeatedMistakeCount = 0,
  practicalAvg = null,
}) {
  let base = 'beginner'
  if (onboardingLevel === 'advanced') base = 'advanced'
  else if (onboardingLevel === 'intermediate' || onboardingLevel === 'developing') base = 'intermediate'

  if (requestedDifficulty && VALID_DIFFICULTIES.includes(requestedDifficulty)) {
    base = requestedDifficulty
  }

  let recommended = base
  const reasons = []

  const perfSignal =
    recentPracticeAvg !== null && practicalAvg !== null
      ? Math.round((recentPracticeAvg + practicalAvg) / 2)
      : recentPracticeAvg ?? practicalAvg

  if (repeatedMistakeCount >= 2 || (perfSignal !== null && perfSignal < 50)) {
    if (recommended === 'advanced') recommended = 'intermediate'
    else if (recommended === 'intermediate') recommended = 'beginner'
    reasons.push(
      repeatedMistakeCount >= 2
        ? 'Stepping toward clearer fundamentals due to repeated concept misses.'
        : `Adjusting gently toward foundational clarity after ${perfSignal}% recent practice average.`,
    )
  } else if (perfSignal !== null && perfSignal >= 82 && repeatedMistakeCount === 0) {
    if (recommended === 'beginner') recommended = 'intermediate'
    else if (recommended === 'intermediate') recommended = 'advanced'
    reasons.push(
      `Stepping up depth after consistent ${perfSignal}% demonstrated performance.`,
    )
  } else if (onboardingLevel) {
    reasons.push(`Aligned with your ${onboardingLevel} onboarding baseline${requestedDifficulty ? ` and ${requestedDifficulty} selection` : ''}.`)
  } else if (requestedDifficulty) {
    reasons.push(`Calibrated to your selected ${requestedDifficulty} focus level.`)
  } else {
    reasons.push('Starting with balanced fundamentals and applied checks.')
  }

  return {
    recommendedDifficulty: recommended,
    reason: reasons.join(' '),
  }
}

/**
 * Builds the comprehensive Adaptive Student Knowledge Profile by reading real MongoDB evidence
 * and explicitly separating self-reported, exposure/roadmap, practical, practice, and interview signals.
 */
export async function buildAdaptiveKnowledgeProfile({
  firebaseUid,
  roleId = null,
  skillId = null,
  skillName = null,
  topicTitle = null,
  requestedDifficulty = null,
}) {
  const [
    profile,
    selections,
    journeys,
    roadmaps,
    practiceSessions,
    interviewSessions,
    evidenceEntries,
    learningSessions,
  ] = await Promise.all([
    StudentProfile.findOne({ firebaseUid }).lean(),
    StudentSkillSelection.find({ firebaseUid }).lean(),
    LearningJourney.find({ firebaseUid }).sort({ lastAccessedAt: -1 }).limit(12).lean(),
    PersonalizedRoadmap.find({ firebaseUid }).sort({ updatedAt: -1 }).limit(12).lean(),
    PracticeSession.find({ firebaseUid, status: 'completed' }).sort({ completedAt: -1 }).limit(25).lean(),
    InterviewSession.find({ firebaseUid, status: 'completed' }).sort({ completedAt: -1 }).limit(15).lean(),
    StudentKnowledgeEvidence.find({ firebaseUid }).sort({ observedAt: -1 }).limit(50).lean(),
    LearningSession.find({ firebaseUid, status: { $ne: 'deleted' } }).sort({ lastActivityAt: -1 }).limit(15).lean(),
  ])

  const effectiveRoleId =
    roleId ||
    journeys[0]?.roleId ||
    selections[0]?.roleId ||
    'frontend-developer'
  const roleData = getSkillsByRoleId(effectiveRoleId)

  const matchedSelection =
    selections.find((s) => s.roleId === effectiveRoleId) || selections[0] || null

  const selectedTechnologies = Array.from(
    new Set([
      ...(matchedSelection?.selectedSkills || []).map((s) => s.name),
      ...(matchedSelection?.customSkills || []).map((c) => c.name),
      ...(profile?.technologies || []),
    ]),
  ).filter(Boolean)

  const matchingJourney = journeys.find(
    (j) =>
      (!skillId || j.skillId === skillId) &&
      (!roleId || j.roleId === roleId),
  ) || journeys[0] || null

  const completedTopics = []
  let activeTopicTitle = topicTitle || matchingJourney?.currentTopicTitle || null
  for (const rm of roadmaps) {
    for (const st of rm.stages || []) {
      for (const t of st.topics || []) {
        if (t.status === 'completed') {
          completedTopics.push({
            skillName: rm.skillName,
            topicTitle: t.title,
            concept: t.concept || t.title,
          })
        }
      }
    }
  }

  // Filter practice & evidence relevant to requested skill/topic when supplied
  const skillLower = skillName ? skillName.toLowerCase() : null
  const scopedPractice = skillId || skillLower
    ? practiceSessions.filter(
        (p) =>
          (skillId && p.skillId === skillId) ||
          (skillLower && p.skillName?.toLowerCase() === skillLower),
      )
    : practiceSessions

  const quickPracticeList = scopedPractice.filter((p) => p.mode === 'quick_practice')
  const practicalList = scopedPractice.filter((p) => p.mode === 'practical_challenge')

  const avgScore = (list) => {
    const scored = list.filter((x) => typeof x.results?.actualScore === 'number')
    if (scored.length === 0) return null
    return Math.round(scored.reduce((s, x) => s + x.results.actualScore, 0) / scored.length)
  }

  const recentPracticeAvg = avgScore(quickPracticeList)
  const practicalAvg = avgScore(practicalList)

  const weakConceptsMap = new Map()
  const strongConceptsSet = new Set()

  for (const p of scopedPractice.slice(0, 8)) {
    for (const c of p.results?.conceptsRequiringRevision || []) {
      weakConceptsMap.set(c, (weakConceptsMap.get(c) || 0) + 1)
    }
    for (const s of p.results?.strongConcepts || []) {
      strongConceptsSet.add(s)
    }
  }

  let repeatedMistakeCount = 0
  for (const ev of evidenceEntries) {
    if (skillId && ev.skillId !== skillId) continue
    if (ev.outcome === 'weak' || ev.outcome === 'misconception') {
      weakConceptsMap.set(ev.concept, (weakConceptsMap.get(ev.concept) || 0) + 1)
      repeatedMistakeCount += ev.mistakeCountIncrement || 1
    } else if (ev.outcome === 'strong') {
      strongConceptsSet.add(ev.concept)
    }
  }

  for (const iv of interviewSessions.slice(0, 6)) {
    for (const w of iv.finalReport?.keyWeaknesses || []) {
      weakConceptsMap.set(w, (weakConceptsMap.get(w) || 0) + 1)
    }
    for (const c of iv.finalReport?.conversationComparison?.conceptsDemonstratedInInterview || []) {
      strongConceptsSet.add(c)
    }
  }

  const weakConcepts = Array.from(weakConceptsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c)
    .slice(0, 8)
  const demonstratedStrengths = Array.from(strongConceptsSet).slice(0, 8)

  const interviewScores = interviewSessions
    .map((i) => i.finalReport?.overallScore)
    .filter((n) => typeof n === 'number')
  const avgInterviewScore =
    interviewScores.length > 0
      ? Math.round(interviewScores.reduce((a, b) => a + b, 0) / interviewScores.length)
      : null

  const onboardingLevel = matchingJourney?.interpretedProfile?.inferredLevel || null
  const calibration = computeCalibratedDifficulty({
    requestedDifficulty,
    onboardingLevel,
    recentPracticeAvg,
    repeatedMistakeCount,
    practicalAvg,
  })

  const savedProjects = (profile?.projects || []).map((p, idx) => ({
    projectId: p._id ? String(p._id) : `proj-${idx}`,
    title: p.title,
    description: p.description || '',
    technologies: p.technologies || [],
    repoUrl: p.repoUrl || '',
    liveUrl: p.liveUrl || '',
  }))

  const hasAcademicOrExperience = Boolean(
    profile?.education?.college ||
      profile?.education?.degree ||
      profile?.education?.branch ||
      savedProjects.length > 0,
  )

  const missingContextPrompts = []
  if (selectedTechnologies.length === 0) {
    missingContextPrompts.push({
      key: 'primaryFocusSkill',
      prompt: 'Which technology would you like us to focus on primarily in this session?',
      type: 'select_or_text',
      options: (roleData?.skills || []).slice(0, 6).map((s) => s.name),
    })
  }
  if (!onboardingLevel && practiceSessions.length === 0) {
    missingContextPrompts.push({
      key: 'selfConfidenceNote',
      prompt: 'Briefly describe what you have built or studied so far in this area (e.g., coursework, small project, or basics).',
      type: 'text',
    })
  }

  return {
    studentIdentity: {
      fullName: profile?.fullName || 'Student',
      education: profile?.education || {},
      hasWorkExperience: Boolean(profile?.certifications?.length && profile?.careerPreferences?.workType === 'full-time'),
      hasAcademicContext: hasAcademicOrExperience,
      careerTargets: profile?.careerPreferences?.targetRoles || [],
    },
    targetContext: {
      roleId: effectiveRoleId,
      roleTitle: roleData?.roleTitle || matchingJourney?.roleTitle || 'Software Engineer',
      skillId: skillId || matchingJourney?.skillId || null,
      skillName: skillName || matchingJourney?.skillName || selectedTechnologies[0] || null,
      topicTitle: activeTopicTitle,
    },
    selfReportedKnowledge: {
      selectedTechnologies,
      profileSkills: (profile?.skills || []).map((s) => ({ name: s.name, level: s.level })),
      onboardingResponses: matchingJourney?.onboardingResponses || null,
      inferredOnboardingLevel: onboardingLevel,
    },
    roadmapExposure: {
      activeJourneysCount: journeys.filter((j) => j.status === 'active').length,
      completedLessonsCount: completedTopics.length,
      completedTopics: completedTopics.slice(0, 12),
      recentChatTopics: learningSessions
        .map((s) => s.currentLearningContext?.currentTopic || s.title)
        .filter(Boolean)
        .slice(0, 6),
      masteryNote: 'Completed lessons indicate exposure, calibrated against practice and interview demonstrations.',
    },
    demonstratedKnowledge: {
      quickPracticeAttempts: quickPracticeList.length,
      recentPracticeAverage: recentPracticeAvg,
      practicalChallengesCompleted: practicalList.length,
      practicalChallengeAverage: practicalAvg,
      demonstratedStrengths,
      weakConcepts,
      repeatedMistakeCount,
    },
    practicalExperience: {
      savedProjectsCount: savedProjects.length,
      projects: savedProjects,
    },
    interviewPerformance: {
      completedInterviewsCount: interviewSessions.length,
      averageInterviewScore: avgInterviewScore,
      recentBands: interviewSessions.slice(0, 4).map((i) => ({
        category: i.interviewCategory || i.interviewType,
        score: i.finalReport?.overallScore ?? null,
        band: i.finalReport?.overallBand || null,
      })),
    },
    calibration,
    missingContextPrompts,
  }
}

/**
 * Persists structured evidence observations after practice or interview sessions finish.
 */
export async function recordKnowledgeEvidenceBatch({
  firebaseUid,
  roleId,
  skillId,
  skillName,
  evidenceSource,
  sourceId,
  items = [],
}) {
  if (!firebaseUid || !Array.isArray(items) || items.length === 0) return []
  const docs = items
    .filter((item) => item && item.concept && item.outcome)
    .map((item) => ({
      firebaseUid,
      roleId,
      skillId,
      skillName,
      concept: String(item.concept).trim(),
      evidenceSource,
      sourceId: sourceId || null,
      outcome: item.outcome,
      scorePercent: typeof item.scorePercent === 'number' ? item.scorePercent : null,
      mistakeCountIncrement: item.outcome === 'weak' || item.outcome === 'misconception' ? 1 : 0,
      notes: String(item.notes || '').slice(0, 300),
      observedAt: new Date(),
    }))

  if (docs.length === 0) return []
  return StudentKnowledgeEvidence.insertMany(docs)
}
