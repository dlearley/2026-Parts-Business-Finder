# Search Query Syntax Guide

This guide explains the search query syntax supported by the 2026 Parts Business Finder search service.

## Basic Search

### Simple Keyword Search
```
engine filter
```
Searches for documents containing "engine" and "filter".

### Exact Phrase Search
```
"engine oil filter"
```
Searches for the exact phrase "engine oil filter".

## Boolean Operators

### AND (default)
```
engine AND filter
engine filter
```
Both terms must be present.

### OR
```
engine OR motor
```
At least one term must be present.

### NOT
```
engine NOT diesel
```
Must contain "engine" but not "diesel".

### Complex Boolean
```
(engine OR motor) AND (filter OR pump) NOT diesel
```

## Wildcard Searches

### Single Character Wildcard (?)
```
filt?r
```
Matches "filter", "filters", etc.

### Multi-Character Wildcard (*)
```
engin*
```
Matches "engine", "engineering", etc.

### Combined
```
*filter* AND oil*
```

## Fuzzy Search

### Approximate Matching
```
engin~2
```
Matches terms within 2 edit distance.

### Auto Fuzziness
```
engin~
```
Automatically determines fuzziness based on term length.

### Phrase Fuzziness
```
"engine filter"~2
```
Matches phrases with up to 2 word differences.

## Range Queries

### Price Range
```
price:100..500
```
Matches items with price between $100 and $500.

### Greater Than/Less Than
```
price:>100
price:<500
```

### Combined
```
price:>=100 AND price:<=500
```

## Field-Specific Search

### Search Specific Fields
```
name:engine
description:oil filter
manufacturer:ACME
```

### Multiple Fields
```
name:engine OR description:motor
```

## Boosting

### Boost Specific Terms
```
engine^2 filter
```
"engine" is twice as important as "filter".

### Field Boosting
```
name:engine^3 description:engine
```
Matches in "name" are 3x more important.

### Negative Boost
```
engine diesel^0.5
```
"diesel" has half the importance of "engine".

## Grouping

### Parentheses
```
(engine OR motor) AND (filter OR pump)
```

### Nested Groups
```
((engine OR motor) AND filter) NOT (diesel OR gas)
```

## Special Characters

### Escaping
```
"ACME\^2\:3000"
```
Escape special characters with backslash.

### Reserved Characters
- `+ - = && || > < ! ( ) { } [ ] ^ " ~ * ? : \ /`

## Geographic Search

### Within Distance
```
location:40.7128,-74.0060+50mi
```

### Distance Units
- `mi` - miles
- `km` - kilometers
- `m` - meters

## Advanced Features

### Proximity Search
```
"engine filter"~10
```
Terms within 10 words of each other.

### Must Not Match
```
!diesel
-engine
NOT:diesel
```

### Minimum Should Match
```
"engine oil filter"~2
```
At least 2 of the 3 terms must match.

## API Query Parameters

### Search Endpoint
```
GET /api/v1/search?q=engine&category=parts&price_min=100&price_max=500&rating_min=4.5&sort=relevance&limit=20&offset=0
```

### Parameters
- `q` - Search query (required)
- `type` - Content type (all/parts/businesses/dealers/documents/articles)
- `category` - Filter by category
- `price_min`, `price_max` - Price range
- `rating_min` - Minimum rating
- `location` - Geographic coordinates (lat,lon,distance)
- `sort` - Sort field (relevance/date/price/rating)
- `limit` - Results per page (max 100)
- `offset` - Pagination offset

## Examples

### Find Engine Filters Under $100
```
"engine filter" price:<100
```

### Find High-Rated Businesses Near New York
```
business rating:>4.5 location:40.7128,-74.0060+50mi
```

### Find Parts by Manufacturer
```
name:part manufacturer:ACME
```

### Find Similar Parts
```
"oil filter"~2 AND engine
```

### Complex Query
```
(name:engine OR name:motor) AND (name:filter OR description:filter) price:50..500 rating:>4
```

## Best Practices

### Use Quotation Marks for Phrases
```
✓ "engine oil filter"
✗ engine oil filter
```

### Use Specific Fields for Precision
```
✓ name:engine
✗ engine
```

### Use Fuzzy Search for Typos
```
✓ engin~
✗ engin
```

### Use Range Queries for Numbers
```
✓ price:100..500
✗ price>100 AND price<500
```

### Limit Results for Performance
```
✓ limit:20
✗ limit:1000
```

## Performance Tips

### Optimize Queries
- Use specific field searches when possible
- Limit wildcard searches to end of terms (prefix)
- Avoid excessive use of OR operator
- Use filters instead of query terms for exact matches
- Use pagination to limit result sets

### Leverage Caching
- Common queries are cached automatically
- Use filters consistently for better cache hit rate
- Warm cache for popular searches

### Monitor Performance
- Check query times in API responses
- Use slow query logs to identify issues
- Monitor cache hit rates
- Track zero-result searches

## Troubleshooting

### No Results
- Check spelling and try fuzzy search
- Remove some terms or operators
- Try simpler query
- Check if filters are too restrictive

### Too Many Results
- Add more specific terms
- Use phrase search
- Add filters (category, price range, etc.)
- Use NOT operator to exclude irrelevant results

### Slow Performance
- Simplify query
- Add more specific terms
- Use filters instead of query terms
- Check if indexing is up to date
