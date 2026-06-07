import {
  Table,
  Column,
  Model,
  DataType,
  Index,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { TradeType } from '@shared/types';
import { User } from './User';
import { Skill } from './Skill';

export enum TradeStatus {
  LISTED = 'listed',
  SOLD = 'sold',
  CANCELLED = 'cancelled',
}

export interface TradeAttributes {
  id: string;
  sellerId: string;
  buyerId?: string;
  itemType: TradeType;
  itemId: string;
  itemName: string;
  price: number;
  status: TradeStatus;
  listedAt: Date;
  soldAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface TradeCreationAttributes
  extends Omit<TradeAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'listedAt'> {
  listedAt?: Date;
}

@Table({
  tableName: 'trades',
  paranoid: true,
  timestamps: true,
  underscored: true,
})
export class Trade
  extends Model<TradeAttributes, TradeCreationAttributes>
  implements TradeAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => User)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare sellerId: string;

  @BelongsTo(() => User, { foreignKey: 'sellerId', as: 'seller' })
  declare seller?: User;

  @ForeignKey(() => User)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare buyerId?: string;

  @BelongsTo(() => User, { foreignKey: 'buyerId', as: 'buyer' })
  declare buyer?: User;

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(TradeType)),
    allowNull: false,
  })
  declare itemType: TradeType;

  @ForeignKey(() => Skill)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare itemId: string;

  @BelongsTo(() => Skill, { foreignKey: 'itemId', as: 'item' })
  declare item?: Skill;

  @Index
  @Column({
    type: DataType.STRING(200),
    allowNull: false,
  })
  declare itemName: string;

  @Index
  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    validate: {
      min: 1,
    },
  })
  declare price: number;

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(TradeStatus)),
    allowNull: false,
    defaultValue: TradeStatus.LISTED,
  })
  declare status: TradeStatus;

  @Index
  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare listedAt: Date;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare soldAt?: Date;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Trade;
