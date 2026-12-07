export const TRACEABILITY_TABS = [
  { id: 'overview', label: 'Overview', description: 'Coverage metrics and relationship summary' },
  { id: 'relationships', label: 'Relationships', description: 'Manage, filter, and audit traceability links' },
  { id: 'matrix', label: 'Matrix', description: 'Requirement-to-artifact traceability matrix' },
  { id: 'graph', label: 'Graph', description: 'Interactive dependency and artifact graph' },
] as const;

export type TraceabilityTabId = (typeof TRACEABILITY_TABS)[number]['id'];

export function parseTraceabilityTab(value?: string | null): TraceabilityTabId {
  if (!value) return 'overview';
  const normalized = value.trim().toLowerCase();
  const match = TRACEABILITY_TABS.find((t) => t.id === normalized);
  return match ? match.id : 'overview';
}

export function getNextTabOnKeyDown(
  currentTab: TraceabilityTabId,
  key: string
): TraceabilityTabId | null {
  const idx = TRACEABILITY_TABS.findIndex((t) => t.id === currentTab);
  if (idx === -1) return null;

  switch (key) {
    case 'ArrowRight':
      return TRACEABILITY_TABS[(idx + 1) % TRACEABILITY_TABS.length].id;
    case 'ArrowLeft':
      return TRACEABILITY_TABS[(idx - 1 + TRACEABILITY_TABS.length) % TRACEABILITY_TABS.length].id;
    case 'Home':
      return TRACEABILITY_TABS[0].id;
    case 'End':
      return TRACEABILITY_TABS[TRACEABILITY_TABS.length - 1].id;
    default:
      return null;
  }
}

export function isStaleRequest(requestSeq: number, activeSeq: number): boolean {
  return requestSeq !== activeSeq;
}
