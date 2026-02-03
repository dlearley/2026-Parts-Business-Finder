import { Table, Column, Model, DataType, ForeignKey, BelongsTo, HasMany, Index } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserProfile from './UserProfile';
import WishlistItem from './WishlistItem';

interface WishlistAttributes {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  is_public: boolean;
  created_at?: Date;
  updated_at?: Date;
}

interface WishlistCreationAttributes extends Optional<WishlistAttributes, 'id' | 'created_at' | 'updated_at'> {}

@Table({ tableName: 'wishlists', timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' })
class Wishlist extends Model<WishlistAttributes, WishlistCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @ForeignKey(() => UserProfile)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  user_id!: string;

  @BelongsTo(() => UserProfile)
  user?: UserProfile;

  @Column({ type: DataType.STRING(255), allowNull: false })
  name!: string;

  @Column({ type: DataType.TEXT })
  description?: string;

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  is_public!: boolean;

  @HasMany(() => WishlistItem)
  items?: WishlistItem[];
}

export default Wishlist;