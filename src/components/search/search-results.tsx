'use client';

import * as React from 'react';
import Link from 'next/link';
import { Grid, List, ArrowUpDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SkeletonProductGrid } from '@/components/ui/skeleton';
import { PartCard } from '@/components/parts/part-card';
import { useSearchStore } from '@/store/search-store';
import { useInfiniteScroll } from '@/hooks';
import { cn } from '@/lib/utils';
import type { PartWithRelations, SortOption } from '@/types';

interface SearchResultsProps {
  parts: PartWithRelations[];
  totalCount: number;
  isLoading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  spellingSuggestion?: string;
}

const sortOptions: Array<{ value: SortOption; label: string }> = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
  { value: 'rating', label: 'Customer Rating' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'popularity', label: 'Most Popular' },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
];

export function SearchResults({
  parts,
  totalCount,
  isLoading,
  hasMore,
  onLoadMore,
  spellingSuggestion,
}: SearchResultsProps) {
  const { query, viewMode, setViewMode, filters, setSortBy, resultsPerPage, setResultsPerPage } =
    useSearchStore();

  const loadMoreRef = useInfiniteScroll(onLoadMore, hasMore, isLoading);

  return (
    <div className="flex-1 space-y-4">
      {/* Results header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {isLoading && parts.length === 0 ? (
              'Searching...'
            ) : (
              <>
                Showing <span className="font-medium text-foreground">{parts.length}</span> of{' '}
                <span className="font-medium text-foreground">{totalCount}</span> results
                {query && (
                  <>
                    {' '}
                    for "<span className="font-medium text-foreground">{query}</span>"
                  </>
                )}
              </>
            )}
          </p>
          {spellingSuggestion && (
            <p className="mt-1 text-sm">
              Did you mean:{' '}
              <Link
                href={`/search?q=${encodeURIComponent(spellingSuggestion)}`}
                className="font-medium text-primary hover:underline"
              >
                {spellingSuggestion}
              </Link>
              ?
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Sort selector */}
          <Select
            value={filters.sortBy || 'relevance'}
            onValueChange={(value) => setSortBy(value as SortOption)}
          >
            <SelectTrigger className="w-[180px]" aria-label="Sort by">
              <ArrowUpDown className="mr-2 h-4 w-4" aria-hidden="true" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* View mode toggle */}
          <div className="hidden items-center rounded-md border p-1 md:flex" role="group" aria-label="View mode">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon-sm"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
            >
              <Grid className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon-sm"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Results per page */}
          <Select
            value={resultsPerPage.toString()}
            onValueChange={(value) => setResultsPerPage(parseInt(value, 10))}
          >
            <SelectTrigger className="w-[100px]" aria-label="Results per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="12">12</SelectItem>
              <SelectItem value="24">24</SelectItem>
              <SelectItem value="48">48</SelectItem>
              <SelectItem value="96">96</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Results grid/list */}
      {isLoading && parts.length === 0 ? (
        <SkeletonProductGrid count={resultsPerPage} />
      ) : parts.length === 0 ? (
        <NoResults query={query} />
      ) : (
        <>
          <div
            className={cn(
              viewMode === 'grid'
                ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                : 'space-y-4'
            )}
          >
            {parts.map((part) => (
              <PartCard key={part.id} part={part} viewMode={viewMode} />
            ))}
          </div>

          {/* Load more trigger */}
          {hasMore && (
            <div ref={loadMoreRef} className="flex items-center justify-center py-8">
              {isLoading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
            </div>
          )}

          {/* Load more button (fallback) */}
          {hasMore && !isLoading && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={onLoadMore}>
                Load More
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function NoResults({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 text-6xl" role="img" aria-label="No results">
        🔍
      </div>
      <h2 className="mb-2 text-xl font-semibold">No results found</h2>
      <p className="mb-6 max-w-md text-muted-foreground">
        {query
          ? `We couldn't find any parts matching "${query}". Try adjusting your search or filters.`
          : "We couldn't find any parts matching your filters. Try adjusting your criteria."}
      </p>
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>Suggestions:</p>
        <ul className="list-inside list-disc text-left">
          <li>Check your spelling</li>
          <li>Try using more general terms</li>
          <li>Remove some filters</li>
          <li>Search by part number or SKU</li>
        </ul>
      </div>
    </div>
  );
}
