#!/usr/bin/env python3
"""CLI script for running AI/ML Analytics Platform operations."""

import argparse
import sys
from datetime import datetime

from src.forecasting.pipeline import ForecastingPipeline
from src.pricing.engine import DynamicPricingEngine
from src.pricing.elasticity import PriceElasticityModel
from src.vendor_analytics.predictions import ChurnPredictor
from src.vendor_analytics.risk_scoring import RiskScoringSystem
from src.anomaly_detection.data_quality import DataQualityMonitor
from src.market_analysis.dashboard import MarketDashboard
from src.utils.logging import get_logger

logger = get_logger(__name__)


def run_forecasting_pipeline(args):
    """Run demand forecasting pipeline."""
    logger.info("Starting forecasting pipeline")
    
    pipeline = ForecastingPipeline()
    
    if args.train:
        results = pipeline.train_all_models()
        logger.info(f"Trained {len([r for r in results if r['status'] == 'success'])} models")
    
    if args.predict:
        forecasts = pipeline.generate_forecasts()
        logger.info(f"Generated {len(forecasts)} forecasts")
    
    if args.full:
        results = pipeline.run_full_pipeline()
        print(f"\nPipeline Results:")
        print(f"- Models trained: {results['training_summary']['successful']}")
        print(f"- Forecasts generated: {results['forecasts_generated']}")
        print(f"- Stock recommendations: {len(results['stock_recommendations'])}")
        print(f"- Vendor alerts: {len(results['vendor_alerts'])}")


def run_pricing_optimization(args):
    """Run pricing optimization."""
    logger.info("Starting pricing optimization")
    
    elasticity = PriceElasticityModel()
    engine = DynamicPricingEngine(elasticity_model=elasticity)
    
    if args.train:
        from src.pipelines.data_ingestion import DataIngestionPipeline
        ingestion = DataIngestionPipeline()
        sales_data = ingestion.ingest_sales_data()
        
        if not sales_data.empty:
            elasticities = elasticity.estimate_all_elasticities(sales_data)
            logger.info(f"Estimated {len(elasticities)} elasticities")
    
    if args.optimize:
        results = engine.run_scheduled_optimization()
        print(f"\nPricing Optimization Results:")
        print(f"- Parts evaluated: {results['parts_evaluated']}")
        print(f"- Approved changes: {results['approved_changes']}")
        print(f"- Rejected changes: {results['rejected_changes']}")


def run_vendor_analytics(args):
    """Run vendor analytics."""
    logger.info("Starting vendor analytics")
    
    if args.churn:
        predictor = ChurnPredictor()
        
        if args.train:
            predictor.train()
        
        at_risk = predictor.get_at_risk_vendors(threshold=0.7)
        print(f"\nAt-Risk Vendors: {len(at_risk)}")
        for vendor in at_risk[:10]:
            print(f"  - {vendor['vendor_id']}: {vendor['churn_probability']:.1%} risk")
    
    if args.risk:
        risk_scoring = RiskScoringSystem()
        high_risk = risk_scoring.get_high_risk_vendors(threshold=50)
        print(f"\nHigh-Risk Vendors: {len(high_risk)}")
        for vendor in high_risk[:10]:
            print(f"  - {vendor['vendor_id']}: {vendor['risk_score']}/100")


def run_data_quality(args):
    """Run data quality checks."""
    logger.info("Starting data quality check")
    
    monitor = DataQualityMonitor()
    results = monitor.run_full_data_quality_check()
    
    print(f"\nData Quality Results:")
    print(f"- Overall Quality Score: {results['summary']['quality_score']:.1f}%")
    print(f"- Checks Passed: {results['summary']['passed_checks']}/{results['summary']['total_checks']}")
    print(f"- Anomalies Detected: {results.get('anomalies_detected', 0)}")
    
    for check in results['checks']:
        status = "✓" if check.get('passed') else "✗"
        print(f"  {status} {check['name']}: {check.get('pass_rate', 0):.1%}")


def run_market_analysis(args):
    """Run market analysis."""
    logger.info("Starting market analysis")
    
    dashboard = MarketDashboard()
    
    if args.summary:
        summary = dashboard.generate_executive_summary()
        print(f"\nExecutive Summary:")
        for insight in summary.get('key_insights', []):
            print(f"  • {insight}")
        
        print(f"\nTop Recommendations:")
        for rec in summary.get('strategic_recommendations', [])[:5]:
            print(f"  • [{rec['priority'].upper()}] {rec['title']}")
    
    if args.weekly:
        report = dashboard.generate_weekly_report()
        print(f"\nWeekly Report:")
        print(f"  - Trending Parts: {len(report.get('trending_parts', []))}")
        print(f"  - Opportunities: {len(report.get('vendor_opportunities', []))}")


def main():
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(
        description='AI/ML Analytics Platform CLI',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Run full forecasting pipeline
  python run.py forecasting --full

  # Train pricing models
  python run.py pricing --train --optimize

  # Run vendor churn prediction
  python run.py vendors --churn --train

  # Check data quality
  python run.py data-quality

  # Generate market summary
  python run.py market --summary
        """
    )
    
    subparsers = parser.add_subparsers(dest='command', help='Command to run')
    
    # Forecasting command
    forecast_parser = subparsers.add_parser('forecasting', help='Run forecasting operations')
    forecast_parser.add_argument('--train', action='store_true', help='Train models')
    forecast_parser.add_argument('--predict', action='store_true', help='Generate predictions')
    forecast_parser.add_argument('--full', action='store_true', help='Run full pipeline')
    
    # Pricing command
    pricing_parser = subparsers.add_parser('pricing', help='Run pricing optimization')
    pricing_parser.add_argument('--train', action='store_true', help='Train elasticity models')
    pricing_parser.add_argument('--optimize', action='store_true', help='Run optimization')
    
    # Vendor command
    vendor_parser = subparsers.add_parser('vendors', help='Run vendor analytics')
    vendor_parser.add_argument('--churn', action='store_true', help='Run churn prediction')
    vendor_parser.add_argument('--risk', action='store_true', help='Run risk scoring')
    vendor_parser.add_argument('--train', action='store_true', help='Train models')
    
    # Data quality command
    quality_parser = subparsers.add_parser('data-quality', help='Run data quality checks')
    
    # Market command
    market_parser = subparsers.add_parser('market', help='Run market analysis')
    market_parser.add_argument('--summary', action='store_true', help='Generate executive summary')
    market_parser.add_argument('--weekly', action='store_true', help='Generate weekly report')
    
    args = parser.parse_args()
    
    if not args.command:
        parser.print_help()
        sys.exit(1)
    
    # Run appropriate command
    try:
        if args.command == 'forecasting':
            run_forecasting_pipeline(args)
        elif args.command == 'pricing':
            run_pricing_optimization(args)
        elif args.command == 'vendors':
            run_vendor_analytics(args)
        elif args.command == 'data-quality':
            run_data_quality(args)
        elif args.command == 'market':
            run_market_analysis(args)
        
        print("\n✓ Operation completed successfully")
        
    except Exception as e:
        logger.error(f"Operation failed: {e}")
        print(f"\n✗ Operation failed: {e}")
        sys.exit(1)


if __name__ == '__main__':
    main()
