import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { rateLimiter } from '../middleware/rateLimiter.js'
import {
  getPracticeAdaptiveContext,
  getPracticeSession,
  listPracticeHistory,
  retryIncorrectPractice,
  savePracticeAnswer,
  startPracticeSession,
  submitPracticeSession,
} from '../controllers/practiceController.js'

const router = Router()
router.use(requireAuth)

const practiceLimiter = rateLimiter({ windowMs: 60000, maxRequests: 25 })

router.get('/profile', getPracticeAdaptiveContext)
router.get('/history', listPracticeHistory)
router.post('/start', practiceLimiter, startPracticeSession)
router.get('/:practiceSessionId', getPracticeSession)
router.put('/:practiceSessionId/answer', savePracticeAnswer)
router.post('/:practiceSessionId/submit', practiceLimiter, submitPracticeSession)
router.post('/:practiceSessionId/retry-incorrect', practiceLimiter, retryIncorrectPractice)

export default router
