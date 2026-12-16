import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { SESSION_COOKIE } from '../middlewares/auth';
import { loginWithPassword } from '../services/auth.service';
import { toPublicOrganization } from '../services/organization.service';
import { SESSION_TTL_MS } from '../services/token.service';
import { toPublicUser } from '../services/user.service';
import { getRequestContext } from '../utils/requestContext';

export const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password').max(200),
});

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'lax',
  path: '/',
};

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const { user, token } = await loginWithPassword(email, password);

  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
  res.json({ user: toPublicUser(user), organization: toPublicOrganization(user.organization!) });
}

export function me(req: Request, res: Response) {
  const { user, organization } = getRequestContext(req);

  res.json({ user: toPublicUser(user), organization: toPublicOrganization(organization) });
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
}
