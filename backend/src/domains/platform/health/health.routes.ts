import { Router } from 'express';
import { getHealth, getReadiness } from './health.controller';

const router = Router();

// GET / health endpoint
router.get('/', getHealth);
router.get('/ready', getReadiness);

export default router;
