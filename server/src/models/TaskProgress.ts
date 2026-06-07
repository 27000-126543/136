import {
  Table,
  Column,
  Model,
  DataType,
  Index,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { Position } from '@shared/types';
import { SectTask } from './SectTask';
import { Disciple } from './Disciple';

export interface TaskLog {
  timestamp: Date;
  message: string;
  type: 'info' | 'warning' | 'danger' | 'success';
}

export interface TaskProgressAttributes {
  id: string;
  taskId: string;
  discipleId: string;
  currentPosition: Position;
  progress: number;
  lastUpdateAt: Date;
  logs: TaskLog[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface TaskProgressCreationAttributes
  extends Omit<TaskProgressAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'lastUpdateAt'> {
  lastUpdateAt?: Date;
}

@Table({
  tableName: 'task_progresses',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['task_id', 'disciple_id'],
    },
  ],
})
export class TaskProgress
  extends Model<TaskProgressAttributes, TaskProgressCreationAttributes>
  implements TaskProgressAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => SectTask)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare taskId: string;

  @BelongsTo(() => SectTask, { foreignKey: 'taskId', as: 'task' })
  declare task?: SectTask;

  @ForeignKey(() => Disciple)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare discipleId: string;

  @BelongsTo(() => Disciple, { foreignKey: 'discipleId', as: 'disciple' })
  declare disciple?: Disciple;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare currentPosition: Position;

  @Column({
    type: DataType.FLOAT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100,
    },
  })
  declare progress: number;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare lastUpdateAt: Date;

  @Column({
    type: DataType.ARRAY(DataType.JSONB),
    allowNull: false,
    defaultValue: [],
  })
  declare logs: TaskLog[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default TaskProgress;
