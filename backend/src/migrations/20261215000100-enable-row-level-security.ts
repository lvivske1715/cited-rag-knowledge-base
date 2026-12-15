import type { Migration } from '../config/umzug';

const TENANT_TABLES = ['documents', 'document_chunks', 'conversations', 'chat_messages'];
const ALL_TABLES = [...TENANT_TABLES, 'document_files'];

export const up: Migration = async ({ context: qi }) => {
  const run = (sql: string) => qi.sequelize.query(sql);

  // Roles are shared by every database in the cluster (dev and test), so create it only once.
  await run(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cited_app') THEN
        CREATE ROLE cited_app NOLOGIN;
      END IF;
    END
    $$;
  `);
  await run('GRANT cited_app TO CURRENT_USER');
  await run('GRANT USAGE ON SCHEMA public TO cited_app');
  await run(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${ALL_TABLES.join(', ')} TO cited_app`);
  await run('GRANT SELECT ON organizations, users TO cited_app');

  await run(`
    CREATE FUNCTION app_current_organization() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$ SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid $$;
  `);

  for (const table of TENANT_TABLES) {
    await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
    await run(`
      CREATE POLICY tenant_isolation ON ${table} TO cited_app
        USING (organization_id = app_current_organization())
        WITH CHECK (organization_id = app_current_organization());
    `);
  }

  // document_files has no organization_id; a file is visible only if its document is.
  await run('ALTER TABLE document_files ENABLE ROW LEVEL SECURITY');
  await run(`
    CREATE POLICY tenant_isolation ON document_files TO cited_app
      USING (EXISTS (SELECT 1 FROM documents d WHERE d.id = document_files.document_id))
      WITH CHECK (EXISTS (SELECT 1 FROM documents d WHERE d.id = document_files.document_id));
  `);
};

export const down: Migration = async ({ context: qi }) => {
  const run = (sql: string) => qi.sequelize.query(sql);

  for (const table of ALL_TABLES) {
    await run(`DROP POLICY IF EXISTS tenant_isolation ON ${table}`);
    await run(`ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY`);
  }

  await run('DROP FUNCTION IF EXISTS app_current_organization()');
  await run(`REVOKE ALL ON ${ALL_TABLES.join(', ')}, organizations, users FROM cited_app`);
  await run('REVOKE USAGE ON SCHEMA public FROM cited_app');
};
