import type { Request, Response } from 'express';
import { z } from 'zod';
import * as qualityService from '../services/quality.service';
import { HttpError } from '../utils/HttpError';
import { getRequestContext } from '../utils/requestContext';

export const overviewQuerySchema = z.object({
  days: z.coerce
    .number()
    .refine((days) => [7, 30, 90].includes(days), 'Choose 7, 30 or 90 days')
    .default(30),
});

export const caseSchema = z.object({
  question: z.string().trim().min(5, 'Write the question in full').max(500),
  documentId: z.uuid('Choose a document'),
  heading: z.string().trim().max(300).nullish(),
});

const idParamsSchema = z.object({ id: z.uuid() });

export async function overview(req: Request, res: Response) {
  const { organization } = getRequestContext(req);
  const { days } = overviewQuerySchema.parse(req.query);

  res.json(await qualityService.getOverview(organization.id, days));
}

export async function evaluation(req: Request, res: Response) {
  const { organization } = getRequestContext(req);

  res.json(await qualityService.getEvaluation(organization.id));
}

export async function run(req: Request, res: Response) {
  const { user } = getRequestContext(req);

  res.status(201).json({ run: await qualityService.runEvaluation(user) });
}

export async function addCase(req: Request, res: Response) {
  const { user } = getRequestContext(req);

  res
    .status(201)
    .json({ case: await qualityService.addCase(user, req.body as z.infer<typeof caseSchema>) });
}

export async function removeCase(req: Request, res: Response) {
  const { user } = getRequestContext(req);
  const parsed = idParamsSchema.safeParse(req.params);

  if (!parsed.success) {
    throw new HttpError(404, 'Golden question not found', 'EVALUATION_CASE_NOT_FOUND');
  }

  await qualityService.deleteCase(user, parsed.data.id);
  res.status(204).end();
}
