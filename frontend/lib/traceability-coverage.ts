import {
  RequirementItem,
  TRACEABILITY_LINK_TYPES,
  TraceabilityLinkItem,
  TraceabilityLinkType,
} from './api/client';

export interface RelationshipTypeDistributionItem {
  linkType: TraceabilityLinkType;
  activeCount: number;
  inactiveCount: number;
  percentageOfActive: number;
}

export interface ProjectTraceabilityCoverageMetrics {
  totalRequirements: number;
  eligibleRequirements: number;
  deprecatedRequirementsExcluded: number;
  totalActiveLinks: number;
  totalInactiveLinks: number;
  requirementsWithActiveLinks: number;
  requirementsWithoutActiveLinks: number;
  dependencyLinkCount: number;
  blockingLinkCount: number;
  verificationReferenceCount: number;
  implementationReferenceCount: number;
  relatedLinkCount: number;
  coveragePercentage: number;
  distribution: RelationshipTypeDistributionItem[];
}

/**
 * Computes project-wide traceability coverage metrics.
 * Coverage formula:
 *   (Eligible requirements with >= 1 ACTIVE link / Total eligible requirements) * 100
 * Eligible requirements exclude DEPRECATED requirements.
 * Duplicate links to/from the same requirement are counted once per requirement.
 */
export function computeProjectTraceabilityCoverage(
  requirements: RequirementItem[],
  links: TraceabilityLinkItem[]
): ProjectTraceabilityCoverageMetrics {
  const totalRequirements = requirements.length;
  const eligible = requirements.filter((r) => r.status !== 'DEPRECATED');
  const deprecatedRequirementsExcluded = totalRequirements - eligible.length;
  const eligibleIds = new Set(eligible.map((r) => r.id));

  const activeLinks = links.filter((l) => l.status === 'ACTIVE');
  const inactiveLinks = links.filter((l) => l.status === 'INACTIVE');

  const coveredEligibleIds = new Set<string>();
  for (const link of activeLinks) {
    if (link.sourceArtifactType === 'REQUIREMENT' && eligibleIds.has(link.sourceArtifactId)) {
      coveredEligibleIds.add(link.sourceArtifactId);
    }
    if (link.targetArtifactType === 'REQUIREMENT' && eligibleIds.has(link.targetArtifactId)) {
      coveredEligibleIds.add(link.targetArtifactId);
    }
  }

  const requirementsWithActiveLinks = coveredEligibleIds.size;
  const requirementsWithoutActiveLinks = Math.max(0, eligible.length - requirementsWithActiveLinks);

  const coveragePercentage =
    eligible.length === 0
      ? 0
      : Math.round((requirementsWithActiveLinks / eligible.length) * 1000) / 10;

  const activeByType: Record<TraceabilityLinkType, number> = {
    DEPENDS_ON: 0,
    BLOCKS: 0,
    VERIFIED_BY: 0,
    IMPLEMENTED_BY: 0,
    RELATED_TO: 0,
  };
  const inactiveByType: Record<TraceabilityLinkType, number> = {
    DEPENDS_ON: 0,
    BLOCKS: 0,
    VERIFIED_BY: 0,
    IMPLEMENTED_BY: 0,
    RELATED_TO: 0,
  };

  for (const link of activeLinks) {
    activeByType[link.linkType] = (activeByType[link.linkType] || 0) + 1;
  }
  for (const link of inactiveLinks) {
    inactiveByType[link.linkType] = (inactiveByType[link.linkType] || 0) + 1;
  }

  const distribution: RelationshipTypeDistributionItem[] = TRACEABILITY_LINK_TYPES.map((linkType) => ({
    linkType,
    activeCount: activeByType[linkType],
    inactiveCount: inactiveByType[linkType],
    percentageOfActive:
      activeLinks.length === 0
        ? 0
        : Math.round((activeByType[linkType] / activeLinks.length) * 1000) / 10,
  }));

  return {
    totalRequirements,
    eligibleRequirements: eligible.length,
    deprecatedRequirementsExcluded,
    totalActiveLinks: activeLinks.length,
    totalInactiveLinks: inactiveLinks.length,
    requirementsWithActiveLinks,
    requirementsWithoutActiveLinks,
    dependencyLinkCount: activeByType.DEPENDS_ON,
    blockingLinkCount: activeByType.BLOCKS,
    verificationReferenceCount: activeByType.VERIFIED_BY,
    implementationReferenceCount: activeByType.IMPLEMENTED_BY,
    relatedLinkCount: activeByType.RELATED_TO,
    coveragePercentage,
    distribution,
  };
}
