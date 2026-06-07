import {
  Table,
  Column,
  Model,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { BuildingType, PowerRadar } from '@shared/types';
import { Sect } from './Sect';

export interface DiscipleGrowthEntry {
  date: string;
  count: number;
}

export interface BuildingContributionEntry {
  type: BuildingType;
  level: number;
  totalContribution: number;
  topContributors: {
    discipleId: string;
    discipleName: string;
    amount: number;
  }[];
}

export interface TaskRevenueEntry {
  date: string;
  exp: number;
  contribution: number;
  silver: number;
}

export interface WeeklyReportAttributes {
  id: string;
  sectId: string;
  weekStart: Date;
  weekEnd: Date;
  discipleGrowth: DiscipleGrowthEntry[];
  buildingContribution: BuildingContributionEntry[];
  taskRevenue: TaskRevenueEntry[];
  powerRadar: PowerRadar;
  summary: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface WeeklyReportCreationAttributes
  extends Omit<WeeklyReportAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'weekly_reports',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['sect_id', 'week_start', 'week_end'] },
    { fields: ['sect_id'] },
    { fields: ['week_start'] },
    { fields: ['week_end'] },
  ],
})
export class WeeklyReport
  extends Model<WeeklyReportAttributes, WeeklyReportCreationAttributes>
  implements WeeklyReportAttributes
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
    type: DataType.DATE,
    allowNull: false,
  })
  declare weekStart: Date;

  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare weekEnd: Date;

  @Column({
    type: DataType.ARRAY(DataType.JSONB),
    allowNull: false,
    defaultValue: [],
  })
  declare discipleGrowth: DiscipleGrowthEntry[];

  @Column({
    type: DataType.ARRAY(DataType.JSONB),
    allowNull: false,
    defaultValue: [],
  })
  declare buildingContribution: BuildingContributionEntry[];

  @Column({
    type: DataType.ARRAY(DataType.JSONB),
    allowNull: false,
    defaultValue: [],
  })
  declare taskRevenue: TaskRevenueEntry[];

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare powerRadar: PowerRadar;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare summary: string;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default WeeklyReport;
