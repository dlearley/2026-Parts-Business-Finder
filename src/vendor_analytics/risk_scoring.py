"""Vendor risk scoring system."""

from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

from src.utils.logging import get_logger
from src.utils.database import get_db
from src.vendor_analytics.predictions import ChurnPredictor

logger = get_logger(__name__)


@dataclass
class RiskScore:
    """Comprehensive risk score for a vendor."""
    vendor_id: str
    overall_score: int  # 0-100, where 100 = highest risk
    risk_level: str  # 'low', 'medium', 'high', 'critical'
    
    # Component scores
    fraud_risk: int
    compliance_risk: int
    financial_risk: int
    operational_risk: int
    reputation_risk: int
    
    # Risk indicators
    red_flags: List[str]
    yellow_flags: List[str]
    
    # Recommendations
    recommended_actions: List[str]
    
    timestamp: datetime = None
    
    def __post_init__(self):
        if self.timestamp is None:
            self.timestamp = datetime.utcnow()


class RiskScoringSystem:
    """Comprehensive vendor risk scoring system."""
    
    def __init__(self):
        self.db = get_db()
        self.churn_predictor = ChurnPredictor()
        
        # Weights for overall risk score
        self.weights = {
            'fraud': 0.30,
            'compliance': 0.20,
            'financial': 0.25,
            'operational': 0.15,
            'reputation': 0.10
        }
    
    def calculate_risk_score(self, vendor_id: str) -> Optional[RiskScore]:
        """Calculate comprehensive risk score for a vendor."""
        try:
            # Calculate component risks
            fraud_risk = self._calculate_fraud_risk(vendor_id)
            compliance_risk = self._calculate_compliance_risk(vendor_id)
            financial_risk = self._calculate_financial_risk(vendor_id)
            operational_risk = self._calculate_operational_risk(vendor_id)
            reputation_risk = self._calculate_reputation_risk(vendor_id)
            
            # Calculate overall score
            overall = int(
                fraud_risk * self.weights['fraud'] +
                compliance_risk * self.weights['compliance'] +
                financial_risk * self.weights['financial'] +
                operational_risk * self.weights['operational'] +
                reputation_risk * self.weights['reputation']
            )
            
            # Determine risk level
            if overall >= 75:
                risk_level = 'critical'
            elif overall >= 50:
                risk_level = 'high'
            elif overall >= 25:
                risk_level = 'medium'
            else:
                risk_level = 'low'
            
            # Collect flags
            red_flags, yellow_flags = self._collect_risk_flags(
                vendor_id, fraud_risk, compliance_risk, financial_risk,
                operational_risk, reputation_risk
            )
            
            # Generate recommendations
            recommendations = self._generate_recommendations(
                fraud_risk, compliance_risk, financial_risk,
                operational_risk, reputation_risk
            )
            
            return RiskScore(
                vendor_id=vendor_id,
                overall_score=overall,
                risk_level=risk_level,
                fraud_risk=fraud_risk,
                compliance_risk=compliance_risk,
                financial_risk=financial_risk,
                operational_risk=operational_risk,
                reputation_risk=reputation_risk,
                red_flags=red_flags,
                yellow_flags=yellow_flags,
                recommended_actions=recommendations
            )
            
        except Exception as e:
            logger.error(f"Risk calculation failed for {vendor_id}: {e}")
            return None
    
    def _calculate_fraud_risk(self, vendor_id: str) -> int:
        """Calculate fraud risk score (0-100)."""
        risk_score = 0
        
        # Check chargeback rate
        chargeback_query = """
        SELECT 
            COUNT(CASE WHEN chargeback = true THEN 1 END) as chargebacks,
            COUNT(*) as total_transactions
        FROM payments p
        JOIN orders o ON p.order_id = o.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts pt ON oi.part_id = pt.id
        WHERE pt.vendor_id = :vendor_id
        AND p.created_at >= CURRENT_DATE - INTERVAL '90 days'
        """
        
        chargebacks = self.db.execute_query(chargeback_query, {'vendor_id': vendor_id})
        
        if not chargebacks.empty and chargebacks.iloc[0]['total_transactions'] > 0:
            cb_rate = (chargebacks.iloc[0]['chargebacks'] / 
                      chargebacks.iloc[0]['total_transactions'])
            if cb_rate > 0.05:  # 5% chargeback rate
                risk_score += 40
            elif cb_rate > 0.02:
                risk_score += 25
            elif cb_rate > 0.01:
                risk_score += 10
        
        # Check for suspicious patterns
        pattern_query = """
        SELECT COUNT(*) as suspicious_orders
        FROM orders o
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND (
            o.total_amount > 10000 OR  -- Large orders
            o.created_at - o.customer_created_at < INTERVAL '1 day'  -- New customer large orders
        )
        AND o.created_at >= CURRENT_DATE - INTERVAL '30 days'
        """
        
        suspicious = self.db.execute_query(pattern_query, {'vendor_id': vendor_id})
        risk_score += min(30, suspicious.iloc[0]['suspicious_orders'] * 5)
        
        # Check refund abuse
        refund_query = """
        SELECT 
            COUNT(CASE WHEN r.reason = 'suspicious' THEN 1 END) as suspicious_refunds,
            COUNT(*) as total_refunds
        FROM returns r
        JOIN orders o ON r.order_id = o.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND r.created_at >= CURRENT_DATE - INTERVAL '90 days'
        """
        
        refunds = self.db.execute_query(refund_query, {'vendor_id': vendor_id})
        if not refunds.empty and refunds.iloc[0]['total_refunds'] > 0:
            sr_rate = refunds.iloc[0]['suspicious_refunds'] / refunds.iloc[0]['total_refunds']
            risk_score += min(30, int(sr_rate * 100))
        
        return min(100, risk_score)
    
    def _calculate_compliance_risk(self, vendor_id: str) -> int:
        """Calculate compliance risk score (0-100)."""
        risk_score = 0
        
        # Policy violations
        violation_query = """
        SELECT 
            COUNT(*) as violation_count,
            MAX(severity) as max_severity
        FROM policy_violations
        WHERE vendor_id = :vendor_id
        AND created_at >= CURRENT_DATE - INTERVAL '90 days'
        """
        
        violations = self.db.execute_query(violation_query, {'vendor_id': vendor_id})
        
        if not violations.empty:
            count = violations.iloc[0]['violation_count']
            risk_score += min(50, count * 10)
            
            if violations.iloc[0]['max_severity'] == 'critical':
                risk_score += 30
            elif violations.iloc[0]['max_severity'] == 'high':
                risk_score += 15
        
        # Missing documentation
        doc_query = """
        SELECT 
            CASE WHEN tax_id IS NULL THEN 1 ELSE 0 END as missing_tax_id,
            CASE WHEN business_license IS NULL THEN 1 ELSE 0 END as missing_license,
            verified
        FROM vendors
        WHERE id = :vendor_id
        """
        
        docs = self.db.execute_query(doc_query, {'vendor_id': vendor_id})
        
        if not docs.empty:
            if docs.iloc[0]['missing_tax_id']:
                risk_score += 15
            if docs.iloc[0]['missing_license']:
                risk_score += 15
            if not docs.iloc[0]['verified']:
                risk_score += 20
        
        return min(100, risk_score)
    
    def _calculate_financial_risk(self, vendor_id: str) -> int:
        """Calculate financial risk score (0-100)."""
        risk_score = 0
        
        # Payment delays
        payment_query = """
        SELECT 
            AVG(EXTRACT(EPOCH FROM (paid_at - due_date)) / 86400) as avg_delay_days
        FROM vendor_payments
        WHERE vendor_id = :vendor_id
        AND paid_at IS NOT NULL
        AND created_at >= CURRENT_DATE - INTERVAL '90 days'
        """
        
        payments = self.db.execute_query(payment_query, {'vendor_id': vendor_id})
        
        if not payments.empty and payments.iloc[0]['avg_delay_days']:
            delay = payments.iloc[0]['avg_delay_days']
            if delay > 30:
                risk_score += 35
            elif delay > 14:
                risk_score += 20
            elif delay > 7:
                risk_score += 10
        
        # Revenue volatility
        revenue_query = """
        WITH monthly_revenue AS (
            SELECT 
                DATE_TRUNC('month', o.created_at) as month,
                SUM(oi.quantity * oi.price) as revenue
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN parts p ON oi.part_id = p.id
            WHERE p.vendor_id = :vendor_id
            AND o.created_at >= CURRENT_DATE - INTERVAL '6 months'
            GROUP BY DATE_TRUNC('month', o.created_at)
        )
        SELECT COALESCE(STDDEV(revenue) / NULLIF(AVG(revenue), 0), 0) as cv
        FROM monthly_revenue
        """
        
        revenue = self.db.execute_query(revenue_query, {'vendor_id': vendor_id})
        
        if not revenue.empty and revenue.iloc[0]['cv']:
            cv = revenue.iloc[0]['cv']
            if cv > 1.0:
                risk_score += 25
            elif cv > 0.5:
                risk_score += 15
        
        # Declining sales trend
        trend_query = """
        WITH weekly_sales AS (
            SELECT 
                DATE_TRUNC('week', o.created_at) as week,
                SUM(oi.quantity * oi.price) as revenue
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN parts p ON oi.part_id = p.id
            WHERE p.vendor_id = :vendor_id
            AND o.created_at >= CURRENT_DATE - INTERVAL '12 weeks'
            GROUP BY DATE_TRUNC('week', o.created_at)
            ORDER BY week
        )
        SELECT 
            AVG(CASE WHEN week >= CURRENT_DATE - INTERVAL '6 weeks' THEN revenue END) as recent_avg,
            AVG(CASE WHEN week < CURRENT_DATE - INTERVAL '6 weeks' THEN revenue END) as older_avg
        FROM weekly_sales
        """
        
        trend = self.db.execute_query(trend_query, {'vendor_id': vendor_id})
        
        if not trend.empty:
            recent = trend.iloc[0]['recent_avg'] or 0
            older = trend.iloc[0]['older_avg'] or 1
            
            if older > 0 and recent < older * 0.5:
                risk_score += 30
            elif older > 0 and recent < older * 0.75:
                risk_score += 15
        
        return min(100, risk_score)
    
    def _calculate_operational_risk(self, vendor_id: str) -> int:
        """Calculate operational risk score (0-100)."""
        risk_score = 0
        
        # Fulfillment issues
        fulfillment_query = """
        SELECT 
            AVG(CASE WHEN s.delivered_at > s.estimated_delivery THEN 1.0 ELSE 0.0 END) as late_rate,
            AVG(EXTRACT(EPOCH FROM (s.delivered_at - o.created_at)) / 86400) as avg_fulfillment_days
        FROM shipments s
        JOIN orders o ON s.order_id = o.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND s.delivered_at IS NOT NULL
        AND o.created_at >= CURRENT_DATE - INTERVAL '90 days'
        """
        
        fulfillment = self.db.execute_query(fulfillment_query, {'vendor_id': vendor_id})
        
        if not fulfillment.empty:
            if fulfillment.iloc[0]['late_rate'] and fulfillment.iloc[0]['late_rate'] > 0.2:
                risk_score += 25
            
            if fulfillment.iloc[0]['avg_fulfillment_days'] and fulfillment.iloc[0]['avg_fulfillment_days'] > 10:
                risk_score += 20
        
        # Stock availability issues
        stock_query = """
        SELECT 
            AVG(CASE WHEN i.current_stock = 0 THEN 1.0 ELSE 0.0 END) as stockout_rate
        FROM inventory i
        JOIN parts p ON i.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        """
        
        stock = self.db.execute_query(stock_query, {'vendor_id': vendor_id})
        
        if not stock.empty and stock.iloc[0]['stockout_rate']:
            if stock.iloc[0]['stockout_rate'] > 0.3:
                risk_score += 25
            elif stock.iloc[0]['stockout_rate'] > 0.15:
                risk_score += 15
        
        # Support ticket volume
        support_query = """
        SELECT COUNT(*) as ticket_count
        FROM support_tickets
        WHERE vendor_id = :vendor_id
        AND created_at >= CURRENT_DATE - INTERVAL '30 days'
        """
        
        support = self.db.execute_query(support_query, {'vendor_id': vendor_id})
        risk_score += min(25, support.iloc[0]['ticket_count'] * 2)
        
        return min(100, risk_score)
    
    def _calculate_reputation_risk(self, vendor_id: str) -> int:
        """Calculate reputation risk score (0-100)."""
        risk_score = 0
        
        # Review sentiment
        review_query = """
        SELECT 
            AVG(rating) as avg_rating,
            COUNT(CASE WHEN rating <= 2 THEN 1 END) as negative_count,
            COUNT(*) as total_reviews
        FROM reviews r
        JOIN parts p ON r.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND r.created_at >= CURRENT_DATE - INTERVAL '90 days'
        """
        
        reviews = self.db.execute_query(review_query, {'vendor_id': vendor_id})
        
        if not reviews.empty and reviews.iloc[0]['total_reviews'] > 0:
            avg_rating = reviews.iloc[0]['avg_rating'] or 5
            negative_rate = (reviews.iloc[0]['negative_count'] / 
                           reviews.iloc[0]['total_reviews'])
            
            if avg_rating < 3.0:
                risk_score += 40
            elif avg_rating < 3.5:
                risk_score += 25
            elif avg_rating < 4.0:
                risk_score += 10
            
            if negative_rate > 0.2:
                risk_score += 25
            elif negative_rate > 0.1:
                risk_score += 15
        
        # Social media mentions (if available)
        # Would integrate with social media monitoring
        
        return min(100, risk_score)
    
    def _collect_risk_flags(
        self,
        vendor_id: str,
        fraud_risk: int,
        compliance_risk: int,
        financial_risk: int,
        operational_risk: int,
        reputation_risk: int
    ) -> Tuple[List[str], List[str]]:
        """Collect red and yellow flags based on risk scores."""
        red_flags = []
        yellow_flags = []
        
        if fraud_risk >= 50:
            red_flags.append("High fraud risk detected")
        elif fraud_risk >= 25:
            yellow_flags.append("Elevated fraud indicators")
        
        if compliance_risk >= 50:
            red_flags.append("Multiple compliance violations")
        elif compliance_risk >= 25:
            yellow_flags.append("Compliance concerns")
        
        if financial_risk >= 50:
            red_flags.append("Financial instability indicators")
        elif financial_risk >= 25:
            yellow_flags.append("Financial concerns")
        
        if operational_risk >= 50:
            red_flags.append("Significant operational issues")
        elif operational_risk >= 25:
            yellow_flags.append("Operational inefficiencies")
        
        if reputation_risk >= 50:
            red_flags.append("Reputation damage risk")
        elif reputation_risk >= 25:
            yellow_flags.append("Reputation concerns")
        
        return red_flags, yellow_flags
    
    def _generate_recommendations(
        self,
        fraud_risk: int,
        compliance_risk: int,
        financial_risk: int,
        operational_risk: int,
        reputation_risk: int
    ) -> List[str]:
        """Generate recommended actions based on risks."""
        recommendations = []
        
        if fraud_risk >= 40:
            recommendations.append("Conduct fraud investigation and review transaction patterns")
        
        if compliance_risk >= 40:
            recommendations.append("Require compliance improvement plan with 30-day follow-up")
        
        if financial_risk >= 40:
            recommendations.append("Review payment terms and consider requiring prepayment")
        
        if operational_risk >= 40:
            recommendations.append("Schedule operational review and improvement planning")
        
        if reputation_risk >= 40:
            recommendations.append("Implement reputation management plan and review customer feedback")
        
        if not recommendations:
            recommendations.append("Continue standard monitoring")
        
        return recommendations
    
    def get_high_risk_vendors(self, threshold: int = 50) -> List[Dict]:
        """Get list of high-risk vendors."""
        query = "SELECT id FROM vendors WHERE status = 'active'"
        vendors = self.db.execute_query(query)
        
        high_risk = []
        for _, row in vendors.iterrows():
            score = self.calculate_risk_score(row['id'])
            if score and score.overall_score >= threshold:
                high_risk.append({
                    'vendor_id': row['id'],
                    'risk_score': score.overall_score,
                    'risk_level': score.risk_level,
                    'red_flags': score.red_flags[:3]
                })
        
        high_risk.sort(key=lambda x: x['risk_score'], reverse=True)
        return high_risk
