import {
  Table,
  Column,
  Model,
  DataType,
  HasMany,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { Talent, Position } from '@shared/types';
import { Sect } from './Sect';
import { User } from './User';
import { DiscipleSkill } from './DiscipleSkill';
import { BuildingContribution } from './BuildingContribution';
import { TaskProgress } from './TaskProgress';

export interface DiscipleAttributes {
  id: string;
  name: string;
  sectId: string;
  userId?: string;
  level: number;
  exp: number;
  talent: Talent;
  loyalty: number;
  power: number;
  position: Position;
  isDefected: boolean;
  defectedAt?: Date;
  leakedSkills: string[];
  masterId: string;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface DiscipleCreationAttributes
  extends Omit<DiscipleAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'joinedAt'> {
  joinedAt?: Date;
}

@Table({
  tableName: 'disciples',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['name'] },
    { fields: ['sect_id'] },
    { fields: ['user_id'] },
    { fields: ['loyalty'] },
    { fields: ['power'] },
    { fields: ['is_defected'] },
    { fields: ['master_id'] },
  ],
})
export class Disciple
  extends Model<DiscipleAttributes, DiscipleCreationAttributes>
  implements DiscipleAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  declare name: string;

  @ForeignKey(() => Sect)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare sectId: string;

  @BelongsTo(() => Sect, { foreignKey: 'sectId', as: 'sect' })
  declare sect?: Sect;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare userId?: string;

  @BelongsTo(() => User, { foreignKey: 'userId', as: 'owner' })
  declare owner?: User;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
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
  declare exp: number;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare talent: Talent;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 50,
    validate: {
      min: 0,
      max: 100,
    },
  })
  declare loyalty: number;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare power: number;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare position: Position;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare isDefected: boolean;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare defectedAt?: Date;

  @Column({
    type: DataType.ARRAY(DataType.STRING),
    allowNull: false,
    defaultValue: [],
  })
  declare leakedSkills: string[];

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare masterId: string;

  @BelongsTo(() => User, { foreignKey: 'masterId', as: 'master' })
  declare master?: User;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare joinedAt: Date;

  @HasMany(() => DiscipleSkill, { foreignKey: 'discipleId', as: 'skills' })
  declare skills?: DiscipleSkill[];

  @HasMany(() => BuildingContribution, { foreignKey: 'discipleId', as: 'contributions' })
  declare contributions?: BuildingContribution[];

  @HasMany(() => TaskProgress, { foreignKey: 'discipleId', as: 'taskProgresses' })
  declare taskProgresses?: TaskProgress[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Disciple;
