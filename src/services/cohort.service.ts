import { db } from '../database/connection';
import { redis } from '../cache/redis';
import { Logger } from '../utils/logger';
import {
  Cohort,
  CohortMember,
  CohortActivity,
  CohortAnalysis,
  CohortRetention,
  CohortMetric,
  CreateCohortRequest,
  CohortDefinition,
} from '../types/analytics.types';
import { v4 as uuidv4 } from 'uuid';
import { startOfDay, addDays, addWeeks, addMonths, format } from 'date-fns';

export class CohortService {
  /**
   * Create a new cohort
   */
  async createCohort(userId: string, cohortData: CreateCohortRequest): Promise<Cohort> {
    const cohort: Cohort = {
      cohort_id: uuidv4(),
      name: cohortData.name,
      definition: cohortData.definition,
      cohort_date: cohortData.cohort_date || startOfDay(new Date()),
      created_by: userId,
      created_at: new Date(),
    };

    await db.query(
      `INSERT INTO cohorts (
        cohort_id, name, definition, cohort_date, created_by
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *`,
      [
        cohort.cohort_id,
        cohort.name,
        JSON.stringify(cohort.definition),
        cohort.cohort_date,
        cohort.created_by,
      ]
    );

    // Add cohort members based on definition
    await this.populateCohortMembers(cohort);

    Logger.info('Cohort created', { cohortId: cohort.cohort_id, userId });
    return cohort;
  }

  /**
   * Get cohort by ID
   */
  async getCohort(cohortId: string): Promise<Cohort | null> {
    const result = await db.query<Cohort>(
      'SELECT * FROM cohorts WHERE cohort_id = $1',
      [cohortId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * List cohorts
   */
  async listCohorts(
    userId?: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ cohorts: Cohort[]; total: number }> {
    const offset = (page - 1) * limit;

    let sql = 'SELECT * FROM cohorts';
    const params: any[] = [];

    if (userId) {
      sql += ' WHERE created_by = $1';
      params.push(userId);
    }

    sql += ' ORDER BY cohort_date DESC';

    const cohortsResult = await db.query<Cohort>(sql, params);

    let countSql = 'SELECT COUNT(*) as count FROM cohorts';
    if (userId) {
      countSql += ' WHERE created_by = $1';
    }

    const countResult = await db.query<{ count: number }>(countSql, params);

    return {
      cohorts: cohortsResult.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Delete cohort
   */
  async deleteCohort(cohortId: string): Promise<void> {
    await db.query('DELETE FROM cohorts WHERE cohort_id = $1', [cohortId]);
    await db.query('DELETE FROM cohort_members WHERE cohort_id = $1', [cohortId]);
    await db.query('DELETE FROM cohort_activity WHERE cohort_id = $1', [cohortId]);

    Logger.info('Cohort deleted', { cohortId });
  }

  /**
   * Analyze cohort retention
   */
  async analyzeCohortRetention(
    cohortId: string,
    periods: number = 12,
    periodType: 'day' | 'week' | 'month' = 'week'
  ): Promise<CohortAnalysis> {
    const cohort = await this.getCohort(cohortId);
    if (!cohort) {
      throw new Error('Cohort not found');
    }

    // Get all cohort members
    const membersResult = await db.query<CohortMember>(
      'SELECT * FROM cohort_members WHERE cohort_id = $1',
      [cohortId]
    );

    const totalMembers = membersResult.rows.length;

    // Calculate retention for each period
    const retention: CohortRetention[] = [];

    for (let i = 0; i <= periods; i++) {
      const periodDate = this.getPeriodDate(cohort.cohort_date, i, periodType);
      const nextPeriodDate = this.getPeriodDate(cohort.cohort_date, i + 1, periodType);

      // Get activity for this period
      const activityResult = await db.query(
        `SELECT COUNT(DISTINCT user_id) as active_users
         FROM cohort_activity
         WHERE cohort_id = $1
           AND activity_date >= $2
           AND activity_date < $3`,
        [cohortId, periodDate, nextPeriodDate]
      );

      const activeUsers = parseInt(activityResult.rows[0].active_users);
      const retentionRate = totalMembers > 0 ? (activeUsers / totalMembers) * 100 : 0;

      retention.push({
        period: i,
        period_type: periodType,
        active_users: activeUsers,
        retention_rate: Math.round(retentionRate * 100) / 100,
      });
    }

    return {
      cohort_id: cohort.cohort_id,
      cohort_name: cohort.name,
      cohort_date: cohort.cohort_date,
      total_members: totalMembers,
      retention,
      metrics: [],
    };
  }

  /**
   * Compare cohorts
   */
  async compareCohorts(
    cohortIds: string[],
    periodType: 'day' | 'week' | 'month' = 'week'
  ): Promise<Array<{
    cohort_id: string;
    cohort_name: string;
    cohort_date: Date;
    total_members: number;
    retention_rates: number[];
  }>> {
    const comparisons = [];

    for (const cohortId of cohortIds) {
      const analysis = await this.analyzeCohortRetention(cohortId, 12, periodType);
      comparisons.push({
        cohort_id: analysis.cohort_id,
        cohort_name: analysis.cohort_name,
        cohort_date: analysis.cohort_date,
        total_members: analysis.total_members,
        retention_rates: analysis.retention.map(r => r.retention_rate),
      });
    }

    return comparisons;
  }

  /**
   * Track user activity for cohorts
   */
  async trackCohortActivity(
    userId: string,
    activityDate: Date,
    properties?: Record<string, any>
  ): Promise<void> {
    // Find all cohorts this user belongs to
    const membersResult = await db.query<CohortMember>(
      'SELECT * FROM cohort_members WHERE user_id = $1',
      [userId]
    );

    const date = startOfDay(activityDate);

    for (const member of membersResult.rows) {
      // Check if activity already recorded
      const existing = await db.query(
        `SELECT 1 FROM cohort_activity
         WHERE cohort_id = $1 AND user_id = $2 AND activity_date = $3`,
        [member.cohort_id, userId, date]
      );

      if (existing.rows.length === 0) {
        // Insert new activity
        await db.query(
          `INSERT INTO cohort_activity (
            activity_id, cohort_id, user_id, activity_date, activities_count, properties
          ) VALUES ($1, $2, $3, $4, 1, $5)
          ON CONFLICT (cohort_id, user_id, activity_date)
          DO UPDATE SET activities_count = cohort_activity.activities_count + 1`,
          [
            uuidv4(),
            member.cohort_id,
            userId,
            date,
            JSON.stringify(properties || {}),
          ]
        );
      } else {
        // Update existing activity count
        await db.query(
          `UPDATE cohort_activity
           SET activities_count = activities_count + 1,
               properties = COALESCE($2::jsonb, properties) || properties
           WHERE cohort_id = $1 AND user_id = $2 AND activity_date = $3`,
          [member.cohort_id, userId, date, JSON.stringify(properties || {})]
        );
      }
    }
  }

  /**
   * Get cohort metrics
   */
  async getCohortMetrics(
    cohortId: string,
    metricNames: string[],
    periodType: 'day' | 'week' | 'month' = 'week',
    periods: number = 12
  ): Promise<CohortAnalysis> {
    const cohort = await this.getCohort(cohortId);
    if (!cohort) {
      throw new Error('Cohort not found');
    }

    // Get basic retention
    const retentionAnalysis = await this.analyzeCohortRetention(cohortId, periods, periodType);

    // Get custom metrics
    const metrics: CohortMetric[] = [];

    for (const metricName of metricNames) {
      const values: Record<string, number> = {};

      for (let i = 0; i <= periods; i++) {
        const periodDate = this.getPeriodDate(cohort.cohort_date, i, periodType);
        const nextPeriodDate = this.getPeriodDate(cohort.cohort_date, i + 1, periodType);

        // Calculate metric based on properties
        const result = await db.query(
          `SELECT 
             COALESCE(SUM(CAST(properties->>'${metricName}' AS NUMERIC)), 0) as total_value
           FROM cohort_activity
           WHERE cohort_id = $1
             AND activity_date >= $2
             AND activity_date < $3`,
          [cohortId, periodDate, nextPeriodDate]
        );

        values[format(periodDate, 'yyyy-MM-dd')] = parseFloat(result.rows[0].total_value);
      }

      metrics.push({
        metric_name: metricName,
        values,
      });
    }

    return {
      ...retentionAnalysis,
      metrics,
    };
  }

  /**
   * Get top performing cohorts
   */
  async getTopPerformingCohorts(
    periodType: 'day' | 'week' | 'month' = 'week',
    periods: number = 4,
    limit: number = 10
  ): Promise<Array<{
    cohort: Cohort;
    average_retention_rate: number;
    total_members: number;
  }>> {
    // Get all cohorts
    const cohortsResult = await db.query<Cohort>(
      'SELECT * FROM cohorts ORDER BY cohort_date DESC LIMIT 100'
    );

    const cohortPerformance = [];

    for (const cohort of cohortsResult.rows) {
      try {
        const analysis = await this.analyzeCohortRetention(cohort.cohort_id, periods, periodType);

        // Calculate average retention rate (excluding period 0 which is always 100%)
        const retentionRates = analysis.retention.slice(1).map(r => r.retention_rate);
        const avgRetention =
          retentionRates.length > 0
            ? retentionRates.reduce((a, b) => a + b, 0) / retentionRates.length
            : 0;

        cohortPerformance.push({
          cohort,
          average_retention_rate: Math.round(avgRetention * 100) / 100,
          total_members: analysis.total_members,
        });
      } catch (error) {
        Logger.error('Error analyzing cohort', { cohortId: cohort.cohort_id, error });
      }
    }

    // Sort by average retention rate and return top N
    cohortPerformance.sort((a, b) => b.average_retention_rate - a.average_retention_rate);

    return cohortPerformance.slice(0, limit);
  }

  /**
   * Populate cohort members based on definition
   */
  private async populateCohortMembers(cohort: Cohort): Promise<void> {
    const { definition, cohort_date } = cohort;

    switch (definition.type) {
      case 'signup_date':
        await this.populateSignupDateCohort(cohort, cohort_date);
        break;
      case 'first_purchase':
        await this.populateFirstPurchaseCohort(cohort, cohort_date);
        break;
      case 'custom_event':
        if (definition.event_type) {
          await this.populateCustomEventCohort(cohort, definition.event_type, cohort_date);
        }
        break;
    }
  }

  /**
   * Populate cohort by signup date
   */
  private async populateSignupDateCohort(cohort: Cohort, cohortDate: Date): Promise<void> {
    const result = await db.query(
      `SELECT DISTINCT user_id
       FROM analytics_events
       WHERE event_type = 'user_signup'
         AND DATE(timestamp) = $1`,
      [cohortDate]
    );

    for (const row of result.rows) {
      await db.query(
        `INSERT INTO cohort_members (member_id, cohort_id, user_id, joined_at, properties)
         VALUES ($1, $2, $3, $4, '{}')`,
        [uuidv4(), cohort.cohort_id, row.user_id, cohortDate]
      );
    }
  }

  /**
   * Populate cohort by first purchase
   */
  private async populateFirstPurchaseCohort(cohort: Cohort, cohortDate: Date): Promise<void> {
    const result = await db.query(
      `SELECT DISTINCT user_id
       FROM analytics_events
       WHERE event_type = 'deal_won'
         AND DATE(timestamp) = $1`,
      [cohortDate]
    );

    for (const row of result.rows) {
      await db.query(
        `INSERT INTO cohort_members (member_id, cohort_id, user_id, joined_at, properties)
         VALUES ($1, $2, $3, $4, '{}')`,
        [uuidv4(), cohort.cohort_id, row.user_id, cohortDate]
      );
    }
  }

  /**
   * Populate cohort by custom event
   */
  private async populateCustomEventCohort(
    cohort: Cohort,
    eventType: string,
    cohortDate: Date
  ): Promise<void> {
    const result = await db.query(
      `SELECT DISTINCT user_id, properties
       FROM analytics_events
       WHERE event_type = $1
         AND DATE(timestamp) = $2
       LIMIT 1000`,
      [eventType, cohortDate]
    );

    for (const row of result.rows) {
      await db.query(
        `INSERT INTO cohort_members (member_id, cohort_id, user_id, joined_at, properties)
         VALUES ($1, $2, $3, $4, $5)`,
        [uuidv4(), cohort.cohort_id, row.user_id, cohortDate, JSON.stringify(row.properties)]
      );
    }
  }

  /**
   * Get period date for retention analysis
   */
  private getPeriodDate(startDate: Date, period: number, periodType: 'day' | 'week' | 'month'): Date {
    const start = startOfDay(startDate);

    switch (periodType) {
      case 'day':
        return addDays(start, period);
      case 'month':
        return addMonths(start, period);
      case 'week':
      default:
        return addWeeks(start, period);
    }
  }
}

export const cohortService = new CohortService();
