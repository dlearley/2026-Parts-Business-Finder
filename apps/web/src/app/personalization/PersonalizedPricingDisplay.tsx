'use client';

import React, { useEffect, useState } from 'react';

interface PricingData {
  basePrice: number;
  discount: number;
  finalPrice: number;
  promotions: string[];
  currency: string;
}

interface PersonalizedPricingDisplayProps {
  userId: string;
  partId: string;
}

export const PersonalizedPricingDisplay: React.FC<
  PersonalizedPricingDisplayProps
> = ({ userId, partId }) => {
  const [pricing, setPricing] = useState<PricingData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPricing = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/v1/personalization/pricing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            partIds: [partId],
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch pricing');
        }

        const data = await response.json();
        setPricing(data.pricing[partId]);
      } catch (err) {
        console.error('Failed to load pricing:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchPricing();
  }, [userId, partId]);

  if (loading) {
    return <div className="pricing-skeleton">Loading...</div>;
  }

  if (!pricing) {
    return null;
  }

  return (
    <div className="personalized-pricing">
      {pricing.discount > 0 && (
        <div className="original-price">
          <span className="strikethrough">
            {pricing.currency} {pricing.basePrice.toFixed(2)}
          </span>
          <span className="discount-badge">-{pricing.discount}%</span>
        </div>
      )}

      <div className="final-price">
        <span className="currency">{pricing.currency}</span>
        <span className="price">{pricing.finalPrice.toFixed(2)}</span>
      </div>

      {pricing.promotions.length > 0 && (
        <div className="promotions">
          {pricing.promotions.map((promo, index) => (
            <span key={index} className="promotion-tag">
              {promo}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default PersonalizedPricingDisplay;
