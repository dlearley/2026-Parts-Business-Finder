import { Table, Column, Model, DataType, ForeignKey, BelongsTo, Unique } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserProfile from './UserProfile';

interface UserPreferenceAttributes {
  id: string;
  user_id: string;
  preferred_vendors?: string[];
  preferred_categories?: string[];
  preferred_brands?: string[];
  preferred_price_min?: number;
  preferred_price_max?: number;
  oem_vs_aftermarket?: string;
  sort_by_default?: string;
  search_refinement_style?: string;
  personalization_enabled: boolean;
  personalization_level?: string;
  data_sharing_consent: boolean;
  analytics_tracking: boolean;
  marketing_emails: boolean;
  preferred_contact_method?: string;
  communication_frequency?: string;
  created_at?: Date;
  updated_at?: Date;
}

interface UserPreferenceCreationAttributes extends Optional<UserPreferenceAttributes, 'id' | 'created_at' | 'updated_at'> {}

@Table({ tableName: 'user_preferences', timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' })
class UserPreference extends Model<UserPreferenceAttributes, UserPreferenceCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @Unique
  @ForeignKey(() => UserProfile)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  user_id!: string;

  @BelongsTo(() => UserProfile)
  user?: UserProfile;

  @Column({ type: DataType.ARRAY(DataType.TEXT) })
  preferred_vendors?: string[];

  @Column({ type: DataType.ARRAY(DataType.TEXT) })
  preferred_categories?: string[];

  @Column({ type: DataType.ARRAY(DataType.TEXT) })
  preferred_brands?: string[];

  @Column({ type: DataType.DECIMAL })
  preferred_price_min?: number;

  @Column({ type: DataType.DECIMAL })
  preferred_price_max?: number;

  @Column({ type: DataType.STRING(50) })
  oem_vs_aftermarket?: string;

  @Column({ type: DataType.STRING(50), defaultValue: 'relevance' })
  sort_by_default?: string;

  @Column({ type: DataType.STRING(50), defaultValue: 'simple' })
  search_refinement_style?: string;

  @Column({ type: DataType.BOOLEAN, defaultValue: true })
  personalization_enabled!: boolean;

  @Column({ type: DataType.STRING(50), defaultValue: 'medium' })
  personalization_level?: string;

  @Column({ type: DataType.BOOLEAN, defaultValue: true })
  data_sharing_consent!: boolean;

  @Column({ type: DataType.BOOLEAN, defaultValue: true })
  analytics_tracking!: boolean;

  @Column({ type: DataType.BOOLEAN, defaultValue: true })
  marketing_emails!: boolean;

  @Column({ type: DataType.STRING(50) })
  preferred_contact_method?: string;

  @Column({ type: DataType.STRING(50), defaultValue: 'weekly' })
  communication_frequency?: string;
}

export default UserPreference;