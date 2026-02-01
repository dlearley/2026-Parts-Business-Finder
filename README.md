# AI/ML Analytics Platform

Advanced analytics and optimization capabilities for business intelligence, operational efficiency, and strategic decision-making.

## Overview

This platform provides comprehensive AI/ML capabilities for demand forecasting, dynamic pricing optimization, vendor analytics, anomaly detection, and market trend analysis.

## Features

### 1. Demand Forecasting & Inventory Optimization
- **Time Series Models**: ARIMA, Prophet, LSTM, XGBoost, and Ensemble forecasting
- **Forecast Horizon**: 4-week ahead demand predictions with confidence intervals
- **Inventory Optimization**: Automated stock recommendations and vendor alerts
- **Accuracy Monitoring**: MAPE < 15% target with continuous evaluation

### 2. Dynamic Pricing Optimization
- **Price Elasticity Modeling**: Log-linear regression and midpoint methods
- **Revenue Optimization**: Multi-objective optimization (revenue, profit, market share)
- **Constraint Management**: Margin protection, price stability, and fairness checks
- **Real-time Adjustments**: Surge pricing and competitive response

### 3. Vendor Analytics & Performance Prediction
- **Performance Metrics**: Sales, quality, availability, pricing, and compliance tracking
- **Churn Prediction**: ML-based vendor attrition risk scoring
- **Success Prediction**: Growth potential analysis
- **Risk Scoring**: Comprehensive fraud, compliance, financial, and reputation risk
- **Growth Recommendations**: Actionable insights for vendor improvement

### 4. Anomaly Detection & Data Quality
- **Multiple Detection Methods**: Statistical, Isolation Forest, Autoencoder, Ensemble
- **Data Quality Monitoring**: Completeness, accuracy, freshness, and uniqueness checks
- **Real-time Alerting**: Slack, email, and dashboard notifications
- **Automated Workflows**: Anomaly investigation and correction

### 5. Market Analysis & Trend Detection
- **Trend Identification**: Emerging, declining, and seasonal trend detection
- **Competitive Intelligence**: Market share, positioning, and threat analysis
- **White Space Opportunities**: Underserved market segments
- **Executive Dashboard**: Strategic insights and recommendations

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd ai-ml-analytics-platform

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your configuration
```

## Configuration

Create a `.env` file with the following variables:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=analytics
DB_USER=analytics
DB_PASSWORD=your_password

REDIS_HOST=localhost
REDIS_PORT=6379

MLFLOW_TRACKING_URI=http://localhost:5000
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
```

## Usage

### Running the API Server

```bash
python -m src.api.main
```

The API will be available at `http://localhost:8000`

### API Endpoints

#### Forecasting
- `POST /forecasting/train` - Train demand forecasting models
- `POST /forecasting/predict` - Generate demand forecasts
- `POST /forecasting/run-pipeline` - Run full forecasting pipeline
- `GET /forecasting/inventory-recommendations` - Get stock recommendations

#### Pricing
- `POST /pricing/train-elasticity` - Train price elasticity models
- `GET /pricing/recommendations` - Get pricing recommendations
- `GET /pricing/elasticity/{part_id}` - Get elasticity for a part

#### Vendor Analytics
- `GET /vendors/{vendor_id}/performance` - Get vendor performance metrics
- `GET /vendors/{vendor_id}/churn-prediction` - Get churn prediction
- `GET /vendors/{vendor_id}/risk-score` - Get risk score
- `GET /vendors/{vendor_id}/recommendations` - Get growth recommendations
- `GET /vendors/{vendor_id}/dashboard` - Get vendor dashboard

#### Anomaly Detection
- `POST /data-quality/check` - Run data quality check
- `GET /alerts/active` - Get active alerts
- `POST /alerts/{alert_id}/acknowledge` - Acknowledge alert

#### Market Analysis
- `GET /market/trends` - Get market trends
- `GET /market/emerging-parts` - Get emerging parts
- `GET /market/opportunities` - Get market opportunities
- `GET /market/dashboard/executive-summary` - Get executive summary
- `GET /market/dashboard/weekly-report` - Get weekly report

### Running Forecasting Pipeline

```python
from src.forecasting.pipeline import ForecastingPipeline

pipeline = ForecastingPipeline()
results = pipeline.run_full_pipeline()
print(results)
```

### Generating Pricing Recommendations

```python
from src.pricing.engine import DynamicPricingEngine
from src.pricing.elasticity import PriceElasticityModel

elasticity = PriceElasticityModel()
engine = DynamicPricingEngine(elasticity_model=elasticity)

# Run scheduled optimization
results = engine.run_scheduled_optimization()
```

### Vendor Analysis

```python
from src.vendor_analytics.predictions import ChurnPredictor
from src.vendor_analytics.risk_scoring import RiskScoringSystem

churn = ChurnPredictor()
prediction = churn.predict("vendor_123")

risk = RiskScoringSystem()
score = risk.calculate_risk_score("vendor_123")
```

## Project Structure

```
├── src/
│   ├── api/              # FastAPI application
│   ├── forecasting/      # Demand forecasting models
│   ├── pricing/          # Dynamic pricing optimization
│   ├── vendor_analytics/ # Vendor performance and predictions
│   ├── anomaly_detection/# Anomaly detection and data quality
│   ├── market_analysis/  # Market trends and competitive intel
│   ├── pipelines/        # Data processing pipelines
│   ├── monitoring/       # Model monitoring and drift detection
│   └── utils/            # Utilities (config, logging, database)
├── models/               # Trained model storage
├── tests/                # Test suite
├── config/               # Configuration files
├── notebooks/            # Jupyter notebooks for exploration
└── docs/                 # Documentation
```

## Testing

```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=src

# Run specific test file
pytest tests/unit/test_forecasting.py
```

## Model Performance Targets

| Model | Metric | Target |
|-------|--------|--------|
| Demand Forecasting | MAPE | < 15% |
| Price Elasticity | R² | > 0.7 |
| Churn Prediction | Accuracy | > 80% |
| Anomaly Detection | Catch Rate | > 90% |
| Anomaly Detection | False Positive | < 5% |

## Monitoring

The platform includes comprehensive monitoring:

- **Model Performance**: Accuracy, latency, throughput tracking
- **Data Drift**: Statistical tests for distribution changes
- **System Health**: API availability, error rates
- **Business Metrics**: Revenue impact, vendor satisfaction

## License

MIT License

## Support

For support, please contact the AI/ML team or open an issue in the repository.
