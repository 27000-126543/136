import {
  Table,
  Column,
  Model,
  DataType,
  HasMany,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { SkillType, Rarity } from '@shared/types';
import { Sect } from './Sect';
import { User } from './User';
import { DiscipleSkill } from './DiscipleSkill';
import { Trade } from './Trade';

export interface SkillAttributes {
  id: string;
  name: string;
  type: SkillType;
  rarity: Rarity;
  level: number;
  maxLevel: number;
  description?: string;
  basePower: number;
  requiredExp: number;
  sectId?: string;
  creatorId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface SkillCreationAttributes
  extends Omit<SkillAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'skills',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['name'] },
    { fields: ['type'] },
    { fields: ['rarity'] },
    { fields: ['sect_id'] },
    { fields: ['creator_id'] },
  ],
})
export class Skill
  extends Model<SkillAttributes, SkillCreationAttributes>
  implements SkillAttributes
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
  })
  declare name: string;

  @Column({
    type: DataType.ENUM(...Object.values(SkillType)),
    allowNull: false,
  })
  declare type: SkillType;

  @Column({
    type: DataType.ENUM(...Object.values(Rarity)),
    allowNull: false,
    defaultValue: Rarity.COMMON,
  })
  declare rarity: Rarity;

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
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 10,
    validate: {
      min: 1,
    },
  })
  declare maxLevel: number;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare description?: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 10,
    validate: {
      min: 1,
    },
  })
  declare basePower: number;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 100,
    validate: {
      min: 1,
    },
  })
  declare requiredExp: number;

  @ForeignKey(() => Sect)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare sectId?: string;

  @BelongsTo(() => Sect, { foreignKey: 'sectId', as: 'sect' })
  declare sect?: Sect;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare creatorId?: string;

  @BelongsTo(() => User, { foreignKey: 'creatorId', as: 'creator' })
  declare creator?: User;

  @HasMany(() => DiscipleSkill, { foreignKey: 'skillId', as: 'discipleSkills' })
  declare discipleSkills?: DiscipleSkill[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Skill;
