# Webhook System Architecture

## Overview

The Parts Business Finder webhook system provides a robust, scalable event delivery infrastructure that enables real-time notifications to external systems. Built on Apache Kafka for event streaming with Confluent Schema Registry for event validation.

## Core Components

### Event Bus Architecture

The event bus uses Apache Kafka deployed on Kubernetes for high availability and horizontal scaling.

### Kafka Deployment

```yaml
# Kafka deployment for event streaming
apiVersion: apps/v1
kind: Deployment
metadata:
  name: kafka
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels:
      app: kafka
  template:
    spec:
      containers:
      - name: kafka
        image: confluentinc/cp-kafka:7.5.0
        ports:
        - containerPort: 9092
        env:
        - name: KAFKA_BROKER_ID
          value: "1"
        - name: KAFKA_ZOOKEEPER_CONNECT
          value: zookeeper:2181
        - name: KAFKA_ADVERTISED_LISTENERS
          value: PLAINTEXT://kafka:29092,PLAINTEXT_HOST://localhost:9092
        - name: KAFKA_LISTENER_SECURITY_PROTOCOL_MAP
          value: PLAINTEXT:PLAINTEXT,PLAINTEXT_HOST:PLAINTEXT
        - name: KAFKA_INTER_BROKER_LISTENER_NAME
          value: PLAINTEXT
        - name: KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR
          value: "3"
        volumeMounts:
        - name: kafka-data
          mountPath: /var/lib/kafka/data
      volumes:
      - name: kafka-data
        persistentVolumeClaim:
          claimName: kafka-pvc
```

### Zookeeper Configuration

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: zookeeper
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels:
      app: zookeeper
  template:
    spec:
      containers:
      - name: zookeeper
        image: confluentinc/cp-zookeeper:7.5.0
        ports:
        - containerPort: 2181
        env:
        - name: ZOOKEEPER_CLIENT_PORT
          value: "2181"
        - name: ZOOKEEPER_TICK_TIME
          value: "2000"
        - name: ZOOKEEPER_INIT_LIMIT
          value: "5"
        - name: ZOOKEEPER_SYNC_LIMIT
          value: "2"
        volumeMounts:
        - name: zookeeper-data
          mountPath: /var/lib/zookeeper/data
        - name: zookeeper-logs
          mountPath: /var/lib/zookeeper/log
      volumes:
      - name: zookeeper-data
        persistentVolumeClaim:
          claimName: zookeeper-data-pvc
      - name: zookeeper-logs
        persistentVolumeClaim:
          claimName: zookeeper-logs-pvc
```

### Kafka Topics

| Topic Name | Partitions | Replication | Retention |
|------------|-----------|-------------|-----------|
| webhooks.part.created | 12 | 3 | 7 days |
| webhooks.part.updated | 12 | 3 | 7 days |
| webhooks.part.deleted | 6 | 3 | 7 days |
| webhooks.order.created | 12 | 3 | 30 days |
| webhooks.order.status_changed | 12 | 3 | 30 days |
| webhooks.inventory.low_stock | 6 | 3 | 3 days |
| webhooks.inventory.restocked | 6 | 3 | 7 days |
| webhooks.part.price_changed | 6 | 3 | 30 days |
| webhooks.dlq | 6 | 3 | 30 days |

### Event Schema Registry

The Confluent Schema Registry provides centralized schema management and validation.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: schema-registry
  namespace: platform
spec:
  replicas: 2
  selector:
    matchLabels:
      app: schema-registry
  template:
    spec:
      containers:
      - name: schema-registry
        image: confluentinc/cp-schema-registry:7.5.0
        ports:
        - containerPort: 8081
        env:
        - name: SCHEMA_REGISTRY_HOST_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS
          value: PLAINTEXT://kafka:29092
        - name: SCHEMA_REGISTRY_LISTENERS
          value: http://0.0.0.0:8081
```

### Event Schemas

#### Part Created Event Schema

```json
{
  "type": "record",
  "name": "PartCreatedEvent",
  "namespace": "com.partsfinder.events",
  "doc": "Event emitted when a new part is created",
  "fields": [
    {
      "name": "eventId",
      "type": "string",
      "doc": "Unique identifier for this event"
    },
    {
      "name": "eventType",
      "type": "string",
      "default": "part.created"
    },
    {
      "name": "timestamp",
      "type": "long",
      "logicalType": "timestamp-millis"
    },
    {
      "name": "partId",
      "type": "string"
    },
    {
      "name": "sku",
      "type": "string"
    },
    {
      "name": "name",
      "type": "string"
    },
    {
      "name": "organizationId",
      "type": "string"
    },
    {
      "name": "categoryId",
      "type": ["null", "string"],
      "default": null
    },
    {
      "name": "supplierId",
      "type": ["null", "string"],
      "default": null
    },
    {
      "name": "createdBy",
      "type": "string"
    }
  ]
}
```

#### Part Updated Event Schema

```json
{
  "type": "record",
  "name": "PartUpdatedEvent",
  "namespace": "com.partsfinder.events",
  "doc": "Event emitted when a part is modified",
  "fields": [
    {
      "name": "eventId",
      "type": "string"
    },
    {
      "name": "eventType",
      "type": "string",
      "default": "part.updated"
    },
    {
      "name": "timestamp",
      "type": "long",
      "logicalType": "timestamp-millis"
    },
    {
      "name": "partId",
      "type": "string"
    },
    {
      "name": "organizationId",
      "type": "string"
    },
    {
      "name": "changes",
      "type": {
        "type": "array",
        "items": {
          "type": "record",
          "name": "FieldChange",
          "fields": [
            { "name": "field", "type": "string" },
            { "name": "oldValue", "type": ["null", "string"] },
            { "name": "newValue", "type": ["null", "string"] }
          ]
        }
      }
    },
    {
      "name": "updatedBy",
      "type": "string"
    }
  ]
}
```

#### Order Created Event Schema

```json
{
  "type": "record",
  "name": "OrderCreatedEvent",
  "namespace": "com.partsfinder.events",
  "doc": "Event emitted when a new order is created",
  "fields": [
    {
      "name": "eventId",
      "type": "string"
    },
    {
      "name": "eventType",
      "type": "string",
      "default": "order.created"
    },
    {
      "name": "timestamp",
      "type": "long",
      "logicalType": "timestamp-millis"
    },
    {
      "name": "orderId",
      "type": "string"
    },
    {
      "name": "orderNumber",
      "type": "string"
    },
    {
      "name": "organizationId",
      "type": "string"
    },
    {
      "name": "customerId",
      "type": "string"
    },
    {
      "name": "totalAmount",
      "type": "double"
    },
    {
      "name": "currency",
      "type": "string",
      "default": "USD"
    },
    {
      "name": "status",
      "type": "string",
      "default": "PENDING"
    },
    {
      "name": "itemCount",
      "type": "int"
    },
    {
      "name": "createdBy",
      "type": ["null", "string"],
      "default": null
    }
  ]
}
```

#### Inventory Low Stock Event Schema

```json
{
  "type": "record",
  "name": "InventoryLowStockEvent",
  "namespace": "com.partsfinder.events",
  "doc": "Event emitted when inventory falls below reorder point",
  "fields": [
    {
      "name": "eventId",
      "type": "string"
    },
    {
      "name": "eventType",
      "type": "string",
      "default": "inventory.low_stock"
    },
    {
      "name": "timestamp",
      "type": "long",
      "logicalType": "timestamp-millis"
    },
    {
      "name": "partId",
      "type": "string"
    },
    {
      "name": "sku",
      "type": "string"
    },
    {
      "name": "organizationId",
      "type": "string"
    },
    {
      "name": "currentStock",
      "type": "int"
    },
    {
      "name": "reorderPoint",
      "type": "int"
    },
    {
      "name": "reorderQuantity",
      "type": ["null", "int"],
      "default": null
    },
    {
      "name": "location",
      "type": ["null", "string"],
      "default": null
    }
  ]
}
```

## System Architecture Diagram

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Application   │     │   Application   │     │   Application   │
│     Services    │     │     Services    │     │     Services    │
└────────┬────────┘     └────────┬────────┘     └────────┬────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │     Event Producer        │
                    │    (WebhookEventProducer) │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │      Apache Kafka         │
                    │    ┌───────────────┐      │
                    │    │  webhooks.*   │      │
                    │    │    Topics     │      │
                    │    └───────────────┘      │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │   Schema Registry         │
                    │   (Confluent)             │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │    Webhook Delivery       │
                    │    Consumer Group         │
                    └─────────────┬─────────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              │                   │                   │
    ┌─────────▼─────────┐ ┌───────▼────────┐ ┌────────▼────────┐
    │   External App    │ │  External App  │ │  External App   │
    │   (Customer 1)    │ │  (Customer 2)  │ │  (Customer N)   │
    └───────────────────┘ └────────────────┘ └─────────────────┘
```

## Security Considerations

1. **Network Security**: All Kafka traffic within the cluster uses PLAINTEXT for performance, with TLS termination at the ingress.

2. **Event Validation**: All events are validated against registered schemas in the Schema Registry.

3. **Access Control**: Kafka ACLs restrict topic access to authorized services only.

4. **Encryption at Rest**: Persistent volumes use encrypted storage classes.

## Monitoring

| Metric | Alert Threshold | Description |
|--------|----------------|-------------|
| Kafka Consumer Lag | > 1000 messages | Backlog of undelivered events |
| Schema Registry Errors | > 5% failure rate | Event validation failures |
| Topic Disk Usage | > 85% capacity | Storage nearing limit |
| Broker Offline | Any broker down | Cluster health |

## Scaling Considerations

- **Horizontal Scaling**: Add Kafka brokers to increase throughput
- **Partition Strategy**: Use organization_id as partition key for ordered delivery
- **Retention Tuning**: Adjust retention based on event criticality
- **Consumer Scaling**: Scale webhook delivery workers independently
