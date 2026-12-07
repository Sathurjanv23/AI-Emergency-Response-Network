'use client';

import { useMemo, useCallback } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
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
  TraceabilityLinkItem,
} from '@/lib/api/client';
import {
  EDGE_TYPE_COLORS,
  transformToTraceabilityGraph,
} from '@/lib/traceability-graph';
import { getArtifactTypeLabel, getLinkTypeLabel } from '@/lib/traceability-utils';
import { ArtifactGraphNode } from './ArtifactGraphNode';
import { Network, RotateCcw, AlertTriangle } from 'lucide-react';

interface TraceabilityGraphPanelProps {
  projectId: string;
  requirements: RequirementItem[];
  links: TraceabilityLinkItem[];
}

const nodeTypes = {
  artifactNode: ArtifactGraphNode,
};

function GraphCanvasInner({ requirements, links }: TraceabilityGraphPanelProps) {
  const { fitView } = useReactFlow();

  const graphModel = useMemo(
    () => transformToTraceabilityGraph(requirements, links),
    [requirements, links]
  );

  const flowNodes: Node[] = useMemo(
    () =>
      graphModel.nodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: n.position,
        data: n.data as unknown as Record<string, unknown>,
      })),
    [graphModel.nodes]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      graphModel.edges.map((e) => {
        const color = EDGE_TYPE_COLORS[e.data.linkType];
        const isInactive = e.data.status === 'INACTIVE';
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          animated: e.animated,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color,
          },
          style: {
            stroke: color,
            strokeWidth: isInactive ? 1.5 : 2,
            strokeDasharray: isInactive ? '5 5' : undefined,
            opacity: isInactive ? 0.5 : 0.9,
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
    [graphModel.edges]
  );

  const handleResetView = useCallback(() => {
    fitView({ padding: 0.2, duration: 300 });
  }, [fitView]);

  if (links.length === 0) {
    return (
      <div className="p-10 text-center rounded-xl border border-dashed border-nova-border bg-nova-surface/40 space-y-2">
        <Network className="w-8 h-8 text-nova-text-muted mx-auto" />
        <h3 className="text-sm font-semibold text-nova-text">No Traceability Relationships to Visualize</h3>
        <p className="text-xs text-nova-text-dim max-w-md mx-auto">
          Create traceability relationships in the Relationships tab or from a Requirement detail view to render the
          interactive dependency graph.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {graphModel.truncated && (
        <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Graph display bounded to the first {graphModel.edges.length} of {graphModel.totalLinksAvailable}{' '}
            relationships for interactive performance.
          </span>
        </div>
      )}

      {/* Legend & Reset Control */}
      <div className="p-3 rounded-xl border border-nova-border bg-nova-surface flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-nova-text-dim uppercase tracking-wider">Edges:</span>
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

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-nova-text-muted">
            Nodes: {flowNodes.length} | Edges: {flowEdges.length}
          </span>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-nova-text transition"
          >
            <RotateCcw className="w-3 h-3 text-nova-cyan" />
            Reset View
          </button>
        </div>
      </div>

      {/* React Flow Canvas */}
      <div className="h-[540px] w-full rounded-xl border border-nova-border bg-nova-bg overflow-hidden">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          minZoom={0.2}
          maxZoom={2}
        >
          <Background gap={20} size={1} color="#1e293b" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      {/* Artifact Types Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-nova-text-dim px-1">
        <span className="font-semibold uppercase tracking-wider">Artifact Types:</span>
        {TRACEABILITY_ARTIFACT_TYPES.map((at) => (
          <span key={at} className="px-2 py-0.5 rounded border border-nova-border bg-nova-surface">
            {getArtifactTypeLabel(at)}
          </span>
        ))}
      </div>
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
