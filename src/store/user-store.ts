import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserPreferences, Theme } from '@/types';

interface UserState {
  // User info (basic, non-sensitive)
  isAuthenticated: boolean;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  userImage: string | null;

  // Preferences
  preferences: UserPreferences;
  theme: Theme;

  // Favorites (local cache)
  favoriteParts: string[];
  
  // Comparison
  comparisonParts: string[];
  maxComparisonParts: number;

  // Actions
  setUser: (user: { id: string; name: string | null; email: string | null; image: string | null } | null) => void;
  logout: () => void;
  setPreferences: (prefs: Partial<UserPreferences>) => void;
  setTheme: (theme: Theme) => void;
  
  // Favorites
  addFavorite: (partId: string) => void;
  removeFavorite: (partId: string) => void;
  toggleFavorite: (partId: string) => void;
  isFavorite: (partId: string) => boolean;
  setFavorites: (partIds: string[]) => void;
  
  // Comparison
  addToComparison: (partId: string) => boolean;
  removeFromComparison: (partId: string) => void;
  clearComparison: () => void;
  isInComparison: (partId: string) => boolean;
}

const defaultPreferences: UserPreferences = {
  currency: 'USD',
  units: 'metric',
  locale: 'en',
  trackingConsent: false,
  emailNotifications: true,
  pushNotifications: false,
};

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      userId: null,
      userName: null,
      userEmail: null,
      userImage: null,
      preferences: { ...defaultPreferences },
      theme: 'system',
      favoriteParts: [],
      comparisonParts: [],
      maxComparisonParts: 4,

      setUser: (user) =>
        set({
          isAuthenticated: !!user,
          userId: user?.id ?? null,
          userName: user?.name ?? null,
          userEmail: user?.email ?? null,
          userImage: user?.image ?? null,
        }),

      logout: () =>
        set({
          isAuthenticated: false,
          userId: null,
          userName: null,
          userEmail: null,
          userImage: null,
          favoriteParts: [],
        }),

      setPreferences: (prefs) =>
        set((state) => ({
          preferences: { ...state.preferences, ...prefs },
        })),

      setTheme: (theme) => set({ theme }),

      addFavorite: (partId) =>
        set((state) => ({
          favoriteParts: state.favoriteParts.includes(partId)
            ? state.favoriteParts
            : [...state.favoriteParts, partId],
        })),

      removeFavorite: (partId) =>
        set((state) => ({
          favoriteParts: state.favoriteParts.filter((id) => id !== partId),
        })),

      toggleFavorite: (partId) => {
        const { favoriteParts } = get();
        if (favoriteParts.includes(partId)) {
          get().removeFavorite(partId);
        } else {
          get().addFavorite(partId);
        }
      },

      isFavorite: (partId) => get().favoriteParts.includes(partId),

      setFavorites: (partIds) => set({ favoriteParts: partIds }),

      addToComparison: (partId) => {
        const { comparisonParts, maxComparisonParts } = get();
        if (comparisonParts.includes(partId)) return true;
        if (comparisonParts.length >= maxComparisonParts) return false;
        set({ comparisonParts: [...comparisonParts, partId] });
        return true;
      },

      removeFromComparison: (partId) =>
        set((state) => ({
          comparisonParts: state.comparisonParts.filter((id) => id !== partId),
        })),

      clearComparison: () => set({ comparisonParts: [] }),

      isInComparison: (partId) => get().comparisonParts.includes(partId),
    }),
    {
      name: 'user-storage',
      partialize: (state) => ({
        preferences: state.preferences,
        theme: state.theme,
        favoriteParts: state.favoriteParts,
        comparisonParts: state.comparisonParts,
      }),
    }
  )
);
