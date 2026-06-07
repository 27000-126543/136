import {
  Table,
  Column,
  Model,
  DataType,
  HasOne,
  HasMany,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { Sect } from './Sect';
import { Disciple } from './Disciple';
import { Trade } from './Trade';
import { Bounty } from './Bounty';
import { SectTask } from './SectTask';

export enum UserRole {
  MASTER = 'master',
  ELDER = 'elder',
  DISCIPLE = 'disciple',
}

export interface UserAttributes {
  id: string;
  username: string;
  email: string;
  password: string;
  nickname: string;
  avatar?: string;
  sectId?: string;
  role: UserRole;
  silver: number;
  level: number;
  exp: number;
  lastLoginAt?: Date;
  isOnline: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface UserCreationAttributes
  extends Omit<UserAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'users',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['username'] },
    { unique: true, fields: ['email'] },
    { fields: ['nickname'] },
    { fields: ['sect_id'] },
    { fields: ['role'] },
    { fields: ['is_online'] },
  ],
})
export class User
  extends Model<UserAttributes, UserCreationAttributes>
  implements UserAttributes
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
    validate: {
      len: [3, 50],
    },
  })
  declare username: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    validate: {
      isEmail: true,
    },
  })
  declare email: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare password: string;

  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  declare nickname: string;

  @Column({
    type: DataType.STRING(500),
    allowNull: true,
  })
  declare avatar?: string;

  @ForeignKey(() => Sect)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare sectId?: string;

  @BelongsTo(() => Sect, { foreignKey: 'sectId', as: 'sect' })
  declare sect?: Sect;

  @Column({
    type: DataType.ENUM(...Object.values(UserRole)),
    allowNull: false,
    defaultValue: UserRole.DISCIPLE,
  })
  declare role: UserRole;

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
    type: DataType.DATE,
    allowNull: true,
  })
  declare lastLoginAt?: Date;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare isOnline: boolean;

  @HasOne(() => Sect, { foreignKey: 'masterId', as: 'ownedSect' })
  declare ownedSect?: Sect;

  @HasMany(() => Disciple, { foreignKey: 'userId', as: 'disciples' })
  declare disciples?: Disciple[];

  @HasMany(() => Trade, { foreignKey: 'sellerId', as: 'sellingTrades' })
  declare sellingTrades?: Trade[];

  @HasMany(() => Trade, { foreignKey: 'buyerId', as: 'buyingTrades' })
  declare buyingTrades?: Trade[];

  @HasMany(() => Bounty, { foreignKey: 'issuerId', as: 'issuedBounties' })
  declare issuedBounties?: Bounty[];

  @HasMany(() => SectTask, { foreignKey: 'publisherId', as: 'publishedTasks' })
  declare publishedTasks?: SectTask[];

  @HasMany(() => SectTask, { foreignKey: 'acceptedBy', as: 'acceptedTasks' })
  declare acceptedTasks?: SectTask[];

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default User;
