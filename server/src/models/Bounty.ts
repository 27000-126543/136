import {
  Table,
  Column,
  Model,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { User } from './User';
import { Sect } from './Sect';

export enum BountyStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
}

export interface BountyReward {
  silver: number;
  items?: {
    itemId: string;
    itemName: string;
    quantity: number;
  }[];
}

export interface BountyAttributes {
  id: string;
  targetId: string;
  targetName: string;
  issuerId: string;
  reward: BountyReward;
  reason: string;
  status: BountyStatus;
  createdAt: Date;
  expiresAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface BountyCreationAttributes
  extends Omit<BountyAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'bounties',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['target_id'] },
    { fields: ['target_name'] },
    { fields: ['issuer_id'] },
    { fields: ['status'] },
    { fields: ['created_at'] },
    { fields: ['expires_at'] },
  ],
})
export class Bounty
  extends Model<BountyAttributes, BountyCreationAttributes>
  implements BountyAttributes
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
  declare targetId: string;

  @BelongsTo(() => Sect, { foreignKey: 'targetId', as: 'target' })
  declare target?: Sect;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  declare targetName: string;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare issuerId: string;

  @BelongsTo(() => User, { foreignKey: 'issuerId', as: 'issuer' })
  declare issuer?: User;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare reward: BountyReward;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare reason: string;

  @Column({
    type: DataType.ENUM(...Object.values(BountyStatus)),
    allowNull: false,
    defaultValue: BountyStatus.ACTIVE,
  })
  declare status: BountyStatus;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;

  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare expiresAt: Date;

  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Bounty;
