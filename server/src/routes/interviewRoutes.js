import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { rateLimiter } from '../middleware/rateLimiter.js'
import {
  startContextualInterview,
  beginContextualInterview,
  getInterviewStudioContext,
  startStandaloneInterview,
  listInterviewSessions,
  getInterviewSession,
  submitInterviewAnswer,
  requestInterviewHint,
  skipInterviewQuestion,
  pauseInterviewSession,
  retryInterviewSession,
  concludeInterview,
  getInterviewReport,
} from '../controllers/interviewController.js'

const router = Router()

const interviewLimiter = rateLimiter({ windowMs: 60000, maxRequests: 25 })

// Personalized Mock Interview Studio & Contextual Cross-Questioning Routes
router.get('/studio/context', requireAuth, getInterviewStudioContext)
router.post('/contextual/start', requireAuth, startContextualInterview)
router.post('/sessions/:id/begin', requireAuth, interviewLimiter, beginContextualInterview)
router.post('/studio/start', requireAuth, interviewLimiter, startStandaloneInterview)
router.get('/sessions', requireAuth, listInterviewSessions)
router.get('/sessions/:id', requireAuth, getInterviewSession)
router.post('/sessions/:id/answer', requireAuth, interviewLimiter, submitInterviewAnswer)
router.post('/sessions/:id/hint', requireAuth, interviewLimiter, requestInterviewHint)
router.post('/sessions/:id/skip', requireAuth, interviewLimiter, skipInterviewQuestion)
router.post('/sessions/:id/pause', requireAuth, pauseInterviewSession)
router.post('/sessions/:id/retry', requireAuth, interviewLimiter, retryInterviewSession)
router.post('/sessions/:id/conclude', requireAuth, concludeInterview)
router.get('/sessions/:id/report', requireAuth, getInterviewReport)

export default router
