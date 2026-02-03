'use client';

import React, { useEffect, useState } from 'react';

interface Section {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  visible: boolean;
  order: number;
  highlighted?: boolean;
  highlightMetadata?: any;
}

interface HomepageLayout {
  sections: Section[];
}

interface PersonalizedHomepageProps {
  userId: string;
  locale?: string;
}

export const PersonalizedHomepage: React.FC<PersonalizedHomepageProps> = ({
  userId,
  locale = 'en',
}) => {
  const [layout, setLayout] = useState<HomepageLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHomepage = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `/api/v1/personalization/homepage?userId=${userId}&locale=${locale}`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch personalized homepage');
        }

        const data = await response.json();
        setLayout(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchHomepage();
  }, [userId, locale]);

  const trackView = async (sectionId: string) => {
    try {
      await fetch('/api/v1/personalization/metrics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          contentType: 'homepage',
          metric: 'views',
          value: 1,
          metadata: { sectionId },
        }),
      });
    } catch (err) {
      console.error('Failed to track view:', err);
    }
  };

  const trackClick = async (sectionId: string) => {
    try {
      await fetch('/api/v1/personalization/metrics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          contentType: 'homepage',
          metric: 'clicks',
          value: 1,
          metadata: { sectionId },
        }),
      });
    } catch (err) {
      console.error('Failed to track click:', err);
    }
  };

  const renderSection = (section: Section) => {
    useEffect(() => {
      if (section.visible) {
        trackView(section.id);
      }
    }, [section.id, section.visible]);

    if (!section.visible) {
      return null;
    }

    const handleClick = () => {
      trackClick(section.id);
    };

    const sectionClasses = `section section-${section.type} ${
      section.highlighted ? 'highlighted' : ''
    }`;

    switch (section.type) {
      case 'hero':
        return (
          <div key={section.id} className={sectionClasses}>
            <div className="hero-content">
              <h1>{section.title}</h1>
              {section.subtitle && <p>{section.subtitle}</p>}
              <button onClick={handleClick} className="cta-button">
                Get Started
              </button>
            </div>
          </div>
        );

      case 'categories':
        return (
          <div key={section.id} className={sectionClasses}>
            <h2>{section.title}</h2>
            <div className="categories-grid" onClick={handleClick}>
              <div className="category-card">Engine Parts</div>
              <div className="category-card">Brakes</div>
              <div className="category-card">Suspension</div>
              <div className="category-card">Electrical</div>
            </div>
          </div>
        );

      case 'recommendations':
        return (
          <div key={section.id} className={sectionClasses}>
            <h2>{section.title}</h2>
            <div className="recommendations-grid" onClick={handleClick}>
              <div className="product-card">Recommended Product 1</div>
              <div className="product-card">Recommended Product 2</div>
              <div className="product-card">Recommended Product 3</div>
            </div>
          </div>
        );

      case 'deals':
        return (
          <div key={section.id} className={sectionClasses}>
            <h2>{section.title}</h2>
            <div className="deals-grid" onClick={handleClick}>
              <div className="deal-card">Hot Deal 1</div>
              <div className="deal-card">Hot Deal 2</div>
            </div>
          </div>
        );

      case 'popular':
        return (
          <div key={section.id} className={sectionClasses}>
            <h2>{section.title}</h2>
            <div className="popular-grid" onClick={handleClick}>
              <div className="product-card">Popular Part 1</div>
              <div className="product-card">Popular Part 2</div>
              <div className="product-card">Popular Part 3</div>
            </div>
          </div>
        );

      default:
        return (
          <div key={section.id} className={sectionClasses}>
            <h2>{section.title}</h2>
            <div onClick={handleClick}>Generic section content</div>
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div className="homepage-skeleton">
        <div className="skeleton-hero"></div>
        <div className="skeleton-section"></div>
        <div className="skeleton-section"></div>
        <div className="skeleton-section"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="homepage-error">
        <p>Failed to load personalized content: {error}</p>
        <button onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  if (!layout) {
    return null;
  }

  const sortedSections = [...layout.sections].sort((a, b) => a.order - b.order);

  return (
    <div className="personalized-homepage">
      {sortedSections.map((section) => renderSection(section))}
    </div>
  );
};

export default PersonalizedHomepage;
