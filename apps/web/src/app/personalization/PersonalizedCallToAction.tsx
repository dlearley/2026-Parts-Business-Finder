'use client';

import React, { useEffect, useState } from 'react';

interface CTAConfig {
  text: string;
  style: 'primary' | 'secondary' | 'urgent' | 'minimal';
  message?: string;
}

interface PersonalizedCallToActionProps {
  userId: string;
  context: string;
  onClick: () => void;
}

export const PersonalizedCallToAction: React.FC<
  PersonalizedCallToActionProps
> = ({ userId, context, onClick }) => {
  const [config, setConfig] = useState<CTAConfig>({
    text: 'Add to Cart',
    style: 'primary',
  });

  useEffect(() => {
    const fetchCTAConfig = async () => {
      try {
        const response = await fetch(
          `/api/v1/personalization/content-blocks`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              blockType: 'cta',
              context: { page: context },
            }),
          }
        );

        if (response.ok) {
          const data = await response.json();
          if (data.blocks && data.blocks.length > 0) {
            setConfig(data.blocks[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load CTA config:', err);
      }
    };

    fetchCTAConfig();
  }, [userId, context]);

  const handleClick = async () => {
    await fetch('/api/v1/personalization/metrics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        contentType: 'cta',
        metric: 'clicks',
        value: 1,
        metadata: { context },
      }),
    });

    onClick();
  };

  const styleClasses = {
    primary: 'cta-button cta-primary',
    secondary: 'cta-button cta-secondary',
    urgent: 'cta-button cta-urgent',
    minimal: 'cta-button cta-minimal',
  };

  return (
    <div className="personalized-cta">
      {config.message && (
        <p className="cta-message">{config.message}</p>
      )}
      <button
        className={styleClasses[config.style]}
        onClick={handleClick}
      >
        {config.text}
      </button>
    </div>
  );
};

export default PersonalizedCallToAction;
