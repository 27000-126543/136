import {
  Table,
  Column,
  Model,
  DataType,
  Index,
  HasMany,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { TaskType, TaskStatus, Position } from '@shared/types';
import { Sect } from './Sect';
import { User } from './User';
import { TaskProgress } from './TaskProgress';

export interface TaskReward {
  exp: number;
  contribution: number;
  silver: number;
}

export interface SectTaskAttributes {
  id: string;
  sectId: string;
  publisherId: string;
  type: TaskType;
  title: string;
  description?: string;
  difficulty: number;
  reward: TaskReward;
  startPosition: Position;
  targetPosition: Position;
  status: TaskStatus;
  acceptedBy?: string;
  completedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface SectTaskCreationAttributes
  extends Omit<SectTaskAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'sect_tasks',
  paranoid: true,
  timestamps: true,
  underscored: true,
})
export class SectTask
  extends Model<SectTaskAttributes, SectTaskCreationAttributes>
  implements SectTaskAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => Sect)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare sectId: string;

  @BelongsTo(() => Sect, { foreignKey: 'sectId', as: 'sect' })
  declare sect?: Sect;

  @ForeignKey(() => User)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare publisherId: string;

  @BelongsTo(() => User, { foreignKey: 'publisherId', as: 'publisher' })
  declare publisher?: User;

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(TaskType)),
    allowNull: false,
  })
  declare type: TaskType;

  @Column({
    type: DataType.STRING(200),
    allowNull: false,
  })
  declare title: string;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare description?: string;

  @Index
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
      max: 10,
    },
  })
  declare difficulty: number;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare reward: TaskReward;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare startPosition: Position;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare targetPosition: Position;

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(TaskStatus)),
    allowNull: false,
    defaultValue: TaskStatus.PUBLISHED,
  })
  declare status: TaskStatus;

  @ForeignKey(() => User)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare acceptedBy?: string;

  @BelongsTo(() => User, { foreignKey: 'acceptedBy', as: 'acceptor' })
  declare acceptor?: User;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare completedAt?: Date;

  @Index
  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare expiresAt: Date;

  @HasMany(() => TaskProgress, { foreignKey: 'taskId', as: 'progresses' })
  declare progresses?: TaskProgress[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default SectTask;
