import {
  Table,
  Column,
  Model,
  DataType,
  HasMany,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { SectPurpose, SectStyle } from '@shared/types';
import { User } from './User';
import { Disciple } from './Disciple';
import { Building } from './Building';
import { Skill } from './Skill';
import { SectTask } from './SectTask';
import { SectWar } from './SectWar';
import { WarReport } from './WarReport';
import { WeeklyReport } from './WeeklyReport';
import { Bounty } from './Bounty';

export interface RecruitmentThreshold {
  minTalent: number;
  minLoyalty: number;
  minLevel: number;
}

export interface SectAttributes {
  id: string;
  name: string;
  description?: string;
  purpose: SectPurpose;
  style: SectStyle;
  reputation: number;
  totalPower: number;
  memberCount: number;
  masterId: string;
  maxMembers: number;
  recruitmentThreshold: RecruitmentThreshold;
  createdAt: Date;
  level: number;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface SectCreationAttributes
  extends Omit<SectAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'recruitmentThreshold'> {
  recruitmentThreshold?: RecruitmentThreshold;
}

@Table({
  tableName: 'sects',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['name'] },
    { fields: ['purpose'] },
    { fields: ['style'] },
    { fields: ['total_power'] },
    { unique: true, fields: ['master_id'] },
  ],
})
export class Sect
  extends Model<SectAttributes, SectCreationAttributes>
  implements SectAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    validate: {
      len: [2, 100],
    },
  })
  declare name: string;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare description?: string;

  @Column({
    type: DataType.ENUM(...Object.values(SectPurpose)),
    allowNull: false,
    defaultValue: SectPurpose.NEUTRAL,
  })
  declare purpose: SectPurpose;

  @Column({
    type: DataType.ENUM(...Object.values(SectStyle)),
    allowNull: false,
  })
  declare style: SectStyle;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: -10000,
      max: 10000,
    },
  })
  declare reputation: number;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare totalPower: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
    },
  })
  declare memberCount: number;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare masterId: string;

  @BelongsTo(() => User, { foreignKey: 'masterId', as: 'master' })
  declare master?: User;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 10,
    validate: {
      min: 1,
    },
  })
  declare maxMembers: number;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
    defaultValue: {
      minTalent: 20,
      minLoyalty: 30,
      minLevel: 1,
    },
  })
  declare recruitmentThreshold: RecruitmentThreshold;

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

  @HasMany(() => User, { foreignKey: 'sectId', as: 'members' })
  declare members?: User[];

  @HasMany(() => Disciple, { foreignKey: 'sectId', as: 'disciples' })
  declare disciples?: Disciple[];

  @HasMany(() => Building, { foreignKey: 'sectId', as: 'buildings' })
  declare buildings?: Building[];

  @HasMany(() => Skill, { foreignKey: 'sectId', as: 'skills' })
  declare skills?: Skill[];

  @HasMany(() => SectTask, { foreignKey: 'sectId', as: 'tasks' })
  declare tasks?: SectTask[];

  @HasMany(() => SectWar, { foreignKey: 'attackerSectId', as: 'attackingWars' })
  declare attackingWars?: SectWar[];

  @HasMany(() => SectWar, { foreignKey: 'defenderSectId', as: 'defendingWars' })
  declare defendingWars?: SectWar[];

  @HasMany(() => WarReport, { foreignKey: 'attackerSectId', as: 'attackerReports' })
  declare attackerReports?: WarReport[];

  @HasMany(() => WarReport, { foreignKey: 'defenderSectId', as: 'defenderReports' })
  declare defenderReports?: WarReport[];

  @HasMany(() => WeeklyReport, { foreignKey: 'sectId', as: 'weeklyReports' })
  declare weeklyReports?: WeeklyReport[];

  @HasMany(() => Bounty, { foreignKey: 'targetId', as: 'bounties' })
  declare bounties?: Bounty[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Sect;
