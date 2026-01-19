import { db } from '../database/connection';
import { redis } from '../cache/redis';
import { Logger } from '../utils/logger';
import {
  Funnel,
  FunnelCompletion,
  FunnelResult,
  FunnelStepResult,
  DropOffPoint,
  CreateFunnelRequest,
  FunnelStep,
} from '../types/analytics.types';
import { v4 as uuidv4 } from 'uuid';

export class FunnelService {
  /**
   * Create a new funnel
   */
  async createFunnel(
    userId: string,
    funnelData: CreateFunnelRequest
  ): Promise<Funnel> {
    const funnel: Funnel = {
      funnel_id: uuidv4(),
      name: funnelData.name,
      description: funnelData.description,
      steps: funnelData.steps,
      window_days: funnelData.window_days || 30,
      created_by: userId,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await db.query(
      `INSERT INTO funnels (
        funnel_id, name, description, steps, window_days, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        funnel.funnel_id,
        funnel.name,
        funnel.description,
        JSON.stringify(funnel.steps),
        funnel.window_days,
        funnel.created_by,
      ]
    );

    Logger.info('Funnel created', { funnelId: funnel.funnel_id, userId });
    return funnel;
  }

  /**
   * Get funnel by ID
   */
  async getFunnel(funnelId: string): Promise<Funnel | null> {
    const result = await db.query<Funnel>(
      'SELECT * FROM funnels WHERE funnel_id = $1',
      [funnelId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * List funnels
   */
  async listFunnels(
    userId?: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ funnels: Funnel[]; total: number }> {
    const offset = (page - 1) * limit;

    let sql = 'SELECT * FROM funnels';
    const params: any[] = [];

    if (userId) {
      sql += ' WHERE created_by = $1';
      params.push(userId);
    }

    sql += ' ORDER BY created_at DESC';

    const funnelsResult = await db.query<Funnel>(sql, params);

    // Get total count
    let countSql = 'SELECT COUNT(*) as count FROM funnels';
    if (userId) {
      countSql += ' WHERE created_by = $1';
    }

    const countResult = await db.query<{ count: number }>(countSql, params);

    return {
      funnels: funnelsResult.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Delete funnel
   */
  async deleteFunnel(funnelId: string): Promise<void> {
    await db.query('DELETE FROM funnels WHERE funnel_id = $1', [funnelId]);
    await db.query('DELETE FROM funnel_completions WHERE funnel_id = $1', [funnelId]);

    Logger.info('Funnel deleted', { funnelId });
  }

  /**
   * Analyze funnel
   */
  async analyzeFunnel(funnelId: string, startDate?: Date, endDate?: Date): Promise<FunnelResult> {
    const funnel = await this.getFunnel(funnelId);
    if (!funnel) {
      throw new Error('Funnel not found');
    }

    // Default to last 30 days if not specified
    const defaultEndDate = new Date();
    const defaultStartDate = new Date(defaultEndDate.getTime() - funnel.window_days * 24 * 60 * 60 * 1000);

    const start = startDate || defaultStartDate;
    const end = endDate || defaultEndDate;

    // Get all users who started the funnel (completed first step)
    const firstStep = funnel.steps[0];
    const usersWhoStarted = await this.getUsersCompletedStep(funnelId, 0, firstStep.event_type, start, end);

    const totalUsers = new Set(usersWhoStarted.map(u => u.user_id)).size;

    // Analyze each step
    const stepResults: FunnelStepResult[] = [];
    let cumulativeUsers = totalUsers;

    for (let i = 0; i < funnel.steps.length; i++) {
      const step = funnel.steps[i];
      const completions = await this.getUsersCompletedStep(funnelId, i, step.event_type, start, end);
      const uniqueUsers = new Set(completions.map(c => c.user_id));
      const stepUsers = uniqueUsers.size;

      const conversionRate = totalUsers > 0 ? (stepUsers / totalUsers) * 100 : 0;
      const cumulativeConversionRate = totalUsers > 0 ? (stepUsers / totalUsers) * 100 : 0;

      const dropOffCount = cumulativeUsers - stepUsers;
      const dropOffRate = cumulativeUsers > 0 ? (dropOffCount / cumulativeUsers) * 100 : 0;

      stepResults.push({
        step_index: i,
        step_name: step.step_name,
        users: stepUsers,
        conversion_rate: Math.round(conversionRate * 100) / 100,
        cumulative_conversion_rate: Math.round(cumulativeConversionRate * 100) / 100,
        drop_off_count: dropOffCount,
        drop_off_rate: Math.round(dropOffRate * 100) / 100,
      });

      cumulativeUsers = stepUsers;
    }

    // Calculate overall conversion rate
    const overallConversionRate = totalUsers > 0
      ? (stepResults[stepResults.length - 1]?.users || 0) / totalUsers * 100
      : 0;

    // Identify drop-off points
    const dropOffPoints: DropOffPoint[] = stepResults
      .filter((step, index) => step.drop_off_rate > 20 && index < stepResults.length - 1)
      .map(step => ({
        step_index: step.step_index,
        drop_off_count: step.drop_off_count,
        drop_off_rate: step.drop_off_rate,
      }));

    return {
      funnel_id: funnel.funnel_id,
      funnel_name: funnel.name,
      total_users: totalUsers,
      steps: stepResults,
      overall_conversion_rate: Math.round(overallConversionRate * 100) / 100,
      drop_off_points: dropOffPoints,
    };
  }

  /**
   * Get drop-off details for a step
   */
  async getDropOffDetails(
    funnelId: string,
    stepIndex: number,
    startDate: Date,
    endDate: Date
  ): Promise<{ users: Array<{ user_id: string; last_step: number; properties: any }>; reasons: string[] }> {
    const funnel = await this.getFunnel(funnelId);
    if (!funnel) {
      throw new Error('Funnel not found');
    }

    const previousStep = funnel.steps[stepIndex - 1];
    const currentStep = funnel.steps[stepIndex];

    // Get users who completed previous step but not current step
    const previousCompletions = await this.getUsersCompletedStep(funnelId, stepIndex - 1, previousStep.event_type, startDate, endDate);
    const currentCompletions = await this.getUsersCompletedStep(funnelId, stepIndex, currentStep.event_type, startDate, endDate);

    const previousUserIds = new Set(previousCompletions.map(c => c.user_id));
    const currentUserIds = new Set(currentCompletions.map(c => c.user_id));

    const droppedOffUsers = previousCompletions.filter(c => !currentUserIds.has(c.user_id));

    return {
      users: droppedOffUsers.map(c => ({
        user_id: c.user_id,
        last_step: stepIndex - 1,
        properties: c.properties,
      })),
      reasons: ['Step too complex', 'Unclear instructions', 'Technical issues', 'Lost interest', 'External factors'],
    };
  }

  /**
   * Track funnel completion
   */
  async trackFunnelCompletion(
    funnelId: string,
    userId: string,
    sessionId: string,
    stepIndex: number,
    stepEventType: string,
    properties?: Record<string, any>
  ): Promise<void> {
    const funnel = await this.getFunnel(funnelId);
    if (!funnel) {
      return;
    }

    const now = new Date();

    // Check if user already completed this step
    const existing = await db.query(
      `SELECT * FROM funnel_completions
       WHERE funnel_id = $1 AND user_id = $2 AND step_index = $3
       ORDER BY completed_at DESC
       LIMIT 1`,
      [funnelId, userId, stepIndex]
    );

    let durationSeconds: number | undefined;

    if (existing.rows.length > 0) {
      // Update existing completion
      await db.query(
        `UPDATE funnel_completions
         SET completed_at = $1, properties = $2
         WHERE completion_id = $3`,
        [now, JSON.stringify(properties || {}), existing.rows[0].completion_id]
      );
    } else {
      // Calculate duration from previous step
      if (stepIndex > 0) {
        const previousStep = await db.query(
          `SELECT completed_at FROM funnel_completions
           WHERE funnel_id = $1 AND user_id = $2 AND step_index = $3
           ORDER BY completed_at DESC
           LIMIT 1`,
          [funnelId, userId, stepIndex - 1]
        );

        if (previousStep.rows.length > 0) {
          durationSeconds = Math.floor((now.getTime() - new Date(previousStep.rows[0].completed_at).getTime()) / 1000);
        }
      }

      // Create new completion
      await db.query(
        `INSERT INTO funnel_completions (
          completion_id, funnel_id, user_id, session_id, step_index,
          step_event_type, completed_at, duration_seconds, properties
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          uuidv4(),
          funnelId,
          userId,
          sessionId,
          stepIndex,
          stepEventType,
          now,
          durationSeconds,
          JSON.stringify(properties || {}),
        ]
      );
    }

    // Invalidate cache
    await this.invalidateFunnelCache(funnelId);
  }

  /**
   * Get funnel performance over time
   */
  async getFunnelPerformance(
    funnelId: string,
    startDate: Date,
    endDate: Date,
    timeBucket: 'day' | 'week' = 'day'
  ): Promise<Array<{
    period: string;
    total_users: number;
    conversion_rates: number[];
  }>> {
    const funnel = await this.getFunnel(funnelId);
    if (!funnel) {
      throw new Error('Funnel not found');
    }

    const timeBuckets = this.generateTimeBuckets(startDate, endDate, timeBucket);
    const results = [];

    for (const bucket of timeBuckets) {
      const usersWhoStarted = await this.getUsersCompletedStep(
        funnelId,
        0,
        funnel.steps[0].event_type,
        bucket.start,
        bucket.end
      );
      const totalUsers = new Set(usersWhoStarted.map(u => u.user_id)).size;

      const conversionRates: number[] = [];

      for (let i = 0; i < funnel.steps.length; i++) {
        const completions = await this.getUsersCompletedStep(
          funnelId,
          i,
          funnel.steps[i].event_type,
          bucket.start,
          bucket.end
        );
        const uniqueUsers = new Set(completions.map(c => c.user_id));
        const conversionRate = totalUsers > 0 ? (uniqueUsers.size / totalUsers) * 100 : 0;
        conversionRates.push(Math.round(conversionRate * 100) / 100);
      }

      results.push({
        period: bucket.label,
        total_users: totalUsers,
        conversion_rates: conversionRates,
      });
    }

    return results;
  }

  /**
   * Get users who completed a specific step
   */
  private async getUsersCompletedStep(
    funnelId: string,
    stepIndex: number,
    eventType: string,
    startDate: Date,
    endDate: Date
  ): Promise<FunnelCompletion[]> {
    const result = await db.query<FunnelCompletion>(
      `SELECT DISTINCT ON (user_id) *
       FROM funnel_completions
       WHERE funnel_id = $1
         AND step_index = $2
         AND step_event_type = $3
         AND completed_at >= $4
         AND completed_at <= $5
       ORDER BY user_id, completed_at DESC`,
      [funnelId, stepIndex, eventType, startDate, endDate]
    );

    return result.rows;
  }

  /**
   * Generate time buckets for performance analysis
   */
  private generateTimeBuckets(
    startDate: Date,
    endDate: Date,
    timeBucket: 'day' | 'week'
  ): Array<{ start: Date; end: Date; label: string }> {
    const buckets = [];
    let current = new Date(startDate);

    while (current < endDate) {
      const start = new Date(current);
      let end: Date;
      let label: string;

      if (timeBucket === 'day') {
        end = new Date(current);
        end.setDate(end.getDate() + 1);
        label = start.toISOString().split('T')[0];
        current.setDate(current.getDate() + 1);
      } else {
        end = new Date(current);
        end.setDate(end.getDate() + 7);
        label = `Week of ${start.toISOString().split('T')[0]}`;
        current.setDate(current.getDate() + 7);
      }

      buckets.push({ start, end, label });
    }

    return buckets;
  }

  /**
   * Invalidate funnel cache
   */
  private async invalidateFunnelCache(funnelId: string): Promise<void> {
    await redis.deletePattern(`funnel:${funnelId}:*`);
  }
}

export const funnelService = new FunnelService();
