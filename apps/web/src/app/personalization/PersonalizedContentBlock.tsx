'use client';

import React, { useEffect, useState } from 'react';

interface ContentBlock {
  id: string;
  type: string;
  title?: string;
  message?: string;
  cta?: string;
  style?: string;
  items?: any[];
}

interface PersonalizedContentBlockProps {
  userId: string;
  contentType: string;
  variant?: string;
}

export const PersonalizedContentBlock: React.FC<
  PersonalizedContentBlockProps
> = ({ userId, contentType, variant }) => {
  const [blocks, setBlocks] = useState<ContentBlock[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchContent = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `/api/v1/personalization/content-blocks`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              blockType: contentType,
              context: { variant },
            }),
          }
        );

        if (!response.ok) {
          throw new Error('Failed to fetch content blocks');
        }

        const data = await response.json();
        setBlocks(data.blocks || []);
      } catch (err) {
        console.error('Failed to load content blocks:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchContent();
  }, [userId, contentType, variant]);

  const trackEngagement = async (blockId: string, metric: string) => {
    try {
      await fetch('/api/v1/personalization/metrics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          contentType,
          metric,
          value: 1,
          metadata: { blockId },
        }),
      });
    } catch (err) {
      console.error('Failed to track engagement:', err);
    }
  };

  const renderBlock = (block: ContentBlock) => {
    useEffect(() => {
      trackEngagement(block.id, 'views');
    }, [block.id]);

    const handleClick = () => {
      trackEngagement(block.id, 'clicks');
    };

    switch (block.type) {
      case 'banner':
        return (
          <div
            key={block.id}
            className={`content-block banner banner-${block.style || 'default'}`}
            onClick={handleClick}
          >
            {block.title && <h3>{block.title}</h3>}
            {block.message && <p>{block.message}</p>}
            {block.cta && <button className="cta-button">{block.cta}</button>}
          </div>
        );

      case 'recommendations':
        return (
          <div key={block.id} className="content-block recommendations">
            {block.title && <h3>{block.title}</h3>}
            <div className="recommendations-grid">
              {block.items?.map((item, index) => (
                <div
                  key={index}
                  className="recommendation-item"
                  onClick={handleClick}
                >
                  {item.itemType}: {item.itemId}
                </div>
              ))}
            </div>
          </div>
        );

      default:
        return (
          <div key={block.id} className="content-block" onClick={handleClick}>
            {block.title && <h3>{block.title}</h3>}
            {block.message && <p>{block.message}</p>}
          </div>
        );
    }
  };

  if (loading) {
    return <div className="content-block-skeleton">Loading...</div>;
  }

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="personalized-content-blocks">
      {blocks.map((block) => renderBlock(block))}
    </div>
  );
};

export default PersonalizedContentBlock;
