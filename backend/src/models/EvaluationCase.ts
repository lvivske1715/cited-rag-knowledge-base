import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
  type NonAttribute,
  type Sequelize,
} from 'sequelize';
import type { Document } from './Document';
import type { Organization } from './Organization';
import type { User } from './User';

export class EvaluationCase extends Model<
  InferAttributes<EvaluationCase>,
  InferCreationAttributes<EvaluationCase>
> {
  declare id: CreationOptional<string>;
  declare organizationId: ForeignKey<Organization['id']>;
  declare createdById: ForeignKey<User['id']> | null;
  declare question: string;
  declare documentId: ForeignKey<Document['id']>;
  declare heading: string | null;
  declare createdAt: CreationOptional<Date>;

  declare document?: NonAttribute<Document>;

  static initModel(sequelize: Sequelize) {
    EvaluationCase.init(
      {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        organizationId: { type: DataTypes.UUID, allowNull: false },
        createdById: { type: DataTypes.UUID, allowNull: true },
        question: { type: DataTypes.TEXT, allowNull: false },
        documentId: { type: DataTypes.UUID, allowNull: false },
        heading: { type: DataTypes.STRING(300), allowNull: true },
        createdAt: DataTypes.DATE,
      },
      { sequelize, tableName: 'evaluation_cases', underscored: true, updatedAt: false },
    );
  }
}
