import {
  Table,
  Column,
  Model,
  DataType,
  Index,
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

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(TradeType)),
    allowNull: false,
  })
  declare itemType: TradeType;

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

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
    },
  })
  declare quantity: number;

  @Index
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
