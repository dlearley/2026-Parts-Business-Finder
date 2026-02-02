import { db } from '../db/postgres.js';
import { dashboardService } from './dashboardService.js';
import { metricsService } from './metricsService.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middleware/errorHandler.js';
import { config } from '../config/config.js';
import PDFDocument from 'pdfkit';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';

interface ExportResult {
  export_id: string;
  download_url: string;
  expires_at: Date;
  format: string;
  filename: string;
}

interface ExportFile {
  filename: string;
  mimeType: string;
  data: Buffer;
}

class ExportService {
  private exportDir: string;

  constructor() {
    this.exportDir = config.export.exportDir;
    if (!existsSync(this.exportDir)) {
      mkdirSync(this.exportDir, { recursive: true });
    }
  }

  async exportDashboard(
    dashboardId: string,
    userId: string,
    format: 'pdf' | 'csv' | 'xlsx',
    widgetIds?: string[]
  ): Promise<ExportResult> {
    // Check access to dashboard
    const dashboard = await dashboardService.getById(dashboardId, userId);

    const exportId = randomUUID();
    const filename = `dashboard-${dashboard.name.replace(/\s+/g, '-')}-${Date.now()}.${format}`;
    const filepath = join(this.exportDir, filename);

    try {
      if (format === 'pdf') {
        await this.generatePDF(dashboard, filepath, widgetIds);
      } else if (format === 'csv') {
        await this.generateCSV(dashboard, filepath, widgetIds);
      } else if (format === 'xlsx') {
        await this.generateExcel(dashboard, filepath, widgetIds);
      }

      const expiresAt = new Date(Date.now() + config.export.exportUrlTTL * 1000);

      logger.info('Dashboard exported', { dashboardId, userId, format, filename });

      return {
        export_id: exportId,
        download_url: `/api/v1/export/download/${exportId}`,
        expires_at: expiresAt,
        format,
        filename,
      };
    } catch (error) {
      logger.error('Export failed', { error, dashboardId, format });
      throw new AppError('Export failed', 500);
    }
  }

  async getExport(exportId: string, userId: string): Promise<ExportFile> {
    // In production, store export metadata in database with user association
    // For now, simplified implementation
    const files = readFileSync(this.exportDir);
    
    // Find file by export ID (simplified)
    throw new AppError('Export not found or expired', 404);
  }

  private async generatePDF(dashboard: any, filepath: string, widgetIds?: string[]): Promise<void> {
    const doc = new PDFDocument();
    const stream = require('fs').createWriteStream(filepath);

    doc.pipe(stream);

    // Title
    doc.fontSize(24).text(dashboard.name, 50, 50);
    doc.fontSize(12).text(`Generated: ${new Date().toLocaleString()}`, 50, 90);

    if (dashboard.description) {
      doc.fontSize(10).text(dashboard.description, 50, 110, { width: 500 });
    }

    // Add widgets/charts (simplified - in production use Puppeteer for charts)
    doc.fontSize(14).text('Dashboard Widgets', 50, 150);
    
    const widgets = widgetIds 
      ? dashboard.config.widgets?.filter((w: any) => widgetIds.includes(w.id))
      : dashboard.config.widgets || [];

    let yPos = 180;
    for (const widget of widgets) {
      doc.fontSize(12).text(`- ${widget.title || widget.type}`, 60, yPos);
      yPos += 20;
    }

    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });
  }

  private async generateCSV(dashboard: any, filepath: string, widgetIds?: string[]): Promise<void> {
    // Simplified CSV generation
    let csvContent = `Dashboard: ${dashboard.name}\n`;
    csvContent += `Generated: ${new Date().toISOString()}\n\n`;
    csvContent += `Widget Type,Widget Title,Data\n`;

    const widgets = widgetIds 
      ? dashboard.config.widgets?.filter((w: any) => widgetIds.includes(w.id))
      : dashboard.config.widgets || [];

    for (const widget of widgets) {
      csvContent += `${widget.type},${widget.title || 'N/A'},"..."\n`;
    }

    writeFileSync(filepath, csvContent, 'utf-8');
  }

  private async generateExcel(dashboard: any, filepath: string, widgetIds?: string[]): Promise<void> {
    // In production, use a library like exceljs
    // For now, generate CSV with .xlsx extension
    await this.generateCSV(dashboard, filepath, widgetIds);
  }
}

export const exportService = new ExportService();
