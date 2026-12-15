import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
  type Sequelize,
} from 'sequelize';
import type { AnswerSegment, Citation, RetrievalTrace } from '../answering/types';
import {
  ANSWER_STATUSES,
  type AnswerStatus,
  MESSAGE_ROLES,
  type MessageRole,
} from '../constants/chat';
import type { Conversation } from './Conversation';
import type { Organization } from './Organization';

export class ChatMessage extends Model<
  InferAttributes<ChatMessage>,
  InferCreationAttributes<ChatMessage>
> {
  declare id: CreationOptional<string>;
  declare organizationId: ForeignKey<Organization['id']>;
  declare conversationId: ForeignKey<Conversation['id']>;
  declare role: MessageRole;
  declare content: string;
  declare status: CreationOptional<AnswerStatus | null>;
  declare segments: CreationOptional<AnswerSegment[] | null>;
  declare citations: CreationOptional<Citation[] | null>;
  declare retrieval: CreationOptional<RetrievalTrace[] | null>;
  declare rejectedCitations: CreationOptional<number>;
  declare model: CreationOptional<string | null>;
  declare latencyMs: CreationOptional<number | null>;
  declare createdAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize) {
    ChatMessage.init(
      {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        organizationId: { type: DataTypes.UUID, allowNull: false },
        conversationId: { type: DataTypes.UUID, allowNull: false },
        role: { type: DataTypes.ENUM(...MESSAGE_ROLES), allowNull: false },
        content: { type: DataTypes.TEXT, allowNull: false },
        status: { type: DataTypes.ENUM(...ANSWER_STATUSES), allowNull: true },
        segments: { type: DataTypes.JSONB, allowNull: true },
        citations: { type: DataTypes.JSONB, allowNull: true },
        retrieval: { type: DataTypes.JSONB, allowNull: true },
        rejectedCitations: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        model: { type: DataTypes.STRING(120), allowNull: true },
        latencyMs: { type: DataTypes.INTEGER, allowNull: true },
        createdAt: DataTypes.DATE,
      },
      { sequelize, tableName: 'chat_messages', underscored: true, updatedAt: false },
    );
  }
}
