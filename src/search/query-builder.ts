import { config } from '../config';
import { logger } from '../utils/logger';

export interface SearchQuery {
  index: string;
  body: any;
  from?: number;
  size?: number;
  timeout?: string;
}

export interface SearchFilters {
  category?: string[];
  priceMin?: number;
  priceMax?: number;
  ratingMin?: number;
  availability?: string[];
  manufacturer?: string[];
  brand?: string[];
  tags?: string[];
  industry?: string[];
  location?: {
    lat: number;
    lon: number;
    distance: string;
  };
  dateRange?: {
    from?: Date;
    to?: Date;
    field?: string;
  };
}

export interface SearchOptions {
  query: string;
  type: 'all' | 'parts' | 'businesses' | 'dealers' | 'documents' | 'articles';
  filters?: SearchFilters;
  sort?: string;
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
  userId?: string;
  userRole?: string;
  includeHighlights?: boolean;
  trackScores?: boolean;
}

export class QueryBuilder {
  private static instance: QueryBuilder;

  private constructor() {}

  public static getInstance(): QueryBuilder {
    if (!QueryBuilder.instance) {
      QueryBuilder.instance = new QueryBuilder();
    }
    return QueryBuilder.instance;
  }

  public buildSearchQuery(options: SearchOptions): SearchQuery {
    const {
      query,
      type,
      filters = {},
      sort = 'relevance',
      order = 'desc',
      limit = config.search.defaultLimit,
      offset = 0,
      userId,
      userRole,
      includeHighlights = true,
      trackScores = true,
    } = options;

    const index = this.getIndexAlias(type);
    const body = this.buildQueryBody(query, filters, includeHighlights);

    return {
      index,
      body,
      from: offset,
      size: Math.min(limit, config.search.maxLimit),
      timeout: `${config.search.timeout}ms`,
      track_scores: trackScores,
    };
  }

  public buildFacetsQuery(
    query: string,
    type: string,
    facetFields: string[]
  ): SearchQuery {
    const index = this.getIndexAlias(type);
    const body = {
      size: 0,
      query: this.buildQueryDSL(query),
      aggs: this.buildAggregations(facetFields),
    };

    return {
      index,
      body,
    };
  }

  private getIndexAlias(type: string): string {
    const indexMap: Record<string, string> = {
      all: '*',
      parts: 'parts_catalog_read',
      businesses: 'businesses_read',
      dealers: 'dealers_read',
      documents: 'documents_read',
      articles: 'articles_read',
    };

    return indexMap[type] || indexMap.all;
  }

  private buildQueryBody(query: string, filters: SearchFilters, includeHighlights: boolean): any {
    const body: any = {
      query: {
        bool: {
          must: this.buildMustClause(query),
          filter: this.buildFilterClause(filters),
        },
      },
    };

    if (includeHighlights) {
      body.highlight = this.buildHighlightConfig();
    }

    return body;
  }

  private buildQueryDSL(query: string): any {
    if (!query || query.trim() === '') {
      return { match_all: {} };
    }

    return {
      multi_match: {
        query,
        type: 'best_fields',
        fields: ['name^3', 'title^3', 'part_number^2', 'description', 'content', 'body'],
        fuzziness: 'AUTO',
        prefix_length: 2,
        operator: 'and',
      },
    };
  }

  private buildMustClause(query: string): any[] {
    if (!query || query.trim() === '') {
      return [{ match_all: {} }];
    }

    return [this.buildQueryDSL(query)];
  }

  private buildFilterClause(filters: SearchFilters): any[] {
    const filterClause: any[] = [];

    if (filters.category && filters.category.length > 0) {
      filterClause.push({
        terms: { category: filters.category },
      });
    }

    if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
      const range: any = {};
      if (filters.priceMin !== undefined) range.gte = filters.priceMin;
      if (filters.priceMax !== undefined) range.lte = filters.priceMax;
      filterClause.push({ range: { price: range } });
    }

    if (filters.ratingMin !== undefined) {
      filterClause.push({
        range: { rating: { gte: filters.ratingMin } },
      });
    }

    if (filters.availability && filters.availability.length > 0) {
      filterClause.push({
        terms: { availability: filters.availability },
      });
    }

    if (filters.manufacturer && filters.manufacturer.length > 0) {
      filterClause.push({
        terms: { manufacturer: filters.manufacturer },
      });
    }

    if (filters.brand && filters.brand.length > 0) {
      filterClause.push({
        terms: { brand: filters.brand },
      });
    }

    if (filters.tags && filters.tags.length > 0) {
      filterClause.push({
        terms: { tags: filters.tags },
      });
    }

    if (filters.industry && filters.industry.length > 0) {
      filterClause.push({
        terms: { industry: filters.industry },
      });
    }

    if (filters.location) {
      filterClause.push({
        geo_distance: {
          distance: filters.location.distance,
          location: {
            lat: filters.location.lat,
            lon: filters.location.lon,
          },
        },
      });
    }

    if (filters.dateRange) {
      const field = filters.dateRange.field || 'created_at';
      const range: any = {};
      if (filters.dateRange.from) range.gte = filters.dateRange.from.toISOString();
      if (filters.dateRange.to) range.lte = filters.dateRange.to.toISOString();
      filterClause.push({ range: { [field]: range } });
    }

    return filterClause;
  }

  private buildHighlightConfig(): any {
    return {
      pre_tags: ['<mark>'],
      post_tags: ['</mark>'],
      fields: {
        name: {},
        title: {},
        part_number: { fragment_size: 0 },
        description: { fragment_size: 150, number_of_fragments: 3 },
        content: { fragment_size: 150, number_of_fragments: 3 },
        body: { fragment_size: 150, number_of_fragments: 3 },
      },
      require_field_match: false,
    };
  }

  private buildAggregations(fields: string[]): any {
    const aggs: any = {};

    for (const field of fields) {
      aggs[field] = {
        terms: {
          field,
          size: 20,
        },
      };
    }

    if (fields.includes('price')) {
      aggs['price_ranges'] = {
        range: {
          field: 'price',
          ranges: [
            { to: 10, key: 'under-10' },
            { from: 10, to: 50, key: '10-50' },
            { from: 50, to: 100, key: '50-100' },
            { from: 100, to: 500, key: '100-500' },
            { from: 500, to: 1000, key: '500-1000' },
            { from: 1000, key: '1000-plus' },
          ],
        },
      };
    }

    if (fields.includes('rating')) {
      aggs['rating_ranges'] = {
        range: {
          field: 'rating',
          ranges: [
            { from: 4.5, key: '4.5-plus' },
            { from: 4.0, to: 4.5, key: '4.0-4.5' },
            { from: 3.5, to: 4.0, key: '3.5-4.0' },
            { from: 3.0, to: 3.5, key: '3.0-3.5' },
            { from: 2.0, to: 3.0, key: '2.0-3.0' },
          ],
        },
      };
    }

    return aggs;
  }

  public buildSuggestionQuery(partialQuery: string, type: string, limit: number): SearchQuery {
    const index = this.getIndexAlias(type);

    const body = {
      size: limit,
      _source: ['name', 'title', 'part_number', 'category', 'manufacturer'],
      query: {
        bool: {
          should: [
            {
              multi_match: {
                query: partialQuery,
                type: 'bool_prefix',
                fields: [
                  'name^3',
                  'title^3',
                  'part_number^2',
                  'name.suggest^2',
                  'title.suggest^2',
                  'part_number.suggest',
                ],
              },
            },
            {
              prefix: {
                'name.keyword': {
                  value: partialQuery,
                  boost: 2,
                },
              },
            },
            {
              prefix: {
                'title.keyword': {
                  value: partialQuery,
                  boost: 2,
                },
              },
            },
          ],
        },
      },
    };

    return {
      index,
      body,
      size: limit,
    };
  }

  public buildCompletionSuggestionQuery(
    prefix: string,
    type: string,
    limit: number
  ): SearchQuery {
    const index = this.getIndexAlias(type);

    const body = {
      suggest: {
        'suggest-pref': {
          prefix,
          completion: {
            field: 'suggest',
            size: limit,
            skip_duplicates: true,
            fuzzy: {
              fuzziness: 'AUTO',
            },
          },
        },
      },
      size: 0,
    };

    return {
      index,
      body,
      size: 0,
    };
  }

  public buildMoreLikeThisQuery(
    id: string,
    type: string,
    limit: number = 5,
    minTermFreq: number = 1
  ): SearchQuery {
    const index = this.getIndexAlias(type);

    const body = {
      size: limit,
      query: {
        more_like_this: {
          fields: ['name', 'description', 'title', 'content', 'body'],
          like: [
            {
              _index: index,
              _id: id,
            },
          ],
          min_term_freq: minTermFreq,
          min_doc_freq: 1,
          minimum_should_match: '30%',
        },
      },
    };

    return {
      index,
      body,
      size: limit,
    };
  }

  public buildTrendingQuery(
    type: string,
    timeRange: 'last_hour' | 'last_day' | 'last_week' = 'last_day',
    limit: number = 10
  ): SearchQuery {
    const index = this.getIndexAlias(type);

    const dateRange = this.getDateRangeFromTimeRange(timeRange);

    const body = {
      size: limit,
      query: {
        bool: {
          must: [
            {
              range: {
                created_at: dateRange,
              },
            },
          ],
        },
      },
      sort: [
        {
          popularity_score: { order: 'desc' },
        },
        {
          view_count: { order: 'desc' },
        },
      ],
    };

    return {
      index,
      body,
      size: limit,
    };
  }

  private getDateRangeFromTimeRange(timeRange: string): any {
    const now = new Date();

    switch (timeRange) {
      case 'last_hour':
        return { gte: new Date(now.getTime() - 60 * 60 * 1000) };
      case 'last_day':
        return { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
      case 'last_week':
        return { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) };
      default:
        return { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
    }
  }

  public buildGeographicSearchQuery(
    query: string,
    location: { lat: number; lon: number },
    distance: string,
    type: string = 'all'
  ): SearchQuery {
    const index = this.getIndexAlias(type);

    const body = {
      query: {
        bool: {
          must: query ? this.buildQueryDSL(query) : { match_all: {} },
          filter: [
            {
              geo_distance: {
                distance,
                location: {
                  lat: location.lat,
                  lon: location.lon,
                },
              },
            },
          ],
        },
      },
      sort: [
        {
          _geo_distance: {
            location: {
              lat: location.lat,
              lon: location.lon,
            },
            order: 'asc',
            unit: 'mi',
          },
        },
      ],
    };

    return {
      index,
      body,
    };
  }
}

export const queryBuilder = QueryBuilder.getInstance();
