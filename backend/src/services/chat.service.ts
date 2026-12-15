import {
  type AnswerEvent,
  type AnswerSegment,
  CitationLedger,
  getAnswerer,
  type HistoryTurn,
  type RetrievalTrace,
  type SourcePassage,
  toSourcePassage,
} from '../answering';
import {
  type AnswerStatus,
  CONVERSATION_TITLE_CHARS,
  CONVERSATIONS_LIST_LIMIT,
  HISTORY_TURNS,
  NOT_FOUND_TEXT,
} from '../constants/chat';
import type { Transaction } from 'sequelize';
import { ChatMessage, Conversation, type Organization, type User } from '../models';
import { searchPassages } from '../retrieval/search';
import { HttpError } from '../utils/HttpError';
import { withTenant } from '../utils/withTenant';

const FAILED_TEXT = 'Something went wrong while writing this answer. Try asking again.';
const DECLINED_TEXT = 'The model declined to answer this question.';

export interface PublicConversation {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicMessage = Pick<
  ChatMessage,
  | 'id'
  | 'role'
  | 'content'
  | 'status'
  | 'segments'
  | 'citations'
  | 'rejectedCitations'
  | 'model'
  | 'latencyMs'
  | 'createdAt'
> & { passagesSearched: number | null };

export type ChatEventSender = (event: string, data: object) => void;

export function toPublicConversation(conversation: Conversation): PublicConversation {
  return {
    id: conversation.id,
    title: conversation.title,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

export function toPublicMessage(message: ChatMessage): PublicMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    status: message.status ?? null,
    segments: message.segments ?? null,
    citations: message.citations ?? null,
    rejectedCitations: message.rejectedCitations ?? 0,
    model: message.model ?? null,
    latencyMs: message.latencyMs ?? null,
    passagesSearched: message.retrieval?.length ?? null,
    createdAt: message.createdAt,
  };
}

export function getAssistantInfo() {
  const { provider, model } = getAnswerer();

  return { provider, model };
}

export function titleFromQuestion(question: string) {
  const text = question.replace(/\s+/g, ' ').trim();

  return text.length > CONVERSATION_TITLE_CHARS
    ? `${text.slice(0, CONVERSATION_TITLE_CHARS - 1).trimEnd()}…`
    : text;
}

export async function listConversations(user: User) {
  const conversations = await withTenant(user.organizationId, (transaction) =>
    Conversation.findAll({
      where: { organizationId: user.organizationId, userId: user.id },
      order: [
        ['updatedAt', 'DESC'],
        ['id', 'ASC'],
      ],
      limit: CONVERSATIONS_LIST_LIMIT,
      transaction,
    }),
  );

  return conversations.map(toPublicConversation);
}

async function findConversation(user: User, id: string, transaction: Transaction) {
  const conversation = await Conversation.findOne({
    where: { id, organizationId: user.organizationId, userId: user.id },
    transaction,
  });

  if (!conversation) {
    throw new HttpError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND');
  }

  return conversation;
}

export function findOwnConversation(user: User, id: string) {
  return withTenant(user.organizationId, (transaction) => findConversation(user, id, transaction));
}

export async function getConversation(user: User, id: string) {
  const { conversation, messages } = await withTenant(user.organizationId, async (transaction) => {
    const found = await findConversation(user, id, transaction);

    return {
      conversation: found,
      messages: await ChatMessage.findAll({
        where: { conversationId: found.id, organizationId: user.organizationId },
        order: [
          ['createdAt', 'ASC'],
          ['role', 'ASC'],
        ],
        transaction,
      }),
    };
  });

  return {
    conversation: toPublicConversation(conversation),
    messages: messages.map(toPublicMessage),
  };
}

export function deleteConversation(user: User, id: string) {
  return withTenant(user.organizationId, async (transaction) => {
    const conversation = await findConversation(user, id, transaction);

    await conversation.destroy({ transaction });
  });
}

async function loadHistory(
  conversation: Conversation,
  transaction: Transaction,
): Promise<HistoryTurn[]> {
  const recent = await ChatMessage.findAll({
    where: { conversationId: conversation.id, organizationId: conversation.organizationId },
    attributes: ['role', 'content', 'status'],
    order: [['createdAt', 'DESC']],
    limit: HISTORY_TURNS * 2,
    transaction,
  });
  const turns: HistoryTurn[] = [];
  let answer: ChatMessage | null = null;

  for (const message of recent) {
    if (message.role === 'assistant') {
      answer = message;
    } else if (answer) {
      if (answer.status === 'answered' || answer.status === 'not_found') {
        turns.unshift({ question: message.content, answer: answer.content });
      }

      answer = null;
    }
  }

  return turns;
}

function toTrace(passage: SourcePassage): RetrievalTrace {
  return {
    chunkId: passage.chunkId,
    documentId: passage.documentId,
    score: passage.score,
    similarity: passage.similarity,
    vectorRank: passage.vectorRank,
    textRank: passage.textRank,
  };
}

interface AskParams {
  user: User;
  organization: Organization;
  conversation: Conversation | null;
  question: string;
  signal: AbortSignal;
  send: ChatEventSender;
}

export async function askQuestion({
  user,
  organization,
  conversation: existing,
  question,
  signal,
  send,
}: AskParams) {
  const startedAt = Date.now();
  const { conversation, history, userMessage } = await withTenant(
    organization.id,
    async (transaction) => {
      const current =
        existing ??
        (await Conversation.create(
          { organizationId: organization.id, userId: user.id, title: titleFromQuestion(question) },
          { transaction },
        ));

      return {
        conversation: current,
        history: existing ? await loadHistory(current, transaction) : [],
        userMessage: await ChatMessage.create(
          {
            organizationId: organization.id,
            conversationId: current.id,
            role: 'user',
            content: question,
          },
          { transaction },
        ),
      };
    },
  );

  send('start', {
    conversation: toPublicConversation(conversation),
    userMessage: toPublicMessage(userMessage),
  });

  let segments: AnswerSegment[] = [];
  let passages: SourcePassage[] = [];
  let ledger = new CitationLedger(passages);
  let status: AnswerStatus = 'answered';
  let model: string | null = null;

  const handle = (event: AnswerEvent) => {
    if (event.type === 'block' || segments.length === 0) {
      segments.push({ text: '', citations: [] });
      send('block', {});
    }

    const segment = segments.at(-1)!;

    if (event.type === 'text') {
      segment.text += event.text;
      send('text', { text: event.text });
    } else if (event.type === 'citation') {
      const citation = ledger.verify(event.citation);

      if (citation) {
        if (!segment.citations.includes(citation.n)) {
          segment.citations.push(citation.n);
        }

        send('citation', { citation });
      }
    }
  };

  try {
    const retrievalQuery =
      history.length > 0 ? `${history.at(-1)!.question}\n${question}` : question;

    passages = (await searchPassages(organization.id, retrievalQuery)).map(toSourcePassage);
    ledger = new CitationLedger(passages);
    send('retrieval', {
      passages: passages.length,
      documents: new Set(passages.map(({ documentId }) => documentId)).size,
    });

    if (passages.length === 0) {
      handle({ type: 'block' });
      handle({ type: 'text', text: NOT_FOUND_TEXT });
    } else {
      const answerer = getAnswerer();
      const stream = answerer.answer({
        question,
        history,
        passages,
        organizationName: organization.name,
        signal,
      });

      model = answerer.model;

      let step = await stream.next();

      while (!step.done) {
        handle(step.value);
        step = await stream.next();
      }

      model = step.value.model;

      if (step.value.refused) {
        status = 'failed';
        segments = [{ text: DECLINED_TEXT, citations: [] }];
        ledger = new CitationLedger(passages);
      }
    }

    if (signal.aborted) {
      status = 'stopped';
    }
  } catch (error) {
    if (signal.aborted) {
      status = 'stopped';
    } else {
      console.error('Answer failed:', error);
      status = 'failed';
      segments = [{ text: FAILED_TEXT, citations: [] }];
      ledger = new CitationLedger(passages);
    }
  }

  if (status === 'answered' && ledger.citations.length === 0) {
    status = 'not_found';
  }

  const assistantMessage = await withTenant(organization.id, async (transaction) => {
    const message = await ChatMessage.create(
      {
        organizationId: organization.id,
        conversationId: conversation.id,
        role: 'assistant',
        content: segments.map(({ text }) => text).join(''),
        status,
        segments,
        citations: ledger.citations,
        retrieval: passages.map(toTrace),
        rejectedCitations: ledger.rejected,
        model,
        latencyMs: Date.now() - startedAt,
      },
      { transaction },
    );

    conversation.changed('updatedAt', true);
    await conversation.save({ transaction });

    return message;
  });

  send('done', {
    conversation: toPublicConversation(conversation),
    message: toPublicMessage(assistantMessage),
  });
}
