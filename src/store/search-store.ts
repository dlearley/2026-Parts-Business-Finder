import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SearchFilters, SortOption } from '@/types';

interface SearchState {
  // Current search state
  query: string;
  filters: SearchFilters;
  isSearching: boolean;
  
  // Recent searches (for logged out users)
  recentSearches: string[];
  
  // View preferences
  viewMode: 'grid' | 'list';
  resultsPerPage: number;
  
  // Actions
  setQuery: (query: string) => void;
  setFilters: (filters: Partial<SearchFilters>) => void;
  clearFilters: () => void;
  toggleCategory: (categoryId: string) => void;
  toggleManufacturer: (manufacturerId: string) => void;
  toggleStockStatus: (status: string) => void;
  toggleCondition: (condition: string) => void;
  toggleCertification: (cert: string) => void;
  toggleVendor: (vendorId: string) => void;
  setPriceRange: (min?: number, max?: number) => void;
  setSortBy: (sortBy: SortOption) => void;
  setIsSearching: (isSearching: boolean) => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setViewMode: (mode: 'grid' | 'list') => void;
  setResultsPerPage: (count: number) => void;
  getActiveFilterCount: () => number;
}

const defaultFilters: SearchFilters = {
  query: '',
  categories: [],
  manufacturers: [],
  priceMin: undefined,
  priceMax: undefined,
  stockStatus: [],
  condition: [],
  certifications: [],
  vendors: [],
  sortBy: 'relevance',
  sortOrder: 'desc',
};

export const useSearchStore = create<SearchState>()(
  persist(
    (set, get) => ({
      query: '',
      filters: { ...defaultFilters },
      isSearching: false,
      recentSearches: [],
      viewMode: 'grid',
      resultsPerPage: 24,

      setQuery: (query) => set({ query, filters: { ...get().filters, query } }),

      setFilters: (newFilters) =>
        set((state) => ({
          filters: { ...state.filters, ...newFilters },
        })),

      clearFilters: () =>
        set((state) => ({
          filters: { ...defaultFilters, query: state.query },
        })),

      toggleCategory: (categoryId) =>
        set((state) => {
          const categories = state.filters.categories || [];
          const newCategories = categories.includes(categoryId)
            ? categories.filter((id) => id !== categoryId)
            : [...categories, categoryId];
          return { filters: { ...state.filters, categories: newCategories } };
        }),

      toggleManufacturer: (manufacturerId) =>
        set((state) => {
          const manufacturers = state.filters.manufacturers || [];
          const newManufacturers = manufacturers.includes(manufacturerId)
            ? manufacturers.filter((id) => id !== manufacturerId)
            : [...manufacturers, manufacturerId];
          return { filters: { ...state.filters, manufacturers: newManufacturers } };
        }),

      toggleStockStatus: (status) =>
        set((state) => {
          const stockStatus = state.filters.stockStatus || [];
          const newStockStatus = stockStatus.includes(status)
            ? stockStatus.filter((s) => s !== status)
            : [...stockStatus, status];
          return { filters: { ...state.filters, stockStatus: newStockStatus } };
        }),

      toggleCondition: (condition) =>
        set((state) => {
          const conditions = state.filters.condition || [];
          const newConditions = conditions.includes(condition)
            ? conditions.filter((c) => c !== condition)
            : [...conditions, condition];
          return { filters: { ...state.filters, condition: newConditions } };
        }),

      toggleCertification: (cert) =>
        set((state) => {
          const certifications = state.filters.certifications || [];
          const newCertifications = certifications.includes(cert)
            ? certifications.filter((c) => c !== cert)
            : [...certifications, cert];
          return { filters: { ...state.filters, certifications: newCertifications } };
        }),

      toggleVendor: (vendorId) =>
        set((state) => {
          const vendors = state.filters.vendors || [];
          const newVendors = vendors.includes(vendorId)
            ? vendors.filter((id) => id !== vendorId)
            : [...vendors, vendorId];
          return { filters: { ...state.filters, vendors: newVendors } };
        }),

      setPriceRange: (min, max) =>
        set((state) => ({
          filters: { ...state.filters, priceMin: min, priceMax: max },
        })),

      setSortBy: (sortBy) =>
        set((state) => ({
          filters: { ...state.filters, sortBy },
        })),

      setIsSearching: (isSearching) => set({ isSearching }),

      addRecentSearch: (query) =>
        set((state) => {
          if (!query.trim()) return state;
          const searches = state.recentSearches.filter((s) => s !== query);
          return { recentSearches: [query, ...searches].slice(0, 10) };
        }),

      clearRecentSearches: () => set({ recentSearches: [] }),

      setViewMode: (viewMode) => set({ viewMode }),

      setResultsPerPage: (resultsPerPage) => set({ resultsPerPage }),

      getActiveFilterCount: () => {
        const { filters } = get();
        let count = 0;
        if (filters.categories?.length) count += filters.categories.length;
        if (filters.manufacturers?.length) count += filters.manufacturers.length;
        if (filters.stockStatus?.length) count += filters.stockStatus.length;
        if (filters.condition?.length) count += filters.condition.length;
        if (filters.certifications?.length) count += filters.certifications.length;
        if (filters.vendors?.length) count += filters.vendors.length;
        if (filters.priceMin !== undefined || filters.priceMax !== undefined) count += 1;
        return count;
      },
    }),
    {
      name: 'search-storage',
      partialize: (state) => ({
        recentSearches: state.recentSearches,
        viewMode: state.viewMode,
        resultsPerPage: state.resultsPerPage,
      }),
    }
  )
);
