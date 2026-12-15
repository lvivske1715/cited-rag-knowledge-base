import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ingestionQueue } from '../src/ingestion/queue';
import { type Organization, sequelize } from '../src/models';
import { createOrganization, createUser, resetDatabase, signIn } from './helpers';

const POLICY_MD = `# Data Policy

## Retention

Client files are kept for seven years after the matter closes, then securely destroyed.

## Encryption

Laptops and phones must use full-disk encryption and a passcode.`;

type Agent = Awaited<ReturnType<typeof signIn>>;

async function addDocument(agent: Agent) {
  const res = await agent
    .post('/api/documents')
    .attach('files', Buffer.from(POLICY_MD), 'policy.md')
    .expect(201);

  await ingestionQueue.onIdle();

  return res.body.documents[0].id as string;
}

async function ask(agent: Agent, question: string) {
  await agent
    .post('/api/chat/ask')
    .send({ question })
    .buffer(true)
    .parse((stream, callback) => {
      stream.on('data', () => undefined);
      stream.on('end', () => callback(null, null));
    })
    .expect(200);
}

let firm: Organization;
let admin: Agent;
let member: Agent;
let documentId: string;

beforeEach(async () => {
  await resetDatabase();
  firm = await createOrganization('Firm');
  admin = await signIn(await createUser(firm, 'admin'));
  member = await signIn(await createUser(firm, 'member'));
  documentId = await addDocument(admin);
});

afterAll(async () => {
  await ingestionQueue.onIdle();
  await sequelize.close();
});

describe('golden questions and benchmark runs', () => {
  it('scores each search mode against labelled questions', async () => {
    await admin
      .post('/api/quality/evaluation/cases')
      .send({ question: 'How long are client files kept?', documentId, heading: 'Retention' })
      .expect(201);
    await admin
      .post('/api/quality/evaluation/cases')
      .send({ question: 'Do laptops need encryption?', documentId, heading: 'Encryption' })
      .expect(201);

    const { body } = await admin.post('/api/quality/evaluation/runs').expect(201);

    expect(body.run).toMatchObject({
      k: 8,
      caseCount: 2,
      embeddingModel: 'fake:bow-384',
      stale: false,
      metrics: { hybrid: { hitAt1: 1, hitAtK: 1, mrr: 1 }, text: { hitAt1: 1 } },
    });
    expect(body.run.results.map((r: { ranks: { hybrid: number } }) => r.ranks.hybrid)).toEqual([
      1, 1,
    ]);

    const evaluation = await member.get('/api/quality/evaluation').expect(200);

    expect(evaluation.body.cases).toHaveLength(2);
    expect(evaluation.body.cases[0]).toMatchObject({ documentTitle: 'Data Policy' });
    expect(evaluation.body.latestRun).toMatchObject({ id: body.run.id, stale: false });
    expect(evaluation.body.runs).toHaveLength(1);
  });

  it('marks the latest run stale when the questions change', async () => {
    const created = await admin
      .post('/api/quality/evaluation/cases')
      .send({ question: 'How long are client files kept?', documentId })
      .expect(201);

    await admin.post('/api/quality/evaluation/runs').expect(201);
    await admin.delete(`/api/quality/evaluation/cases/${created.body.case.id}`).expect(204);

    const { body } = await admin.get('/api/quality/evaluation').expect(200);

    expect(body.cases).toEqual([]);
    expect(body.latestRun.stale).toBe(true);
  });

  it('needs at least one golden question to run', async () => {
    const { body } = await admin.post('/api/quality/evaluation/runs').expect(400);

    expect(body.code).toBe('NO_EVALUATION_CASES');
  });

  it('lets only admins change questions or run the benchmark', async () => {
    await member
      .post('/api/quality/evaluation/cases')
      .send({ question: 'How long are client files kept?', documentId })
      .expect(403);
    await member.post('/api/quality/evaluation/runs').expect(403);
  });

  it('keeps golden questions and runs inside the organization', async () => {
    await admin
      .post('/api/quality/evaluation/cases')
      .send({ question: 'How long are client files kept?', documentId })
      .expect(201);
    await admin.post('/api/quality/evaluation/runs').expect(201);

    const outsider = await signIn(await createUser(await createOrganization('Clinic'), 'admin'));
    const { body } = await outsider.get('/api/quality/evaluation').expect(200);

    expect(body).toEqual({ cases: [], latestRun: null, runs: [] });

    const foreign = await outsider
      .post('/api/quality/evaluation/cases')
      .send({ question: 'How long are client files kept?', documentId })
      .expect(404);

    expect(foreign.body.code).toBe('DOCUMENT_NOT_FOUND');
  });
});

describe('answer metrics', () => {
  it('summarizes answers, citations and where cited passages ranked', async () => {
    await ask(member, 'How long are client files kept?');
    await ask(member, 'Do laptops need encryption?');
    await ask(admin, 'What is the parking policy for visitors?');

    const { body } = await admin.get('/api/quality/overview').query({ days: 7 }).expect(200);

    expect(body.totals).toMatchObject({
      questions: 3,
      answered: 2,
      notFound: 1,
      incomplete: 0,
      rejectedCitations: 0,
    });
    expect(body.totals.citations).toBeGreaterThanOrEqual(2);
    expect(body.daily).toHaveLength(7);
    expect(body.daily.at(-1)).toMatchObject({ answered: 2, notFound: 1 });
    expect(body.citedRanks).toHaveLength(8);
    expect(body.citedRanks[0].citations).toBeGreaterThan(0);
    expect(body.topDocuments[0]).toMatchObject({ title: 'Data Policy', available: true });

    const outsider = await signIn(await createUser(await createOrganization('Clinic'), 'admin'));
    const other = await outsider.get('/api/quality/overview').expect(200);

    expect(other.body.totals.questions).toBe(0);
    expect(other.body.topDocuments).toEqual([]);
  });

  it('accepts only 7, 30 or 90 days', async () => {
    await admin.get('/api/quality/overview').query({ days: 12 }).expect(400);
  });
});
