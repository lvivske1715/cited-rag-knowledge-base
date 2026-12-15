import { env } from '@/config/env';
import { ApiError } from '../apiClient';
import { apiPaths } from '../apiPaths';
import type { ApiErrorBody, AskInput, ChatStreamEvent } from '../types';

function parseEvent(raw: string): ChatStreamEvent | null {
  let event = '';
  let data = '';

  for (const line of raw.split('\n')) {
    if (line.startsWith('event: ')) {
      event = line.slice(7);
    } else if (line.startsWith('data: ')) {
      data += line.slice(6);
    }
  }

  return event && data ? ({ event, data: JSON.parse(data) } as ChatStreamEvent) : null;
}

export async function askQuestion(
  input: AskInput,
  { signal, onEvent }: { signal: AbortSignal; onEvent: (event: ChatStreamEvent) => void },
) {
  const response = await fetch(`${env.apiUrl}${apiPaths.chat.ask()}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  });

  if (!response.ok || !response.body) {
    const error = (await response.json().catch(() => ({}))) as ApiErrorBody;

    throw new ApiError(
      response.status,
      error.issues?.[0]?.message ?? error.message ?? response.statusText,
      error.code,
    );
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';

  for (;;) {
    const { value, done } = await reader.read();

    if (done) {
      break;
    }

    buffer += value;

    let boundary = buffer.indexOf('\n\n');

    while (boundary !== -1) {
      const event = parseEvent(buffer.slice(0, boundary));

      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf('\n\n');

      if (event) {
        onEvent(event);
      }
    }
  }
}
