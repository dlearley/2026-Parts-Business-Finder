import { Table, Column, Model, DataType, HasMany, Index, Unique } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserAddress from './UserAddress';
import UserVehicle from './UserVehicle';
import UserPreference from './UserPreference';
import SavedSearch from './SavedSearch';
import Wishlist from './Wishlist';
import UserSegment from './UserSegment';

interface UserProfileAttributes {
  id: string;
  email: string;
  username?: string;
  phone?: string;
  first_name: string;
  last_name: string;
  account_type: 'individual' | 'business' | 'mechanic' | 'fleet';
  business_name?: string;
  business_category?: string;
  language: string;
  timezone?: string;
  currency: string;
  verified: boolean;
  verified_at?: Date;
  created_at?: Date;
  updated_at?: Date;
}

interface UserProfileCreationAttributes extends Optional<UserProfileAttributes, 'id' | 'created_at' | 'updated_at'> {}

@Table({ tableName: 'user_profiles', timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' })
class UserProfile extends Model<UserProfileAttributes, UserProfileCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @Unique
  @Column({ type: DataType.STRING(255), allowNull: false })
  email!: string;

  @Unique
  @Column({ type: DataType.STRING(100) })
  username?: string;

  @Column({ type: DataType.STRING(20) })
  phone?: string;

  @Column({ type: DataType.STRING(100), field: 'first_name' })
  first_name!: string;

  @Column({ type: DataType.STRING(100), field: 'last_name' })
  last_name!: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  account_type!: 'individual' | 'business' | 'mechanic' | 'fleet';

  @Column({ type: DataType.STRING(255) })
  business_name?: string;

  @Column({ type: DataType.STRING(100) })
  business_category?: string;

  @Column({ type: DataType.STRING(10), defaultValue: 'en' })
  language!: string;

  @Column({ type: DataType.STRING(50) })
  timezone?: string;

  @Column({ type: DataType.STRING(3), defaultValue: 'USD' })
  currency!: string;

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  verified!: boolean;

  @Column({ type: DataType.DATE })
  verified_at?: Date;

  @HasMany(() => UserAddress)
  addresses?: UserAddress[];

  @HasMany(() => UserVehicle)
  vehicles?: UserVehicle[];

  @HasMany(() => UserPreference)
  preferences?: UserPreference[];

  @HasMany(() => SavedSearch)
  saved_searches?: SavedSearch[];

  @HasMany(() => Wishlist)
  wishlists?: Wishlist[];

  @HasMany(() => UserSegment)
  segments?: UserSegment[];
}

export default UserProfile;