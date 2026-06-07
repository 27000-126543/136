import {
  Table,
  Column,
  Model,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { Building } from './Building';
import { Disciple } from './Disciple';

export interface BuildingContributionAttributes {
  id: string;
  buildingId: string;
  discipleId: string;
  silver: number;
  materials: Record<string, number>;
  contributedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface BuildingContributionCreationAttributes
  extends Omit<BuildingContributionAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'contributedAt'> {
  contributedAt?: Date;
}

@Table({
  tableName: 'building_contributions',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['building_id'] },
    { fields: ['disciple_id'] },
    { fields: ['contributed_at'] },
  ],
})
export class BuildingContribution
  extends Model<BuildingContributionAttributes, BuildingContributionCreationAttributes>
  implements BuildingContributionAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => Building)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare buildingId: string;

  @BelongsTo(() => Building, { foreignKey: 'buildingId', as: 'building' })
  declare building?: Building;

  @ForeignKey(() => Disciple)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare discipleId: string;

  @BelongsTo(() => Disciple, { foreignKey: 'discipleId', as: 'disciple' })
  declare disciple?: Disciple;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare silver: number;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
    defaultValue: {},
  })
  declare materials: Record<string, number>;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare contributedAt: Date;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default BuildingContribution;
