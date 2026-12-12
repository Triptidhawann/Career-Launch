import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { rateLimiter } from '../middleware/rateLimiter.js'
import {
  getRoleAssessmentOverview,
  saveSelfAssessment,
  completeOnboardingAndRoadmap,
  startSkillDiagnostic,
  saveDiagnosticAnswer,
  postponeSkillAssessment,
  submitSkillAssessment,
  getSkillAssessment,
  generateSkillRoadmap,
  getPersonalizedRoadmap,
  listRoleRoadmaps,
  updateRoadmapTopicStatus,
  startLearningFromTopic,
} from '../controllers/assessmentController.js'

const router = Router()

router.use(requireAuth)

const aiAssessmentLimiter = rateLimiter({ windowMs: 60000, maxRequests: 25 })

// Role overview & 5-question onboarding (no mandatory quiz)
router.get('/overview/:roleId', getRoleAssessmentOverview)
router.post('/self-assessment', saveSelfAssessment)
router.post('/onboarding/complete', aiAssessmentLimiter, completeOnboardingAndRoadmap)

// Diagnostic lifecycle (retained strictly for optional non-onboarding use)
router.post('/:assessmentId/diagnostic/start', aiAssessmentLimiter, startSkillDiagnostic)
router.put('/:assessmentId/answer', saveDiagnosticAnswer)
router.post('/:assessmentId/postpone', postponeSkillAssessment)
router.post('/:assessmentId/submit', aiAssessmentLimiter, submitSkillAssessment)
router.get('/:assessmentId', getSkillAssessment)

// Personalized learning roadmap & progress
router.post('/:assessmentId/roadmap/generate', aiAssessmentLimiter, generateSkillRoadmap)
router.get('/roadmaps/:roleId', listRoleRoadmaps)
router.get('/roadmap/:roadmapId', getPersonalizedRoadmap)
router.patch('/roadmap/:roadmapId/topics/:topicId/status', updateRoadmapTopicStatus)
router.post('/roadmap/:roadmapId/start-assistant', startLearningFromTopic)
router.post('/roadmap/:roadmapId/topics/:topicId/start-learning', startLearningFromTopic)

export default router
