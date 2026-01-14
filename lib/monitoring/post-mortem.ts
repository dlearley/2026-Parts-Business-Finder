import type { Incident } from './incidents';

export function generatePostMortemMarkdown(incident: Incident) {
  return `# Post-mortem: ${incident.title}

- Incident ID: ${incident.id}
- Severity: ${incident.severity}
- Status: ${incident.status}
- Created: ${incident.createdAt}
- Resolved: ${incident.resolvedAt ?? 'N/A'}

## Summary

(What happened? What was the user impact?)

## Impact

${incident.impact ?? '(Describe impact)'}

## Timeline

${incident.timeline.map((t) => `- ${t.timestamp}: ${t.message}`).join('\n')}

## Root Cause

(Primary and contributing causes.)

## Detection

(How did we detect it? Which alert?)

## Resolution

(What fixed it? Links to PRs/deploys.)

## Preventive Actions

- [ ] Action item 1 (owner, due date)
- [ ] Action item 2 (owner, due date)

## Lessons Learned

(What went well? What can improve?)
`;
}
