import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ingestionQueue } from '../src/ingestion/queue';
import { type Organization, sequelize, type User } from '../src/models';
import { createOrganization, createUser, resetDatabase, signIn } from './helpers';

const POLICY_MD = `# Hand Hygiene Policy

## Method

Rub hands with alcohol-based rub for 20 to 30 seconds until dry. Wash with soap and water when hands are visibly soiled.

## Audits

Each unit performs 30 observations every month.`;

type Agent = Awaited<ReturnType<typeof signIn>>;

interface StreamEvent {
  event: string;
  data: Record<string, unknown>;
}

function parseEvents(body: string): StreamEvent[] {
  return body
    .split('\n\n')
    .filter((chunk) => chunk.trim())
    .map((chunk) => ({
      event: /^event: (.+)$/m.exec(chunk)![1]!,
      data: JSON.parse(/^data: (.+)$/m.exec(chunk)![1]!),
    }));
}

async function ask(agent: Agent, question: string, conversationId?: string) {
  const res = await agent
    .post('/api/chat/ask')
    .send({ question, conversationId })
    .buffer(true)
    .parse((stream, callback) => {
      let text = '';

      stream.setEncoding('utf8');
      stream.on('data', (chunk: string) => (text += chunk));
      stream.on('end', () => callback(null, text));
    })
    .expect(200)
    .expect('Content-Type', /text\/event-stream/);
  const events = parseEvents(res.body as string);
  const done = events.find(({ event }) => event === 'done')!.data;

  return {
    events,
    conversation: done.conversation as { id: string; title: string },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    message: done.message as any,
  };
}

async function addPolicy(agent: Agent) {
  await agent
    .post('/api/documents')
    .attach('files', Buffer.from(POLICY_MD), 'hand_hygiene.md')
    .expect(201);
  await ingestionQueue.onIdle();
}

let clinic: Organization;
let clinicAdmin: User;
let admin: Agent;

beforeEach(async () => {
  await resetDatabase();
  clinic = await createOrganization('Clinic');
  clinicAdmin = await createUser(clinic, 'admin');
  admin = await signIn(clinicAdmin);
});

afterAll(async () => {
  await ingestionQueue.onIdle();
  await sequelize.close();
});

describe('asking a question', () => {
  it('streams an answer whose citations point at the retrieved passage', async () => {
    await addPolicy(admin);

    const { events, message, conversation } = await ask(
      admin,
      'How long should I rub hands with alcohol-based rub?',
    );

    expect(events.map(({ event }) => event)).toEqual(
      expect.arrayContaining(['start', 'retrieval', 'block', 'text', 'citation', 'done']),
    );
    expect(message).toMatchObject({
      role: 'assistant',
      status: 'answered',
      rejectedCitations: 0,
      model: 'extractive',
    });
    expect(message.citations[0]).toMatchObject({
      n: 1,
      documentTitle: 'Hand Hygiene Policy',
      heading: 'Method',
    });
    expect(message.citations[0].quotes[0]).toContain('20 to 30 seconds');
    expect(message.segments.some((s: { citations: number[] }) => s.citations.includes(1))).toBe(
      true,
    );
    expect(conversation.title).toBe('How long should I rub hands with alcohol-based rub?');

    const passage = await admin
      .get(`/api/documents/${message.citations[0].documentId}`)
      .expect(200);
    const cited = passage.body.chunks.find(
      (chunk: { id: string }) => chunk.id === message.citations[0].chunkId,
    );

    expect(cited.content.replace(/\s+/g, ' ')).toContain(message.citations[0].quotes[0]);
  });

  it('says so instead of answering when the documents don’t cover the question', async () => {
    await addPolicy(admin);

    const { message } = await ask(admin, 'When is the office closed for holidays?');

    expect(message).toMatchObject({ status: 'not_found', citations: [] });
    expect(message.content).toMatch(/couldn’t find this in your documents/);
  });

  it('answers "not found" from an empty library without calling a model', async () => {
    const { message } = await ask(admin, 'What is the sepsis bundle?');

    expect(message).toMatchObject({ status: 'not_found', passagesSearched: 0, model: null });
  });

  it('keeps follow-up questions in one conversation', async () => {
    await addPolicy(admin);

    const first = await ask(admin, 'How long should hands be rubbed?');
    const second = await ask(
      admin,
      'How many audit observations per month?',
      first.conversation.id,
    );

    expect(second.conversation.id).toBe(first.conversation.id);
    expect(second.message.status).toBe('answered');

    const detail = await admin.get(`/api/chat/conversations/${first.conversation.id}`).expect(200);

    expect(detail.body.messages.map((m: { role: string }) => m.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
    ]);

    const list = await admin.get('/api/chat/conversations').expect(200);

    expect(list.body.conversations).toHaveLength(1);
    expect(list.body.assistant).toEqual({ provider: 'extractive', model: 'extractive' });
  });

  it('rejects a blank question', async () => {
    await admin.post('/api/chat/ask').send({ question: '   ' }).expect(400);
  });

  it('deletes a conversation', async () => {
    const { conversation } = await ask(admin, 'Anything?');

    await admin.delete(`/api/chat/conversations/${conversation.id}`).expect(204);
    await admin.get(`/api/chat/conversations/${conversation.id}`).expect(404);
  });
});

describe('isolation', () => {
  it('never retrieves or cites another organization’s documents', async () => {
    await addPolicy(admin);

    const firm = await createOrganization('Firm');
    const lawyer = await signIn(await createUser(firm, 'admin'));
    const { message } = await ask(lawyer, 'How long should I rub hands with alcohol-based rub?');

    expect(message).toMatchObject({ status: 'not_found', citations: [], passagesSearched: 0 });
  });

  it('hides a conversation from other tenants and from other members', async () => {
    const { conversation } = await ask(admin, 'What is our hand hygiene method?');
    const colleague = await signIn(await createUser(clinic, 'member'));
    const outsider = await signIn(await createUser(await createOrganization('Firm'), 'admin'));

    for (const agent of [colleague, outsider]) {
      await agent.get(`/api/chat/conversations/${conversation.id}`).expect(404);
      await agent.delete(`/api/chat/conversations/${conversation.id}`).expect(404);
      await agent
        .post('/api/chat/ask')
        .send({ question: 'And then?', conversationId: conversation.id })
        .expect(404);

      const list = await agent.get('/api/chat/conversations').expect(200);

      expect(list.body.conversations).toEqual([]);
    }
  });
});
