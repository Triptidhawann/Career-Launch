import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { rateLimiter } from '../middleware/rateLimiter.js'
import {
  archiveJourney,
  completeJourneyOnboarding,
  getJourneyOverview,
  getSkillJourney,
  resumeJourney,
  saveJourneyOnboardingDraft,
  startNewJourney,
  updateJourneyPreferences,
} from '../controllers/journeyController.js'

const router = Router()
router.use(requireAuth)

const aiJourneyLimiter = rateLimiter({ windowMs: 60000, maxRequests: 25 })

router.get('/overview', getJourneyOverview)
router.get('/skill/:roleId/:skillId', getSkillJourney)
router.post('/start-new', startNewJourney)
router.put('/:journeyId/onboarding-draft', saveJourneyOnboardingDraft)
router.post('/complete-onboarding', aiJourneyLimiter, completeJourneyOnboarding)
router.put('/:journeyId/preferences', aiJourneyLimiter, updateJourneyPreferences)
router.post('/:journeyId/resume', resumeJourney)
router.patch('/:journeyId/archive', archiveJourney)

export default router
