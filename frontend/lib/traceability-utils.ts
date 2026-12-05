import {
  CreateTraceabilityLinkPayload,
  TRACEABILITY_ARTIFACT_TYPES,
  TRACEABILITY_LINK_TYPES,
  TraceabilityArtifactType,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from './api/traceability';

export const ARTIFACT_TYPE_LABELS: Record<TraceabilityArtifactType, string> = {
  REQUIREMENT: 'Requirement',
  TEST_CASE: 'Test Case',
  CODE_REFERENCE: 'Code Reference',
  GITHUB_COMMIT: 'GitHub Commit',
  GITHUB_PULL_REQUEST: 'GitHub PR',
};

export const LINK_TYPE_LABELS: Record<TraceabilityLinkType, string> = {
  DEPENDS_ON: 'Depends On',
  BLOCKS: 'Blocks',
  VERIFIED_BY: 'Verified By',
  IMPLEMENTED_BY: 'Implemented By',
  RELATED_TO: 'Related To',
};

export const LINK_STATUS_LABELS: Record<TraceabilityLinkStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

export function getArtifactTypeLabel(type: TraceabilityArtifactType): string {
  return ARTIFACT_TYPE_LABELS[type] ?? type;
}

export function getLinkTypeLabel(type: TraceabilityLinkType): string {
  return LINK_TYPE_LABELS[type] ?? type;
}

export function getLinkStatusLabel(status: TraceabilityLinkStatus): string {
  return LINK_STATUS_LABELS[status] ?? status;
}

export function isExternalArtifactType(type: TraceabilityArtifactType): boolean {
  return type !== 'REQUIREMENT';
}

export function isDirectionalCycleCheckedType(linkType: TraceabilityLinkType): boolean {
  return linkType === 'DEPENDS_ON' || linkType === 'BLOCKS';
}

/**
 * Mirrors backend TraceabilityLinkServiceImpl.validateArtifactCombination rules.
 */
export function isValidArtifactCombination(
  linkType: TraceabilityLinkType,
  sourceType: TraceabilityArtifactType,
  targetType: TraceabilityArtifactType
): { valid: boolean; reason?: string } {
  switch (linkType) {
    case 'DEPENDS_ON':
    case 'BLOCKS':
      if (sourceType !== 'REQUIREMENT' || targetType !== 'REQUIREMENT') {
        return {
          valid: false,
          reason: `Relationship type ${linkType} only supports REQUIREMENT to REQUIREMENT links.`,
        };
      }
      return { valid: true };

    case 'VERIFIED_BY':
      if (sourceType !== 'REQUIREMENT' || targetType !== 'TEST_CASE') {
        return {
          valid: false,
          reason: 'Relationship type VERIFIED_BY requires source REQUIREMENT and target TEST_CASE.',
        };
      }
      return { valid: true };

    case 'IMPLEMENTED_BY':
      if (
        sourceType !== 'REQUIREMENT' ||
        (targetType !== 'CODE_REFERENCE' &&
          targetType !== 'GITHUB_COMMIT' &&
          targetType !== 'GITHUB_PULL_REQUEST')
      ) {
        return {
          valid: false,
          reason:
            'Relationship type IMPLEMENTED_BY requires source REQUIREMENT and target CODE_REFERENCE, GITHUB_COMMIT, or GITHUB_PULL_REQUEST.',
        };
      }
      return { valid: true };

    case 'RELATED_TO':
      return { valid: true };

    default:
      return {
        valid: false,
        reason: `Unsupported relationship type: ${String(linkType)}`,
      };
  }
}

export function getAllowedTargetArtifactTypes(
  linkType: TraceabilityLinkType,
  sourceType: TraceabilityArtifactType
): TraceabilityArtifactType[] {
  return TRACEABILITY_ARTIFACT_TYPES.filter(
    (targetType) => isValidArtifactCombination(linkType, sourceType, targetType).valid
  );
}

export function getAllowedSourceArtifactTypes(
  linkType: TraceabilityLinkType
): TraceabilityArtifactType[] {
  if (linkType === 'RELATED_TO') {
    return [...TRACEABILITY_ARTIFACT_TYPES];
  }
  return ['REQUIREMENT'];
}

export function getAllowedLinkTypes(
  sourceType: TraceabilityArtifactType,
  targetType?: TraceabilityArtifactType
): TraceabilityLinkType[] {
  return TRACEABILITY_LINK_TYPES.filter((linkType) => {
    if (!targetType) {
      return getAllowedSourceArtifactTypes(linkType).includes(sourceType);
    }
    return isValidArtifactCombination(linkType, sourceType, targetType).valid;
  });
}

export function isSelfLink(
  sourceType: TraceabilityArtifactType,
  sourceId: string,
  targetType: TraceabilityArtifactType,
  targetId: string
): boolean {
  const s = sourceId.trim().toLowerCase();
  const t = targetId.trim().toLowerCase();
  if (!s || !t) return false;
  return sourceType === targetType && s === t;
}

export function validateCreateTraceabilityLinkInput(
  payload: Partial<CreateTraceabilityLinkPayload>
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!payload.sourceArtifactType) {
    errors.sourceArtifactType = 'Source artifact type is required.';
  }
  if (!payload.sourceArtifactId || !payload.sourceArtifactId.trim()) {
    errors.sourceArtifactId = 'Source artifact ID is required.';
  } else if (payload.sourceArtifactId.trim().length > 100) {
    errors.sourceArtifactId = 'Source artifact ID must not exceed 100 characters.';
  }

  if (!payload.targetArtifactType) {
    errors.targetArtifactType = 'Target artifact type is required.';
  }
  if (!payload.targetArtifactId || !payload.targetArtifactId.trim()) {
    errors.targetArtifactId = 'Target artifact ID is required.';
  } else if (payload.targetArtifactId.trim().length > 100) {
    errors.targetArtifactId = 'Target artifact ID must not exceed 100 characters.';
  }

  if (!payload.linkType) {
    errors.linkType = 'Relationship type is required.';
  }

  if (
    payload.sourceArtifactType &&
    payload.targetArtifactType &&
    payload.sourceArtifactId &&
    payload.targetArtifactId &&
    isSelfLink(
      payload.sourceArtifactType,
      payload.sourceArtifactId,
      payload.targetArtifactType,
      payload.targetArtifactId
    )
  ) {
    errors.targetArtifactId =
      'Cannot create a self-referencing traceability link: source and target artifacts must be different.';
  }

  if (payload.linkType && payload.sourceArtifactType && payload.targetArtifactType) {
    const combo = isValidArtifactCombination(
      payload.linkType,
      payload.sourceArtifactType,
      payload.targetArtifactType
    );
    if (!combo.valid && combo.reason) {
      errors.linkType = combo.reason;
    }
  }

  if (payload.description && payload.description.trim().length > 1000) {
    errors.description = 'Description must not exceed 1000 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatTraceabilityDate(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
