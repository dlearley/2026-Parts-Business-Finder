# API Versioning Strategy

## Version Format
`v{MAJOR}.{MINOR}.{PATCH}`
- Example: v1.0.0, v1.1.0, v1.2.3

## URL Versioning
```
GET /api/v1/search
GET /api/v2/search
```

## Semantic Versioning
- **MAJOR**: Breaking changes (authentication change, endpoint removal)
- **MINOR**: New features (new endpoint, new parameter)
- **PATCH**: Bug fixes (response format fix, behavior fix)

## Version Lifecycle
```
v1 (Current) → v1.1 (Minor features) → v2 (Major redesign)
                                        ↓
                                    v1 deprecated
                                    v1 sunset (6 months later)
```

## Backwards Compatibility Policy
- Maintain current version indefinitely
- Support previous major version for 6 months
- Support 2 latest minor versions
- Communicate deprecation 6 months ahead

## Breaking vs Non-breaking Changes

### Non-breaking (Safe)
- Adding optional fields to a response
- Adding optional query parameters
- Adding new endpoints

### Breaking (Requires new MAJOR version)
- Removing fields from a response
- Changing field types
- Renaming fields
- Adding mandatory parameters
- Removing endpoints
- Changing authentication mechanisms
