'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Clock, TrendingUp, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useSearchStore } from '@/store/search-store';
import { useDebounce } from '@/hooks';
import { cn } from '@/lib/utils';

interface SearchBarProps {
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
  showSuggestions?: boolean;
  onSearch?: (query: string) => void;
}

interface Suggestion {
  type: 'recent' | 'popular' | 'autocomplete';
  text: string;
}

export function SearchBar({
  className,
  placeholder = 'Search parts by name, SKU, or specifications...',
  autoFocus = false,
  showSuggestions = true,
  onSearch,
}: SearchBarProps) {
  const router = useRouter();
  const { query, setQuery, recentSearches, addRecentSearch, isSearching, setIsSearching } =
    useSearchStore();

  const [localQuery, setLocalQuery] = React.useState(query);
  const [isOpen, setIsOpen] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<Suggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = React.useState(-1);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = React.useState(false);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebounce(localQuery, 150);

  // Fetch suggestions when query changes
  React.useEffect(() => {
    if (!showSuggestions || !debouncedQuery.trim()) {
      setSuggestions([]);
      return;
    }

    const fetchSuggestions = async () => {
      setIsLoadingSuggestions(true);
      try {
        const response = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(debouncedQuery)}`
        );
        if (response.ok) {
          const data = await response.json();
          setSuggestions(
            data.suggestions.map((text: string) => ({
              type: 'autocomplete' as const,
              text,
            }))
          );
        }
      } catch (error) {
        console.error('Failed to fetch suggestions:', error);
      } finally {
        setIsLoadingSuggestions(false);
      }
    };

    fetchSuggestions();
  }, [debouncedQuery, showSuggestions]);

  // Get suggestions to display
  const displaySuggestions = React.useMemo(() => {
    if (localQuery.trim()) {
      return suggestions;
    }
    // Show recent searches when input is empty
    const recent: Suggestion[] = recentSearches.slice(0, 5).map((text) => ({
      type: 'recent' as const,
      text,
    }));
    return recent;
  }, [localQuery, suggestions, recentSearches]);

  // Handle search submission
  const handleSearch = React.useCallback(
    (searchQuery: string) => {
      const trimmedQuery = searchQuery.trim();
      if (trimmedQuery) {
        addRecentSearch(trimmedQuery);
        setQuery(trimmedQuery);
        setIsOpen(false);
        if (onSearch) {
          onSearch(trimmedQuery);
        } else {
          router.push(`/search?q=${encodeURIComponent(trimmedQuery)}`);
        }
      }
    },
    [addRecentSearch, setQuery, onSearch, router]
  );

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < displaySuggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && displaySuggestions[selectedIndex]) {
          handleSearch(displaySuggestions[selectedIndex].text);
        } else {
          handleSearch(localQuery);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        inputRef.current?.blur();
        break;
    }
  };

  // Click outside handler
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSelectedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const clearSearch = () => {
    setLocalQuery('');
    setQuery('');
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <div className="relative">
        <Input
          ref={inputRef}
          type="search"
          value={localQuery}
          onChange={(e) => {
            setLocalQuery(e.target.value);
            setSelectedIndex(-1);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          className="pr-20"
          icon={<Search className="h-4 w-4" aria-hidden="true" />}
          aria-label="Search parts"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls="search-suggestions"
          role="combobox"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {isLoadingSuggestions && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
          )}
          {localQuery && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={clearSearch}
              className="h-6 w-6"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => handleSearch(localQuery)}
            className="h-7"
            disabled={!localQuery.trim()}
          >
            Search
          </Button>
        </div>
      </div>

      {/* Suggestions dropdown */}
      {isOpen && displaySuggestions.length > 0 && (
        <div
          id="search-suggestions"
          role="listbox"
          className="absolute top-full z-50 mt-1 w-full rounded-md border bg-popover shadow-lg"
        >
          <ul className="max-h-[300px] overflow-auto py-1">
            {displaySuggestions.map((suggestion, index) => (
              <li
                key={`${suggestion.type}-${suggestion.text}`}
                role="option"
                aria-selected={index === selectedIndex}
                className={cn(
                  'flex cursor-pointer items-center gap-3 px-4 py-2 text-sm',
                  index === selectedIndex && 'bg-accent',
                  'hover:bg-accent'
                )}
                onClick={() => handleSearch(suggestion.text)}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                {suggestion.type === 'recent' && (
                  <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                )}
                {suggestion.type === 'popular' && (
                  <TrendingUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                )}
                {suggestion.type === 'autocomplete' && (
                  <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                )}
                <span>{suggestion.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
