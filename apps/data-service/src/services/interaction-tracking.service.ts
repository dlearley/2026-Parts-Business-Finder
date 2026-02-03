export type InteractionType =
  | "view"
  | "search"
  | "cart"
  | "purchase"
  | "compare"
  | "wishlist";

export type UserInteraction = {
  id: string;
  userId: string;
  interactionType: InteractionType;
  partId?: string;
  searchQuery?: string;
  duration?: number;
  metadata?: Record<string, unknown>;
  timestamp: Date;
};

export type InteractionFilters = {
  userId: string;
  types?: InteractionType[];
  limit?: number;
};

const interactionHistory = new Map<string, UserInteraction[]>();
const consentRegistry = new Map<string, boolean>();

const generateId = () => `interaction_${Math.random().toString(36).slice(2)}`;

export class InteractionTrackingService {
  setUserConsent(userId: string, consent: boolean): void {
    consentRegistry.set(userId, consent);
  }

  hasConsent(userId: string): boolean {
    return consentRegistry.get(userId) ?? false;
  }

  trackInteraction(input: Omit<UserInteraction, "id" | "timestamp">): UserInteraction | null {
    if (!this.hasConsent(input.userId)) {
      return null;
    }
    const entry: UserInteraction = {
      ...input,
      id: generateId(),
      timestamp: new Date(),
    };
    const existing = interactionHistory.get(input.userId) ?? [];
    existing.unshift(entry);
    interactionHistory.set(input.userId, existing);
    return entry;
  }

  getUserInteractions(filters: InteractionFilters): UserInteraction[] {
    const interactions = interactionHistory.get(filters.userId) ?? [];
    const filtered = filters.types
      ? interactions.filter((interaction) => filters.types?.includes(interaction.interactionType))
      : interactions;
    const limit = filters.limit ?? 50;
    return filtered.slice(0, limit);
  }

  getImplicitFeedback(userId: string): UserInteraction[] {
    const interactions = interactionHistory.get(userId) ?? [];
    return interactions.filter((interaction) => interaction.interactionType !== "purchase");
  }

  getExplicitFeedback(userId: string): UserInteraction[] {
    const interactions = interactionHistory.get(userId) ?? [];
    return interactions.filter((interaction) => interaction.interactionType === "purchase");
  }
}
