import { Table, Column, Model, DataType, ForeignKey, BelongsTo, Index } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserProfile from './UserProfile';

interface SavedSearchAttributes {
  id: string;
  user_id: string;
  name: string;
  query: string;
  filters?: object;
  notify_on_new_results: boolean;
  notify_on_price_drop: boolean;
  notification_email?: string;
  result_count: number;
  created_at?: Date;
  last_executed?: Date;
}

interface SavedSearchCreationAttributes extends Optional<SavedSearchAttributes, 'id' | 'created_at' | 'last_executed' | 'result_count'> {}

@Table({ tableName: 'saved_searches', timestamps: true, createdAt: 'created_at', updatedAt: false })
class SavedSearch extends Model<SavedSearchAttributes, SavedSearchCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @ForeignKey(() => UserProfile)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  user_id!: string;

  @BelongsTo(() => UserProfile)
  user?: UserProfile;

  @Column({ type: DataType.STRING(255), allowNull: false })
  name!: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  query!: string;

  @Column({ type: DataType.JSONB })
  filters?: object;

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  notify_on_new_results!: boolean;

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  notify_on_price_drop!: boolean;

  @Column({ type: DataType.STRING(255) })
  notification_email?: string;

  @Column({ type: DataType.INTEGER, defaultValue: 0 })
  result_count!: number;

  @Column({ type: DataType.DATE })
  last_executed?: Date;
}

export default SavedSearch;