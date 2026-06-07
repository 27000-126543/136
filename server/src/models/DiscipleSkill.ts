import {
  Table,
  Column,
  Model,
  DataType,
  Index,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { Disciple } from './Disciple';
import { Skill } from './Skill';

export interface DiscipleSkillAttributes {
  id: string;
  discipleId: string;
  skillId: string;
  level: number;
  exp: number;
  mastery: number;
  lastPracticedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface DiscipleSkillCreationAttributes
  extends Omit<DiscipleSkillAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'disciple_skills',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['disciple_id', 'skill_id'],
    },
  ],
})
export class DiscipleSkill
  extends Model<DiscipleSkillAttributes, DiscipleSkillCreationAttributes>
  implements DiscipleSkillAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => Disciple)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare discipleId: string;

  @BelongsTo(() => Disciple, { foreignKey: 'discipleId', as: 'disciple' })
  declare disciple?: Disciple;

  @ForeignKey(() => Skill)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare skillId: string;

  @BelongsTo(() => Skill, { foreignKey: 'skillId', as: 'skill' })
  declare skill?: Skill;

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
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100,
    },
  })
  declare mastery: number;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare lastPracticedAt?: Date;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default DiscipleSkill;
