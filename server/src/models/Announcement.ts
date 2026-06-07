import {
  Table,
  Column,
  Model,
  DataType,
  Index,
} from 'sequelize-typescript';

export enum AnnouncementType {
  SYSTEM = 'system',
  TRADE = 'trade',
  WAR = 'war',
}

export interface AnnouncementAttributes {
  id: string;
  title: string;
  content: string;
  type: AnnouncementType;
  relatedId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface AnnouncementCreationAttributes
  extends Omit<AnnouncementAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {}

@Table({
  tableName: 'announcements',
  paranoid: true,
  timestamps: true,
  underscored: true,
})
export class Announcement
  extends Model<AnnouncementAttributes, AnnouncementCreationAttributes>
  implements AnnouncementAttributes
{
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @Column({
    type: DataType.STRING(200),
    allowNull: false,
  })
  declare title: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare content: string;

  @Index
  @Column({
    type: DataType.ENUM(...Object.values(AnnouncementType)),
    allowNull: false,
    defaultValue: AnnouncementType.SYSTEM,
  })
  declare type: AnnouncementType;

  @Index
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare relatedId?: string;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare readonly deletedAt: Date;
}

export default Announcement;
