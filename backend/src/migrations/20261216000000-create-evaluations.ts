import { DataTypes, Sequelize } from 'sequelize';
import type { Migration } from '../config/umzug';

const TABLES = ['evaluation_cases', 'evaluation_runs'];

export const up: Migration = async ({ context: qi }) => {
  const tenantColumns = {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: Sequelize.literal('gen_random_uuid()'),
    },
    organization_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'organizations', key: 'id' },
      onDelete: 'CASCADE',
    },
    created_by_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'SET NULL',
    },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
  };

  await qi.createTable('evaluation_cases', {
    ...tenantColumns,
    question: { type: DataTypes.TEXT, allowNull: false },
    document_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'documents', key: 'id' },
      onDelete: 'CASCADE',
    },
    heading: { type: DataTypes.STRING(300), allowNull: true },
  });
  await qi.addIndex('evaluation_cases', ['organization_id', 'created_at']);

  await qi.createTable('evaluation_runs', {
    ...tenantColumns,
    embedding_model: { type: DataTypes.STRING(120), allowNull: false },
    k: { type: DataTypes.INTEGER, allowNull: false },
    case_count: { type: DataTypes.INTEGER, allowNull: false },
    metrics: { type: DataTypes.JSONB, allowNull: false },
    results: { type: DataTypes.JSONB, allowNull: false },
    duration_ms: { type: DataTypes.INTEGER, allowNull: false },
  });
  await qi.addIndex('evaluation_runs', ['organization_id', 'created_at']);

  const run = (sql: string) => qi.sequelize.query(sql);

  await run(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${TABLES.join(', ')} TO cited_app`);

  for (const table of TABLES) {
    await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
    await run(`
      CREATE POLICY tenant_isolation ON ${table} TO cited_app
        USING (organization_id = app_current_organization())
        WITH CHECK (organization_id = app_current_organization());
    `);
  }
};

export const down: Migration = async ({ context: qi }) => {
  await qi.dropTable('evaluation_runs');
  await qi.dropTable('evaluation_cases');
};
