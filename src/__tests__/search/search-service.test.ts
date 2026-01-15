import { SearchService } from '../../search/search-service';
import { queryBuilder } from '../../search/query-builder';
import { searchCache } from '../../search/search-cache';
import { searchAnalytics } from '../../search/search-analytics';
import { elasticsearchClient } from '../../elasticsearch/client';

jest.mock('../../search/query-builder');
jest.mock('../../search/search-cache');
jest.mock('../../search/search-analytics');
jest.mock('../../elasticsearch/client');

describe('SearchService', () => {
  let searchService: SearchService;

  beforeEach(() => {
    searchService = SearchService.getInstance();
    jest.clearAllMocks();
  });

  describe('search', () => {
    it('should return search results', async () => {
      const mockQuery = { index: 'parts_catalog_read', body: { query: { match_all: {} } } };
      jest.spyOn(queryBuilder, 'buildSearchQuery').mockReturnValue(mockQuery);
      jest.spyOn(searchCache, 'get').mockResolvedValue(null);
      jest.spyOn(searchCache, 'set').mockResolvedValue(true);
      jest.spyOn(searchAnalytics, 'recordSearch').mockResolvedValue(undefined);

      const mockResponse = {
        body: {
          hits: {
            hits: [
              {
                _id: '1',
                _score: 1.5,
                _source: { name: 'Test Part', category: 'engine' },
              },
            ],
            total: { value: 1 },
            max_score: 1.5,
          },
          took: 10,
        },
      };

      (elasticsearchClient.getClient().search as jest.Mock).mockResolvedValue(mockResponse);

      const result = await searchService.search({
        query: 'test',
        type: 'parts',
      });

      expect(result.results).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.took).toBe(10);
    });

    it('should return cached results when available', async () => {
      const cachedResult = {
        results: [],
        total: 0,
        maxScore: 0,
        took: 0,
      };

      jest.spyOn(searchCache, 'get').mockResolvedValue(cachedResult);
      jest.spyOn(searchAnalytics, 'recordSearch').mockResolvedValue(undefined);

      const result = await searchService.search({
        query: 'test',
        type: 'parts',
      });

      expect(result).toEqual(cachedResult);
      expect(searchCache.get).toHaveBeenCalled();
    });
  });

  describe('getSuggestions', () => {
    it('should return autocomplete suggestions', async () => {
      const mockQuery = { index: 'parts_catalog_read', body: {}, size: 10 };
      jest.spyOn(queryBuilder, 'buildSuggestionQuery').mockReturnValue(mockQuery);
      jest.spyOn(searchCache, 'get').mockResolvedValue(null);
      jest.spyOn(searchCache, 'set').mockResolvedValue(true);

      const mockResponse = {
        body: {
          hits: {
            hits: [
              {
                _id: '1',
                _index: 'parts_catalog_read',
                _score: 1.0,
                _source: {
                  name: 'Test Part',
                  part_number: 'TP001',
                  category: 'engine',
                  manufacturer: 'Test Co',
                },
              },
            ],
          },
        },
      };

      (elasticsearchClient.getClient().search as jest.Mock).mockResolvedValue(mockResponse);

      const suggestions = await searchService.getSuggestions('test', 'parts', 10);

      expect(suggestions).toHaveLength(1);
      expect(suggestions[0].text).toBe('Test Part');
    });
  });

  describe('getTrending', () => {
    it('should return trending results', async () => {
      const mockQuery = { index: 'parts_catalog_read', body: {}, size: 10 };
      jest.spyOn(queryBuilder, 'buildTrendingQuery').mockReturnValue(mockQuery);
      jest.spyOn(searchCache, 'get').mockResolvedValue(null);
      jest.spyOn(searchCache, 'set').mockResolvedValue(true);

      const mockResponse = {
        body: {
          hits: {
            hits: [
              {
                _id: '1',
                _score: 1.0,
                _source: {
                  name: 'Popular Part',
                  popularity_score: 100,
                  view_count: 1000,
                },
              },
            ],
          },
        },
      };

      (elasticsearchClient.getClient().search as jest.Mock).mockResolvedValue(mockResponse);

      const trending = await searchService.getTrending('parts', 'last_day', 10);

      expect(trending).toHaveLength(1);
      expect(trending[0].name).toBe('Popular Part');
    });
  });
});
