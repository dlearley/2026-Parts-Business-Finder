import { DataGovernanceService } from './data-governance.service';
import {
  ClassificationRequest,
  ClassificationResult,
  BatchClassificationRequest,
  BatchClassificationResult
} from '../../../packages/types/src/data-governance';

export class ClassificationService {
  constructor(private governanceService: DataGovernanceService) {}

  async classifyAsset(
    assetId: string,
    data: string | Record<string, unknown>,
    userId: string,
    metadata?: Record<string, unknown>
  ): Promise<ClassificationResult> {
    const startTime = Date.now();

    const request: ClassificationRequest = {
      data,
      metadata
    };

    const result = await this.governanceService.classifyData(assetId, request, userId);

    const latency = Date.now() - startTime;
    if (latency > 100) {
      console.warn(`Classification latency exceeded threshold: ${latency}ms`);
    }

    return result;
  }

  async batchClassifyAssets(
    batchRequest: BatchClassificationRequest,
    userId: string
  ): Promise<BatchClassificationResult> {
    const requests = batchRequest.assets.map(asset => ({
      assetId: asset.id,
      request: {
        data: asset.data,
        metadata: asset.metadata
      }
    }));

    return await this.governanceService.batchClassify(requests, userId);
  }

  async classifyTextContent(content: string): Promise<{
    hasPII: boolean;
    patterns: Array<{ name: string; matches: string[] }>;
    suggestedLevel: string;
  }> {
    const patterns = {
      'Social Security Number': /\b\d{3}-?\d{2}-?\d{4}\b/g,
      'Credit Card': /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/g,
      'Email': /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/gi,
      'Phone Number': /\b(?:\+?1[-.]?)?\(?[0-9]{3}\)?[-.]?[0-9]{3}[-.]?[0-9]{4}\b/g,
      'IBAN': /\b[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}\b/g
    };

    const results: Array<{ name: string; matches: string[] }> = [];

    for (const [name, regex] of Object.entries(patterns)) {
      const matches = content.match(regex);
      if (matches) {
        results.push({ name, matches: [...new Set(matches)] });
      }
    }

    const hasPII = results.length > 0;
    const hasCriticalPII = results.some(r => 
      ['Social Security Number', 'Credit Card', 'IBAN'].includes(r.name)
    );

    let suggestedLevel = 'public';
    if (hasCriticalPII) {
      suggestedLevel = 'restricted';
    } else if (hasPII) {
      suggestedLevel = 'confidential';
    }

    return {
      hasPII,
      patterns: results,
      suggestedLevel
    };
  }

  async classifyDatabaseTable(tableName: string, columns: Array<{ name: string; type: string }>): Promise<{
    tableName: string;
    classification: string;
    columnClassifications: Array<{ columnName: string; classification: string; confidence: number }>;
  }> {
    const columnClassifications = columns.map(col => {
      const colNameLower = col.name.toLowerCase();
      let classification = 'public';
      let confidence = 0.7;

      if (colNameLower.includes('password') || colNameLower.includes('secret') || colNameLower.includes('token')) {
        classification = 'restricted';
        confidence = 0.95;
      } else if (
        colNameLower.includes('ssn') ||
        colNameLower.includes('credit') ||
        colNameLower.includes('iban') ||
        colNameLower.includes('card')
      ) {
        classification = 'restricted';
        confidence = 0.90;
      } else if (
        colNameLower.includes('email') ||
        colNameLower.includes('phone') ||
        colNameLower.includes('address')
      ) {
        classification = 'confidential';
        confidence = 0.85;
      } else if (
        colNameLower.includes('customer') ||
        colNameLower.includes('client') ||
        colNameLower.includes('user')
      ) {
        classification = 'internal';
        confidence = 0.80;
      } else if (
        colNameLower.includes('salary') ||
        colNameLower.includes('payment') ||
        colNameLower.includes('revenue') ||
        colNameLower.includes('financial')
      ) {
        classification = 'confidential';
        confidence = 0.75;
      }

      return {
        columnName: col.name,
        classification,
        confidence
      };
    });

    const maxClassification = ['public', 'internal', 'confidential', 'restricted'];
    const highestClassification = columnClassifications
      .map(c => c.classification)
      .reduce((prev, curr) => 
        maxClassification.indexOf(curr) > maxClassification.indexOf(prev) ? curr : prev, 
        'public'
      );

    return {
      tableName,
      classification: highestClassification,
      columnClassifications
    };
  }
}
