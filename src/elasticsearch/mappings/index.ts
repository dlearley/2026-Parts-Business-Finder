import { config } from '../../config';

export const indexSettings = {
  'index': {
    'number_of_shards': config.index.shards,
    'number_of_replicas': config.index.replicas,
    'refresh_interval': config.index.refreshInterval,
    'max_result_window': config.index.maxResultWindow,
    'max_terms_count': config.index.maxTermsCount,
  },
  'analysis': {
    'analyzer': {
      'english_with_stemming': {
        'type': 'custom',
        'tokenizer': 'standard',
        'filter': [
          'lowercase',
          'english_stop',
          'english_stemmer',
          'english_possessive_stemmer',
        ],
      },
      'text_search': {
        'type': 'custom',
        'tokenizer': 'standard',
        'filter': [
          'lowercase',
          'asciifolding',
          'stop',
          'snowball',
        ],
      },
      'autocomplete': {
        'type': 'custom',
        'tokenizer': 'standard',
        'filter': [
          'lowercase',
          'asciifolding',
          'autocomplete_filter',
        ],
      },
    },
    'filter': {
      'english_stop': {
        'type': 'stop',
        'stopwords': '_english_',
      },
      'english_stemmer': {
        'type': 'stemmer',
        'language': 'english',
      },
      'english_possessive_stemmer': {
        'type': 'stemmer',
        'language': 'possessive_english',
      },
      'autocomplete_filter': {
        'type': 'edge_ngram',
        'min_gram': 2,
        'max_gram': 20,
      },
    },
  },
};

export const partsCatalogMappings = {
  'properties': {
    'id': { 'type': 'keyword' },
    'part_number': {
      'type': 'keyword',
      'fields': {
        'suggest': { 'type': 'completion', 'analyzer': 'simple' },
      },
    },
    'name': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
      'fields': {
        'keyword': { 'type': 'keyword' },
        'suggest': { 'type': 'completion', 'analyzer': 'simple' },
        'raw': { 'type': 'text', 'analyzer': 'standard' },
      },
    },
    'description': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
    },
    'category': { 'type': 'keyword' },
    'category_hierarchy': {
      'type': 'keyword',
      'fields': { 'text': { 'type': 'text', 'analyzer': 'standard' } },
    },
    'specifications': {
      'type': 'nested',
      'properties': {
        'name': { 'type': 'keyword' },
        'value': { 'type': 'keyword' },
        'unit': { 'type': 'keyword' },
      },
    },
    'price': { 'type': 'float' },
    'price_range': { 'type': 'keyword' },
    'stock_level': { 'type': 'integer' },
    'availability': { 'type': 'keyword' },
    'rating': { 'type': 'float' },
    'review_count': { 'type': 'integer' },
    'manufacturer': {
      'type': 'keyword',
      'fields': { 'suggest': { 'type': 'completion', 'analyzer': 'simple' } },
    },
    'brand': { 'type': 'keyword' },
    'tags': { 'type': 'keyword' },
    'images': { 'type': 'keyword' },
    'created_at': { 'type': 'date' },
    'updated_at': { 'type': 'date' },
    'location': { 'type': 'geo_point' },
    'suggest': { 'type': 'completion', 'analyzer': 'simple' },
    'popularity_score': { 'type': 'float' },
    'view_count': { 'type': 'integer' },
    'click_count': { 'type': 'integer' },
  },
};

export const businessesMappings = {
  'properties': {
    'id': { 'type': 'keyword' },
    'name': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
      'boost': 2.0,
      'fields': {
        'keyword': { 'type': 'keyword' },
        'suggest': { 'type': 'completion', 'analyzer': 'simple' },
      },
    },
    'description': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
    },
    'industry': { 'type': 'keyword' },
    'location': { 'type': 'geo_point' },
    'address': {
      'type': 'text',
      'analyzer': 'standard',
      'fields': { 'keyword': { 'type': 'keyword' } },
    },
    'city': { 'type': 'keyword' },
    'state': { 'type': 'keyword' },
    'country': { 'type': 'keyword' },
    'postal_code': { 'type': 'keyword' },
    'rating': { 'type': 'float' },
    'review_count': { 'type': 'integer' },
    'certified': { 'type': 'boolean' },
    'certifications': { 'type': 'keyword' },
    'capabilities': { 'type': 'keyword' },
    'website': { 'type': 'keyword' },
    'phone': { 'type': 'keyword' },
    'email': { 'type': 'keyword' },
    'established_year': { 'type': 'integer' },
    'employee_count': { 'type': 'integer' },
    'tags': { 'type': 'keyword' },
    'created_at': { 'type': 'date' },
    'updated_at': { 'type': 'date' },
    'suggest': { 'type': 'completion', 'analyzer': 'simple' },
    'popularity_score': { 'type': 'float' },
  },
};

export const dealersMappings = {
  'properties': {
    'id': { 'type': 'keyword' },
    'name': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
      'boost': 2.0,
      'fields': {
        'keyword': { 'type': 'keyword' },
        'suggest': { 'type': 'completion', 'analyzer': 'simple' },
      },
    },
    'location': { 'type': 'geo_point' },
    'address': {
      'type': 'text',
      'analyzer': 'standard',
    },
    'city': { 'type': 'keyword' },
    'state': { 'type': 'keyword' },
    'country': { 'type': 'keyword' },
    'postal_code': { 'type': 'keyword' },
    'parts_carried': { 'type': 'keyword' },
    'brands_carried': { 'type': 'keyword' },
    'certifications': { 'type': 'keyword' },
    'rating': { 'type': 'float' },
    'review_count': { 'type': 'integer' },
    'inventory_count': { 'type': 'integer' },
    'is_primary_dealer': { 'type': 'boolean' },
    'business_id': { 'type': 'keyword' },
    'website': { 'type': 'keyword' },
    'phone': { 'type': 'keyword' },
    'email': { 'type': 'keyword' },
    'hours': {
      'type': 'nested',
      'properties': {
        'day': { 'type': 'keyword' },
        'open': { 'type': 'keyword' },
        'close': { 'type': 'keyword' },
      },
    },
    'created_at': { 'type': 'date' },
    'updated_at': { 'type': 'date' },
    'suggest': { 'type': 'completion', 'analyzer': 'simple' },
  },
};

export const documentsMappings = {
  'properties': {
    'id': { 'type': 'keyword' },
    'title': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
      'boost': 2.0,
      'fields': {
        'keyword': { 'type': 'keyword' },
        'suggest': { 'type': 'completion', 'analyzer': 'simple' },
      },
    },
    'content': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
    },
    'summary': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
    },
    'file_type': { 'type': 'keyword' },
    'file_size': { 'type': 'long' },
    'language': { 'type': 'keyword' },
    'author': {
      'type': 'text',
      'fields': { 'keyword': { 'type': 'keyword' } },
    },
    'author_id': { 'type': 'keyword' },
    'category': { 'type': 'keyword' },
    'tags': { 'type': 'keyword' },
    'created_at': { 'type': 'date' },
    'updated_at': { 'type': 'date' },
    'published_at': { 'type': 'date' },
    'is_published': { 'type': 'boolean' },
    'access_level': { 'type': 'keyword' },
    'suggested_roles': { 'type': 'keyword' },
    'download_count': { 'type': 'integer' },
    'view_count': { 'type': 'integer' },
    'suggest': { 'type': 'completion', 'analyzer': 'simple' },
  },
};

export const articlesMappings = {
  'properties': {
    'id': { 'type': 'keyword' },
    'title': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
      'boost': 2.0,
      'fields': {
        'keyword': { 'type': 'keyword' },
        'suggest': { 'type': 'completion', 'analyzer': 'simple' },
      },
    },
    'body': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
    },
    'excerpt': {
      'type': 'text',
      'analyzer': 'english_with_stemming',
    },
    'category': { 'type': 'keyword' },
    'category_hierarchy': {
      'type': 'keyword',
      'fields': { 'text': { 'type': 'text', 'analyzer': 'standard' } },
    },
    'tags': { 'type': 'keyword' },
    'author': {
      'type': 'text',
      'fields': { 'keyword': { 'type': 'keyword' } },
    },
    'author_id': { 'type': 'keyword' },
    'language': { 'type': 'keyword' },
    'reading_time': { 'type': 'integer' },
    'created_at': { 'type': 'date' },
    'updated_at': { 'type': 'date' },
    'published_at': { 'type': 'date' },
    'is_published': { 'type': 'boolean' },
    'featured': { 'type': 'boolean' },
    'view_count': { 'type': 'integer' },
    'like_count': { 'type': 'integer' },
    'comment_count': { 'type': 'integer' },
    'share_count': { 'type': 'integer' },
    'suggest': { 'type': 'completion', 'analyzer': 'simple' },
    'popularity_score': { 'type': 'float' },
  },
};

export const indexConfigurations = {
  parts_catalog: {
    mappings: partsCatalogMappings,
    settings: indexSettings,
    alias: 'parts_catalog_read',
  },
  businesses: {
    mappings: businessesMappings,
    settings: indexSettings,
    alias: 'businesses_read',
  },
  dealers: {
    mappings: dealersMappings,
    settings: indexSettings,
    alias: 'dealers_read',
  },
  documents: {
    mappings: documentsMappings,
    settings: indexSettings,
    alias: 'documents_read',
  },
  articles: {
    mappings: articlesMappings,
    settings: indexSettings,
    alias: 'articles_read',
  },
};
