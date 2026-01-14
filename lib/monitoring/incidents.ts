import { logger } from '@/lib/logger/logger.service';

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'open' | 'investigating' | 'resolved';

export type Incident = {
  id: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  description?: string;
  createdAt: string;
  resolvedAt?: string;
  impact?: string;
  assignee?: string;
  timeline: Array<{ timestamp: string; message: string }>;
  relatedRequestIds?: string[];
};

const incidents = new Map<string, Incident>();

export function createIncident(input: {
  severity: IncidentSeverity;
  title: string;
  description?: string;
  impact?: string;
  assignee?: string;
  relatedRequestIds?: string[];
}): Incident {
  const id = `inc-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const incident: Incident = {
    id,
    severity: input.severity,
    status: 'open',
    title: input.title,
    description: input.description,
    createdAt: new Date().toISOString(),
    impact: input.impact,
    assignee: input.assignee,
    relatedRequestIds: input.relatedRequestIds,
    timeline: [{ timestamp: new Date().toISOString(), message: 'Incident created' }]
  };

  incidents.set(id, incident);
  logger.error('Incident created', undefined, { incidentId: id, severity: incident.severity, title: incident.title });

  return incident;
}

export function updateIncident(id: string, patch: Partial<Omit<Incident, 'id' | 'createdAt' | 'timeline'>> & { note?: string }) {
  const existing = incidents.get(id);
  if (!existing) return null;

  const updated: Incident = {
    ...existing,
    ...patch,
    timeline: patch.note
      ? [...existing.timeline, { timestamp: new Date().toISOString(), message: patch.note }]
      : existing.timeline
  };

  if (patch.status === 'resolved' && !updated.resolvedAt) updated.resolvedAt = new Date().toISOString();

  incidents.set(id, updated);
  logger.warn('Incident updated', { incidentId: id, patch });

  return updated;
}

export function listIncidents(): Incident[] {
  return Array.from(incidents.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getIncident(id: string): Incident | null {
  return incidents.get(id) ?? null;
}
