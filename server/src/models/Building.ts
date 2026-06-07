import {
  Table,
  Column,
  Model,
  DataType,
  HasMany,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { BuildingType } from '@shared/types';
import { Sect } from './Sect';
import { BuildingContribution } from './BuildingContribution';

export interface BuildingAttributes {
  id: string;
  sectId: string;
  type: BuildingType;
  level: number;
  totalContribution: number;
  upgradeProgress: number;
  lastUpgradeAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface BuildingCreationAttributes
  extends Omit<BuildingAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'buildings',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['sect_id', 'type'] },
    { fields: ['sect_id'] },
    { fields: ['type'] },
  ],
})
export class Building
  extends Model<BuildingAttributes, BuildingCreationAttributes>
  implements BuildingAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => Sect)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare sectId: string;

  @BelongsTo(() => Sect, { foreignKey: 'sectId', as: 'sect' })
  declare sect?: Sect;

  @Column({
    type: DataType.ENUM(...Object.values(BuildingType)),
    allowNull: false,
  })
  declare type: BuildingType;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
      max: 10,
    },
  })
  declare level: number;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare totalContribution: number;

  @Column({
    type: DataType.FLOAT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100,
    },
  })
  declare upgradeProgress: number;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare lastUpgradeAt?: Date;

  @HasMany(() => BuildingContribution, { foreignKey: 'buildingId', as: 'contributions' })
  declare contributions?: BuildingContribution[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Building;
