import {
  RequirementItem,
  TraceabilityArtifactType,
  TraceabilityLinkItem,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from './api/client';
import { isExternalArtifactType } from './traceability-utils';

export interface RelationshipFilterState {
  searchQuery?: string;
  linkType?: TraceabilityLinkType | 'ALL';
  status?: TraceabilityLinkStatus | 'ALL';
}

export interface ResolvedArtifactDisplay {
  primaryLabel: string;
  secondaryLabel: string | null;
  isExternal: boolean;
  isResolved: boolean;
  requirement?: RequirementItem;
}

export function buildRequirementsLookup(
  requirements: RequirementItem[]
): Map<string, RequirementItem> {
  const map = new Map<string, RequirementItem>();
  for (const req of requirements) {
    map.set(req.id, req);
  }
  return map;
}

export function resolveArtifactDisplay(
  artifactType: TraceabilityArtifactType,
  artifactId: string,
  requirementsMap: Map<string, RequirementItem>
): ResolvedArtifactDisplay {
  if (artifactType === 'REQUIREMENT') {
    const req = requirementsMap.get(artifactId);
    if (req) {
      return {
        primaryLabel: req.requirementKey || req.id,
        secondaryLabel: req.title,
        isExternal: false,
        isResolved: true,
        requirement: req,
      };
    }
    return {
      primaryLabel: artifactId,
      secondaryLabel: 'Requirement reference',
      isExternal: false,
      isResolved: false,
    };
  }

  return {
    primaryLabel: artifactId,
    secondaryLabel: 'Unverified external reference',
    isExternal: isExternalArtifactType(artifactType),
    isResolved: false,
  };
}

export function filterTraceabilityLinks(
  links: TraceabilityLinkItem[],
  requirementsMap: Map<string, RequirementItem>,
  filters: RelationshipFilterState
): TraceabilityLinkItem[] {
  const { searchQuery = '', linkType = 'ALL', status = 'ALL' } = filters;
  const q = searchQuery.trim().toLowerCase();

  return links.filter((link) => {
    if (linkType !== 'ALL' && link.linkType !== linkType) {
      return false;
    }
    if (status !== 'ALL' && link.status !== status) {
      return false;
    }
    if (!q) {
      return true;
    }

    const src = resolveArtifactDisplay(link.sourceArtifactType, link.sourceArtifactId, requirementsMap);
    const tgt = resolveArtifactDisplay(link.targetArtifactType, link.targetArtifactId, requirementsMap);

    const haystacks = [
      link.id,
      link.sourceArtifactId,
      src.primaryLabel,
      src.secondaryLabel || '',
      link.targetArtifactId,
      tgt.primaryLabel,
      tgt.secondaryLabel || '',
      link.linkType,
      link.description || '',
    ];

    return haystacks.some((h) => h.toLowerCase().includes(q));
  });
}

export function paginateTraceabilityLinks<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; total: number; page: number; totalPages: number } {
  const safeSize = Math.max(1, pageSize);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    total,
    page: safePage,
    totalPages,
  };
}
