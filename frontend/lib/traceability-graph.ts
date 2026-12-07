import {
  RequirementItem,
  TraceabilityArtifactType,
  TraceabilityLinkItem,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from './api/client';
import { buildRequirementsLookup, resolveArtifactDisplay } from './traceability-relationships';
import { getArtifactTypeLabel, getLinkTypeLabel } from './traceability-utils';

export interface GraphNodeData {
  nodeId: string;
  artifactType: TraceabilityArtifactType;
  artifactId: string;
  label: string;
  sublabel: string | null;
  requirement?: RequirementItem;
  isExternal: boolean;
  isResolved: boolean;
  incomingCount: number;
  outgoingCount: number;
}

export interface GraphNodeModel {
  id: string;
  type: 'artifactNode';
  position: { x: number; y: number };
  data: GraphNodeData;
}

export interface GraphEdgeData {
  link: TraceabilityLinkItem;
  linkType: TraceabilityLinkType;
  status: TraceabilityLinkStatus;
  label: string;
}

export interface GraphEdgeModel {
  id: string;
  source: string;
  target: string;
  label: string;
  data: GraphEdgeData;
  animated: boolean;
}

export interface TraceabilityGraphModel {
  nodes: GraphNodeModel[];
  edges: GraphEdgeModel[];
  truncated: boolean;
  totalLinksAvailable: number;
}

export const MAX_GRAPH_LINKS = 250;

export const EDGE_TYPE_COLORS: Record<TraceabilityLinkType, string> = {
  DEPENDS_ON: '#06b6d4', // cyan
  BLOCKS: '#f43f5e', // rose
  VERIFIED_BY: '#10b981', // emerald
  IMPLEMENTED_BY: '#8b5cf6', // violet
  RELATED_TO: '#f59e0b', // amber
};

export function buildGraphNodeId(
  artifactType: TraceabilityArtifactType,
  artifactId: string
): string {
  return `${artifactType}:${artifactId.trim()}`;
}

export function buildGraphEdgeId(linkId: string): string {
  return `link:${linkId}`;
}

export function transformToTraceabilityGraph(
  requirements: RequirementItem[],
  links: TraceabilityLinkItem[],
  options?: {
    includeUnlinkedRequirements?: boolean;
    maxLinks?: number;
  }
): TraceabilityGraphModel {
  const maxLinks = options?.maxLinks ?? MAX_GRAPH_LINKS;
  const includeUnlinkedRequirements = options?.includeUnlinkedRequirements ?? false;

  const truncated = links.length > maxLinks;
  const boundedLinks = truncated ? links.slice(0, maxLinks) : links;
  const reqMap = buildRequirementsLookup(requirements);

  const nodeMap = new Map<string, GraphNodeData>();

  const ensureNode = (artifactType: TraceabilityArtifactType, artifactId: string): string => {
    const nodeId = buildGraphNodeId(artifactType, artifactId);
    if (!nodeMap.has(nodeId)) {
      const resolved = resolveArtifactDisplay(artifactType, artifactId, reqMap);
      nodeMap.set(nodeId, {
        nodeId,
        artifactType,
        artifactId: artifactId.trim(),
        label: resolved.primaryLabel,
        sublabel: resolved.secondaryLabel || getArtifactTypeLabel(artifactType),
        requirement: resolved.requirement,
        isExternal: resolved.isExternal,
        isResolved: resolved.isResolved,
        incomingCount: 0,
        outgoingCount: 0,
      });
    }
    return nodeId;
  };

  if (includeUnlinkedRequirements) {
    for (const req of requirements) {
      ensureNode('REQUIREMENT', req.id);
    }
  }

  const edges: GraphEdgeModel[] = [];

  for (const link of boundedLinks) {
    const sourceNodeId = ensureNode(link.sourceArtifactType, link.sourceArtifactId);
    const targetNodeId = ensureNode(link.targetArtifactType, link.targetArtifactId);

    const srcData = nodeMap.get(sourceNodeId);
    const tgtData = nodeMap.get(targetNodeId);
    if (srcData) srcData.outgoingCount += 1;
    if (tgtData) tgtData.incomingCount += 1;

    edges.push({
      id: buildGraphEdgeId(link.id),
      source: sourceNodeId,
      target: targetNodeId,
      label: getLinkTypeLabel(link.linkType),
      animated: link.linkType === 'BLOCKS' && link.status === 'ACTIVE',
      data: {
        link,
        linkType: link.linkType,
        status: link.status,
        label: getLinkTypeLabel(link.linkType),
      },
    });
  }

  // Deterministic layered layout by artifact category:
  // Col 0: Requirements | Col 1: Test Cases | Col 2: Code & GitHub Refs
  const reqNodes: GraphNodeData[] = [];
  const testNodes: GraphNodeData[] = [];
  const implNodes: GraphNodeData[] = [];

  for (const data of Array.from(nodeMap.values())) {
    if (data.artifactType === 'REQUIREMENT') {
      reqNodes.push(data);
    } else if (data.artifactType === 'TEST_CASE') {
      testNodes.push(data);
    } else {
      implNodes.push(data);
    }
  }

  const nodes: GraphNodeModel[] = [];
  const X_GAP = 320;
  const Y_GAP = 120;

  // Arrange requirements in 2 sub-columns if > 6 so graph stays compact
  const reqCols = reqNodes.length > 6 ? 2 : 1;
  reqNodes.forEach((data, idx) => {
    const col = idx % reqCols;
    const row = Math.floor(idx / reqCols);
    nodes.push({
      id: data.nodeId,
      type: 'artifactNode',
      position: { x: col * 270, y: row * Y_GAP },
      data,
    });
  });

  const baseRightX = reqCols * X_GAP;
  testNodes.forEach((data, idx) => {
    nodes.push({
      id: data.nodeId,
      type: 'artifactNode',
      position: { x: baseRightX, y: idx * Y_GAP },
      data,
    });
  });

  const implX = testNodes.length > 0 ? baseRightX + X_GAP : baseRightX;
  implNodes.forEach((data, idx) => {
    nodes.push({
      id: data.nodeId,
      type: 'artifactNode',
      position: { x: implX, y: idx * Y_GAP },
      data,
    });
  });

  return {
    nodes,
    edges,
    truncated,
    totalLinksAvailable: links.length,
  };
}

export interface GraphFilterOptions {
  searchQuery?: string;
  linkType?: TraceabilityLinkType | 'ALL';
  artifactType?: TraceabilityArtifactType | 'ALL';
  status?: TraceabilityLinkStatus | 'ALL';
}

export function filterLinksForGraph(
  links: TraceabilityLinkItem[],
  requirements: RequirementItem[],
  options: GraphFilterOptions
): TraceabilityLinkItem[] {
  const { searchQuery = '', linkType = 'ALL', artifactType = 'ALL', status = 'ACTIVE' } = options;
  const reqMap = buildRequirementsLookup(requirements);
  const q = searchQuery.trim().toLowerCase();

  return links.filter((link) => {
    if (status !== 'ALL' && link.status !== status) return false;
    if (linkType !== 'ALL' && link.linkType !== linkType) return false;
    if (
      artifactType !== 'ALL' &&
      link.sourceArtifactType !== artifactType &&
      link.targetArtifactType !== artifactType
    ) {
      return false;
    }
    if (!q) return true;

    const src = resolveArtifactDisplay(link.sourceArtifactType, link.sourceArtifactId, reqMap);
    const tgt = resolveArtifactDisplay(link.targetArtifactType, link.targetArtifactId, reqMap);
    return (
      src.primaryLabel.toLowerCase().includes(q) ||
      (src.secondaryLabel || '').toLowerCase().includes(q) ||
      tgt.primaryLabel.toLowerCase().includes(q) ||
      (tgt.secondaryLabel || '').toLowerCase().includes(q) ||
      link.sourceArtifactId.toLowerCase().includes(q) ||
      link.targetArtifactId.toLowerCase().includes(q)
    );
  });
}

export interface NeighborhoodResult {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
  incomingEdgeIds: Set<string>;
  outgoingEdgeIds: Set<string>;
  bounded: boolean;
}

/**
 * Bounded BFS neighborhood exploration around a selected node.
 * Uses a visited set to safely handle cyclic RELATED_TO relationships without infinite loops.
 */
export function computeBoundedNeighborhood(
  startNodeId: string,
  edges: GraphEdgeModel[],
  maxDepth: number = 1,
  maxVisitedNodes: number = 60
): NeighborhoodResult {
  const nodeIds = new Set<string>([startNodeId]);
  const edgeIds = new Set<string>();
  const incomingEdgeIds = new Set<string>();
  const outgoingEdgeIds = new Set<string>();
  let bounded = false;

  const queue: Array<{ nodeId: string; depth: number }> = [{ nodeId: startNodeId, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;

    for (const edge of edges) {
      const isOutgoing = edge.source === current.nodeId;
      const isIncoming = edge.target === current.nodeId;
      if (!isOutgoing && !isIncoming) continue;

      edgeIds.add(edge.id);
      if (current.nodeId === startNodeId) {
        if (isOutgoing) outgoingEdgeIds.add(edge.id);
        if (isIncoming) incomingEdgeIds.add(edge.id);
      }

      const neighborId = isOutgoing ? edge.target : edge.source;
      if (!nodeIds.has(neighborId)) {
        if (nodeIds.size >= maxVisitedNodes) {
          bounded = true;
          continue;
        }
        nodeIds.add(neighborId);
        queue.push({ nodeId: neighborId, depth: current.depth + 1 });
      }
    }
  }

  return {
    nodeIds,
    edgeIds,
    incomingEdgeIds,
    outgoingEdgeIds,
    bounded,
  };
}
