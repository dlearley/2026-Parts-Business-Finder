import { db } from '../database/connection';
import { redis } from '../cache/redis';
import { Logger } from '../utils/logger';
import {
  Dashboard,
  DashboardWidget,
  CreateDashboardRequest,
  CreateWidgetRequest,
  UpdateDashboardRequest,
  DashboardTemplateType,
  UserRole,
} from '../types/analytics.types';
import { metricsService } from './metrics.service';
import { v4 as uuidv4 } from 'uuid';

export class DashboardService {
  /**
   * Create a new dashboard
   */
  async createDashboard(
    userId: string,
    dashboardData: CreateDashboardRequest
  ): Promise<Dashboard> {
    const dashboard: Dashboard = {
      dashboard_id: uuidv4(),
      name: dashboardData.name,
      description: dashboardData.description,
      template_type: dashboardData.template_type || 'custom',
      owner_id: userId,
      is_public: dashboardData.is_public || false,
      is_template: false,
      layout: dashboardData.layout || [],
      settings: dashboardData.settings || {},
      refresh_interval_seconds: dashboardData.refresh_interval_seconds || 300,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const result = await db.query(
      `INSERT INTO dashboards (
        dashboard_id, name, description, template_type, owner_id,
        is_public, is_template, layout, settings, refresh_interval_seconds
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        dashboard.dashboard_id,
        dashboard.name,
        dashboard.description,
        dashboard.template_type,
        dashboard.owner_id,
        dashboard.is_public,
        dashboard.is_template,
        JSON.stringify(dashboard.layout),
        JSON.stringify(dashboard.settings),
        dashboard.refresh_interval_seconds,
      ]
    );

    // Create widgets if provided
    if (dashboardData.widgets && dashboardData.widgets.length > 0) {
      for (const widgetData of dashboardData.widgets) {
        await this.createWidget(dashboard.dashboard_id, widgetData);
      }
    }

    Logger.info('Dashboard created', { dashboardId: dashboard.dashboard_id, userId });
    return result.rows[0];
  }

  /**
   * Get dashboard by ID
   */
  async getDashboard(dashboardId: string, userId: string, userRole: UserRole): Promise<Dashboard | null> {
    const result = await db.query<Dashboard>(
      'SELECT * FROM dashboards WHERE dashboard_id = $1',
      [dashboardId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const dashboard = result.rows[0];

    // Check permissions
    if (!this.canAccessDashboard(dashboard, userId, userRole)) {
      throw new Error('Access denied to dashboard');
    }

    return dashboard;
  }

  /**
   * List user's dashboards
   */
  async listDashboards(
    userId: string,
    userRole: UserRole,
    templateType?: DashboardTemplateType,
    page: number = 1,
    limit: number = 20
  ): Promise<{ dashboards: Dashboard[]; total: number }> {
    const offset = (page - 1) * limit;

    let sql = `
      SELECT * FROM dashboards
      WHERE (owner_id = $1 OR is_public = true OR is_template = true)
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    if (templateType) {
      sql += ` AND template_type = $${paramIndex}`;
      params.push(templateType);
      paramIndex++;
    }

    // Non-admin users can't see admin dashboards
    if (userRole !== 'admin') {
      sql += ` AND (template_type != 'admin' OR owner_id = $1)`;
    }

    sql += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const dashboardsResult = await db.query<Dashboard>(sql, params);

    // Get total count
    let countSql = `
      SELECT COUNT(*) as count FROM dashboards
      WHERE (owner_id = $1 OR is_public = true OR is_template = true)
    `;
    const countParams: any[] = [userId];
    countParams[0] = userId;
    paramIndex = 2;

    if (templateType) {
      countSql += ` AND template_type = $${paramIndex}`;
      countParams.push(templateType);
      paramIndex++;
    }

    if (userRole !== 'admin') {
      countSql += ` AND (template_type != 'admin' OR owner_id = $1)`;
    }

    const countResult = await db.query<{ count: number }>(countSql, countParams);

    return {
      dashboards: dashboardsResult.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Update dashboard
   */
  async updateDashboard(
    dashboardId: string,
    userId: string,
    updates: UpdateDashboardRequest
  ): Promise<Dashboard> {
    const dashboard = await this.getDashboard(dashboardId, userId, 'admin'); // Will check permissions

    if (!dashboard) {
      throw new Error('Dashboard not found');
    }

    if (dashboard.owner_id !== userId && dashboard.is_template) {
      throw new Error('Cannot update template dashboard');
    }

    const updatesArray: string[] = [];
    const params: any[] = [];
    let paramIndex = 2;

    if (updates.name) {
      updatesArray.push(`name = $${paramIndex}`);
      params.push(updates.name);
      paramIndex++;
    }
    if (updates.description !== undefined) {
      updatesArray.push(`description = $${paramIndex}`);
      params.push(updates.description);
      paramIndex++;
    }
    if (updates.is_public !== undefined) {
      updatesArray.push(`is_public = $${paramIndex}`);
      params.push(updates.is_public);
      paramIndex++;
    }
    if (updates.layout) {
      updatesArray.push(`layout = $${paramIndex}`);
      params.push(JSON.stringify(updates.layout));
      paramIndex++;
    }
    if (updates.settings) {
      updatesArray.push(`settings = $${paramIndex}`);
      params.push(JSON.stringify(updates.settings));
      paramIndex++;
    }
    if (updates.refresh_interval_seconds) {
      updatesArray.push(`refresh_interval_seconds = $${paramIndex}`);
      params.push(updates.refresh_interval_seconds);
      paramIndex++;
    }

    if (updatesArray.length === 0) {
      return dashboard;
    }

    updatesArray.push(`updated_at = NOW()`);

    const sql = `
      UPDATE dashboards
      SET ${updatesArray.join(', ')}
      WHERE dashboard_id = $1
      RETURNING *
    `;

    params.unshift(dashboardId);

    const result = await db.query<Dashboard>(sql, params);

    Logger.info('Dashboard updated', { dashboardId, userId });
    return result.rows[0];
  }

  /**
   * Delete dashboard
   */
  async deleteDashboard(dashboardId: string, userId: string): Promise<void> {
    const dashboard = await this.getDashboard(dashboardId, userId, 'admin');

    if (!dashboard) {
      throw new Error('Dashboard not found');
    }

    if (dashboard.owner_id !== userId && dashboard.is_template) {
      throw new Error('Cannot delete template dashboard');
    }

    await db.query('DELETE FROM dashboards WHERE dashboard_id = $1', [dashboardId]);

    Logger.info('Dashboard deleted', { dashboardId, userId });
  }

  /**
   * Get dashboard widgets
   */
  async getDashboardWidgets(dashboardId: string): Promise<DashboardWidget[]> {
    const result = await db.query<DashboardWidget>(
      'SELECT * FROM dashboard_widgets WHERE dashboard_id = $1 ORDER BY position_y, position_x',
      [dashboardId]
    );

    return result.rows;
  }

  /**
   * Create a widget
   */
  async createWidget(
    dashboardId: string,
    widgetData: CreateWidgetRequest
  ): Promise<DashboardWidget> {
    const widget: DashboardWidget = {
      widget_id: uuidv4(),
      dashboard_id: dashboardId,
      widget_type: widgetData.widget_type,
      title: widgetData.title,
      position_x: widgetData.position_x,
      position_y: widgetData.position_y,
      width: widgetData.width,
      height: widgetData.height,
      config: widgetData.config,
      query_config: widgetData.query_config,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const result = await db.query(
      `INSERT INTO dashboard_widgets (
        widget_id, dashboard_id, widget_type, title, position_x, position_y,
        width, height, config, query_config
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        widget.widget_id,
        widget.dashboard_id,
        widget.widget_type,
        widget.title,
        widget.position_x,
        widget.position_y,
        widget.width,
        widget.height,
        JSON.stringify(widget.config),
        JSON.stringify(widget.query_config),
      ]
    );

    Logger.info('Widget created', { widgetId: widget.widget_id, dashboardId });
    return result.rows[0];
  }

  /**
   * Update widget
   */
  async updateWidget(
    widgetId: string,
    updates: Partial<DashboardWidget>
  ): Promise<DashboardWidget> {
    const updatesArray: string[] = [];
    const params: any[] = [];
    let paramIndex = 2;

    if (updates.title !== undefined) {
      updatesArray.push(`title = $${paramIndex}`);
      params.push(updates.title);
      paramIndex++;
    }
    if (updates.position_x !== undefined) {
      updatesArray.push(`position_x = $${paramIndex}`);
      params.push(updates.position_x);
      paramIndex++;
    }
    if (updates.position_y !== undefined) {
      updatesArray.push(`position_y = $${paramIndex}`);
      params.push(updates.position_y);
      paramIndex++;
    }
    if (updates.width !== undefined) {
      updatesArray.push(`width = $${paramIndex}`);
      params.push(updates.width);
      paramIndex++;
    }
    if (updates.height !== undefined) {
      updatesArray.push(`height = $${paramIndex}`);
      params.push(updates.height);
      paramIndex++;
    }
    if (updates.config) {
      updatesArray.push(`config = $${paramIndex}`);
      params.push(JSON.stringify(updates.config));
      paramIndex++;
    }
    if (updates.query_config) {
      updatesArray.push(`query_config = $${paramIndex}`);
      params.push(JSON.stringify(updates.query_config));
      paramIndex++;
    }

    updatesArray.push(`updated_at = NOW()`);

    const sql = `
      UPDATE dashboard_widgets
      SET ${updatesArray.join(', ')}
      WHERE widget_id = $1
      RETURNING *
    `;

    params.unshift(widgetId);

    const result = await db.query<DashboardWidget>(sql, params);

    return result.rows[0];
  }

  /**
   * Delete widget
   */
  async deleteWidget(widgetId: string): Promise<void> {
    await db.query('DELETE FROM dashboard_widgets WHERE widget_id = $1', [widgetId]);

    Logger.info('Widget deleted', { widgetId });
  }

  /**
   * Get dashboard data including widget data
   */
  async getDashboardData(
    dashboardId: string,
    userId: string,
    userRole: UserRole
  ): Promise<any> {
    const dashboard = await this.getDashboard(dashboardId, userId, userRole);
    if (!dashboard) {
      throw new Error('Dashboard not found');
    }

    const widgets = await this.getDashboardWidgets(dashboardId);

    // Get widget data for each widget
    const widgetData = await Promise.all(
      widgets.map(async (widget) => {
        try {
          const data = await this.getWidgetData(widget);
          return {
            ...widget,
            data,
          };
        } catch (error) {
          Logger.error('Error fetching widget data', { widgetId: widget.widget_id, error });
          return {
            ...widget,
            data: null,
            error: 'Failed to fetch widget data',
          };
        }
      })
    );

    return {
      ...dashboard,
      widgets: widgetData,
    };
  }

  /**
   * Get data for a specific widget
   */
  async getWidgetData(widget: DashboardWidget): Promise<any> {
    const { widget_type, query_config } = widget;

    if (!query_config.metric_key) {
      return null;
    }

    const { metric_key, time_range, dimensions, filters, aggregation_type, time_bucket, limit } = query_config;

    const startDate = time_range?.from ? new Date(time_range.from) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endDate = time_range?.to ? new Date(time_range.to) : new Date();

    switch (widget_type) {
      case 'kpi_card':
        const currentValue = await metricsService.getCurrentMetricValue(metric_key, dimensions);
        const previousValue = await metricsService.getAggregatedValue(
          metric_key,
          new Date(startDate.getTime() - (endDate.getTime() - startDate.getTime())),
          startDate,
          aggregation_type || 'sum'
        );
        return {
          current: currentValue,
          previous: previousValue,
          change_percent: previousValue !== null ? ((currentValue || 0) - previousValue) / previousValue * 100 : null,
        };

      case 'line_chart':
      case 'bar_chart':
      case 'area_chart':
        const chartData = await metricsService.queryMetrics({
          metric_key,
          time_range: { start: startDate, end: endDate },
          dimensions,
          filters,
          aggregation_type,
          time_bucket,
        });
        return chartData;

      case 'pie_chart':
        const pieData = await metricsService.getMetricsByDimension(
          metric_key,
          dimensions?.[0] || 'source',
          startDate,
          endDate,
          aggregation_type || 'sum'
        );
        return pieData;

      case 'table':
        const tableData = await metricsService.queryMetrics({
          metric_key,
          time_range: { start: startDate, end: endDate },
          dimensions,
          filters,
          aggregation_type,
          time_bucket,
        });
        return tableData;

      default:
        return null;
    }
  }

  /**
   * Get dashboard templates
   */
  async getDashboardTemplates(userRole: UserRole): Promise<Dashboard[]> {
    let sql = 'SELECT * FROM dashboards WHERE is_template = true';
    const params: any[] = [];

    if (userRole !== 'admin') {
      sql += " AND template_type != 'admin'";
    }

    sql += ' ORDER BY template_type, name';

    const result = await db.query<Dashboard>(sql, params);
    return result.rows;
  }

  /**
   * Clone a dashboard template
   */
  async cloneDashboardTemplate(
    templateId: string,
    userId: string,
    name: string
  ): Promise<Dashboard> {
    const template = await db.query<Dashboard>(
      'SELECT * FROM dashboards WHERE dashboard_id = $1 AND is_template = true',
      [templateId]
    );

    if (template.rows.length === 0) {
      throw new Error('Template not found');
    }

    const templateData = template.rows[0];

    // Create new dashboard from template
    const newDashboard: CreateDashboardRequest = {
      name: name || `Copy of ${templateData.name}`,
      description: templateData.description,
      template_type: 'custom',
      is_public: false,
      layout: templateData.layout,
      settings: templateData.settings,
      refresh_interval_seconds: templateData.refresh_interval_seconds,
    };

    const dashboard = await this.createDashboard(userId, newDashboard);

    // Clone widgets
    const widgets = await this.getDashboardWidgets(templateId);
    for (const widget of widgets) {
      await this.createWidget(dashboard.dashboard_id, {
        widget_type: widget.widget_type,
        title: widget.title,
        position_x: widget.position_x,
        position_y: widget.position_y,
        width: widget.width,
        height: widget.height,
        config: widget.config,
        query_config: widget.query_config,
      });
    }

    Logger.info('Dashboard template cloned', { templateId, dashboardId: dashboard.dashboard_id });
    return dashboard;
  }

  /**
   * Check if user can access dashboard
   */
  private canAccessDashboard(dashboard: Dashboard, userId: string, userRole: UserRole): boolean {
    if (userRole === 'admin') {
      return true;
    }
    if (dashboard.is_template) {
      return dashboard.template_type !== 'admin';
    }
    if (dashboard.is_public) {
      return true;
    }
    return dashboard.owner_id === userId;
  }
}

export const dashboardService = new DashboardService();
