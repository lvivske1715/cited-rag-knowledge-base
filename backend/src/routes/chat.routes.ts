import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isTest } from '../config/env';
import * as chat from '../controllers/chat.controller';
import { requireAuth } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';

const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  skip: () => isTest,
  keyGenerator: (req) => req.user!.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'You’re asking faster than Cited can answer. Wait a minute and try again.',
    code: 'RATE_LIMITED',
  },
});

export const chatRouter = Router();

chatRouter.use(requireAuth);
chatRouter.get('/conversations', chat.list);
chatRouter.get('/conversations/:id', chat.get);
chatRouter.delete('/conversations/:id', chat.remove);
chatRouter.post('/ask', askLimiter, validateBody(chat.askSchema), chat.ask);
