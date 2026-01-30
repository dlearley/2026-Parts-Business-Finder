'use client';

import * as React from 'react';
import { ChevronDown, X, Filter, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { useSearchStore } from '@/store/search-store';
import { useIsMobile } from '@/hooks';
import { cn, formatPrice } from '@/lib/utils';
import type { SearchFacets, FacetItem } from '@/types';

interface FacetedFiltersProps {
  facets: SearchFacets;
  isLoading?: boolean;
}

const INITIAL_FACET_COUNT = 5;

export function FacetedFilters({ facets, isLoading }: FacetedFiltersProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return <MobileFilters facets={facets} isLoading={isLoading} />;
  }

  return <DesktopFilters facets={facets} isLoading={isLoading} />;
}

function DesktopFilters({ facets, isLoading }: FacetedFiltersProps) {
  const { filters, getActiveFilterCount, clearFilters } = useSearchStore();
  const activeFilterCount = getActiveFilterCount();

  return (
    <aside className="w-64 shrink-0 space-y-4" aria-label="Search filters">
      {/* Filter header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Filters</h2>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear all
          </Button>
        )}
      </div>

      {/* Active filters badges */}
      <ActiveFilterBadges />

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <Accordion type="multiple" defaultValue={['categories', 'manufacturers', 'price']}>
          {/* Categories */}
          <FacetSection
            id="categories"
            title="Categories"
            items={facets.categories.items}
            type="category"
          />

          {/* Manufacturers */}
          <FacetSection
            id="manufacturers"
            title="Manufacturers"
            items={facets.manufacturers.items}
            type="manufacturer"
          />

          {/* Price Range */}
          <AccordionItem value="price">
            <AccordionTrigger>Price Range</AccordionTrigger>
            <AccordionContent>
              <PriceRangeFilter />
            </AccordionContent>
          </AccordionItem>

          {/* Stock Status */}
          <FacetSection
            id="stockStatus"
            title="Availability"
            items={facets.stockStatuses.items}
            type="stockStatus"
          />

          {/* Condition */}
          <FacetSection
            id="condition"
            title="Condition"
            items={facets.conditions.items}
            type="condition"
          />

          {/* Certifications */}
          <FacetSection
            id="certifications"
            title="Certifications"
            items={facets.certifications.items}
            type="certification"
          />
        </Accordion>
      )}
    </aside>
  );
}

function MobileFilters({ facets, isLoading }: FacetedFiltersProps) {
  const [open, setOpen] = React.useState(false);
  const { getActiveFilterCount, clearFilters } = useSearchStore();
  const activeFilterCount = getActiveFilterCount();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="w-full gap-2">
          <Filter className="h-4 w-4" aria-hidden="true" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[85vh] rounded-t-xl">
        <SheetHeader className="mb-4">
          <div className="flex items-center justify-between">
            <SheetTitle>Filters</SheetTitle>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear all
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto pb-20">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Accordion type="multiple" defaultValue={['categories', 'manufacturers', 'price']}>
              <FacetSection
                id="categories"
                title="Categories"
                items={facets.categories.items}
                type="category"
              />
              <FacetSection
                id="manufacturers"
                title="Manufacturers"
                items={facets.manufacturers.items}
                type="manufacturer"
              />
              <AccordionItem value="price">
                <AccordionTrigger>Price Range</AccordionTrigger>
                <AccordionContent>
                  <PriceRangeFilter />
                </AccordionContent>
              </AccordionItem>
              <FacetSection
                id="stockStatus"
                title="Availability"
                items={facets.stockStatuses.items}
                type="stockStatus"
              />
              <FacetSection
                id="condition"
                title="Condition"
                items={facets.conditions.items}
                type="condition"
              />
              <FacetSection
                id="certifications"
                title="Certifications"
                items={facets.certifications.items}
                type="certification"
              />
            </Accordion>
          )}
        </div>

        <div className="fixed bottom-0 left-0 right-0 border-t bg-background p-4">
          <Button className="w-full" onClick={() => setOpen(false)}>
            Show Results
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

interface FacetSectionProps {
  id: string;
  title: string;
  items: FacetItem[];
  type: 'category' | 'manufacturer' | 'stockStatus' | 'condition' | 'certification' | 'vendor';
}

function FacetSection({ id, title, items, type }: FacetSectionProps) {
  const [showAll, setShowAll] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState('');

  const {
    filters,
    toggleCategory,
    toggleManufacturer,
    toggleStockStatus,
    toggleCondition,
    toggleCertification,
    toggleVendor,
  } = useSearchStore();

  const toggleFunctions = {
    category: toggleCategory,
    manufacturer: toggleManufacturer,
    stockStatus: toggleStockStatus,
    condition: toggleCondition,
    certification: toggleCertification,
    vendor: toggleVendor,
  };

  const selectedItems = {
    category: filters.categories || [],
    manufacturer: filters.manufacturers || [],
    stockStatus: filters.stockStatus || [],
    condition: filters.condition || [],
    certification: filters.certifications || [],
    vendor: filters.vendors || [],
  };

  const toggle = toggleFunctions[type];
  const selected = selectedItems[type];

  // Filter items by search term
  const filteredItems = React.useMemo(() => {
    if (!searchTerm.trim()) return items;
    const term = searchTerm.toLowerCase();
    return items.filter((item) => item.name.toLowerCase().includes(term));
  }, [items, searchTerm]);

  // Limit displayed items
  const displayedItems = showAll ? filteredItems : filteredItems.slice(0, INITIAL_FACET_COUNT);
  const hasMore = filteredItems.length > INITIAL_FACET_COUNT;

  if (items.length === 0) return null;

  return (
    <AccordionItem value={id}>
      <AccordionTrigger>{title}</AccordionTrigger>
      <AccordionContent>
        <div className="space-y-3">
          {/* Search within facet */}
          {items.length > INITIAL_FACET_COUNT && (
            <Input
              type="text"
              placeholder={`Search ${title.toLowerCase()}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-8 text-sm"
            />
          )}

          {/* Facet items */}
          <div className="space-y-2">
            {displayedItems.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <Checkbox
                  id={`${id}-${item.id}`}
                  checked={selected.includes(item.id)}
                  onCheckedChange={() => toggle(item.id)}
                />
                <label
                  htmlFor={`${id}-${item.id}`}
                  className="flex flex-1 cursor-pointer items-center justify-between text-sm"
                >
                  <span className="truncate">{item.name}</span>
                  <span className="text-muted-foreground">({item.count})</span>
                </label>
              </div>
            ))}
          </div>

          {/* Show more/less button */}
          {hasMore && !searchTerm && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? 'Show less' : `Show all (${items.length})`}
              <ChevronDown
                className={cn('ml-1 h-4 w-4 transition-transform', showAll && 'rotate-180')}
                aria-hidden="true"
              />
            </Button>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function PriceRangeFilter() {
  const { filters, setPriceRange } = useSearchStore();
  const [localMin, setLocalMin] = React.useState<string>(filters.priceMin?.toString() || '');
  const [localMax, setLocalMax] = React.useState<string>(filters.priceMax?.toString() || '');

  const handleApply = () => {
    const min = localMin ? parseFloat(localMin) : undefined;
    const max = localMax ? parseFloat(localMax) : undefined;
    setPriceRange(min, max);
  };

  return (
    <div className="space-y-4">
      <Slider
        defaultValue={[filters.priceMin || 0, filters.priceMax || 10000]}
        min={0}
        max={10000}
        step={10}
        showLabels
        formatLabel={(v) => formatPrice(v)}
        onValueChange={([min, max]) => {
          setLocalMin(min.toString());
          setLocalMax(max.toString());
        }}
        onValueCommit={([min, max]) => {
          setPriceRange(min, max);
        }}
      />

      <div className="flex items-center gap-2">
        <Input
          type="number"
          placeholder="Min"
          value={localMin}
          onChange={(e) => setLocalMin(e.target.value)}
          className="h-8 text-sm"
          min={0}
        />
        <span className="text-muted-foreground">-</span>
        <Input
          type="number"
          placeholder="Max"
          value={localMax}
          onChange={(e) => setLocalMax(e.target.value)}
          className="h-8 text-sm"
          min={0}
        />
        <Button size="sm" onClick={handleApply}>
          Go
        </Button>
      </div>
    </div>
  );
}

function ActiveFilterBadges() {
  const {
    filters,
    toggleCategory,
    toggleManufacturer,
    toggleStockStatus,
    toggleCondition,
    toggleCertification,
    toggleVendor,
    setPriceRange,
  } = useSearchStore();

  const badges: Array<{ label: string; onRemove: () => void }> = [];

  // Add category badges
  filters.categories?.forEach((id) => {
    badges.push({
      label: `Category: ${id}`,
      onRemove: () => toggleCategory(id),
    });
  });

  // Add manufacturer badges
  filters.manufacturers?.forEach((id) => {
    badges.push({
      label: `Brand: ${id}`,
      onRemove: () => toggleManufacturer(id),
    });
  });

  // Add stock status badges
  filters.stockStatus?.forEach((status) => {
    badges.push({
      label: status.replace('_', ' '),
      onRemove: () => toggleStockStatus(status),
    });
  });

  // Add condition badges
  filters.condition?.forEach((condition) => {
    badges.push({
      label: condition,
      onRemove: () => toggleCondition(condition),
    });
  });

  // Add certification badges
  filters.certifications?.forEach((cert) => {
    badges.push({
      label: cert,
      onRemove: () => toggleCertification(cert),
    });
  });

  // Add vendor badges
  filters.vendors?.forEach((id) => {
    badges.push({
      label: `Vendor: ${id}`,
      onRemove: () => toggleVendor(id),
    });
  });

  // Add price range badge
  if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
    const min = filters.priceMin !== undefined ? formatPrice(filters.priceMin) : '$0';
    const max = filters.priceMax !== undefined ? formatPrice(filters.priceMax) : '∞';
    badges.push({
      label: `${min} - ${max}`,
      onRemove: () => setPriceRange(undefined, undefined),
    });
  }

  if (badges.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {badges.map((badge, index) => (
        <Badge key={index} variant="secondary" removable onRemove={badge.onRemove}>
          {badge.label}
        </Badge>
      ))}
    </div>
  );
}

export { ActiveFilterBadges };
