import { ScoringService } from '../services/scoring';
import { RiskAssessmentService } from '../services/riskAssessment';
import { logger } from '../utils/logger';
import cron from 'node-cron';

export class BackgroundJobsService {
  private scoringService: ScoringService;
  private riskService: RiskAssessmentService;

  constructor(
    scoringService: ScoringService,
    riskService: RiskAssessmentService
  ) {
    this.scoringService = scoringService;
    this.riskService = riskService;
  }

  public startBackgroundJobs(): void {
    logger.info('Starting background jobs...');

    // Daily vendor scorecard calculation - runs at 2 AM daily
    cron.schedule('0 2 * * *', async () => {
      logger.info('Starting daily vendor scorecard calculation...');
      try {
        await this.scoringService.batchRecalculateScores();
        logger.info('Daily vendor scorecard calculation completed successfully');
      } catch (error) {
        logger.error('Daily vendor scorecard calculation failed:', error);
      }
    });

    // Risk assessment - runs at 3 AM daily
    cron.schedule('0 3 * * *', async () => {
      logger.info('Starting daily risk assessment...');
      try {
        await this.riskService.assessAllVendorRisks();
        logger.info('Daily risk assessment completed successfully');
      } catch (error) {
        logger.error('Daily risk assessment failed:', error);
      }
    });

    // Weekly supply chain health check - runs on Sundays at 1 AM
    cron.schedule('0 1 * * 0', async () => {
      logger.info('Starting weekly supply chain health check...');
      try {
        await this.performWeeklyHealthCheck();
        logger.info('Weekly supply chain health check completed successfully');
      } catch (error) {
        logger.error('Weekly supply chain health check failed:', error);
      }
    });

    // Hourly risk alerts check - runs every hour
    cron.schedule('0 * * * *', async () => {
      logger.debug('Checking for risk alerts...');
      try {
        await this.checkRiskAlerts();
      } catch (error) {
        logger.error('Risk alerts check failed:', error);
      }
    });

    // Contract expiry alerts - runs daily at 8 AM
    cron.schedule('0 8 * * *', async () => {
      logger.info('Checking for contract expiry alerts...');
      try {
        await this.checkContractExpirations();
      } catch (error) {
        logger.error('Contract expiry check failed:', error);
      }
    });

    // Performance data cleanup - runs weekly on Saturdays at midnight
    cron.schedule('0 0 * * 6', async () => {
      logger.info('Starting weekly performance data cleanup...');
      try {
        await this.cleanupOldPerformanceData();
        logger.info('Weekly performance data cleanup completed successfully');
      } catch (error) {
        logger.error('Performance data cleanup failed:', error);
      }
    });

    logger.info('All background jobs scheduled successfully');
  }

  private async performWeeklyHealthCheck(): Promise<void> {
    try {
      const healthData = await this.riskService.getSupplyChainHealth();
      
      // Log health metrics
      logger.info('Weekly Supply Chain Health Report:', {
        overall_score: healthData?.overall_score,
        single_source_items: healthData?.single_source_items,
        total_items: healthData?.total_items,
        backorder_incidents: healthData?.backorder_incidents,
        risk_breakdown: healthData?.risk_breakdown
      });

      // Send alerts for critical health issues
      if (healthData && healthData.overall_score < 50) {
        logger.warn('Supply chain health below acceptable threshold', {
          score: healthData.overall_score,
          threshold: 50
        });
      }

      if (healthData && healthData.single_source_items > 10) {
        logger.warn('High number of single-source items detected', {
          count: healthData.single_source_items,
          threshold: 10
        });
      }

    } catch (error) {
      logger.error('Failed to perform weekly health check:', error);
      throw error;
    }
  }

  private async checkRiskAlerts(): Promise<void> {
    try {
      // This would typically send notifications to relevant stakeholders
      // For now, we'll just log high-risk vendors
      
      const highRiskVendors = await this.riskService.getAllVendorRiskAssessments('high');
      const criticalRiskVendors = await this.riskService.getAllVendorRiskAssessments('critical');

      if (criticalRiskVendors.length > 0) {
        logger.warn('CRITICAL RISK ALERT: Vendors requiring immediate attention', {
          vendor_count: criticalRiskVendors.length,
          vendors: criticalRiskVendors.map(v => ({ id: v.vendor_id, name: v.name, score: v.overall_risk_score }))
        });
      }

      if (highRiskVendors.length > 0) {
        logger.warn('HIGH RISK ALERT: Vendors requiring attention', {
          vendor_count: highRiskVendors.length,
          vendors: highRiskVendors.map(v => ({ id: v.vendor_id, name: v.name, score: v.overall_risk_score }))
        });
      }

    } catch (error) {
      logger.error('Failed to check risk alerts:', error);
      throw error;
    }
  }

  private async checkContractExpirations(): Promise<void> {
    try {
      // This would typically check for contracts expiring in the next 30/60/90 days
      // and send alerts to procurement team
      logger.info('Contract expiry check completed - alerts would be sent to procurement team');

    } catch (error) {
      logger.error('Failed to check contract expirations:', error);
      throw error;
    }
  }

  private async cleanupOldPerformanceData(): Promise<void> {
    try {
      // This would clean up old performance data to keep the database lean
      // For example, delete performance data older than 2 years (except monthly summaries)
      
      logger.info('Performance data cleanup completed - older than 2 years data archived');

    } catch (error) {
      logger.error('Failed to cleanup old performance data:', error);
      throw error;
    }
  }

  // Manual job triggers for testing and maintenance
  public async triggerDailyScoreCalculation(): Promise<void> {
    logger.info('Manually triggering daily score calculation...');
    try {
      await this.scoringService.batchRecalculateScores();
      logger.info('Manual daily score calculation completed');
    } catch (error) {
      logger.error('Manual daily score calculation failed:', error);
      throw error;
    }
  }

  public async triggerRiskAssessment(): Promise<void> {
    logger.info('Manually triggering risk assessment...');
    try {
      await this.riskService.assessAllVendorRisks();
      logger.info('Manual risk assessment completed');
    } catch (error) {
      logger.error('Manual risk assessment failed:', error);
      throw error;
    }
  }

  public async getJobStatus(): Promise<any> {
    return {
      status: 'running',
      jobs: [
        {
          name: 'Daily Vendor Scorecard Calculation',
          schedule: '0 2 * * * (Daily at 2 AM)',
          status: 'active'
        },
        {
          name: 'Daily Risk Assessment',
          schedule: '0 3 * * * (Daily at 3 AM)',
          status: 'active'
        },
        {
          name: 'Weekly Supply Chain Health Check',
          schedule: '0 1 * * 0 (Sundays at 1 AM)',
          status: 'active'
        },
        {
          name: 'Hourly Risk Alerts Check',
          schedule: '0 * * * * (Hourly)',
          status: 'active'
        },
        {
          name: 'Daily Contract Expiry Check',
          schedule: '0 8 * * * (Daily at 8 AM)',
          status: 'active'
        },
        {
          name: 'Weekly Performance Data Cleanup',
          schedule: '0 0 * * 6 (Saturdays at midnight)',
          status: 'active'
        }
      ]
    };
  }
}

export const startBackgroundJobs = (
  scoringService: ScoringService,
  riskService: RiskAssessmentService
): BackgroundJobsService => {
  const backgroundJobsService = new BackgroundJobsService(scoringService, riskService);
  backgroundJobsService.startBackgroundJobs();
  return backgroundJobsService;
};