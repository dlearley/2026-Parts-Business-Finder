'use client';

import * as React from 'react';
import Link from 'next/link';
import { Heart, Trash2, Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PartCard } from '@/components/parts/part-card';
import { SkeletonProductGrid } from '@/components/ui/skeleton';
import { useUserStore } from '@/store/user-store';
import type { PartWithRelations } from '@/types';

export default function FavoritesPage() {
  const { favoriteParts, setFavorites } = useUserStore();
  const [parts, setParts] = React.useState<PartWithRelations[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchFavorites = async () => {
      if (favoriteParts.length === 0) {
        setParts([]);
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `/api/parts/batch?ids=${favoriteParts.join(',')}`
        );
        if (response.ok) {
          const data = await response.json();
          setParts(data.parts || []);
        }
      } catch (error) {
        console.error('Failed to fetch favorites:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchFavorites();
  }, [favoriteParts]);

  const handleClearAll = () => {
    if (confirm('Are you sure you want to clear all favorites?')) {
      setFavorites([]);
      setParts([]);
    }
  };

  const handleExport = () => {
    const data = parts.map((part) => ({
      name: part.name,
      sku: part.sku,
      category: part.category.name,
      manufacturer: part.manufacturer?.name || 'N/A',
    }));

    const csv = [
      ['Name', 'SKU', 'Category', 'Manufacturer'].join(','),
      ...data.map((row) =>
        [row.name, row.sku, row.category, row.manufacturer].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'favorites.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container py-6 md:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl">
            <Heart className="h-6 w-6 text-red-500" aria-hidden="true" />
            Favorites
          </h1>
          <p className="mt-1 text-muted-foreground">
            {favoriteParts.length} part{favoriteParts.length !== 1 ? 's' : ''} saved
          </p>
        </div>

        {favoriteParts.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Export
            </Button>
            <Button variant="outline" onClick={handleClearAll}>
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Clear All
            </Button>
          </div>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <SkeletonProductGrid count={6} />
      ) : parts.length === 0 ? (
        <EmptyFavorites />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {parts.map((part) => (
            <PartCard key={part.id} part={part} />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyFavorites() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Heart className="mb-4 h-16 w-16 text-muted-foreground" aria-hidden="true" />
      <h2 className="mb-2 text-xl font-semibold">No favorites yet</h2>
      <p className="mb-6 max-w-md text-muted-foreground">
        Start saving parts you're interested in by clicking the heart icon on any part.
      </p>
      <Button asChild>
        <Link href="/search">Browse Parts</Link>
      </Button>
    </div>
  );
}
