---
title: Database Connection Issues Playbook
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Database Connection Issues Playbook

## Detection
- **Alert**: `DBConnectionFailed` or `TooManyConnections`.

## Investigation
1. **DB Status**: Check if the database process is running.
2. **Connectivity**: Test from a pod: `nc -zv db-host 5432`.
3. **Connection Count**: Check active connections (see [Database Runbook](../runbooks/database-performance.md)).

## Actions
1. **Clear Idle Connections**: Kill long-running idle backends.
2. **Increase Max Connections**: Update DB configuration if hardware allows.
3. **Scale RDS/Instance**: Vertical scaling of the database instance.
4. **Check VPC/Security Groups**: Ensure network rules haven't been changed.
