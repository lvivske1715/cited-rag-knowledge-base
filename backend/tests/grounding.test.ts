import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_ORGANIZATIONS } from '../src/constants/demo';
import { ingestionQueue } from '../src/ingestion/queue';
import { type Organization, sequelize, type User } from '../src/models';
import { loadDemoLibrary } from '../src/seeders/helpers/demoLibrary';
import { uploadDocuments } from '../src/services/document.service';
import { createOrganization, createUser, resetDatabase, signIn } from './helpers';

const QUESTIONS: Record<string, string[]> = {
  'northwind-health': [
    'What is in the sepsis hour-1 bundle?',
    'When must hands be washed with soap instead of alcohol rub?',
    'How is apixaban dosed for atrial fibrillation?',
    'How do we reverse warfarin before urgent surgery?',
  ],
  'harbor-vale': [
    'How long does a client have to pay an invoice under the MSA?',
    'How quickly must custodians acknowledge a litigation hold?',
    'When can either party terminate the master services agreement?',
    'Can client data be pasted into AI tools?',
  ],
};

interface Citation {
  chunkId: string;
  documentId: string;
  pageStart: number | null;
  quotes: string[];
}

interface Workspace {
  slug: string;
  organization: Organization;
  agent: Awaited<ReturnType<typeof signIn>>;
}

const workspaces: Workspace[] = [];

async function ask(workspace: Workspace, question: string) {
  const res = await workspace.agent
    .post('/api/chat/ask')
    .send({ question })
    .buffer(true)
    .parse((stream, callback) => {
      let text = '';

      stream.setEncoding('utf8');
      stream.on('data', (chunk: string) => (text += chunk));
      stream.on('end', () => callback(null, text));
    })
    .expect(200);
  const done = (res.body as string).split('\n\n').find((part) => part.startsWith('event: done'))!;

  return JSON.parse(done.split('\ndata: ')[1]!).message as {
    status: string;
    rejectedCitations: number;
    citations: Citation[];
  };
}

async function chunkOwners(chunkIds: string[]) {
  const [rows] = await sequelize.query(
    `SELECT c.id, c.content, c.organization_id, d.file_type
     FROM document_chunks c JOIN documents d ON d.id = c.document_id
     WHERE c.id = ANY($1::uuid[])`,
    { bind: [chunkIds] },
  );

  return new Map(
    (rows as { id: string; content: string; organization_id: string; file_type: string }[]).map(
      (row) => [row.id, row],
    ),
  );
}

beforeAll(async () => {
  await resetDatabase();

  for (const { slug, name } of DEMO_ORGANIZATIONS) {
    const organization = await createOrganization(name);
    const admin: User = await createUser(organization, 'admin');

    await uploadDocuments(admin, await loadDemoLibrary(slug));
    workspaces.push({ slug, organization, agent: await signIn(admin) });
  }

  await ingestionQueue.onIdle();
}, 60_000);

afterAll(async () => {
  await ingestionQueue.onIdle();
  await sequelize.close();
});

describe('citations on the demo library', () => {
  it('answers every suggested question with citations that quote the asker’s own passages', async () => {
    for (const workspace of workspaces) {
      for (const question of QUESTIONS[workspace.slug]!) {
        const answer = await ask(workspace, question);
        const owners = await chunkOwners(answer.citations.map((c) => c.chunkId));

        expect(answer, question).toMatchObject({ status: 'answered', rejectedCitations: 0 });

        for (const citation of answer.citations) {
          const chunk = owners.get(citation.chunkId)!;

          expect(chunk.organization_id, question).toBe(workspace.organization.id);

          for (const quote of citation.quotes) {
            expect(chunk.content.replace(/\s+/g, ' '), question).toContain(quote);
          }

          if (chunk.file_type === 'pdf') {
            expect(citation.pageStart, question).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
  });

  it('never cites the other organization when asked its questions', async () => {
    const [clinic, firm] = workspaces;

    for (const [asker, other] of [
      [clinic!, firm!],
      [firm!, clinic!],
    ]) {
      for (const question of QUESTIONS[other.slug]!) {
        const answer = await ask(asker, question);
        const owners = await chunkOwners(answer.citations.map((c) => c.chunkId));

        for (const citation of answer.citations) {
          expect(owners.get(citation.chunkId)!.organization_id, question).toBe(
            asker.organization.id,
          );
        }
      }
    }
  });
});
