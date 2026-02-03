import { Table, Column, Model, DataType, ForeignKey, BelongsTo, Index } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserProfile from './UserProfile';

interface UserVehicleAttributes {
  id: string;
  user_id: string;
  name: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  body_type?: string;
  engine_type?: string;
  vin?: string;
  license_plate?: string;
  color?: string;
  mileage: number;
  is_primary: boolean;
  added_at?: Date;
  updated_at?: Date;
  last_compatible_parts_sync?: Date;
  compatible_parts_count: number;
}

interface UserVehicleCreationAttributes extends Optional<UserVehicleAttributes, 'id' | 'added_at' | 'updated_at' | 'last_compatible_parts_sync' | 'compatible_parts_count'> {}

@Table({ tableName: 'user_vehicles', timestamps: true, createdAt: 'added_at', updatedAt: 'updated_at' })
class UserVehicle extends Model<UserVehicleAttributes, UserVehicleCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @ForeignKey(() => UserProfile)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  user_id!: string;

  @BelongsTo(() => UserProfile)
  user?: UserProfile;

  @Column({ type: DataType.STRING(100), allowNull: false })
  name!: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  year!: number;

  @Column({ type: DataType.STRING(100), allowNull: false })
  make!: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  model!: string;

  @Column({ type: DataType.STRING(100) })
  trim?: string;

  @Column({ type: DataType.STRING(50) })
  body_type?: string;

  @Column({ type: DataType.STRING(50) })
  engine_type?: string;

  @Index
  @Column({ type: DataType.STRING(50) })
  vin?: string;

  @Column({ type: DataType.STRING(20) })
  license_plate?: string;

  @Column({ type: DataType.STRING(50) })
  color?: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  mileage!: number;

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  is_primary!: boolean;

  @Column({ type: DataType.DATE })
  last_compatible_parts_sync?: Date;

  @Column({ type: DataType.INTEGER, defaultValue: 0 })
  compatible_parts_count!: number;
}

export default UserVehicle;