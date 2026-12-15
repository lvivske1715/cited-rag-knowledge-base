import { DataTypes, Sequelize } from 'sequelize';
import type { Migration } from '../config/umzug';

export const up: Migration = async ({ context: qi }) => {
  await qi.createTable('conversations', {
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
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
    },
    title: { type: DataTypes.STRING(200), allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
  });

  await qi.addIndex('conversations', ['organization_id', 'user_id', 'updated_at']);

  await qi.createTable('chat_messages', {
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
    conversation_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'conversations', key: 'id' },
      onDelete: 'CASCADE',
    },
    role: { type: DataTypes.ENUM('user', 'assistant'), allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    status: {
      type: DataTypes.ENUM('answered', 'not_found', 'stopped', 'failed'),
      allowNull: true,
    },
    segments: { type: DataTypes.JSONB, allowNull: true },
    citations: { type: DataTypes.JSONB, allowNull: true },
    retrieval: { type: DataTypes.JSONB, allowNull: true },
    rejected_citations: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    model: { type: DataTypes.STRING(120), allowNull: true },
    latency_ms: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
  });

  await qi.addIndex('chat_messages', ['conversation_id', 'created_at']);
  await qi.addIndex('chat_messages', ['organization_id']);
};

export const down: Migration = async ({ context: qi }) => {
  await qi.dropTable('chat_messages');
  await qi.dropTable('conversations');
  await qi.sequelize.query('DROP TYPE IF EXISTS "enum_chat_messages_role";');
  await qi.sequelize.query('DROP TYPE IF EXISTS "enum_chat_messages_status";');
};
