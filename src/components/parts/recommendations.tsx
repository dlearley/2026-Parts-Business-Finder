'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PartCard } from './part-card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { PartWithRelations, RecommendationSection } from '@/types';

interface RecommendationsProps {
  sections: RecommendationSection[];
  isLoading?: boolean;
}

export function Recommendations({ sections, isLoading }: RecommendationsProps) {
  if (isLoading) {
    return (
      <div className="space-y-8">
        {[1, 2].map((i) => (
          <div key={i}>
            <Skeleton className="mb-4 h-6 w-48" />
            <div className="flex gap-4 overflow-hidden">
              {[1, 2, 3, 4].map((j) => (
                <Skeleton key={j} className="h-80 w-64 shrink-0 rounded-lg" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (sections.length === 0) {
    return null;
  }

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <RecommendationCarousel key={section.type} section={section} />
      ))}
    </div>
  );
}

interface RecommendationCarouselProps {
  section: RecommendationSection;
}

function RecommendationCarousel({ section }: RecommendationCarouselProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(true);

  const checkScroll = React.useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  }, []);

  React.useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return;

    el.addEventListener('scroll', checkScroll);
    window.addEventListener('resize', checkScroll);

    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [checkScroll]);

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const cardWidth = 280; // Approximate card width + gap
    const scrollAmount = direction === 'left' ? -cardWidth * 2 : cardWidth * 2;
    scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  if (section.parts.length === 0) return null;

  return (
    <section aria-labelledby={`${section.type}-heading`}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 id={`${section.type}-heading`} className="text-xl font-semibold">
            {section.title}
          </h2>
          {section.description && (
            <p className="text-sm text-muted-foreground">{section.description}</p>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => scroll('left')}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => scroll('right')}
            disabled={!canScrollRight}
            aria-label="Scroll right"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide"
        style={{
          scrollSnapType: 'x mandatory',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {section.parts.map((part) => (
          <div
            key={part.id}
            className="w-64 shrink-0"
            style={{ scrollSnapAlign: 'start' }}
          >
            <PartCard part={part} viewMode="grid" />
          </div>
        ))}
      </div>
    </section>
  );
}

interface SimilarPartsProps {
  parts: PartWithRelations[];
  isLoading?: boolean;
}

export function SimilarParts({ parts, isLoading }: SimilarPartsProps) {
  return (
    <Recommendations
      sections={[
        {
          type: 'similar',
          title: 'Similar Parts',
          description: 'Parts with similar specifications',
          parts,
        },
      ]}
      isLoading={isLoading}
    />
  );
}

export function ComplementaryParts({ parts, isLoading }: SimilarPartsProps) {
  return (
    <Recommendations
      sections={[
        {
          type: 'complementary',
          title: 'Frequently Bought Together',
          description: 'Customers also purchased these parts',
          parts,
        },
      ]}
      isLoading={isLoading}
    />
  );
}

export function TrendingParts({ parts, isLoading }: SimilarPartsProps) {
  return (
    <Recommendations
      sections={[
        {
          type: 'trending',
          title: 'Trending Now',
          description: 'Popular parts this week',
          parts,
        },
      ]}
      isLoading={isLoading}
    />
  );
}

export function RecentlyViewedParts({ parts, isLoading }: SimilarPartsProps) {
  return (
    <Recommendations
      sections={[
        {
          type: 'recently_viewed',
          title: 'Recently Viewed',
          description: 'Continue where you left off',
          parts,
        },
      ]}
      isLoading={isLoading}
    />
  );
}
