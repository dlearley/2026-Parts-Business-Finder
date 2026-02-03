import { Table, Column, Model, DataType, ForeignKey, BelongsTo, Index } from 'sequelize-typescript';
import { Optional } from 'sequelize';
import UserProfile from './UserProfile';

interface UserSegmentAttributes {
  id: string;
  user_id: string;
  customer_type?: string;
  purchase_frequency?: string;
  spend_level?: string;
  engagement_score?: number;
  lifetime_value_segment?: string;
  churn_risk?: string;
  interested_categories?: object;
  vehicle_preferences?: object;
  calculated_at?: Date;
  valid_until?: Date;
}

interface UserSegmentCreationAttributes extends Optional<UserSegmentAttributes, 'id' | 'calculated_at' | 'valid_until'> {}

@Table({ tableName: 'user_segments', timestamps: true, createdAt: 'calculated_at', updatedAt: false })
class UserSegment extends Model<UserSegmentAttributes, UserSegmentCreationAttributes> {
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4, primaryKey: true })
  id!: string;

  @ForeignKey(() => UserProfile)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  user_id!: string;

  @BelongsTo(() => UserProfile)
  user?: UserProfile;

  @Column({ type: DataType.STRING(50) })
  customer_type?: string;

  @Column({ type: DataType.STRING(50) })
  purchase_frequency?: string;

  @Column({ type: DataType.STRING(50) })
  spend_level?: string;

  @Index
  @Column({ type: DataType.DECIMAL(5, 2) })
  engagement_score?: number;

  @Column({ type: DataType.STRING(50) })
  lifetime_value_segment?: string;

  @Column({ type: DataType.STRING(50) })
  churn_risk?: string;

  @Column({ type: DataType.JSONB })
  interested_categories?: object;

  @Column({ type: DataType.JSONB })
  vehicle_preferences?: object;

  @Column({ type: DataType.DATE })
  valid_until?: Date;
}

export default UserSegment;