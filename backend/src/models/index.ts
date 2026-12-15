import { sequelize } from '../config/database';
import { ChatMessage } from './ChatMessage';
import { Conversation } from './Conversation';
import { Document } from './Document';
import { DocumentChunk } from './DocumentChunk';
import { DocumentFile } from './DocumentFile';
import { Organization } from './Organization';
import { User } from './User';

Organization.initModel(sequelize);
User.initModel(sequelize);
Document.initModel(sequelize);
DocumentFile.initModel(sequelize);
DocumentChunk.initModel(sequelize);
Conversation.initModel(sequelize);
ChatMessage.initModel(sequelize);

Organization.hasMany(User, { as: 'users', foreignKey: 'organizationId' });
User.belongsTo(Organization, { as: 'organization', foreignKey: 'organizationId' });

Document.belongsTo(Organization, { as: 'organization', foreignKey: 'organizationId' });
Document.belongsTo(User, { as: 'uploadedBy', foreignKey: 'uploadedById' });
Document.hasOne(DocumentFile, { as: 'file', foreignKey: 'documentId' });
Document.hasMany(DocumentChunk, { as: 'chunks', foreignKey: 'documentId' });
DocumentChunk.belongsTo(Document, { as: 'document', foreignKey: 'documentId' });

Conversation.belongsTo(User, { as: 'user', foreignKey: 'userId' });
Conversation.hasMany(ChatMessage, { as: 'messages', foreignKey: 'conversationId' });
ChatMessage.belongsTo(Conversation, { as: 'conversation', foreignKey: 'conversationId' });

export {
  ChatMessage,
  Conversation,
  Document,
  DocumentChunk,
  DocumentFile,
  Organization,
  sequelize,
  User,
};
export * from './ChatMessage';
export * from './Conversation';
export * from './Document';
export * from './DocumentChunk';
export * from './DocumentFile';
export * from './Organization';
export * from './User';
