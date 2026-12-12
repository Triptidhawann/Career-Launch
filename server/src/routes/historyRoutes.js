import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { getUnifiedHistory } from '../controllers/historyController.js'

const router = Router()
router.use(requireAuth)

router.get('/unified', getUnifiedHistory)

export default router
