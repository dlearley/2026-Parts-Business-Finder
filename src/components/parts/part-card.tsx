'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Heart, Eye, Scale, Share2, ShoppingCart, Star } from 'lucide-react';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useUserStore } from '@/store/user-store';
import {
  cn,
  formatPrice,
  getStockStatusColor,
  getStockStatusLabel,
  getRatingStars,
} from '@/lib/utils';
import type { PartWithRelations } from '@/types';

interface PartCardProps {
  part: PartWithRelations;
  viewMode?: 'grid' | 'list';
  showQuickActions?: boolean;
}

export function PartCard({ part, viewMode = 'grid', showQuickActions = true }: PartCardProps) {
  const { isFavorite, toggleFavorite, isInComparison, addToComparison, removeFromComparison } =
    useUserStore();

  const favorite = isFavorite(part.id);
  const inComparison = isInComparison(part.id);

  // Get price range from vendor offers
  const prices = part.vendorOffers?.map((o) => o.price) || [];
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;

  // Get stock status (use first available vendor's status)
  const stockStatus = part.vendorOffers?.[0]?.stockStatus || 'out_of_stock';

  // Get average rating
  const averageRating = part.reviews?.length
    ? part.reviews.reduce((sum, r) => sum + r.rating, 0) / part.reviews.length
    : 0;
  const reviewCount = part._count?.reviews || 0;

  // Get vendor count
  const vendorCount = part.vendorOffers?.length || 0;

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(part.id);
  };

  const handleCompareClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (inComparison) {
      removeFromComparison(part.id);
    } else {
      addToComparison(part.id);
    }
  };

  const handleShareClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (navigator.share) {
      navigator.share({
        title: part.name,
        text: part.shortDescription || part.description || '',
        url: `/parts/${part.slug}`,
      });
    } else {
      navigator.clipboard.writeText(`${window.location.origin}/parts/${part.slug}`);
    }
  };

  if (viewMode === 'list') {
    return (
      <Card className="flex flex-col sm:flex-row">
        <Link
          href={`/parts/${part.slug}`}
          className="relative h-48 w-full shrink-0 sm:h-auto sm:w-48"
        >
          {part.imageUrl ? (
            <Image
              src={part.imageUrl}
              alt={part.name}
              fill
              className="rounded-t-lg object-cover sm:rounded-l-lg sm:rounded-tr-none"
              sizes="(max-width: 640px) 100vw, 192px"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
              No Image
            </div>
          )}
        </Link>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <Link href={`/parts/${part.slug}`} className="hover:underline">
                <h3 className="line-clamp-1 font-semibold">{part.name}</h3>
              </Link>
              <p className="text-sm text-muted-foreground">SKU: {part.sku}</p>
              {part.manufacturer && (
                <p className="text-sm text-muted-foreground">{part.manufacturer.name}</p>
              )}
            </div>

            <div className="text-right">
              {minPrice !== null && (
                <div className="text-lg font-bold">
                  {minPrice === maxPrice
                    ? formatPrice(minPrice)
                    : `${formatPrice(minPrice)} - ${formatPrice(maxPrice!)}`}
                </div>
              )}
              <Badge variant="outline" className={cn('mt-1', getStockStatusColor(stockStatus))}>
                {getStockStatusLabel(stockStatus)}
              </Badge>
            </div>
          </div>

          <p className="mt-2 line-clamp-2 flex-1 text-sm text-muted-foreground">
            {part.shortDescription || part.description}
          </p>

          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              {reviewCount > 0 && (
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" aria-hidden="true" />
                  <span>{averageRating.toFixed(1)}</span>
                  <span>({reviewCount})</span>
                </div>
              )}
              {vendorCount > 0 && <span>{vendorCount} vendor{vendorCount > 1 ? 's' : ''}</span>}
            </div>

            {showQuickActions && (
              <QuickActions
                favorite={favorite}
                inComparison={inComparison}
                onFavorite={handleFavoriteClick}
                onCompare={handleCompareClick}
                onShare={handleShareClick}
              />
            )}
          </div>
        </div>
      </Card>
    );
  }

  // Grid view
  return (
    <Card className="group relative flex flex-col">
      {/* Quick action buttons */}
      {showQuickActions && (
        <div className="absolute right-2 top-2 z-10 flex flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <QuickActionButton
            icon={<Heart className={cn('h-4 w-4', favorite && 'fill-red-500 text-red-500')} />}
            label={favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={handleFavoriteClick}
          />
          <QuickActionButton
            icon={<Scale className={cn('h-4 w-4', inComparison && 'text-primary')} />}
            label={inComparison ? 'Remove from comparison' : 'Add to comparison'}
            onClick={handleCompareClick}
          />
          <QuickActionButton
            icon={<Share2 className="h-4 w-4" />}
            label="Share"
            onClick={handleShareClick}
          />
        </div>
      )}

      {/* Image */}
      <Link href={`/parts/${part.slug}`} className="relative aspect-square overflow-hidden">
        {part.imageUrl ? (
          <Image
            src={part.imageUrl}
            alt={part.name}
            fill
            className="rounded-t-lg object-cover transition-transform group-hover:scale-105"
            sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
            No Image
          </div>
        )}

        {/* Stock badge */}
        <Badge
          variant="outline"
          className={cn('absolute bottom-2 left-2', getStockStatusColor(stockStatus))}
        >
          {getStockStatusLabel(stockStatus)}
        </Badge>
      </Link>

      <CardContent className="flex-1 p-4">
        {/* Category */}
        <Link
          href={`/categories/${part.category.slug}`}
          className="text-xs text-muted-foreground hover:underline"
        >
          {part.category.name}
        </Link>

        {/* Name */}
        <Link href={`/parts/${part.slug}`}>
          <h3 className="mt-1 line-clamp-2 font-semibold hover:underline">{part.name}</h3>
        </Link>

        {/* SKU */}
        <p className="mt-1 text-sm text-muted-foreground">SKU: {part.sku}</p>

        {/* Rating */}
        {reviewCount > 0 && (
          <div className="mt-2 flex items-center gap-1">
            <div className="flex" aria-label={`${averageRating.toFixed(1)} out of 5 stars`}>
              {getRatingStars(averageRating).map((star, i) => (
                <Star
                  key={i}
                  className={cn(
                    'h-3.5 w-3.5',
                    star === 'full' && 'fill-yellow-400 text-yellow-400',
                    star === 'half' && 'fill-yellow-400/50 text-yellow-400',
                    star === 'empty' && 'text-muted-foreground'
                  )}
                  aria-hidden="true"
                />
              ))}
            </div>
            <span className="text-xs text-muted-foreground">({reviewCount})</span>
          </div>
        )}

        {/* Price */}
        <div className="mt-2">
          {minPrice !== null ? (
            <div className="text-lg font-bold text-primary">
              {minPrice === maxPrice
                ? formatPrice(minPrice)
                : `${formatPrice(minPrice)} - ${formatPrice(maxPrice!)}`}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Contact for price</div>
          )}
          {vendorCount > 0 && (
            <p className="text-xs text-muted-foreground">
              from {vendorCount} vendor{vendorCount > 1 ? 's' : ''}
            </p>
          )}
        </div>
      </CardContent>

      <CardFooter className="p-4 pt-0">
        <Button asChild className="w-full">
          <Link href={`/parts/${part.slug}`}>
            <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
            View Details
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

interface QuickActionButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick: (e: React.MouseEvent) => void;
}

function QuickActionButton({ icon, label, onClick }: QuickActionButtonProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="secondary"
            size="icon-sm"
            className="h-8 w-8 rounded-full bg-background/80 backdrop-blur-sm"
            onClick={onClick}
          >
            {icon}
            <span className="sr-only">{label}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="left">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface QuickActionsProps {
  favorite: boolean;
  inComparison: boolean;
  onFavorite: (e: React.MouseEvent) => void;
  onCompare: (e: React.MouseEvent) => void;
  onShare: (e: React.MouseEvent) => void;
}

function QuickActions({
  favorite,
  inComparison,
  onFavorite,
  onCompare,
  onShare,
}: QuickActionsProps) {
  return (
    <div className="flex items-center gap-1">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" onClick={onFavorite}>
              <Heart className={cn('h-4 w-4', favorite && 'fill-red-500 text-red-500')} />
              <span className="sr-only">{favorite ? 'Remove from favorites' : 'Add to favorites'}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{favorite ? 'Remove from favorites' : 'Add to favorites'}</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" onClick={onCompare}>
              <Scale className={cn('h-4 w-4', inComparison && 'text-primary')} />
              <span className="sr-only">
                {inComparison ? 'Remove from comparison' : 'Add to comparison'}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {inComparison ? 'Remove from comparison' : 'Add to comparison'}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" onClick={onShare}>
              <Share2 className="h-4 w-4" />
              <span className="sr-only">Share</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Share</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
