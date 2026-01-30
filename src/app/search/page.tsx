'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { SearchBar } from '@/components/search/search-bar';
import { FacetedFilters, ActiveFilterBadges } from '@/components/search/faceted-filters';
import { SearchResults } from '@/components/search/search-results';
import { useSearchStore } from '@/store/search-store';
import { useDebounce } from '@/hooks';
import type { SearchResults as SearchResultsType, SearchFacets, PartWithRelations } from '@/types';

// Default empty facets
const emptyFacets: SearchFacets = {
  categories: { items: [], total: 0 },
  manufacturers: { items: [], total: 0 },
  priceRanges: [],
  stockStatuses: { items: [], total: 0 },
  conditions: { items: [], total: 0 },
  certifications: { items: [], total: 0 },
};

export default function SearchPage() {
  const searchParams = useSearchParams();
  const { query, setQuery, filters, setIsSearching } = useSearchStore();

  const [results, setResults] = React.useState<PartWithRelations[]>([]);
  const [facets, setFacets] = React.useState<SearchFacets>(emptyFacets);
  const [totalCount, setTotalCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(false);
  const [spellingSuggestion, setSpellingSuggestion] = React.useState<string | undefined>();

  // Get query from URL on initial load
  React.useEffect(() => {
    const q = searchParams.get('q');
    if (q && q !== query) {
      setQuery(q);
    }
  }, [searchParams, query, setQuery]);

  // Debounce filters to avoid too many API calls
  const debouncedFilters = useDebounce(filters, 300);

  // Fetch search results
  const fetchResults = React.useCallback(
    async (pageNum: number, append: boolean = false) => {
      setIsLoading(true);
      setIsSearching(true);

      try {
        const params = new URLSearchParams();
        if (debouncedFilters.query) params.set('q', debouncedFilters.query);
        if (debouncedFilters.categories?.length) {
          params.set('categories', debouncedFilters.categories.join(','));
        }
        if (debouncedFilters.manufacturers?.length) {
          params.set('manufacturers', debouncedFilters.manufacturers.join(','));
        }
        if (debouncedFilters.priceMin !== undefined) {
          params.set('priceMin', debouncedFilters.priceMin.toString());
        }
        if (debouncedFilters.priceMax !== undefined) {
          params.set('priceMax', debouncedFilters.priceMax.toString());
        }
        if (debouncedFilters.stockStatus?.length) {
          params.set('stockStatus', debouncedFilters.stockStatus.join(','));
        }
        if (debouncedFilters.condition?.length) {
          params.set('condition', debouncedFilters.condition.join(','));
        }
        if (debouncedFilters.certifications?.length) {
          params.set('certifications', debouncedFilters.certifications.join(','));
        }
        if (debouncedFilters.sortBy) {
          params.set('sortBy', debouncedFilters.sortBy);
        }
        params.set('page', pageNum.toString());
        params.set('pageSize', '24');

        const response = await fetch(`/api/search?${params.toString()}`);
        if (!response.ok) throw new Error('Search failed');

        const data: SearchResultsType = await response.json();

        if (append) {
          setResults((prev) => [...prev, ...data.parts]);
        } else {
          setResults(data.parts);
        }

        setFacets(data.facets);
        setTotalCount(data.totalCount);
        setHasMore(data.page < data.totalPages);
        setSpellingSuggestion(data.spellingSuggestion);
        setPage(pageNum);
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setIsLoading(false);
        setIsSearching(false);
      }
    },
    [debouncedFilters, setIsSearching]
  );

  // Fetch results when filters change
  React.useEffect(() => {
    fetchResults(1);
  }, [debouncedFilters, fetchResults]);

  const handleLoadMore = React.useCallback(() => {
    if (!isLoading && hasMore) {
      fetchResults(page + 1, true);
    }
  }, [isLoading, hasMore, page, fetchResults]);

  return (
    <div className="container py-6 md:py-8">
      {/* Search header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold md:text-3xl">Search Parts</h1>
        <p className="mt-1 text-muted-foreground">
          Find the parts you need from our extensive catalog
        </p>
      </div>

      {/* Search bar */}
      <div className="mb-6">
        <SearchBar className="max-w-2xl" />
      </div>

      {/* Active filters (mobile) */}
      <div className="mb-4 lg:hidden">
        <ActiveFilterBadges />
      </div>

      {/* Main content */}
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Filters sidebar */}
        <FacetedFilters facets={facets} isLoading={isLoading && results.length === 0} />

        {/* Results */}
        <SearchResults
          parts={results}
          totalCount={totalCount}
          isLoading={isLoading}
          hasMore={hasMore}
          onLoadMore={handleLoadMore}
          spellingSuggestion={spellingSuggestion}
        />
      </div>
    </div>
  );
}
