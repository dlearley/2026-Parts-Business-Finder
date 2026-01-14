export type ProdMonitoringConfig = {
  serviceName: string;
  environment: string;
  version: string;
  enabled: boolean;
  sentryDsn?: string;
  datadogApiKey?: string;
};

export function getProdMonitoringConfig(): ProdMonitoringConfig {
  return {
    serviceName: process.env.SERVICE_NAME ?? "parts-finder",
    environment: process.env.NODE_ENV ?? "production",
    version: process.env.APP_VERSION ?? "unknown",
    enabled: (process.env.MONITORING_ENABLED ?? "true") === "true",
    sentryDsn: process.env.SENTRY_DSN,
    datadogApiKey: process.env.DATADOG_API_KEY,
  };
}

export function initProdMonitoring(): ProdMonitoringConfig {
  const config = getProdMonitoringConfig();

  if (!config.enabled) {
    return config;
  }

  return config;
}
