import {
  Table,
  Column,
  Model,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { TradeType } from '@shared/types';
import { User } from './User';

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
  indexes: [
    { fields: ['seller_id'] },
    { fields: ['buyer_id'] },
    { fields: ['item_type'] },
    { fields: ['item_id'] },
    { fields: ['item_name'] },
    { fields: ['price'] },
    { fields: ['status'] },
    { fields: ['listed_at'] },
  ],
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
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare sellerId: string;

  @BelongsTo(() => User, { foreignKey: 'sellerId', as: 'seller' })
  declare seller?: User;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare buyerId?: string;

  @BelongsTo(() => User, { foreignKey: 'buyerId', as: 'buyer' })
  declare buyer?: User;

  @Column({
    type: DataType.ENUM(...Object.values(TradeType)),
    allowNull: false,
  })
  declare itemType: TradeType;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  declare itemId: string;

  @Column({
    type: DataType.STRING(200),
    allowNull: false,
  })
  declare itemName: string;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    validate: {
      min: 1,
    },
  })
  declare price: number;

  @Column({
    type: DataType.ENUM(...Object.values(TradeStatus)),
    allowNull: false,
    defaultValue: TradeStatus.LISTED,
  })
  declare status: TradeStatus;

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
