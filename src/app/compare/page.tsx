'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Scale,
  Trash2,
  X,
  Check,
  Minus,
  ExternalLink,
  Heart,
  Share2,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserStore } from '@/store/user-store';
import {
  cn,
  formatPrice,
  getStockStatusColor,
  getStockStatusLabel,
  parseJSON,
} from '@/lib/utils';
import type { PartWithRelations } from '@/types';

export default function ComparePage() {
  const { comparisonParts, removeFromComparison, clearComparison, toggleFavorite, isFavorite } =
    useUserStore();
  const [parts, setParts] = React.useState<PartWithRelations[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchParts = async () => {
      if (comparisonParts.length === 0) {
        setParts([]);
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `/api/parts/batch?ids=${comparisonParts.join(',')}`
        );
        if (response.ok) {
          const data = await response.json();
          setParts(data.parts || []);
        }
      } catch (error) {
        console.error('Failed to fetch comparison parts:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchParts();
  }, [comparisonParts]);

  // Get all unique specification keys
  const allSpecKeys = React.useMemo(() => {
    const keys = new Set<string>();
    for (const part of parts) {
      const specs = parseJSON<Record<string, string>>(part.specifications, {});
      Object.keys(specs).forEach((key) => keys.add(key));
    }
    return Array.from(keys).sort();
  }, [parts]);

  const handleShare = async () => {
    const url = `${window.location.origin}/compare?parts=${comparisonParts.join(',')}`;
    if (navigator.share) {
      await navigator.share({
        title: 'Parts Comparison',
        url,
      });
    } else {
      await navigator.clipboard.writeText(url);
      alert('Link copied to clipboard!');
    }
  };

  const handleExport = () => {
    const headers = ['Attribute', ...parts.map((p) => p.name)];
    const rows: string[][] = [];

    // Basic info
    rows.push(['SKU', ...parts.map((p) => p.sku)]);
    rows.push(['Category', ...parts.map((p) => p.category.name)]);
    rows.push(['Manufacturer', ...parts.map((p) => p.manufacturer?.name || 'N/A')]);
    rows.push(['Condition', ...parts.map((p) => p.condition)]);

    // Price
    rows.push([
      'Price Range',
      ...parts.map((p) => {
        const prices = p.vendorOffers?.map((o) => o.price) || [];
        if (prices.length === 0) return 'N/A';
        const min = Math.min(...prices);
        const max = Math.max(...prices);
        return min === max ? formatPrice(min) : `${formatPrice(min)} - ${formatPrice(max)}`;
      }),
    ]);

    // Specifications
    for (const key of allSpecKeys) {
      rows.push([
        key,
        ...parts.map((p) => {
          const specs = parseJSON<Record<string, string>>(p.specifications, {});
          return specs[key] || 'N/A';
        }),
      ]);
    }

    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'comparison.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container py-6 md:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl">
            <Scale className="h-6 w-6" aria-hidden="true" />
            Compare Parts
          </h1>
          <p className="mt-1 text-muted-foreground">
            Comparing {comparisonParts.length} part{comparisonParts.length !== 1 ? 's' : ''}{' '}
            <span className="text-sm">(max 4)</span>
          </p>
        </div>

        {comparisonParts.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleShare}>
              <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Share
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Export
            </Button>
            <Button variant="outline" onClick={clearComparison}>
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Clear All
            </Button>
          </div>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <ComparisonSkeleton />
      ) : parts.length === 0 ? (
        <EmptyComparison />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 w-48 bg-background p-4 text-left font-semibold">
                  Part
                </th>
                {parts.map((part) => (
                  <th key={part.id} className="relative min-w-[200px] p-4 text-left">
                    {/* Remove button */}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="absolute right-2 top-2"
                      onClick={() => removeFromComparison(part.id)}
                      aria-label={`Remove ${part.name} from comparison`}
                    >
                      <X className="h-4 w-4" />
                    </Button>

                    {/* Part image */}
                    <div className="relative mb-3 aspect-square w-full max-w-[150px] overflow-hidden rounded-lg bg-muted">
                      {part.imageUrl ? (
                        <Image
                          src={part.imageUrl}
                          alt={part.name}
                          fill
                          className="object-contain"
                          sizes="150px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground">
                          No Image
                        </div>
                      )}
                    </div>

                    {/* Part name */}
                    <Link
                      href={`/parts/${part.slug}`}
                      className="line-clamp-2 font-semibold hover:underline"
                    >
                      {part.name}
                    </Link>

                    {/* Actions */}
                    <div className="mt-2 flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => toggleFavorite(part.id)}
                        aria-label={
                          isFavorite(part.id) ? 'Remove from favorites' : 'Add to favorites'
                        }
                      >
                        <Heart
                          className={cn(
                            'h-4 w-4',
                            isFavorite(part.id) && 'fill-red-500 text-red-500'
                          )}
                        />
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/parts/${part.slug}`}>View Details</Link>
                      </Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* SKU */}
              <ComparisonRow label="SKU">
                {parts.map((part) => (
                  <td key={part.id} className="p-4">
                    <code className="text-sm">{part.sku}</code>
                  </td>
                ))}
              </ComparisonRow>

              {/* Category */}
              <ComparisonRow label="Category">
                {parts.map((part) => (
                  <td key={part.id} className="p-4">
                    {part.category.name}
                  </td>
                ))}
              </ComparisonRow>

              {/* Manufacturer */}
              <ComparisonRow label="Manufacturer">
                {parts.map((part) => (
                  <td key={part.id} className="p-4">
                    {part.manufacturer?.name || 'N/A'}
                  </td>
                ))}
              </ComparisonRow>

              {/* Price */}
              <ComparisonRow label="Price">
                {parts.map((part) => {
                  const prices = part.vendorOffers?.map((o) => o.price) || [];
                  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
                  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;
                  return (
                    <td key={part.id} className="p-4">
                      {minPrice !== null ? (
                        <span className="font-semibold text-primary">
                          {minPrice === maxPrice
                            ? formatPrice(minPrice)
                            : `${formatPrice(minPrice)} - ${formatPrice(maxPrice!)}`}
                        </span>
                      ) : (
                        'Contact for price'
                      )}
                    </td>
                  );
                })}
              </ComparisonRow>

              {/* Stock Status */}
              <ComparisonRow label="Availability">
                {parts.map((part) => {
                  const status = part.vendorOffers?.[0]?.stockStatus || 'out_of_stock';
                  return (
                    <td key={part.id} className="p-4">
                      <Badge variant="outline" className={getStockStatusColor(status)}>
                        {getStockStatusLabel(status)}
                      </Badge>
                    </td>
                  );
                })}
              </ComparisonRow>

              {/* Condition */}
              <ComparisonRow label="Condition">
                {parts.map((part) => (
                  <td key={part.id} className="p-4 capitalize">
                    {part.condition}
                  </td>
                ))}
              </ComparisonRow>

              {/* Vendors */}
              <ComparisonRow label="Vendors">
                {parts.map((part) => (
                  <td key={part.id} className="p-4">
                    {part.vendorOffers?.length || 0} available
                  </td>
                ))}
              </ComparisonRow>

              {/* Specifications */}
              {allSpecKeys.map((key) => (
                <ComparisonRow key={key} label={key}>
                  {parts.map((part) => {
                    const specs = parseJSON<Record<string, string>>(part.specifications, {});
                    const value = specs[key];
                    return (
                      <td key={part.id} className="p-4">
                        {value || <Minus className="h-4 w-4 text-muted-foreground" />}
                      </td>
                    );
                  })}
                </ComparisonRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ComparisonRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <tr className="border-t">
      <td className="sticky left-0 z-10 bg-muted/50 p-4 font-medium">{label}</td>
      {children}
    </tr>
  );
}

function ComparisonSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="w-48 space-y-2">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}

function EmptyComparison() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Scale className="mb-4 h-16 w-16 text-muted-foreground" aria-hidden="true" />
      <h2 className="mb-2 text-xl font-semibold">No parts to compare</h2>
      <p className="mb-6 max-w-md text-muted-foreground">
        Add parts to compare by clicking the scale icon on any part. You can compare up to 4 parts
        at once.
      </p>
      <Button asChild>
        <Link href="/search">Browse Parts</Link>
      </Button>
    </div>
  );
}
