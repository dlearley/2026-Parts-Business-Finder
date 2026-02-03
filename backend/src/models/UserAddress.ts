import { Table, Column, Model, DataType, ForeignKey, BelongsTo, Index } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserProfile from './UserProfile';

interface UserAddressAttributes {
  id: string;
  user_id: string;
  address_type: string;
  street: string;
  city: string;
  state: string;
  zipcode: string;
  country: string;
  is_primary: boolean;
  created_at?: Date;
  updated_at?: Date;
}

interface UserAddressCreationAttributes extends Optional<UserAddressAttributes, 'id' | 'created_at' | 'updated_at'> {}

@Table({ tableName: 'user_addresses', timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' })
class UserAddress extends Model<UserAddressAttributes, UserAddressCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @ForeignKey(() => UserProfile)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  user_id!: string;

  @BelongsTo(() => UserProfile)
  user?: UserProfile;

  @Column({ type: DataType.STRING(50), allowNull: false })
  address_type!: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  street!: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  city!: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  state!: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  zipcode!: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  country!: string;

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  is_primary!: boolean;
}

export default UserAddress;