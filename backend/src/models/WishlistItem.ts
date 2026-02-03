import { Table, Column, Model, DataType, ForeignKey, BelongsTo, Index } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import Wishlist from './Wishlist';

interface WishlistItemAttributes {
  id: string;
  wishlist_id: string;
  part_id: string;
  priority?: string;
  notes?: string;
  target_price?: number;
  quantity_needed?: number;
  added_at?: Date;
}

interface WishlistItemCreationAttributes extends Optional<WishlistItemAttributes, 'id' | 'added_at'> {}

@Table({ tableName: 'wishlist_items', timestamps: true, createdAt: 'added_at', updatedAt: false })
class WishlistItem extends Model<WishlistItemAttributes, WishlistItemCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @ForeignKey(() => Wishlist)
  @Column({ type: DataType.UUID, allowNull: false, field: 'wishlist_id' })
  wishlist_id!: string;

  @BelongsTo(() => Wishlist)
  wishlist?: Wishlist;

  @Index
  @Column({ type: DataType.STRING(255), allowNull: false })
  part_id!: string;

  @Column({ type: DataType.STRING(50) })
  priority?: string;

  @Column({ type: DataType.TEXT })
  notes?: string;

  @Column({ type: DataType.DECIMAL })
  target_price?: number;

  @Column({ type: DataType.INTEGER })
  quantity_needed?: number;
}

export default WishlistItem;