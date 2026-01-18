---
title: API Service Troubleshooting Guide
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# API Service Troubleshooting Guide

## Common Error Codes & Causes
- **401 Unauthorized**: Missing or expired JWT; check auth middleware logs.
- **403 Forbidden**: Insufficient permissions; check user roles.
- **422 Unprocessable Entity**: Validation failure; check request body vs schema.
- **500 Internal Server Error**: Bug in code; check stack trace in logs.
- **502/504 Bad Gateway/Timeout**: Downstream service down or slow.

## Log Analysis Procedures
1. **Filter by Trace ID**: Use the `X-Trace-Id` header to follow a single request across services.
2. **Contextual Logs**: Ensure logs include `userId`, `method`, and `path`.

## Dependency Health Checks
Use the internal health dashboard:
- `/health/ready`: Readiness check.
- `/health/live`: Liveness check.
- `/health/dependencies`: Detailed status of DB, Redis, and External APIs.

## Performance Profiling Steps
1. **Local Reproduction**: Run the service with `--inspect` (Node.js).
2. **Cloud Profiler**: Use Google Cloud Profiler or Datadog Continuous Profiler.
3. **CPU Profile**: `node --cpu-prof app.js`.

## Memory & CPU Debugging
- Check for high GC (Garbage Collection) frequency.
- Monitor event loop lag: `blocked-at` or `event-loop-stats`.
