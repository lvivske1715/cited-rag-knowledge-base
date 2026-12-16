export const DOCUMENT_FILE_TYPES = ['pdf', 'docx', 'txt', 'md'] as const;
export type DocumentFileType = (typeof DOCUMENT_FILE_TYPES)[number];

export const DOCUMENT_STATUSES = ['queued', 'processing', 'ready', 'failed'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

/** List filters; `indexing` covers both queued and processing. */
export const DOCUMENT_STATUS_FILTERS = ['ready', 'indexing', 'failed'] as const;
export type DocumentStatusFilter = (typeof DOCUMENT_STATUS_FILTERS)[number];

export const MIME_TYPES: Record<DocumentFileType, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
};

export const MAX_FILES_PER_UPLOAD = 10;

/** Vector width shared by every embedding provider (bge-small, and OpenAI with `dimensions`). */
export const EMBEDDING_DIMENSIONS = 384;

export const DEFAULT_LOCAL_EMBEDDING_MODEL = 'Xenova/bge-small-en-v1.5';

/**
 * Chunk sizes in characters. ~1,000 chars (≈200 tokens) keeps one idea per chunk,
 * which makes citations precise; the overlap stops a fact from being split in two.
 */
export const CHUNK_TARGET_CHARS = 1000;
export const CHUNK_MAX_CHARS = 1400;
export const CHUNK_MIN_CHARS = 200;
export const CHUNK_OVERLAP_CHARS = 180;
