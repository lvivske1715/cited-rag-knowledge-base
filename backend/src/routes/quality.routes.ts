import { Router } from 'express';
import * as quality from '../controllers/quality.controller';
import { requireAuth, requireRole } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';

export const qualityRouter = Router();

qualityRouter.use(requireAuth);
qualityRouter.get('/overview', quality.overview);
qualityRouter.get('/evaluation', quality.evaluation);
qualityRouter.post('/evaluation/runs', requireRole('admin'), quality.run);
qualityRouter.post(
  '/evaluation/cases',
  requireRole('admin'),
  validateBody(quality.caseSchema),
  quality.addCase,
);
qualityRouter.delete('/evaluation/cases/:id', requireRole('admin'), quality.removeCase);
