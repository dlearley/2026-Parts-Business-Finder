# Documentation standards

## Structure
- Use the `docs/` tree as the canonical home.
- Prefer shorter pages with clear links.

## Required header
Every document should start with:
- Title
- Last updated
- Owner
- Audience

## Markdown style
- Use `##` for major sections
- Use fenced code blocks with language
- Use tables for parameter lists

## Metadata
Use this frontmatter block at the top of runbooks:
```md
---
owner: team-or-name
last_updated: YYYY-MM-DD
severity: sev-1|sev-2|sev-3|sev-4
---
```
