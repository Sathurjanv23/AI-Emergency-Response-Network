import {
  RequirementItem,
  TraceabilityArtifactType,
  TraceabilityLinkItem,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from './api/client';

export interface TraceabilityMatrixRow {
  requirement: RequirementItem;
  outgoingLinks: TraceabilityLinkItem[];
  incomingLinks: TraceabilityLinkItem[];
  dependsOnLinks: TraceabilityLinkItem[];
  blockingLinks: TraceabilityLinkItem[];
  verificationLinks: TraceabilityLinkItem[];
  implementationLinks: TraceabilityLinkItem[];
  relatedLinks: TraceabilityLinkItem[];
  activeLinkCount: number;
  inactiveLinkCount: number;
  totalLinkCount: number;
  hasActiveLinks: boolean;
}

export interface MatrixFilterOptions {
  searchQuery?: string;
  linkType?: TraceabilityLinkType | 'ALL' | 'UNLINKED';
  artifactType?: TraceabilityArtifactType | 'ALL';
  linkStatus?: TraceabilityLinkStatus | 'ALL';
  sortBy?: 'requirementKey' | 'title' | 'status' | 'activeLinkCount';
  sortOrder?: 'asc' | 'desc';
}

export interface MatrixCoverageSummary {
  totalRequirements: number;
  withActiveLinks: number;
  withoutActiveLinks: number;
  withDependencyLinks: number;
  withVerificationRefs: number;
  withImplementationRefs: number;
}

export function buildTraceabilityMatrixRows(
  requirements: RequirementItem[],
  links: TraceabilityLinkItem[],
  linkStatusFilter: TraceabilityLinkStatus | 'ALL' = 'ALL'
): TraceabilityMatrixRow[] {
  const scopedLinks =
    linkStatusFilter === 'ALL' ? links : links.filter((l) => l.status === linkStatusFilter);

  return requirements.map((req) => {
    const outgoingLinks = scopedLinks.filter(
      (l) => l.sourceArtifactType === 'REQUIREMENT' && l.sourceArtifactId === req.id
    );
    const incomingLinks = scopedLinks.filter(
      (l) => l.targetArtifactType === 'REQUIREMENT' && l.targetArtifactId === req.id
    );

    const combinedMap = new Map<string, TraceabilityLinkItem>();
    for (const l of outgoingLinks) combinedMap.set(l.id, l);
    for (const l of incomingLinks) combinedMap.set(l.id, l);
    const allReqLinks = Array.from(combinedMap.values());

    const dependsOnLinks = allReqLinks.filter((l) => l.linkType === 'DEPENDS_ON');
    const blockingLinks = allReqLinks.filter((l) => l.linkType === 'BLOCKS');
    const verificationLinks = allReqLinks.filter((l) => l.linkType === 'VERIFIED_BY');
    const implementationLinks = allReqLinks.filter((l) => l.linkType === 'IMPLEMENTED_BY');
    const relatedLinks = allReqLinks.filter((l) => l.linkType === 'RELATED_TO');

    const activeLinkCount = allReqLinks.filter((l) => l.status === 'ACTIVE').length;
    const inactiveLinkCount = allReqLinks.filter((l) => l.status === 'INACTIVE').length;

    return {
      requirement: req,
      outgoingLinks,
      incomingLinks,
      dependsOnLinks,
      blockingLinks,
      verificationLinks,
      implementationLinks,
      relatedLinks,
      activeLinkCount,
      inactiveLinkCount,
      totalLinkCount: allReqLinks.length,
      hasActiveLinks: activeLinkCount > 0,
    };
  });
}

export function filterAndSortMatrixRows(
  rows: TraceabilityMatrixRow[],
  options: MatrixFilterOptions
): TraceabilityMatrixRow[] {
  const {
    searchQuery = '',
    linkType = 'ALL',
    artifactType = 'ALL',
    sortBy = 'requirementKey',
    sortOrder = 'asc',
  } = options;

  const q = searchQuery.trim().toLowerCase();

  const filtered = rows.filter((row) => {
    if (q) {
      const matchReq =
        row.requirement.requirementKey.toLowerCase().includes(q) ||
        row.requirement.title.toLowerCase().includes(q) ||
        row.requirement.description.toLowerCase().includes(q);
      if (!matchReq) return false;
    }

    const allLinks = [...row.outgoingLinks, ...row.incomingLinks];

    if (linkType === 'UNLINKED') {
      if (row.activeLinkCount > 0) return false;
    } else if (linkType !== 'ALL') {
      if (!allLinks.some((l) => l.linkType === linkType)) return false;
    }

    if (artifactType !== 'ALL') {
      const hasArtifact = allLinks.some(
        (l) => l.sourceArtifactType === artifactType || l.targetArtifactType === artifactType
      );
      if (!hasArtifact) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case 'title':
        cmp = a.requirement.title.localeCompare(b.requirement.title);
        break;
      case 'status':
        cmp = a.requirement.status.localeCompare(b.requirement.status);
        break;
      case 'activeLinkCount':
        cmp = a.activeLinkCount - b.activeLinkCount;
        break;
      case 'requirementKey':
      default:
        cmp = a.requirement.requirementKey.localeCompare(b.requirement.requirementKey);
        break;
    }
    return sortOrder === 'desc' ? -cmp : cmp;
  });

  return sorted;
}

export function computeMatrixCoverageSummary(
  requirements: RequirementItem[],
  links: TraceabilityLinkItem[]
): MatrixCoverageSummary {
  const activeRows = buildTraceabilityMatrixRows(requirements, links, 'ACTIVE');
  return {
    totalRequirements: activeRows.length,
    withActiveLinks: activeRows.filter((r) => r.activeLinkCount > 0).length,
    withoutActiveLinks: activeRows.filter((r) => r.activeLinkCount === 0).length,
    withDependencyLinks: activeRows.filter(
      (r) => r.dependsOnLinks.length > 0 || r.blockingLinks.length > 0
    ).length,
    withVerificationRefs: activeRows.filter((r) => r.verificationLinks.length > 0).length,
    withImplementationRefs: activeRows.filter((r) => r.implementationLinks.length > 0).length,
  };
}
