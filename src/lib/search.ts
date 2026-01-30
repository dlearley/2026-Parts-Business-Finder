import Fuse, { IFuseOptions, FuseResultMatch, Expression } from 'fuse.js';

export interface SearchableItem {
  id: string;
  name: string;
  description?: string | null;
  sku?: string;
  category?: string;
  manufacturer?: string;
  specifications?: string;
}

export interface SearchResult<T> {
  item: T;
  score: number;
  matches?: readonly FuseResultMatch[];
}

export interface SearchOptions {
  query: string;
  threshold?: number;
  limit?: number;
  fuzzy?: boolean;
}

const defaultFuseOptions: IFuseOptions<SearchableItem> = {
  keys: [
    { name: 'name', weight: 0.4 },
    { name: 'sku', weight: 0.3 },
    { name: 'description', weight: 0.15 },
    { name: 'category', weight: 0.1 },
    { name: 'manufacturer', weight: 0.05 },
  ],
  threshold: 0.3,
  includeScore: true,
  includeMatches: true,
  minMatchCharLength: 2,
  shouldSort: true,
  findAllMatches: true,
  useExtendedSearch: true,
};

export class SearchEngine<T extends SearchableItem> {
  private fuse: Fuse<T>;
  private items: T[];

  constructor(items: T[], customOptions?: Partial<IFuseOptions<T>>) {
    this.items = items;
    this.fuse = new Fuse(items, { ...defaultFuseOptions, ...customOptions } as IFuseOptions<T>);
  }

  search(options: SearchOptions): SearchResult<T>[] {
    const { query, limit } = options;

    if (!query.trim()) {
      return this.items.slice(0, limit || 50).map((item) => ({
        item,
        score: 0,
      }));
    }

    const searchQuery = this.parseQuery(query);
    const results = this.fuse.search(searchQuery, { limit: limit || 50 });

    return results.map((result) => ({
      item: result.item,
      score: result.score || 0,
      matches: result.matches,
    }));
  }

  private parseQuery(query: string): string | Expression {
    const trimmed = query.trim();

    // Check for exact phrase search (quoted)
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return `'"${trimmed.slice(1, -1)}"`;
    }

    // Check for field-specific search (field:value)
    const fieldMatch = trimmed.match(/^(\w+):(.+)$/);
    if (fieldMatch) {
      const [, field, value] = fieldMatch;
      return {
        [this.mapFieldName(field)]: value,
      } as Expression;
    }

    // Check for range queries (price:$10-$50)
    const rangeMatch = trimmed.match(/^(\w+):\$?(\d+)-\$?(\d+)$/);
    if (rangeMatch) {
      return trimmed;
    }

    // Check for wildcard search
    if (trimmed.includes('*') || trimmed.includes('?')) {
      const converted = trimmed.replace(/\*/g, '').replace(/\?/g, '.');
      return converted;
    }

    // Handle AND/OR operators
    if (trimmed.includes(' AND ')) {
      const parts = trimmed.split(' AND ').map((p) => p.trim());
      return {
        $and: parts.map((p) => ({ name: p })),
      } as Expression;
    }

    if (trimmed.includes(' OR ')) {
      const parts = trimmed.split(' OR ').map((p) => p.trim());
      return {
        $or: parts.map((p) => ({ name: p })),
      } as Expression;
    }

    // Handle NOT operator
    if (trimmed.includes(' NOT ')) {
      const [include, exclude] = trimmed.split(' NOT ').map((p) => p.trim());
      return `${include} !${exclude}`;
    }

    // Default: fuzzy search
    return trimmed;
  }

  private mapFieldName(field: string): string {
    const fieldMap: Record<string, string> = {
      manufacturer: 'manufacturer',
      brand: 'manufacturer',
      type: 'category',
      category: 'category',
      part: 'sku',
      partnumber: 'sku',
      pn: 'sku',
    };
    return fieldMap[field.toLowerCase()] || field;
  }

  updateItems(items: T[]): void {
    this.items = items;
    this.fuse.setCollection(items);
  }

  getSuggestions(query: string, limit: number = 5): string[] {
    if (!query.trim() || query.length < 2) {
      return [];
    }

    const results = this.search({ query, limit });
    const suggestions: string[] = [];
    const seen = new Set<string>();

    for (const result of results) {
      if (result.matches) {
        for (const match of result.matches) {
          if (match.key === 'name' && match.value && !seen.has(match.value)) {
            suggestions.push(match.value);
            seen.add(match.value);
          }
        }
      }
      if (!seen.has(result.item.name)) {
        suggestions.push(result.item.name);
        seen.add(result.item.name);
      }
    }

    return suggestions.slice(0, limit);
  }
}

// Spell correction using Levenshtein distance
export function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

export function getSuggestionForTypo(query: string, dictionary: string[]): string | null {
  const queryLower = query.toLowerCase();
  let bestMatch: string | null = null;
  let bestDistance = Infinity;
  const maxDistance = Math.max(2, Math.floor(query.length / 3));

  for (const word of dictionary) {
    const distance = levenshteinDistance(queryLower, word.toLowerCase());
    if (distance < bestDistance && distance <= maxDistance) {
      bestDistance = distance;
      bestMatch = word;
    }
  }

  return bestMatch;
}

// Synonym management
const synonyms: Record<string, string[]> = {
  relay: ['switch', 'contactor'],
  switch: ['relay', 'toggle'],
  motor: ['engine', 'actuator'],
  pump: ['compressor'],
  sensor: ['detector', 'transducer'],
  cable: ['wire', 'cord'],
  connector: ['plug', 'terminal', 'adapter'],
  resistor: ['resistance'],
  capacitor: ['condenser'],
  transformer: ['converter'],
  valve: ['gate', 'tap'],
  bearing: ['bushing'],
  gear: ['cog', 'sprocket'],
  belt: ['band', 'strap'],
  filter: ['strainer'],
};

export function expandQueryWithSynonyms(query: string): string[] {
  const words = query.toLowerCase().split(/\s+/);
  const expanded: string[] = [query];

  for (const word of words) {
    const wordSynonyms = synonyms[word];
    if (wordSynonyms) {
      for (const syn of wordSynonyms) {
        expanded.push(query.replace(new RegExp(word, 'gi'), syn));
      }
    }
  }

  return Array.from(new Set(expanded));
}

export function highlightMatches(text: string, query: string): string {
  if (!query.trim()) return text;

  const words = query.split(/\s+/).filter((w) => w.length > 1);
  let result = text;

  for (const word of words) {
    const regex = new RegExp(`(${word})`, 'gi');
    result = result.replace(regex, '<mark>$1</mark>');
  }

  return result;
}
