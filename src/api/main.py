"""FastAPI application for AI/ML Analytics Platform."""

from typing import Dict, List, Optional
from datetime import datetime

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from src.forecasting.pipeline import ForecastingPipeline
from src.pricing.engine import DynamicPricingEngine
from src.pricing.elasticity import PriceElasticityModel
from src.vendor_analytics.performance import VendorPerformanceModel
from src.vendor_analytics.predictions import ChurnPredictor, SuccessPredictor
from src.vendor_analytics.risk_scoring import RiskScoringSystem
from src.vendor_analytics.recommendations import VendorRecommendationEngine
from src.anomaly_detection.data_quality import DataQualityMonitor
from src.anomaly_detection.alerts import AlertManager, AlertSeverity
from src.market_analysis.trends import TrendAnalyzer
from src.market_analysis.competitive import CompetitiveIntelligence
from src.market_analysis.dashboard import MarketDashboard
from src.utils.logging import get_logger

logger = get_logger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="AI/ML Analytics Platform API",
    description="Advanced analytics and optimization capabilities for business intelligence",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
forecasting_pipeline = ForecastingPipeline()
elasticity_model = PriceElasticityModel()
pricing_engine = DynamicPricingEngine(elasticity_model=elasticity_model)
vendor_performance = VendorPerformanceModel()
churn_predictor = ChurnPredictor()
success_predictor = SuccessPredictor()
risk_scoring = RiskScoringSystem()
vendor_recommendations = VendorRecommendationEngine()
data_quality = DataQualityMonitor()
alert_manager = AlertManager()
trend_analyzer = TrendAnalyzer()
competitive_intel = CompetitiveIntelligence()
market_dashboard = MarketDashboard()


# Pydantic models
class ForecastRequest(BaseModel):
    part_ids: Optional[List[str]] = None
    forecast_horizon: int = 28


class PricingRecommendationRequest(BaseModel):
    part_ids: Optional[List[str]] = None
    vendor_id: Optional[str] = None


class VendorAnalysisRequest(BaseModel):
    vendor_id: str


class AlertAcknowledgeRequest(BaseModel):
    user: str


# Health check
@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "version": "1.0.0"
    }


# Forecasting endpoints
@app.post("/forecasting/train")
async def train_forecast_models(request: ForecastRequest):
    """Train demand forecasting models."""
    try:
        results = forecasting_pipeline.train_all_models(part_ids=request.part_ids)
        return {
            "status": "success",
            "models_trained": len([r for r in results if r['status'] == 'success']),
            "results": results
        }
    except Exception as e:
        logger.error(f"Training failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/forecasting/predict")
async def generate_forecasts(request: ForecastRequest):
    """Generate demand forecasts."""
    try:
        forecasts = forecasting_pipeline.generate_forecasts(
            part_ids=request.part_ids,
            steps=request.forecast_horizon
        )
        
        return {
            "status": "success",
            "forecasts_generated": len(forecasts),
            "forecasts": {
                part_id: {
                    "dates": forecast.dates.strftime('%Y-%m-%d').tolist(),
                    "forecast": forecast.point_forecast.tolist(),
                    "lower_bound": forecast.lower_bound.tolist() if forecast.lower_bound is not None else None,
                    "upper_bound": forecast.upper_bound.tolist() if forecast.upper_bound is not None else None,
                    "model": forecast.model_name
                }
                for part_id, forecast in forecasts.items()
            }
        }
    except Exception as e:
        logger.error(f"Forecasting failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/forecasting/run-pipeline")
async def run_full_forecasting_pipeline():
    """Run complete forecasting and optimization pipeline."""
    try:
        results = forecasting_pipeline.run_full_pipeline()
        return results
    except Exception as e:
        logger.error(f"Pipeline failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/forecasting/inventory-recommendations")
async def get_inventory_recommendations(limit: int = Query(50, ge=1, le=100)):
    """Get stock level recommendations."""
    try:
        # Run pipeline if needed
        results = forecasting_pipeline.run_full_pipeline()
        recommendations = results.get('stock_recommendations', [])
        return {
            "recommendations": recommendations[:limit],
            "total": len(recommendations)
        }
    except Exception as e:
        logger.error(f"Recommendations failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Pricing endpoints
@app.post("/pricing/train-elasticity")
async def train_price_elasticity():
    """Train price elasticity models."""
    try:
        # Fetch sales data
        query = """
        SELECT p.id as part_id, s.price, s.quantity as quantity_sold, s.date
        FROM sales s
        JOIN parts p ON s.part_id = p.id
        WHERE s.date >= CURRENT_DATE - INTERVAL '180 days'
        """
        from src.utils.database import get_db
        db = get_db()
        sales_data = db.execute_query(query)
        
        elasticities = elasticity_model.estimate_all_elasticities(sales_data)
        
        return {
            "status": "success",
            "elasticities_estimated": len(elasticities),
            "significant_elasticities": len([e for e in elasticities.values() if e.is_significant]),
            "by_category": elasticity_model.get_elasticity_by_category(sales_data).to_dict('records')
        }
    except Exception as e:
        logger.error(f"Elasticity training failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/pricing/recommendations")
async def get_pricing_recommendations(
    vendor_id: Optional[str] = None,
    limit: int = Query(20, ge=1, le=100)
):
    """Get dynamic pricing recommendations."""
    try:
        if vendor_id:
            recommendations = pricing_engine.generate_vendor_price_recommendations(
                vendor_id, top_n=limit
            )
        else:
            # Run scheduled optimization
            results = pricing_engine.run_scheduled_optimization()
            recommendations = results.get('approved', [])[:limit]
        
        return {
            "recommendations": recommendations,
            "total": len(recommendations)
        }
    except Exception as e:
        logger.error(f"Pricing recommendations failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/pricing/elasticity/{part_id}")
async def get_part_elasticity(part_id: str):
    """Get price elasticity for a specific part."""
    try:
        if part_id not in elasticity_model.elasticities:
            raise HTTPException(status_code=404, detail="Elasticity not found for this part")
        
        elasticity = elasticity_model.elasticities[part_id]
        return {
            "part_id": part_id,
            "elasticity": elasticity.elasticity,
            "interpretation": elasticity.interpretation,
            "is_significant": elasticity.is_significant,
            "r_squared": elasticity.r_squared,
            "sample_size": elasticity.sample_size
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Elasticity fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Vendor Analytics endpoints
@app.get("/vendors/{vendor_id}/performance")
async def get_vendor_performance(vendor_id: str):
    """Get comprehensive vendor performance metrics."""
    try:
        performance = vendor_performance.calculate_performance(vendor_id)
        
        if not performance:
            raise HTTPException(status_code=404, detail="Vendor not found")
        
        return {
            "vendor_id": vendor_id,
            "overall_score": performance.overall_score,
            "sales": {
                "total_revenue": performance.total_revenue,
                "total_orders": performance.total_orders,
                "avg_order_value": performance.avg_order_value,
                "growth_rate": performance.revenue_growth_rate
            },
            "quality": {
                "avg_rating": performance.avg_rating,
                "return_rate": performance.return_rate,
                "complaints": performance.complaint_count
            },
            "availability": {
                "stock_rate": performance.stock_availability_rate,
                "fulfillment_days": performance.fulfillment_speed_days,
                "on_time_delivery": performance.on_time_delivery_rate
            },
            "pricing": {
                "vs_market": performance.avg_price_vs_market,
                "competitiveness": performance.price_competitiveness_score
            },
            "compliance": {
                "violations": performance.policy_violations,
                "dispute_resolution": performance.dispute_resolution_rate
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Performance fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/vendors/{vendor_id}/churn-prediction")
async def get_churn_prediction(vendor_id: str):
    """Get churn prediction for a vendor."""
    try:
        prediction = churn_predictor.predict(vendor_id)
        
        if not prediction:
            raise HTTPException(status_code=404, detail="Prediction not available")
        
        return {
            "vendor_id": vendor_id,
            "churn_probability": prediction.probability,
            "at_risk": prediction.prediction,
            "risk_level": prediction.risk_level,
            "confidence": prediction.confidence_tier,
            "top_factors": prediction.top_factors
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Churn prediction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/vendors/{vendor_id}/risk-score")
async def get_vendor_risk_score(vendor_id: str):
    """Get comprehensive risk score for a vendor."""
    try:
        risk = risk_scoring.calculate_risk_score(vendor_id)
        
        if not risk:
            raise HTTPException(status_code=404, detail="Risk score not available")
        
        return {
            "vendor_id": vendor_id,
            "overall_score": risk.overall_score,
            "risk_level": risk.risk_level,
            "component_scores": {
                "fraud": risk.fraud_risk,
                "compliance": risk.compliance_risk,
                "financial": risk.financial_risk,
                "operational": risk.operational_risk,
                "reputation": risk.reputation_risk
            },
            "flags": {
                "red": risk.red_flags,
                "yellow": risk.yellow_flags
            },
            "recommended_actions": risk.recommended_actions
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Risk scoring failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/vendors/{vendor_id}/recommendations")
async def get_vendor_recommendations(vendor_id: str):
    """Get growth recommendations for a vendor."""
    try:
        recommendations = vendor_recommendations.generate_recommendations(vendor_id)
        
        return {
            "vendor_id": vendor_id,
            "recommendations_count": len(recommendations),
            "recommendations": [
                {
                    "type": r.recommendation_type,
                    "priority": r.priority,
                    "title": r.title,
                    "description": r.description,
                    "expected_impact": r.expected_impact,
                    "potential_revenue_lift": r.potential_revenue_lift,
                    "difficulty": r.implementation_difficulty,
                    "timeframe": r.timeframe,
                    "action_steps": r.action_steps
                }
                for r in recommendations
            ]
        }
    except Exception as e:
        logger.error(f"Recommendations failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/vendors/{vendor_id}/dashboard")
async def get_vendor_dashboard(vendor_id: str):
    """Get vendor dashboard insights."""
    try:
        insights = vendor_recommendations.get_vendor_dashboard_insights(vendor_id)
        return insights
    except Exception as e:
        logger.error(f"Dashboard failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Anomaly Detection endpoints
@app.post("/data-quality/check")
async def run_data_quality_check():
    """Run comprehensive data quality check."""
    try:
        results = data_quality.run_full_data_quality_check()
        
        # Create alerts for failed checks
        for check in results.get('checks', []):
            if not check.get('passed', True):
                # This would need actual QualityCheckResult objects
                pass
        
        return results
    except Exception as e:
        logger.error(f"Data quality check failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/alerts/active")
async def get_active_alerts(
    severity: Optional[str] = None,
    source: Optional[str] = None
):
    """Get active alerts."""
    try:
        sev = None
        if severity:
            sev = AlertSeverity(severity)
        
        alerts = alert_manager.get_active_alerts(severity=sev, source=source)
        
        return {
            "count": len(alerts),
            "alerts": [
                {
                    "id": a.id,
                    "title": a.title,
                    "message": a.message,
                    "severity": a.severity.value,
                    "source": a.source,
                    "timestamp": a.timestamp.isoformat()
                }
                for a in alerts
            ]
        }
    except Exception as e:
        logger.error(f"Alerts fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str, request: AlertAcknowledgeRequest):
    """Acknowledge an alert."""
    try:
        success = alert_manager.acknowledge_alert(alert_id, request.user)
        
        if not success:
            raise HTTPException(status_code=404, detail="Alert not found")
        
        return {"status": "success", "alert_id": alert_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Alert acknowledgement failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Market Analysis endpoints
@app.get("/market/trends")
async def get_market_trends():
    """Get current market trends."""
    try:
        trends = trend_analyzer.get_trend_summary()
        return trends
    except Exception as e:
        logger.error(f"Trends fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/market/emerging-parts")
async def get_emerging_parts(min_growth: float = Query(0.3)):
    """Get emerging (fast-growing) parts."""
    try:
        parts = trend_analyzer.identify_emerging_parts(min_growth_rate=min_growth)
        return {
            "count": len(parts),
            "parts": parts
        }
    except Exception as e:
        logger.error(f"Emerging parts fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/market/opportunities")
async def get_market_opportunities():
    """Get white space market opportunities."""
    try:
        opportunities = trend_analyzer.identify_white_space_opportunities()
        return {
            "count": len(opportunities),
            "opportunities": opportunities
        }
    except Exception as e:
        logger.error(f"Opportunities fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/market/competitive/positioning/{vendor_id}")
async def get_competitive_positioning(vendor_id: str):
    """Get competitive positioning analysis."""
    try:
        positioning = competitive_intel.analyze_vendor_positioning(vendor_id)
        
        if not positioning:
            raise HTTPException(status_code=404, detail="Positioning not available")
        
        return {
            "vendor_id": vendor_id,
            "market_share": positioning.market_share,
            "price_position": positioning.price_position,
            "quality_position": positioning.quality_position,
            "growth_trajectory": positioning.growth_trajectory,
            "swot": {
                "strengths": positioning.strengths,
                "weaknesses": positioning.weaknesses,
                "opportunities": positioning.opportunities,
                "threats": positioning.threats
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Positioning fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/market/dashboard/executive-summary")
async def get_executive_summary():
    """Get executive summary dashboard."""
    try:
        summary = market_dashboard.generate_executive_summary()
        return summary
    except Exception as e:
        logger.error(f"Executive summary failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/market/dashboard/weekly-report")
async def get_weekly_report():
    """Get weekly operational report."""
    try:
        report = market_dashboard.generate_weekly_report()
        return report
    except Exception as e:
        logger.error(f"Weekly report failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Run the application
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
