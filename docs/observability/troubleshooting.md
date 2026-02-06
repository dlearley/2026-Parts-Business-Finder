# Observability Troubleshooting Guide

## Traces are not appearing in Jaeger

1.  Check if `OTEL_SDK_ENABLED=true` is set.
2.  Verify `JAEGER_ENDPOINT` is correct and reachable.
3.  Check the API logs for "OpenTelemetry SDK started".
4.  Ensure the Jaeger container is running (`docker ps`).

## Prometheus is not scraping metrics

1.  Verify `/metrics` endpoint is returning data: `curl http://localhost:3000/metrics`.
2.  Check `ops/prometheus.yml` targets. If running in Docker, ensure the hostname is correct.
3.  Check Prometheus Status -> Targets in the Prometheus UI.

## High Latency Reported

1.  Check the API logs for "Slow database query detected".
2.  Look at the "DB Performance" dashboard in Grafana.
3.  Use Jaeger to find specific slow spans in a request.

## Logs are missing fields

1.  Check if the object was passed correctly to the logger.
2.  Verify if the fields were unintentionally redacted by `redactSensitiveData`.
