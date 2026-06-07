import {
  Table,
  Column,
  Model,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { WarParticipant } from '@shared/types';
import { SectWar } from './SectWar';
import { Sect } from './Sect';

export interface WarReportParticipants {
  attacker: WarParticipant[];
  defender: WarParticipant[];
}

export interface WarReportAttributes {
  id: string;
  warId: string;
  attackerSectId: string;
  defenderSectId: string;
  winner: 'attacker' | 'defender' | 'draw';
  totalKills: number;
  totalDeaths: number;
  participants: WarReportParticipants;
  duration: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface WarReportCreationAttributes
  extends Omit<WarReportAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'war_reports',
  paranoid: true,
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['war_id'] },
    { fields: ['attacker_sect_id'] },
    { fields: ['defender_sect_id'] },
    { fields: ['winner'] },
  ],
})
export class WarReport
  extends Model<WarReportAttributes, WarReportCreationAttributes>
  implements WarReportAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @ForeignKey(() => SectWar)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare warId: string;

  @BelongsTo(() => SectWar, { foreignKey: 'warId', as: 'war' })
  declare war?: SectWar;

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
    type: DataType.ENUM('attacker', 'defender', 'draw'),
    allowNull: false,
  })
  declare winner: 'attacker' | 'defender' | 'draw';

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare totalKills: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare totalDeaths: number;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare participants: WarReportParticipants;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare duration: number;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default WarReport;
