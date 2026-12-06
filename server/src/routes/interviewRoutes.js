import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { rateLimiter } from '../middleware/rateLimiter.js'
import {
  startContextualInterview,
  beginContextualInterview,
  startStandaloneInterview,
  listInterviewSessions,
  getInterviewSession,
  submitInterviewAnswer,
  requestInterviewHint,
  skipInterviewQuestion,
  concludeInterview,
  getInterviewReport,
} from '../controllers/interviewController.js'

const router = Router()

// Rate limiter for interview answering and question generation (max 25 requests per minute)
const interviewLimiter = rateLimiter({ windowMs: 60000, maxRequests: 25 })

// Phase 3.4: Technical Interview & Adaptive Cross-Questioning Routes
router.post('/contextual/start', requireAuth, startContextualInterview)
router.post('/sessions/:id/begin', requireAuth, interviewLimiter, beginContextualInterview)
router.post('/studio/start', requireAuth, startStandaloneInterview)
router.get('/sessions', requireAuth, listInterviewSessions)
router.get('/sessions/:id', requireAuth, getInterviewSession)
router.post('/sessions/:id/answer', requireAuth, interviewLimiter, submitInterviewAnswer)
router.post('/sessions/:id/hint', requireAuth, interviewLimiter, requestInterviewHint)
router.post('/sessions/:id/skip', requireAuth, interviewLimiter, skipInterviewQuestion)
router.post('/sessions/:id/conclude', requireAuth, concludeInterview)
router.get('/sessions/:id/report', requireAuth, getInterviewReport)

export default router
