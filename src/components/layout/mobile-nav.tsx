'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, Heart, Scale, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useUserStore } from '@/store/user-store';
import { cn } from '@/lib/utils';

interface MobileNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { favoriteParts, comparisonParts } = useUserStore();

  const navItems: MobileNavItem[] = [
    { label: 'Home', href: '/', icon: Home },
    { label: 'Search', href: '/search', icon: Search },
    {
      label: 'Favorites',
      href: '/favorites',
      icon: Heart,
      badge: favoriteParts.length || undefined,
    },
    {
      label: 'Compare',
      href: '/compare',
      icon: Scale,
      badge: comparisonParts.length || undefined,
    },
    { label: 'Account', href: '/account', icon: User },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background pb-safe md:hidden"
      aria-label="Mobile navigation"
    >
      <ul className="flex h-16 items-center justify-around">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 px-3 py-2 text-xs transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <Badge
                      variant="destructive"
                      className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center p-0 text-[10px]"
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </Badge>
                  )}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Safe area padding for devices with notches/home indicators
export function MobileNavSpacer() {
  return <div className="h-16 md:hidden" aria-hidden="true" />;
}
