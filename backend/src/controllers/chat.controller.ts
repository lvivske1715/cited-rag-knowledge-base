import type { Request, Response } from 'express';
import { z } from 'zod';
import { MAX_QUESTION_CHARS } from '../constants/chat';
import * as chatService from '../services/chat.service';
import { HttpError } from '../utils/HttpError';
import { getRequestContext } from '../utils/requestContext';

export const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, 'Type a question')
    .max(MAX_QUESTION_CHARS, `Keep questions under ${MAX_QUESTION_CHARS} characters`),
  conversationId: z.uuid().optional(),
});

const idParamsSchema = z.object({ id: z.uuid() });

function conversationId(req: Request) {
  const parsed = idParamsSchema.safeParse(req.params);

  if (!parsed.success) {
    throw new HttpError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND');
  }

  return parsed.data.id;
}

export async function list(req: Request, res: Response) {
  const { user } = getRequestContext(req);

  res.json({
    conversations: await chatService.listConversations(user),
    assistant: chatService.getAssistantInfo(),
  });
}

export async function get(req: Request, res: Response) {
  const { user } = getRequestContext(req);

  res.json(await chatService.getConversation(user, conversationId(req)));
}

export async function remove(req: Request, res: Response) {
  const { user } = getRequestContext(req);

  await chatService.deleteConversation(user, conversationId(req));
  res.status(204).end();
}

export async function ask(req: Request, res: Response) {
  const { user, organization } = getRequestContext(req);
  const { question, conversationId: id } = req.body as z.infer<typeof askSchema>;
  const conversation = id ? await chatService.findOwnConversation(user, id) : null;
  const controller = new AbortController();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Stops nginx-style proxies from buffering the stream.
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.on('close', () => {
    if (!res.writableFinished) {
      controller.abort();
    }
  });

  const send: chatService.ChatEventSender = (event, data) => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  try {
    await chatService.askQuestion({
      user,
      organization,
      conversation,
      question,
      signal: controller.signal,
      send,
    });
  } catch (error) {
    console.error('Chat stream failed:', error);
    send('error', { message: 'Something went wrong. Try asking again.' });
  }

  res.end();
}
