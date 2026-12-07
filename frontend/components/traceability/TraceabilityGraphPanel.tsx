'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import Link from 'next/link';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  useReactFlow,
  Node,
  Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  RequirementItem,
  TRACEABILITY_ARTIFACT_TYPES,
  TRACEABILITY_LINK_TYPES,
  TraceabilityArtifactType,
  TraceabilityLinkItem,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from '@/lib/api/client';
import {
  EDGE_TYPE_COLORS,
  GraphEdgeData,
  GraphNodeData,
  buildGraphNodeId,
  computeBoundedNeighborhood,
  filterLinksForGraph,
  transformToTraceabilityGraph,
} from '@/lib/traceability-graph';
import { getArtifactTypeLabel, getLinkStatusLabel, getLinkTypeLabel } from '@/lib/traceability-utils';
import { ArtifactGraphNode } from './ArtifactGraphNode';
import {
  Network,
  RotateCcw,
  AlertTriangle,
  Search,
  ExternalLink,
  List,
  X,
  Crosshair,
} from 'lucide-react';

interface TraceabilityGraphPanelProps {
  projectId: string;
  requirements: RequirementItem[];
  links: TraceabilityLinkItem[];
  initialFocusRequirementId?: string | null;
}

const nodeTypes = {
  artifactNode: ArtifactGraphNode,
};

function GraphCanvasInner({
  projectId,
  requirements,
  links,
  initialFocusRequirementId,
}: TraceabilityGraphPanelProps) {
  const { fitView } = useReactFlow();

  const [searchQuery, setSearchQuery] = useState('');
  const [linkTypeFilter, setLinkTypeFilter] = useState<TraceabilityLinkType | 'ALL'>('ALL');
  const [artifactTypeFilter, setArtifactTypeFilter] = useState<TraceabilityArtifactType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<TraceabilityLinkStatus | 'ALL'>('ACTIVE');
  const [neighborhoodDepth, setNeighborhoodDepth] = useState<1 | 2>(1);
  const [focusNeighborhoodOnly, setFocusNeighborhoodOnly] = useState(false);
  const [showAccessibleList, setShowAccessibleList] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() =>
    initialFocusRequirementId ? buildGraphNodeId('REQUIREMENT', initialFocusRequirementId) : null
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  useEffect(() => {
    if (initialFocusRequirementId) {
      setSelectedNodeId(buildGraphNodeId('REQUIREMENT', initialFocusRequirementId));
      setSelectedEdgeId(null);
    }
  }, [initialFocusRequirementId]);

  const filteredLinks = useMemo(
    () =>
      filterLinksForGraph(links, requirements, {
        searchQuery,
        linkType: linkTypeFilter,
        artifactType: artifactTypeFilter,
        status: statusFilter,
      }),
    [links, requirements, searchQuery, linkTypeFilter, artifactTypeFilter, statusFilter]
  );

  const baseGraphModel = useMemo(
    () => transformToTraceabilityGraph(requirements, filteredLinks),
    [requirements, filteredLinks]
  );

  const neighborhood = useMemo(() => {
    if (!selectedNodeId) return null;
    return computeBoundedNeighborhood(selectedNodeId, baseGraphModel.edges, neighborhoodDepth);
  }, [selectedNodeId, baseGraphModel.edges, neighborhoodDepth]);

  const visibleNodes = useMemo(() => {
    if (focusNeighborhoodOnly && neighborhood) {
      return baseGraphModel.nodes.filter((n) => neighborhood.nodeIds.has(n.id));
    }
    return baseGraphModel.nodes;
  }, [baseGraphModel.nodes, focusNeighborhoodOnly, neighborhood]);

  const visibleEdges = useMemo(() => {
    if (focusNeighborhoodOnly && neighborhood) {
      return baseGraphModel.edges.filter((e) => neighborhood.edgeIds.has(e.id));
    }
    return baseGraphModel.edges;
  }, [baseGraphModel.edges, focusNeighborhoodOnly, neighborhood]);

  const flowNodes: Node[] = useMemo(
    () =>
      visibleNodes.map((n) => {
        const isSelected = n.id === selectedNodeId;
        const isInNeighborhood = neighborhood ? neighborhood.nodeIds.has(n.id) : true;
        return {
          id: n.id,
          type: n.type,
          position: n.position,
          selected: isSelected,
          data: {
            ...n.data,
            highlighted: isSelected || (Boolean(neighborhood) && isInNeighborhood),
            dimmed: Boolean(neighborhood) && !isInNeighborhood,
          } as unknown as Record<string, unknown>,
        };
      }),
    [visibleNodes, selectedNodeId, neighborhood]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      visibleEdges.map((e) => {
        const color = EDGE_TYPE_COLORS[e.data.linkType];
        const isInactive = e.data.status === 'INACTIVE';
        const isSelected = e.id === selectedEdgeId;
        const isConnected = neighborhood ? neighborhood.edgeIds.has(e.id) : true;
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          animated: e.animated || isSelected,
          selected: isSelected,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color,
          },
          style: {
            stroke: color,
            strokeWidth: isSelected ? 3.5 : isInactive ? 1.5 : 2,
            strokeDasharray: isInactive ? '5 5' : undefined,
            opacity: neighborhood && !isConnected ? 0.18 : isInactive ? 0.5 : 0.95,
          },
          labelStyle: {
            fill: '#e2e8f0',
            fontSize: 10,
            fontWeight: 600,
          },
          labelBgStyle: {
            fill: '#0f172a',
            fillOpacity: 0.85,
          },
          data: e.data as unknown as Record<string, unknown>,
        };
      }),
    [visibleEdges, selectedEdgeId, neighborhood]
  );

  const selectedNodeData: GraphNodeData | null = useMemo(() => {
    if (!selectedNodeId) return null;
    return baseGraphModel.nodes.find((n) => n.id === selectedNodeId)?.data ?? null;
  }, [selectedNodeId, baseGraphModel.nodes]);

  const selectedEdgeData: GraphEdgeData | null = useMemo(() => {
    if (!selectedEdgeId) return null;
    return baseGraphModel.edges.find((e) => e.id === selectedEdgeId)?.data ?? null;
  }, [selectedEdgeId, baseGraphModel.edges]);

  const handleFitView = useCallback(() => {
    fitView({ padding: 0.2, duration: 300 });
  }, [fitView]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setLinkTypeFilter('ALL');
    setArtifactTypeFilter('ALL');
    setStatusFilter('ACTIVE');
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setFocusNeighborhoodOnly(false);
  }, []);

  if (links.length === 0) {
    return (
      <div className="p-10 text-center rounded-xl border border-dashed border-nova-border bg-nova-surface/40 space-y-2">
        <Network className="w-8 h-8 text-nova-text-muted mx-auto" />
        <h3 className="text-sm font-semibold text-nova-text">No Traceability Relationships to Visualize</h3>
        <p className="text-xs text-nova-text-dim max-w-md mx-auto">
          Create traceability relationships in the Relationships tab to explore the interactive graph.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Search & Filter Toolbar */}
      <div className="p-3.5 rounded-xl border border-nova-border bg-nova-surface flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-nova-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search node (key, title, artifact ID)..."
            aria-label="Search graph nodes"
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
          />
        </div>

        <select
          value={linkTypeFilter}
          onChange={(e) => setLinkTypeFilter(e.target.value as TraceabilityLinkType | 'ALL')}
          aria-label="Filter graph by relationship type"
          className="px-2.5 py-1.5 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text"
        >
          <option value="ALL">All Link Types</option>
          {TRACEABILITY_LINK_TYPES.map((lt) => (
            <option key={lt} value={lt}>
              {getLinkTypeLabel(lt)}
            </option>
          ))}
        </select>

        <select
          value={artifactTypeFilter}
          onChange={(e) => setArtifactTypeFilter(e.target.value as TraceabilityArtifactType | 'ALL')}
          aria-label="Filter graph by artifact type"
          className="px-2.5 py-1.5 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text"
        >
          <option value="ALL">All Artifacts</option>
          {TRACEABILITY_ARTIFACT_TYPES.map((at) => (
            <option key={at} value={at}>
              {getArtifactTypeLabel(at)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TraceabilityLinkStatus | 'ALL')}
          aria-label="Filter graph by link status"
          className="px-2.5 py-1.5 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text"
        >
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
          <option value="ALL">All Statuses</option>
        </select>

        <button
          type="button"
          onClick={handleFitView}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition"
        >
          <Crosshair className="w-3.5 h-3.5 text-nova-cyan" />
          Fit View
        </button>

        <button
          type="button"
          onClick={handleResetFilters}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition"
        >
          <RotateCcw className="w-3.5 h-3.5 text-nova-cyan" />
          Reset
        </button>

        <button
          type="button"
          onClick={() => setShowAccessibleList((v) => !v)}
          aria-expanded={showAccessibleList}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition"
        >
          <List className="w-3.5 h-3.5 text-nova-cyan" />
          {showAccessibleList ? 'Hide List View' : 'Accessible List'}
        </button>
      </div>

      {baseGraphModel.truncated && (
        <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Graph rendering is bounded to the first {baseGraphModel.edges.length} of{' '}
            {baseGraphModel.totalLinksAvailable} filtered relationships.
          </span>
        </div>
      )}

      {/* Legend */}
      <div className="px-3 py-2 rounded-lg border border-nova-border bg-nova-surface/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          {TRACEABILITY_LINK_TYPES.map((lt) => (
            <span key={lt} className="inline-flex items-center gap-1.5 text-nova-text">
              <span
                className="w-3 h-1 rounded-full inline-block"
                style={{ backgroundColor: EDGE_TYPE_COLORS[lt] }}
              />
              {getLinkTypeLabel(lt)}
            </span>
          ))}
        </div>
        <span className="text-nova-text-muted">
          Nodes: {flowNodes.length} | Edges: {flowEdges.length}
        </span>
      </div>

      {/* Main Graph + Optional Inspector Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          className={`${
            selectedNodeData || selectedEdgeData ? 'lg:col-span-8' : 'lg:col-span-12'
          } h-[540px] rounded-xl border border-nova-border bg-nova-bg overflow-hidden`}
        >
          {flowNodes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
              <Network className="w-8 h-8 text-nova-text-muted" />
              <p className="text-sm font-medium text-nova-text">No graph nodes match your filters</p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
              }}
              onEdgeClick={(_, edge) => {
                setSelectedEdgeId(edge.id);
                setSelectedNodeId(null);
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
              minZoom={0.2}
              maxZoom={2}
            >
              <Background gap={20} size={1} color="#1e293b" />
              <Controls showInteractive={false} />
              <MiniMap
                nodeColor="#06b6d4"
                maskColor="rgba(15, 23, 42, 0.75)"
                className="!bg-nova-surface !border !border-nova-border"
              />
            </ReactFlow>
          )}
        </div>

        {/* Node or Edge Detail Inspector */}
        {(selectedNodeData || selectedEdgeData) && (
          <aside className="lg:col-span-4 p-4 rounded-xl border border-nova-border bg-nova-surface space-y-4 h-fit">
            <div className="flex items-center justify-between border-b border-nova-border pb-3">
              <h3 className="text-sm font-semibold text-nova-text">
                {selectedNodeData ? 'Artifact Inspection' : 'Relationship Inspection'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeId(null);
                  setSelectedEdgeId(null);
                }}
                aria-label="Close inspector"
                className="p-1 rounded text-nova-text-dim hover:text-nova-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedNodeData && (
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[11px] text-nova-text-dim uppercase">
                    {getArtifactTypeLabel(selectedNodeData.artifactType)}
                  </span>
                  <div className="font-mono text-sm font-bold text-nova-cyan mt-0.5">
                    {selectedNodeData.label}
                  </div>
                  {selectedNodeData.sublabel && (
                    <p className="text-nova-text mt-1">{selectedNodeData.sublabel}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-nova-bg border border-nova-border">
                    <span className="text-[10px] text-nova-text-dim uppercase">Incoming</span>
                    <p className="text-base font-bold text-emerald-400">
                      {neighborhood?.incomingEdgeIds.size ?? selectedNodeData.incomingCount}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-nova-bg border border-nova-border">
                    <span className="text-[10px] text-nova-text-dim uppercase">Outgoing</span>
                    <p className="text-base font-bold text-nova-cyan">
                      {neighborhood?.outgoingEdgeIds.size ?? selectedNodeData.outgoingCount}
                    </p>
                  </div>
                </div>

                {/* Bounded Neighborhood Exploration Controls */}
                <div className="p-3 rounded-lg bg-nova-bg/70 border border-nova-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-nova-text">Local Neighborhood</span>
                    <select
                      value={neighborhoodDepth}
                      onChange={(e) => setNeighborhoodDepth(Number(e.target.value) as 1 | 2)}
                      aria-label="Neighborhood traversal depth"
                      className="px-2 py-1 rounded bg-nova-surface border border-nova-border text-[11px]"
                    >
                      <option value={1}>1-Hop Neighbors</option>
                      <option value={2}>2-Hop Neighbors</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-nova-text-dim cursor-pointer">
                    <input
                      type="checkbox"
                      checked={focusNeighborhoodOnly}
                      onChange={(e) => setFocusNeighborhoodOnly(e.target.checked)}
                      className="rounded border-nova-border"
                    />
                    Isolate local neighborhood in canvas
                  </label>
                  {neighborhood?.bounded && (
                    <p className="text-[10px] text-amber-300">
                      Neighborhood traversal bounded to 60 connected nodes.
                    </p>
                  )}
                </div>

                {selectedNodeData.requirement && (
                  <Link
                    href={`/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(selectedNodeData.requirement.id)}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-nova-cyan text-nova-bg font-semibold hover:bg-nova-cyan-dim transition"
                  >
                    Open Requirement Details <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            )}

            {selectedEdgeData && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-nova-cyan/10 text-nova-cyan font-semibold">
                    {getLinkTypeLabel(selectedEdgeData.linkType)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-nova-border text-[11px]">
                    {getLinkStatusLabel(selectedEdgeData.status)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-nova-bg border border-nova-border font-mono text-[11px] space-y-1">
                  <div>
                    From: {getArtifactTypeLabel(selectedEdgeData.link.sourceArtifactType)} (
                    {selectedEdgeData.link.sourceArtifactId})
                  </div>
                  <div>
                    To: {getArtifactTypeLabel(selectedEdgeData.link.targetArtifactType)} (
                    {selectedEdgeData.link.targetArtifactId})
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-nova-text-dim">Description</span>
                  <p className="text-nova-text mt-0.5">
                    {selectedEdgeData.link.description || 'No description provided.'}
                  </p>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Accessible Relationship List Alternative */}
      {showAccessibleList && (
        <section
          aria-label="Accessible graph relationship list"
          className="p-4 rounded-xl border border-nova-border bg-nova-surface space-y-2 text-xs"
        >
          <h3 className="font-semibold text-nova-text">
            Accessible Relationship List ({visibleEdges.length} visible edges)
          </h3>
          <ul className="divide-y divide-nova-border max-h-64 overflow-y-auto">
            {visibleEdges.map((e) => (
              <li key={e.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-nova-text">
                  {e.source} — [{e.label}] → {e.target}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEdgeId(e.id);
                    setSelectedNodeId(null);
                  }}
                  className="text-nova-cyan hover:underline"
                >
                  Inspect
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function TraceabilityGraphPanel(props: TraceabilityGraphPanelProps) {
  return (
    <ReactFlowProvider>
      <GraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
