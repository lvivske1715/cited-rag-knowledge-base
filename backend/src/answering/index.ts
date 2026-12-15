import { env } from '../config/env';
import { createAnthropicAnswerer } from './anthropic';
import { createExtractiveAnswerer } from './extractive';
import type { Answerer } from './types';

let answerer: Answerer | null = null;

export function getAnswerer(): Answerer {
  answerer ??=
    env.ANSWER_PROVIDER === 'anthropic'
      ? createAnthropicAnswerer(env.ANTHROPIC_MODEL)
      : createExtractiveAnswerer();

  return answerer;
}

export * from './citations';
export type * from './types';
