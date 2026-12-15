import { QueryTypes, type Transaction } from 'sequelize';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ingestionQueue } from '../src/ingestion/queue';
import { type Organization, sequelize } from '../src/models';
import { searchPassages } from '../src/retrieval/search';
import { TENANT_ROLE, withTenant } from '../src/utils/withTenant';
import { createOrganization, createUser, resetDatabase, signIn } from './helpers';

type Agent = Awaited<ReturnType<typeof signIn>>;

async function addDocument(agent: Agent, name: string, content: string) {
  const res = await agent
    .post('/api/documents')
    .attach('files', Buffer.from(content), name)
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

function select<T>(transaction: Transaction, sql: string, bind: unknown[] = []) {
  return sequelize.query(sql, { bind, transaction, raw: true }).then(([rows]) => rows as T[]);
}

const TABLES = [
  'documents',
  'document_chunks',
  'conversations',
  'chat_messages',
  'evaluation_cases',
  'evaluation_runs',
];

let clinic: Organization;
let firm: Organization;
let clinicDocument: string;
let firmDocument: string;

beforeEach(async () => {
  await resetDatabase();
  clinic = await createOrganization('Clinic');
  firm = await createOrganization('Firm');

  const nurse = await signIn(await createUser(clinic, 'admin'));
  const lawyer = await signIn(await createUser(firm, 'admin'));

  clinicDocument = await addDocument(
    nurse,
    'sepsis.md',
    '# Sepsis\n\n## Bundle\n\nGive broad-spectrum antibiotics within one hour of recognition.',
  );
  firmDocument = await addDocument(
    lawyer,
    'msa.md',
    '# Services Agreement\n\n## Payment\n\nInvoices are payable within thirty days of receipt.',
  );
  await ask(nurse, 'When are antibiotics given?');
  await ask(lawyer, 'When are invoices payable?');

  for (const [agent, documentId] of [
    [nurse, clinicDocument],
    [lawyer, firmDocument],
  ] as const) {
    await agent
      .post('/api/quality/evaluation/cases')
      .send({ question: 'What does this say?', documentId })
      .expect(201);
    await agent.post('/api/quality/evaluation/runs').expect(201);
  }
});

afterAll(async () => {
  await ingestionQueue.onIdle();
  await sequelize.close();
});

describe('row-level security', () => {
  it.each(TABLES)(
    'shows each tenant only its own rows in %s, even without a WHERE',
    async (table) => {
      for (const org of [clinic, firm]) {
        const rows = await withTenant(org.id, (t) =>
          select<{ organization_id: string }>(t, `SELECT organization_id FROM ${table}`),
        );

        expect(rows.length).toBeGreaterThan(0);
        expect(new Set(rows.map((row) => row.organization_id))).toEqual(new Set([org.id]));
      }
    },
  );

  it('hides original files that belong to another tenant', async () => {
    const files = await withTenant(clinic.id, (t) =>
      select<{ document_id: string }>(t, 'SELECT document_id FROM document_files'),
    );

    expect(files.map((f) => f.document_id)).toEqual([clinicDocument]);
  });

  it('returns nothing when the restricted role has no tenant set', async () => {
    const counts = await sequelize.transaction(async (t) => {
      await sequelize.query(`SELECT set_config('role', $1, true)`, {
        bind: [TENANT_ROLE],
        transaction: t,
      });

      const results: { n: number }[][] = [];

      for (const table of TABLES) {
        results.push(await select<{ n: number }>(t, `SELECT count(*)::int AS n FROM ${table}`));
      }

      return results;
    });

    expect(counts.map(([row]) => row!.n)).toEqual(TABLES.map(() => 0));
  });

  it('cannot update or delete another tenant’s rows', async () => {
    await withTenant(clinic.id, async (t) => {
      await sequelize.query(`UPDATE documents SET title = 'hijacked' WHERE id = $1`, {
        bind: [firmDocument],
        transaction: t,
      });
      await sequelize.query('DELETE FROM document_chunks WHERE document_id = $1', {
        bind: [firmDocument],
        transaction: t,
      });
    });

    const [[document], [chunks]] = await Promise.all([
      sequelize.query('SELECT title FROM documents WHERE id = $1', {
        bind: [firmDocument],
        type: QueryTypes.SELECT,
      }),
      sequelize.query('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', {
        bind: [firmDocument],
        type: QueryTypes.SELECT,
      }),
    ]);

    expect(document).toEqual({ title: 'Services Agreement' });
    expect(chunks).toEqual({ n: 1 });
  });

  it('refuses to write a row into another tenant', async () => {
    const user = await createUser(firm, 'member');

    await expect(
      withTenant(clinic.id, (t) =>
        sequelize.query(
          `INSERT INTO conversations (organization_id, user_id, title) VALUES ($1, $2, 'x')`,
          { bind: [firm.id, user.id], transaction: t },
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('gives the restricted role read-only access to users and organizations', async () => {
    await expect(
      withTenant(clinic.id, (t) => sequelize.query('DELETE FROM users', { transaction: t })),
    ).rejects.toThrow(/permission denied/);
  });
});

describe('retrieval', () => {
  it('never returns another tenant’s passages, even for a matching query', async () => {
    const passages = await searchPassages(clinic.id, 'invoices payable within thirty days');

    expect(passages.every((p) => p.documentId === clinicDocument)).toBe(true);

    const firmPassages = await searchPassages(firm.id, 'invoices payable within thirty days');

    expect(firmPassages.map((p) => p.documentId)).toContain(firmDocument);
  });
});
