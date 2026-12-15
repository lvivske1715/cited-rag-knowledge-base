import { Router } from 'express';
import { sequelize } from '../models';
import { authRouter } from './auth.routes';
import { chatRouter } from './chat.routes';
import { documentsRouter } from './documents.routes';
import { organizationRouter } from './organization.routes';
import { qualityRouter } from './quality.routes';

export const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await sequelize.query('SELECT 1');
    res.json({ status: 'ok', db: 'ok' });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'unreachable' });
  }
});

router.use('/auth', authRouter);
router.use('/organization', organizationRouter);
router.use('/documents', documentsRouter);
router.use('/chat', chatRouter);
router.use('/quality', qualityRouter);
