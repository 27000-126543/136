import {
  Table,
  Column,
  Model,
  DataType,
} from 'sequelize-typescript';
import { TradeType } from '@shared/types';

export interface PriceHistoryAttributes {
  id: string;
  itemType: TradeType;
  itemName: string;
  price: number;
  quantity: number;
  tradedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface PriceHistoryCreationAttributes
  extends Omit<PriceHistoryAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'tradedAt'> {
  tradedAt?: Date;
}

@Table({
  tableName: 'price_histories',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['item_type'] },
    { fields: ['item_name'] },
    { fields: ['price'] },
    { fields: ['traded_at'] },
  ],
})
export class PriceHistory
  extends Model<PriceHistoryAttributes, PriceHistoryCreationAttributes>
  implements PriceHistoryAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @Column({
    type: DataType.ENUM(...Object.values(TradeType)),
    allowNull: false,
  })
  declare itemType: TradeType;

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
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
    },
  })
  declare quantity: number;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare tradedAt: Date;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default PriceHistory;
