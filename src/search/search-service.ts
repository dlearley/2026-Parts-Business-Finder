import { elasticsearchClient } from '../elasticsearch/client';
import { queryBuilder, SearchOptions, SearchFilters } from './query-builder';
import { SearchCache } from './search-cache';
import { SearchAnalytics } from './search-analytics';
import { logger } from '../utils/logger';
import { config } from '../config';

export interface SearchResult {
  id: string;
  score: number;
  index: string;
  type: string;
  highlights?: Record<string, string[]>;
  [key: string]: any;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  maxScore: number;
  took: number;
  facets?: Record<string, any>;
  aggregations?: Record<string, any>;
}

export interface FacetOption {
  value: string;
  count: number;
  displayName?: string;
}

export interface Facet {
  name: string;
  label: string;
  options: FacetOption[];
}

export class SearchService {
  private static instance: SearchService;
  private cache: SearchCache;
  private analytics: SearchAnalytics;

  private constructor() {
    this.cache = SearchCache.getInstance();
    this.analytics = SearchAnalytics.getInstance();
  }

  public static getInstance(): SearchService {
    if (!SearchService.instance) {
      SearchService.instance = new SearchService();
    }
    return SearchService.instance;
  }

  public async search(options: SearchOptions): Promise<SearchResponse> {
    const startTime = Date.now();
    const searchId = this.generateSearchId();

    try {
      const cacheKey = this.buildCacheKey(options);
      const cachedResult = await this.cache.get(cacheKey);

      if (cachedResult) {
        logger.debug('Search result found in cache', { searchId, cacheKey });
        await this.analytics.recordSearch(options, cachedResult.total, Date.now() - startTime, true);
        return cachedResult;
      }

      const query = queryBuilder.buildSearchQuery(options);
      const response = await this.executeQuery(query);

      const searchResponse = this.transformResponse(response, options);

      if (searchResponse.total > 0) {
        await this.cache.set(cacheKey, searchResponse);
      }

      const duration = Date.now() - startTime;
      await this.analytics.recordSearch(options, searchResponse.total, duration, false);

      if (duration > config.monitoring.slowQueryThreshold) {
        logger.warn('Slow search query detected', {
          searchId,
          duration,
          query: options.query,
          type: options.type,
        });
      }

      return searchResponse;
    } catch (error) {
      logger.error('Search execution error', { searchId, error });
      await this.analytics.recordSearchError(options, error);
      throw error;
    }
  }

  public async searchWithFacets(
    options: SearchOptions,
    facetFields: string[] = ['category', 'manufacturer', 'brand', 'availability', 'tags']
  ): Promise<SearchResponse> {
    const startTime = Date.now();

    try {
      const [searchQuery, facetsQuery] = await Promise.all([
        this.executeSearchQuery(options),
        this.executeFacetsQuery(options, facetFields),
      ]);

      const response = this.transformResponse(searchQuery, options);
      response.facets = this.transformFacets(facetsQuery.aggregations);

      const duration = Date.now() - startTime;

      if (duration > config.monitoring.slowQueryThreshold) {
        logger.warn('Slow facets query detected', { duration, facetFields });
      }

      return response;
    } catch (error) {
      logger.error('Search with facets error', { error });
      throw error;
    }
  }

  public async getSuggestions(
    partialQuery: string,
    type: string = 'parts',
    limit: number = 10
  ): Promise<any[]> {
    const cacheKey = `suggestions:${type}:${partialQuery}`;

    try {
      const cached = await this.cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const query = queryBuilder.buildSuggestionQuery(partialQuery, type, limit);
      const response = await this.executeQuery(query);

      const suggestions = response.hits.hits.map((hit: any) => ({
        id: hit._id,
        type: hit._index,
        text: hit._source.name || hit._source.title || hit._source.part_number,
        category: hit._source.category,
        manufacturer: hit._source.manufacturer,
        score: hit._score,
      }));

      await this.cache.set(cacheKey, suggestions, config.search.autocompleteTTL);

      return suggestions;
    } catch (error) {
      logger.error('Error getting suggestions', { partialQuery, type, error });
      return [];
    }
  }

  public async getCompletionSuggestions(
    prefix: string,
    type: string = 'parts',
    limit: number = 10
  ): Promise<string[]> {
    try {
      const query = queryBuilder.buildCompletionSuggestionQuery(prefix, type, limit);
      const response = await this.executeQuery(query);

      const suggestions = response.suggest?.['suggest-pref']?.[0]?.options || [];

      return suggestions.map((option: any) => option.text);
    } catch (error) {
      logger.error('Error getting completion suggestions', { prefix, type, error });
      return [];
    }
  }

  public async getFacets(
    query: string,
    type: string,
    facetFields: string[]
  ): Promise<Facet[]> {
    const cacheKey = `facets:${type}:${query}:${facetFields.join(',')}`;

    try {
      const cached = await this.cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const esQuery = queryBuilder.buildFacetsQuery(query, type, facetFields);
      const response = await this.executeQuery(esQuery);

      const facets = this.transformFacets(response.aggregations);

      await this.cache.set(cacheKey, facets);

      return facets;
    } catch (error) {
      logger.error('Error getting facets', { query, type, error });
      return [];
    }
  }

  public async getMoreLikeThis(
    id: string,
    type: string = 'parts',
    limit: number = 5
  ): Promise<SearchResult[]> {
    try {
      const query = queryBuilder.buildMoreLikeThisQuery(id, type, limit);
      const response = await this.executeQuery(query);

      return response.hits.hits.map((hit: any) => this.transformHit(hit));
    } catch (error) {
      logger.error('Error getting more like this results', { id, type, error });
      return [];
    }
  }

  public async getTrending(
    type: string = 'parts',
    timeRange: 'last_hour' | 'last_day' | 'last_week' = 'last_day',
    limit: number = 10
  ): Promise<SearchResult[]> {
    const cacheKey = `trending:${type}:${timeRange}`;

    try {
      const cached = await this.cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const query = queryBuilder.buildTrendingQuery(type, timeRange, limit);
      const response = await this.executeQuery(query);

      const results = response.hits.hits.map((hit: any) => this.transformHit(hit));

      await this.cache.set(cacheKey, results, 300);

      return results;
    } catch (error) {
      logger.error('Error getting trending results', { type, timeRange, error });
      return [];
    }
  }

  public async geographicSearch(
    query: string,
    location: { lat: number; lon: number },
    distance: string,
    type: string = 'all'
  ): Promise<SearchResult[]> {
    try {
      const esQuery = queryBuilder.buildGeographicSearchQuery(query, location, distance, type);
      const response = await this.executeQuery(esQuery);

      return response.hits.hits.map((hit: any) => this.transformHit(hit));
    } catch (error) {
      logger.error('Error performing geographic search', { location, distance, error });
      return [];
    }
  }

  private async executeSearchQuery(options: SearchOptions): Promise<any> {
    const query = queryBuilder.buildSearchQuery(options);
    return await this.executeQuery(query);
  }

  private async executeFacetsQuery(
    options: SearchOptions,
    facetFields: string[]
  ): Promise<any> {
    const query = queryBuilder.buildFacetsQuery(options.query, options.type, facetFields);
    return await this.executeQuery(query);
  }

  private async executeQuery(query: any): Promise<any> {
    const esClient = elasticsearchClient.getClient();
    const response = await esClient.search(query);
    return response.body;
  }

  private transformResponse(response: any, options: SearchOptions): SearchResponse {
    return {
      results: response.hits.hits.map((hit: any) => this.transformHit(hit, options.includeHighlights)),
      total: response.hits.total.value || response.hits.total,
      maxScore: response.hits.max_score,
      took: response.took,
      aggregations: response.aggregations,
    };
  }

  private transformHit(hit: any, includeHighlights: boolean = true): SearchResult {
    const result: SearchResult = {
      id: hit._id,
      score: hit._score || 0,
      index: hit._index,
      type: hit._type || hit._index.split('_')[0],
      ...hit._source,
    };

    if (includeHighlights && hit.highlight) {
      result.highlights = hit.highlight;
    }

    return result;
  }

  private transformFacets(aggregations: any): Record<string, Facet> {
    const facets: Record<string, Facet> = {};

    for (const [name, agg] of Object.entries(aggregations || {})) {
      if (agg.buckets) {
        facets[name] = {
          name,
          label: this.formatFacetLabel(name),
          options: agg.buckets.map((bucket: any) => ({
            value: bucket.key,
            count: bucket.doc_count,
            displayName: this.formatFacetValue(name, bucket.key),
          })),
        };
      }

      if (agg.buckets || agg.ranges) {
        const items = agg.buckets || agg.ranges;
        facets[name] = {
          name,
          label: this.formatFacetLabel(name),
          options: items.map((item: any) => ({
            value: item.key,
            count: item.doc_count,
            displayName: item.key,
          })),
        };
      }
    }

    return facets;
  }

  private formatFacetLabel(name: string): string {
    return name
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private formatFacetValue(facetName: string, value: string): string {
    const mapping: Record<string, Record<string, string>> = {
      availability: {
        'in-stock': 'In Stock',
        'low-stock': 'Low Stock',
        'out-of-stock': 'Out of Stock',
      },
      price_range: {
        'under-10': 'Under $10',
        '10-50': '$10 - $50',
        '50-100': '$50 - $100',
        '100-500': '$100 - $500',
        '500-1000': '$500 - $1,000',
        '1000-plus': '$1,000+',
      },
    };

    return mapping[facetName]?.[value] || value;
  }

  private buildCacheKey(options: SearchOptions): string {
    const parts = [
      'search',
      options.type,
      options.query,
      JSON.stringify(options.filters || {}),
      options.sort,
      options.limit,
      options.offset,
      options.userId,
    ];

    return parts
      .filter(Boolean)
      .join(':')
      .replace(/:/g, '-');
  }

  private generateSearchId(): string {
    return `search_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public async invalidateCacheForType(type: string): Promise<void> {
    await this.cache.invalidateByPattern(`search:${type}:*`);
    await this.cache.invalidateByPattern(`suggestions:${type}:*`);
    await this.cache.invalidateByPattern(`facets:${type}:*`);
    await this.cache.invalidateByPattern(`trending:${type}:*`);

    logger.info('Cache invalidated for type', { type });
  }

  public async warmCache(type: string = 'parts'): Promise<void> {
    const trending = await this.getTrending(type, 'last_day', 20);
    logger.info('Cache warmed', { type, count: trending.length });
  }
}

export const searchService = SearchService.getInstance();
