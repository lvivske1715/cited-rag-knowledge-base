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
import type { CaseResult, ModeMetrics, SearchMode } from '../quality/benchmark';
import type { Organization } from './Organization';
import type { User } from './User';

export class EvaluationRun extends Model<
  InferAttributes<EvaluationRun>,
  InferCreationAttributes<EvaluationRun>
> {
  declare id: CreationOptional<string>;
  declare organizationId: ForeignKey<Organization['id']>;
  declare createdById: ForeignKey<User['id']> | null;
  declare embeddingModel: string;
  declare k: number;
  declare caseCount: number;
  declare metrics: Record<SearchMode, ModeMetrics>;
  declare results: CaseResult[];
  declare durationMs: number;
  declare createdAt: CreationOptional<Date>;

  declare createdBy?: NonAttribute<User | null>;

  static initModel(sequelize: Sequelize) {
    EvaluationRun.init(
      {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        organizationId: { type: DataTypes.UUID, allowNull: false },
        createdById: { type: DataTypes.UUID, allowNull: true },
        embeddingModel: { type: DataTypes.STRING(120), allowNull: false },
        k: { type: DataTypes.INTEGER, allowNull: false },
        caseCount: { type: DataTypes.INTEGER, allowNull: false },
        metrics: { type: DataTypes.JSONB, allowNull: false },
        results: { type: DataTypes.JSONB, allowNull: false },
        durationMs: { type: DataTypes.INTEGER, allowNull: false },
        createdAt: DataTypes.DATE,
      },
      { sequelize, tableName: 'evaluation_runs', underscored: true, updatedAt: false },
    );
  }
}
