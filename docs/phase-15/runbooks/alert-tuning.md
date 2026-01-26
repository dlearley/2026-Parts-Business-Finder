# Alert Tuning & Optimization — Runbook

## Goals
- Maintain high signal-to-noise.
- Keep false positive rate <5%.
- Ensure critical alerts page reliably and are acknowledged within 5 minutes.

## Week-by-week approach
- **Week 1:** observe with initial thresholds; do not aggressively tune.
- **Week 2:** tune thresholds based on baseline data and alert review.
- **Week 3–4:** stabilize; only tune if clear noise or missed detections.

## Tuning workflow
1. Review alerts fired (count, duration, severity)
2. Classify each alert:
   - True positive (caught real issue)
   - Actionable but noisy
   - False positive
3. Update one of:
   - Thresholds
   - Alert duration (`for:`)
   - Query filters (exclude known benign errors)
   - Routing/dedup/grouping
4. Record decision in `../metrics/alert-tuning-decisions.md`

## Guidance
- Prefer **longer `for:` windows** over higher thresholds when noise is transient.
- Avoid paging for symptoms that are only actionable with other signals.
- Correlate alerts: page on *customer impact* signals (errors/latency), ticket non-impacting saturation as warning.

## Required documentation
- Updated threshold register: `../metrics/alert-thresholds.md`
- Tuning log: `../metrics/alert-tuning-decisions.md`
