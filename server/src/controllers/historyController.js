import { PracticeSession } from '../models/PracticeSession.js'
import { InterviewSession } from '../models/InterviewSession.js'
import { buildAdaptiveKnowledgeProfile } from '../services/profile/studentKnowledgeProfileService.js'

const INTERVIEW_CATEGORY_LABELS = {
  skill_technical: 'Skill-Based Technical',
  project_defence: 'Project Defence',
  hr: 'HR & Behavioral',
  mixed: 'Mixed Interview',
  topic_specific: 'Topic-Specific',
}

/**
 * GET /api/history/unified
 * Returns chronological unified history across Quick Practice, Practical Challenges,
 * Mock Interviews, plus knowledge profile summary. Enforces strict firebaseUid isolation.
 */
export async function getUnifiedHistory(req, res) {
  try {
    const firebaseUid = req.user?.uid
    if (!firebaseUid) {
      return res.status(401).json({ error: 'Unauthorized: Missing user authentication.' })
    }

    const { filter = 'all', limit = 40 } = req.query
    const maxItems = Math.min(80, Number(limit) || 40)

    const [practiceDocs, interviewDocs, knowledgeProfile] = await Promise.all([
      filter === 'interview'
        ? Promise.resolve([])
        : PracticeSession.find({
            firebaseUid,
            status: { $ne: 'abandoned' },
            ...(filter === 'quick_practice' || filter === 'practical_challenge'
              ? { mode: filter }
              : {}),
          })
            .sort({ createdAt: -1 })
            .limit(maxItems)
            .lean(),
      filter === 'quick_practice' || filter === 'practical_challenge'
        ? Promise.resolve([])
        : InterviewSession.find({
            firebaseUid,
            status: { $ne: 'abandoned' },
          })
            .sort({ createdAt: -1 })
            .limit(maxItems)
            .select('-turns.evaluation -extractedContext')
            .lean(),
      buildAdaptiveKnowledgeProfile({ firebaseUid }),
    ])

    const items = []

    for (const p of practiceDocs) {
      items.push({
        id: String(p._id),
        kind: p.mode === 'practical_challenge' ? 'practical_challenge' : 'quick_practice',
        categoryLabel: p.mode === 'practical_challenge' ? 'Practical Challenge' : 'Quick Practice',
        title: p.topicTitle ? `${p.skillName}: ${p.topicTitle}` : `${p.skillName} Practice`,
        roleId: p.roleId,
        roleTitle: p.roleTitle,
        skillId: p.skillId,
        skillName: p.skillName,
        topicTitle: p.topicTitle || null,
        difficulty: p.adaptiveDifficulty || p.selectedDifficulty,
        durationSeconds: p.durationSeconds || 0,
        status: p.status,
        score: p.results?.actualScore ?? null,
        band:
          typeof p.results?.actualScore === 'number'
            ? p.results.actualScore >= 80
              ? 'Strong'
              : p.results.actualScore >= 55
                ? 'Developing'
                : 'Needs Revision'
            : 'In Progress',
        feedbackSummary:
          p.results?.summary ||
          `${p.results?.correctCount ?? 0}/${p.questions?.length ?? 0} questions evaluated.`,
        retryNumber: p.retryNumber || 0,
        retryOfId: p.retryOfAttemptId ? String(p.retryOfAttemptId) : null,
        isSimulated: Boolean(p.isSimulated),
        date: p.completedAt || p.createdAt,
        reportPath: `/practice/${p.roleId}?attemptId=${p._id}`,
      })
    }

    for (const iv of interviewDocs) {
      const cat = iv.interviewCategory || 'mixed'
      const label =
        iv.interviewType === 'contextual'
          ? 'Contextual Cross-Questioning'
          : INTERVIEW_CATEGORY_LABELS[cat] || 'Mock Interview'
      const skillNames = (iv.selectedSkills || []).map((s) => s.name).filter(Boolean)

      items.push({
        id: String(iv._id),
        kind: 'interview',
        interviewCategory: cat,
        categoryLabel: label,
        title:
          cat === 'project_defence' && iv.selectedProject?.title
            ? `Project Defence: ${iv.selectedProject.title}`
            : iv.specificTopic
              ? `${label}: ${iv.specificTopic}`
              : iv.sourceConversationTitle || `${iv.roleTitle} Interview`,
        roleId: iv.roleId,
        roleTitle: iv.roleTitle,
        skillName: skillNames.join(', ') || iv.specificTopic || iv.roleTitle,
        topicTitle: iv.specificTopic || iv.selectedProject?.title || null,
        difficulty: iv.experienceLevel || 'intermediate',
        durationSeconds: (iv.durationMinutes || 30) * 60,
        status: iv.status,
        score: iv.finalReport?.overallScore ?? null,
        band: iv.finalReport?.overallBand || (iv.status === 'paused' ? 'Paused' : 'In Progress'),
        feedbackSummary:
          iv.finalReport?.summary ||
          `${iv.turns?.length || 0} question turn(s) recorded.`,
        retryNumber: iv.retryOfSessionId ? 1 : 0,
        retryOfId: iv.retryOfSessionId ? String(iv.retryOfSessionId) : null,
        isSimulated: Boolean(iv.isSimulated),
        date: iv.completedAt || iv.lastActivityAt || iv.createdAt,
        reportPath: `/interview-studio/${iv._id}`,
      })
    }

    items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    return res.status(200).json({
      success: true,
      items: items.slice(0, maxItems),
      knowledgeProfile,
    })
  } catch (error) {
    console.error('[HistoryController] getUnifiedHistory error:', error)
    return res.status(500).json({ error: 'Failed to load unified practice and interview history.' })
  }
}
