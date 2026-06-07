import {
  Table,
  Column,
  Model,
  DataType,
  ForeignKey,
  BelongsTo,
  HasOne,
} from 'sequelize-typescript';
import { WarStatus } from '@shared/types';
import { Sect } from './Sect';
import { WarReport } from './WarReport';

export interface BattleMapUnit {
  discipleId: string;
  position: { x: number; y: number };
  health: number;
  maxHealth: number;
  side: 'attacker' | 'defender';
}

export interface BattleMap {
  width: number;
  height: number;
  units: BattleMapUnit[];
  obstacles: { x: number; y: number; type: string }[];
}

export interface SectWarAttributes {
  id: string;
  attackerSectId: string;
  defenderSectId: string;
  attackerPower: number;
  defenderPower: number;
  attackerAdvantage: number;
  defenderAdvantage: number;
  status: WarStatus;
  startTime: Date;
  endTime?: Date;
  winner?: 'attacker' | 'defender' | 'draw';
  battleMap: BattleMap;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface SectWarCreationAttributes
  extends Omit<SectWarAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'startTime'> {
  startTime?: Date;
}

@Table({
  tableName: 'sect_wars',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['attacker_sect_id'] },
    { fields: ['defender_sect_id'] },
    { fields: ['status'] },
    { fields: ['start_time'] },
  ],
})
export class SectWar
  extends Model<SectWarAttributes, SectWarCreationAttributes>
  implements SectWarAttributes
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
  declare attackerSectId: string;

  @BelongsTo(() => Sect, { foreignKey: 'attackerSectId', as: 'attackerSect' })
  declare attackerSect?: Sect;

  @ForeignKey(() => Sect)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare defenderSectId: string;

  @BelongsTo(() => Sect, { foreignKey: 'defenderSectId', as: 'defenderSect' })
  declare defenderSect?: Sect;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare attackerPower: number;

  @Column({
    type: DataType.BIGINT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare defenderPower: number;

  @Column({
    type: DataType.FLOAT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100,
    },
  })
  declare attackerAdvantage: number;

  @Column({
    type: DataType.FLOAT,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100,
    },
  })
  declare defenderAdvantage: number;

  @Column({
    type: DataType.ENUM(...Object.values(WarStatus)),
    allowNull: false,
    defaultValue: WarStatus.PREPARING,
  })
  declare status: WarStatus;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare startTime: Date;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare endTime?: Date;

  @Column({
    type: DataType.ENUM('attacker', 'defender', 'draw'),
    allowNull: true,
  })
  declare winner?: 'attacker' | 'defender' | 'draw';

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare battleMap: BattleMap;

  @HasOne(() => WarReport, { foreignKey: 'warId', as: 'report' })
  declare report?: WarReport;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default SectWar;
