import { RequirementItem, TraceabilityLinkItem } from './api/client';
import { TraceabilityMatrixRow } from './traceability-matrix';
import { resolveArtifactDisplay } from './traceability-relationships';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell with RFC-4180 quoting and spreadsheet formula injection protection.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  let str = String(value);

  // Neutralize formula injection (DDE / CSV injection) in Excel / Sheets / Calc
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }

  const needsQuotes = /[",\n\r]/.test(str) || str.startsWith(' ') || str.endsWith(' ');
  if (needsQuotes) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function sanitizeExportFilenamePart(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'project';
}

export function buildExportFilename(
  projectId: string,
  kind: 'relationships' | 'matrix',
  scopeLabel: string
): string {
  const datePart = new Date().toISOString().slice(0, 10);
  return `reqtrace-${sanitizeExportFilenamePart(projectId)}-${kind}-${sanitizeExportFilenamePart(scopeLabel)}-${datePart}.csv`;
}

export function buildRelationshipsCsv(
  links: TraceabilityLinkItem[],
  requirementsMap: Map<string, RequirementItem>,
  scopeLabel: string
): string {
  const headers = [
    'Export Scope',
    'Link ID',
    'Source Type',
    'Source ID',
    'Source Label',
    'Relationship Type',
    'Target Type',
    'Target ID',
    'Target Label',
    'Status',
    'Description',
    'Created By',
    'Created At',
    'Updated At',
  ];

  const rows = links.map((link) => {
    const src = resolveArtifactDisplay(link.sourceArtifactType, link.sourceArtifactId, requirementsMap);
    const tgt = resolveArtifactDisplay(link.targetArtifactType, link.targetArtifactId, requirementsMap);
    return [
      scopeLabel,
      link.id,
      link.sourceArtifactType,
      link.sourceArtifactId,
      src.secondaryLabel ? `${src.primaryLabel} (${src.secondaryLabel})` : src.primaryLabel,
      link.linkType,
      link.targetArtifactType,
      link.targetArtifactId,
      tgt.secondaryLabel ? `${tgt.primaryLabel} (${tgt.secondaryLabel})` : tgt.primaryLabel,
      link.status,
      link.description || '',
      link.createdBy,
      link.createdAt,
      link.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function buildMatrixCsv(
  matrixRows: TraceabilityMatrixRow[],
  requirementsMap: Map<string, RequirementItem>,
  scopeLabel: string
): string {
  const headers = [
    'Export Scope',
    'Requirement Key',
    'Requirement Title',
    'Requirement Status',
    'Depends On',
    'Blocks',
    'Verified By (Recorded Refs)',
    'Implemented By (Recorded Refs)',
    'Related Artifacts',
    'Active Link Count',
  ];

  const formatCellLinks = (links: TraceabilityLinkItem[], reqId: string): string =>
    links
      .map((l) => {
        const isSource = l.sourceArtifactType === 'REQUIREMENT' && l.sourceArtifactId === reqId;
        const peerType = isSource ? l.targetArtifactType : l.sourceArtifactType;
        const peerId = isSource ? l.targetArtifactId : l.sourceArtifactId;
        const resolved = resolveArtifactDisplay(peerType, peerId, requirementsMap);
        return `${resolved.primaryLabel} [${l.status}]`;
      })
      .join('; ');

  const rows = matrixRows.map((row) =>
    [
      scopeLabel,
      row.requirement.requirementKey,
      row.requirement.title,
      row.requirement.status,
      formatCellLinks(row.dependsOnLinks, row.requirement.id),
      formatCellLinks(row.blockingLinks, row.requirement.id),
      formatCellLinks(row.verificationLinks, row.requirement.id),
      formatCellLinks(row.implementationLinks, row.requirement.id),
      formatCellLinks(row.relatedLinks, row.requirement.id),
      row.activeLinkCount,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.setAttribute('download', filename);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
