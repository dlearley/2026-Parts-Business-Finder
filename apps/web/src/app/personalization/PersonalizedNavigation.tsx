'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

interface MenuItem {
  id: string;
  label: string;
  path: string;
}

interface NavigationStructure {
  menuStructure: {
    items: MenuItem[];
  };
  hiddenItems: string[];
  promotedItems: string[];
  customLabels: Record<string, string>;
}

interface PersonalizedNavigationProps {
  userId: string;
}

export const PersonalizedNavigation: React.FC<PersonalizedNavigationProps> = ({
  userId,
}) => {
  const [navigation, setNavigation] = useState<NavigationStructure | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNavigation = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `/api/v1/personalization/navigation/${userId}`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch navigation');
        }

        const data = await response.json();
        setNavigation(data);
      } catch (err) {
        console.error('Failed to load personalized navigation:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNavigation();
  }, [userId]);

  if (loading || !navigation) {
    return (
      <nav className="navigation-skeleton">
        <div className="skeleton-item"></div>
        <div className="skeleton-item"></div>
        <div className="skeleton-item"></div>
      </nav>
    );
  }

  const visibleItems = navigation.menuStructure.items.filter(
    (item) => !navigation.hiddenItems.includes(item.id)
  );

  const promotedItems = visibleItems.filter((item) =>
    navigation.promotedItems.includes(item.id)
  );
  const regularItems = visibleItems.filter(
    (item) => !navigation.promotedItems.includes(item.id)
  );

  const getLabel = (item: MenuItem): string => {
    return navigation.customLabels[item.id] || item.label;
  };

  return (
    <nav className="personalized-navigation">
      {promotedItems.length > 0 && (
        <div className="promoted-items">
          {promotedItems.map((item) => (
            <Link
              key={item.id}
              href={item.path}
              className="nav-item promoted"
            >
              {getLabel(item)}
            </Link>
          ))}
        </div>
      )}

      <div className="regular-items">
        {regularItems.map((item) => (
          <Link
            key={item.id}
            href={item.path}
            className="nav-item"
          >
            {getLabel(item)}
          </Link>
        ))}
      </div>
    </nav>
  );
};

export default PersonalizedNavigation;
