export type AnswerStatus = 'answered' | 'not_found' | 'stopped' | 'failed';

export interface Citation {
  n: number;
  chunkId: string;
  documentId: string;
  documentTitle: string;
  heading: string | null;
  pageStart: number | null;
  pageEnd: number | null;
  quotes: string[];
}

export interface AnswerSegment {
  text: string;
  citations: number[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: AnswerStatus | null;
  segments: AnswerSegment[] | null;
  citations: Citation[] | null;
  rejectedCitations: number;
  model: string | null;
  latencyMs: number | null;
  passagesSearched: number | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantInfo {
  provider: 'anthropic' | 'extractive';
  model: string;
}

export interface ConversationsResponse {
  conversations: Conversation[];
  assistant: AssistantInfo;
}

export interface ConversationDetailResponse {
  conversation: Conversation;
  messages: ChatMessage[];
}

export interface AskInput {
  question: string;
  conversationId?: string;
}

export type ChatStreamEvent =
  | { event: 'start'; data: { conversation: Conversation; userMessage: ChatMessage } }
  | { event: 'retrieval'; data: { passages: number; documents: number } }
  | { event: 'block'; data: Record<string, never> }
  | { event: 'text'; data: { text: string } }
  | { event: 'citation'; data: { citation: Citation } }
  | { event: 'done'; data: { conversation: Conversation; message: ChatMessage } }
  | { event: 'error'; data: { message: string } };
