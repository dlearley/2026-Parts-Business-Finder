import { queryBuilder } from '../../search/query-builder';

describe('QueryBuilder', () => {
  describe('buildSearchQuery', () => {
    it('should build a basic search query', () => {
      const query = queryBuilder.buildSearchQuery({
        query: 'engine filter',
        type: 'parts',
      });

      expect(query.index).toBe('parts_catalog_read');
      expect(query.body.query).toBeDefined();
      expect(query.size).toBe(20);
    });

    it('should apply filters to search query', () => {
      const query = queryBuilder.buildSearchQuery({
        query: 'engine',
        type: 'parts',
        filters: {
          category: ['engine', 'filter'],
          priceMin: 100,
          priceMax: 500,
          ratingMin: 4.5,
        },
      });

      expect(query.body.query.bool.filter).toBeDefined();
      expect(query.body.query.bool.filter).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ terms: { category: ['engine', 'filter'] } }),
          expect.objectContaining({ range: { price: { gte: 100, lte: 500 } } }),
          expect.objectContaining({ range: { rating: { gte: 4.5 } } }),
        ])
      );
    });

    it('should apply geographic filters', () => {
      const query = queryBuilder.buildSearchQuery({
        query: 'parts',
        type: 'parts',
        filters: {
          location: {
            lat: 40.7128,
            lon: -74.0060,
            distance: '50mi',
          },
        },
      });

      expect(query.body.query.bool.filter).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            geo_distance: expect.any(Object),
          }),
        ])
      );
    });

    it('should respect limit parameter', () => {
      const query = queryBuilder.buildSearchQuery({
        query: 'test',
        type: 'parts',
        limit: 50,
      });

      expect(query.size).toBe(50);
    });

    it('should cap limit at maximum', () => {
      const query = queryBuilder.buildSearchQuery({
        query: 'test',
        type: 'parts',
        limit: 200,
      });

      expect(query.size).toBe(100);
    });
  });

  describe('buildFacetsQuery', () => {
    it('should build facets query', () => {
      const query = queryBuilder.buildFacetsQuery('engine', 'parts', ['category', 'manufacturer']);

      expect(query.index).toBe('parts_catalog_read');
      expect(query.size).toBe(0);
      expect(query.body.aggs).toBeDefined();
      expect(query.body.aggs.category).toBeDefined();
      expect(query.body.aggs.manufacturer).toBeDefined();
    });

    it('should include price range aggregation', () => {
      const query = queryBuilder.buildFacetsQuery('engine', 'parts', ['price']);

      expect(query.body.aggs.price_ranges).toBeDefined();
      expect(query.body.aggs.price_ranges.range).toBeDefined();
    });
  });

  describe('buildSuggestionQuery', () => {
    it('should build suggestion query', () => {
      const query = queryBuilder.buildSuggestionQuery('eng', 'parts', 10);

      expect(query.index).toBe('parts_catalog_read');
      expect(query.size).toBe(10);
      expect(query.body.query).toBeDefined();
    });
  });

  describe('buildCompletionSuggestionQuery', () => {
    it('should build completion suggestion query', () => {
      const query = queryBuilder.buildCompletionSuggestionQuery('engine', 'parts', 10);

      expect(query.index).toBe('parts_catalog_read');
      expect(query.size).toBe(0);
      expect(query.body.suggest).toBeDefined();
      expect(query.body.suggest['suggest-pref']).toBeDefined();
    });
  });

  describe('buildMoreLikeThisQuery', () => {
    it('should build more like this query', () => {
      const query = queryBuilder.buildMoreLikeThisQuery('part-id-123', 'parts', 5);

      expect(query.index).toBe('parts_catalog_read');
      expect(query.size).toBe(5);
      expect(query.body.query.more_like_this).toBeDefined();
    });
  });

  describe('buildTrendingQuery', () => {
    it('should build trending query for last hour', () => {
      const query = queryBuilder.buildTrendingQuery('parts', 'last_hour', 10);

      expect(query.index).toBe('parts_catalog_read');
      expect(query.body.query.bool.must).toBeDefined();
      expect(query.body.sort).toBeDefined();
    });

    it('should build trending query for last day', () => {
      const query = queryBuilder.buildTrendingQuery('parts', 'last_day', 10);

      expect(query.index).toBe('parts_catalog_read');
      expect(query.body.sort).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ popularity_score: { order: 'desc' } }),
          expect.objectContaining({ view_count: { order: 'desc' } }),
        ])
      );
    });
  });

  describe('buildGeographicSearchQuery', () => {
    it('should build geographic search query', () => {
      const query = queryBuilder.buildGeographicSearchQuery(
        'parts',
        { lat: 40.7128, lon: -74.0060 },
        '50mi',
        'all'
      );

      expect(query.index).toBe('*');
      expect(query.body.query).toBeDefined();
      expect(query.body.sort).toBeDefined();
      expect(query.body.sort[0]._geo_distance).toBeDefined();
    });
  });
});
