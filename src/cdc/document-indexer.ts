import { elasticsearchClient } from '../elasticsearch/client';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface IndexDocument {
  id: string;
  [key: string]: any;
}

export class DocumentIndexer {
  private static instance: DocumentIndexer;
  private bulkBuffer: Map<string, any[]> = new Map();
  private bulkBufferSize = 1000;
  private bulkBufferFlushInterval = 5000;
  private flushTimer: NodeJS.Timeout | null = null;

  private constructor() {
    this.startBulkFlushTimer();
  }

  public static getInstance(): DocumentIndexer {
    if (!DocumentIndexer.instance) {
      DocumentIndexer.instance = new DocumentIndexer();
    }
    return DocumentIndexer.instance;
  }

  private getIndexName(table: string): string {
    const indexMap: Record<string, string> = {
      parts: 'parts_catalog',
      businesses: 'businesses',
      dealers: 'dealers',
      documents: 'documents',
      articles: 'articles',
    };

    const indexName = indexMap[table];
    if (!indexName) {
      throw new Error(`No index mapping for table: ${table}`);
    }

    return `${indexName}_v1`;
  }

  private transformDocument(table: string, data: any): IndexDocument {
    const id = data.id || data._id || uuidv4();

    switch (table) {
      case 'parts':
        return this.transformPart(data, id);

      case 'businesses':
        return this.transformBusiness(data, id);

      case 'dealers':
        return this.transformDealer(data, id);

      case 'documents':
        return this.transformDocumentData(data, id);

      case 'articles':
        return this.transformArticle(data, id);

      default:
        throw new Error(`Unknown table type: ${table}`);
    }
  }

  private transformPart(data: any, id: string): IndexDocument {
    return {
      id,
      part_number: data.part_number,
      name: data.name,
      description: data.description,
      category: data.category,
      category_hierarchy: data.category_hierarchy,
      specifications: data.specifications || [],
      price: data.price,
      price_range: this.getPriceRange(data.price),
      stock_level: data.stock_level,
      availability: this.getAvailability(data.stock_level),
      rating: data.rating,
      review_count: data.review_count || 0,
      manufacturer: data.manufacturer,
      brand: data.brand,
      tags: data.tags || [],
      images: data.images || [],
      created_at: data.created_at || new Date(),
      updated_at: data.updated_at || new Date(),
      location: this.parseLocation(data.latitude, data.longitude),
      suggest: this.buildSuggestion(data.name, data.part_number),
      popularity_score: data.popularity_score || 0,
      view_count: data.view_count || 0,
      click_count: data.click_count || 0,
    };
  }

  private transformBusiness(data: any, id: string): IndexDocument {
    return {
      id,
      name: data.name,
      description: data.description,
      industry: data.industry,
      location: this.parseLocation(data.latitude, data.longitude),
      address: data.address,
      city: data.city,
      state: data.state,
      country: data.country,
      postal_code: data.postal_code,
      rating: data.rating,
      review_count: data.review_count || 0,
      certified: data.certified || false,
      certifications: data.certifications || [],
      capabilities: data.capabilities || [],
      website: data.website,
      phone: data.phone,
      email: data.email,
      established_year: data.established_year,
      employee_count: data.employee_count,
      tags: data.tags || [],
      created_at: data.created_at || new Date(),
      updated_at: data.updated_at || new Date(),
      suggest: this.buildSuggestion(data.name),
      popularity_score: data.popularity_score || 0,
    };
  }

  private transformDealer(data: any, id: string): IndexDocument {
    return {
      id,
      name: data.name,
      location: this.parseLocation(data.latitude, data.longitude),
      address: data.address,
      city: data.city,
      state: data.state,
      country: data.country,
      postal_code: data.postal_code,
      parts_carried: data.parts_carried || [],
      brands_carried: data.brands_carried || [],
      certifications: data.certifications || [],
      rating: data.rating,
      review_count: data.review_count || 0,
      inventory_count: data.inventory_count || 0,
      is_primary_dealer: data.is_primary_dealer || false,
      business_id: data.business_id,
      website: data.website,
      phone: data.phone,
      email: data.email,
      hours: data.hours || [],
      created_at: data.created_at || new Date(),
      updated_at: data.updated_at || new Date(),
      suggest: this.buildSuggestion(data.name),
    };
  }

  private transformDocumentData(data: any, id: string): IndexDocument {
    return {
      id,
      title: data.title,
      content: data.content,
      summary: data.summary,
      file_type: data.file_type,
      file_size: data.file_size,
      language: data.language || 'en',
      author: data.author,
      author_id: data.author_id,
      category: data.category,
      tags: data.tags || [],
      created_at: data.created_at || new Date(),
      updated_at: data.updated_at || new Date(),
      published_at: data.published_at,
      is_published: data.is_published !== false,
      access_level: data.access_level || 'public',
      suggested_roles: data.suggested_roles || [],
      download_count: data.download_count || 0,
      view_count: data.view_count || 0,
      suggest: this.buildSuggestion(data.title),
    };
  }

  private transformArticle(data: any, id: string): IndexDocument {
    return {
      id,
      title: data.title,
      body: data.body,
      excerpt: data.excerpt,
      category: data.category,
      category_hierarchy: data.category_hierarchy,
      tags: data.tags || [],
      author: data.author,
      author_id: data.author_id,
      language: data.language || 'en',
      reading_time: data.reading_time,
      created_at: data.created_at || new Date(),
      updated_at: data.updated_at || new Date(),
      published_at: data.published_at,
      is_published: data.is_published !== false,
      featured: data.featured || false,
      view_count: data.view_count || 0,
      like_count: data.like_count || 0,
      comment_count: data.comment_count || 0,
      share_count: data.share_count || 0,
      suggest: this.buildSuggestion(data.title),
      popularity_score: data.popularity_score || 0,
    };
  }

  private parseLocation(lat?: number | string, lon?: number | string): any {
    if (lat && lon) {
      return {
        lat: parseFloat(String(lat)),
        lon: parseFloat(String(lon)),
      };
    }
    return null;
  }

  private getPriceRange(price?: number): string | null {
    if (!price) return null;

    if (price < 10) return 'under-10';
    if (price < 50) return '10-50';
    if (price < 100) return '50-100';
    if (price < 500) return '100-500';
    if (price < 1000) return '500-1000';
    return '1000-plus';
  }

  private getAvailability(stockLevel?: number): string {
    if (!stockLevel || stockLevel === 0) return 'out-of-stock';
    if (stockLevel < 10) return 'low-stock';
    return 'in-stock';
  }

  private buildSuggestion(...inputs: (string | undefined)[]): any {
    const text = inputs.filter(Boolean).join(' ');
    return {
      input: text,
      weight: 1,
    };
  }

  public async indexDocument(table: string, data: any): Promise<boolean> {
    try {
      const indexName = this.getIndexName(table);
      const document = this.transformDocument(table, data);

      const esClient = elasticsearchClient.getClient();
      await esClient.index({
        index: indexName,
        id: document.id,
        body: document,
        refresh: false,
      });

      logger.debug('Document indexed', { table, id: document.id });
      return true;
    } catch (error) {
      logger.error('Error indexing document', { table, error });
      throw error;
    }
  }

  public async updateDocument(table: string, id: string, data: any): Promise<boolean> {
    try {
      const indexName = this.getIndexName(table);
      const document = this.transformDocument(table, { ...data, id });

      const esClient = elasticsearchClient.getClient();
      await esClient.update({
        index: indexName,
        id: id,
        body: {
          doc: document,
          doc_as_upsert: true,
        },
        refresh: false,
      });

      logger.debug('Document updated', { table, id });
      return true;
    } catch (error) {
      logger.error('Error updating document', { table, id, error });
      throw error;
    }
  }

  public async deleteDocument(table: string, id: string): Promise<boolean> {
    try {
      const indexName = this.getIndexName(table);

      const esClient = elasticsearchClient.getClient();
      await esClient.delete({
        index: indexName,
        id: id,
        refresh: false,
      });

      logger.debug('Document deleted', { table, id });
      return true;
    } catch (error: any) {
      if (error.meta?.statusCode === 404) {
        logger.warn('Document not found for deletion', { table, id });
        return true;
      }
      logger.error('Error deleting document', { table, id, error });
      throw error;
    }
  }

  public async bulkIndex(table: string, documents: any[]): Promise<boolean> {
    try {
      const indexName = this.getIndexName(table);
      const esClient = elasticsearchClient.getClient();

      const body = documents.flatMap((data) => {
        const document = this.transformDocument(table, data);
        return [
          { index: { _index: indexName, _id: document.id } },
          document,
        ];
      });

      const response = await esClient.bulk({ body, refresh: false });

      if (response.body.errors) {
        const erroredDocuments: any[] = [];
        response.body.items.forEach((item: any, i: number) => {
          if (item.index?.error) {
            erroredDocuments.push({
              document: documents[i],
              error: item.index.error,
            });
          }
        });

        logger.error('Bulk index completed with errors', {
          total: documents.length,
          errored: erroredDocuments.length,
          errors: erroredDocuments,
        });

        return false;
      }

      logger.info('Bulk index completed', {
        table,
        count: documents.length,
      });

      return true;
    } catch (error) {
      logger.error('Error during bulk index', { table, count: documents.length, error });
      throw error;
    }
  }

  public async bulkDelete(table: string, ids: string[]): Promise<boolean> {
    try {
      const indexName = this.getIndexName(table);
      const esClient = elasticsearchClient.getClient();

      const body = ids.flatMap((id) => [
        { delete: { _index: indexName, _id: id } },
      ]);

      const response = await esClient.bulk({ body, refresh: false });

      if (response.body.errors) {
        logger.error('Bulk delete completed with errors', {
          table,
          total: ids.length,
        });
        return false;
      }

      logger.info('Bulk delete completed', { table, count: ids.length });
      return true;
    } catch (error) {
      logger.error('Error during bulk delete', { table, count: ids.length, error });
      throw error;
    }
  }

  private startBulkFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }

    this.flushTimer = setInterval(() => {
      this.flushAllBulkBuffers();
    }, this.bulkBufferFlushInterval);
  }

  private async flushAllBulkBuffers(): Promise<void> {
    for (const [index, documents] of this.bulkBuffer.entries()) {
      if (documents.length > 0) {
        try {
          const [table] = index.split('_');
          await this.bulkIndex(table, documents);
          this.bulkBuffer.set(index, []);
        } catch (error) {
          logger.error('Error flushing bulk buffer', { index, error });
        }
      }
    }
  }

  public async flushBuffers(): Promise<void> {
    await this.flushAllBulkBuffers();
  }

  public async close(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flushBuffers();
    logger.info('Document indexer closed');
  }
}

export const documentIndexer = DocumentIndexer.getInstance();
