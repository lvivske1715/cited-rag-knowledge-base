import 'dotenv/config';
import { z } from 'zod';
import { DEFAULT_LOCAL_EMBEDDING_MODEL } from '../constants/documents';

const blankAsUnset = (value: unknown) => (value === '' ? undefined : value);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
  CLIENT_URL: z.url().default('http://localhost:3000'),
  COOKIE_SECURE: z.preprocess(blankAsUnset, z.enum(['true', 'false']).optional()),
  DEMO_PASSWORD: z.string().min(8).default('demo-password'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(100).default(20),
  EMBEDDINGS_PROVIDER: z.enum(['local', 'openai', 'fake']).default('local'),
  LOCAL_EMBEDDING_MODEL: z.string().min(1).default(DEFAULT_LOCAL_EMBEDDING_MODEL),
  MODEL_CACHE_DIR: z.string().min(1).default('.cache/models'),
  OPENAI_API_KEY: z.preprocess(blankAsUnset, z.string().min(1).optional()),
  OPENAI_EMBEDDING_MODEL: z.string().min(1).default('text-embedding-3-small'),
  ANSWER_PROVIDER: z.preprocess(blankAsUnset, z.enum(['anthropic', 'extractive']).optional()),
  ANTHROPIC_API_KEY: z.preprocess(blankAsUnset, z.string().min(1).optional()),
  ANTHROPIC_MODEL: z.string().min(1).default('claude-opus-5-5'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');

  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }

  process.exit(1);
}

if (parsed.data.EMBEDDINGS_PROVIDER === 'openai' && !parsed.data.OPENAI_API_KEY) {
  console.error('❌ EMBEDDINGS_PROVIDER=openai requires OPENAI_API_KEY');
  process.exit(1);
}

export const env = {
  ...parsed.data,
  COOKIE_SECURE: parsed.data.COOKIE_SECURE
    ? parsed.data.COOKIE_SECURE === 'true'
    : parsed.data.NODE_ENV === 'production',
  ANSWER_PROVIDER:
    parsed.data.ANSWER_PROVIDER ?? (parsed.data.ANTHROPIC_API_KEY ? 'anthropic' : 'extractive'),
};
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
