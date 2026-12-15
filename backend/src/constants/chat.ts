export const MESSAGE_ROLES = ['user', 'assistant'] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

export const ANSWER_STATUSES = ['answered', 'not_found', 'stopped', 'failed'] as const;
export type AnswerStatus = (typeof ANSWER_STATUSES)[number];

export const MAX_QUESTION_CHARS = 2000;
export const CONVERSATION_TITLE_CHARS = 80;
export const CONVERSATIONS_LIST_LIMIT = 50;

export const RETRIEVAL_TOP_K = 8;
export const RETRIEVAL_CANDIDATES = 40;
/** Reciprocal Rank Fusion constant: 60 is the value from the original RRF paper. */
export const RRF_K = 60;

export const HISTORY_TURNS = 4;

export const NOT_FOUND_TEXT = 'I couldn’t find this in your documents.';
