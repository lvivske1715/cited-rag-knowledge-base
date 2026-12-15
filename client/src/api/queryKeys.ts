import type { DocumentsListParams, QualityPeriod } from './types';

export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    session: () => ['auth', 'session'] as const,
  },
  organization: {
    all: ['organization'] as const,
    members: () => ['organization', 'members'] as const,
  },
  documents: {
    all: ['documents'] as const,
    list: (params: DocumentsListParams) => ['documents', 'list', params] as const,
    stats: () => ['documents', 'stats'] as const,
    detail: (documentId: string) => ['documents', 'detail', documentId] as const,
  },
  chat: {
    all: ['chat'] as const,
    conversations: () => ['chat', 'conversations'] as const,
    conversation: (conversationId: string) => ['chat', 'conversation', conversationId] as const,
  },
  quality: {
    all: ['quality'] as const,
    overview: (days: QualityPeriod) => ['quality', 'overview', days] as const,
    evaluation: () => ['quality', 'evaluation'] as const,
  },
};
