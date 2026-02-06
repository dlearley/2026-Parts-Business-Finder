import client from 'prom-client';
import { register } from './metrics.service';

export const productSearchesCounter = new client.Counter({
  name: 'product_searches_total',
  help: 'Total number of product searches',
  labelNames: ['category', 'region'],
});

export const conversionsCounter = new client.Counter({
  name: 'conversions_total',
  help: 'Total number of conversions (orders/quotes)',
  labelNames: ['type'],
});

export const partsListedGauge = new client.Gauge({
  name: 'parts_listed_total',
  help: 'Total number of parts currently listed',
});

register.registerMetric(productSearchesCounter);
register.registerMetric(conversionsCounter);
register.registerMetric(partsListedGauge);

export class BusinessMetricsService {
  static trackSearch(category: string, region: string) {
    productSearchesCounter.inc({ category, region });
  }

  static trackConversion(type: string) {
    conversionsCounter.inc({ type });
  }

  static updatePartsListed(count: number) {
    partsListedGauge.set(count);
  }
}
