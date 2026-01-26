# Phase 2: Data Preparation & Migration

## Transformation Specifications

### User Mapping
| Source Field (Legacy) | Target Field (New) | Transformation |
|-----------------------|--------------------|----------------|
| `user_id` | `id` | UUID generation if integer |
| `first_name` + `last_name` | `full_name` | Concatenation |
| `email_addr` | `email` | Lowercase, trim |
| `status_id` | `status` | Mapping: 1 -> ACTIVE, 2 -> INACTIVE |

### Product Mapping
| Source Field (Legacy) | Target Field (New) | Transformation |
|-----------------------|--------------------|----------------|
| `sku_code` | `sku` | Uppercase |
| `price_cents` | `price` | Convert to decimal |

## Master Data Management (MDM) Setup

### MDM Domains
1. **Customer Master:** Centralized user profile across all systems.
2. **Product Master:** Single source of truth for product catalog and pricing.
3. **Location Master:** Standardized shipping and warehouse locations.

### Consolidation Strategy
- **Conflict Resolution:** Newest update wins, except for verified financial data.
- **De-duplication:** Match by Email (Customer) or SKU (Product).

## Reference Data
- **Country Codes:** ISO 3166-1 alpha-2.
- **Currency Codes:** ISO 4217.
- **Order Statuses:** PENDING, PROCESSING, SHIPPED, DELIVERED, CANCELLED.

## Staging Process
1. Extract from Legacy (CSV/SQL dump).
2. Load into Staging DB (clean environment).
3. Apply transformation scripts.
4. Run validation checks.
5. Generate reconciliation report.
