'use client';

import { Handle, Position, NodeProps } from '@xyflow/react';
import { GraphNodeData } from '@/lib/traceability-graph';
import { getArtifactTypeLabel } from '@/lib/traceability-utils';
import { FileCode, FlaskConical, Code2, GitCommit, GitPullRequest, AlertCircle } from 'lucide-react';

const ARTIFACT_STYLES: Record<
  GraphNodeData['artifactType'],
  { border: string; badge: string; Icon: typeof FileCode }
> = {
  REQUIREMENT: {
    border: 'border-nova-cyan/50 bg-nova-surface',
    badge: 'bg-nova-cyan/10 text-nova-cyan border-nova-cyan/30',
    Icon: FileCode,
  },
  TEST_CASE: {
    border: 'border-emerald-500/50 bg-nova-surface',
    badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    Icon: FlaskConical,
  },
  CODE_REFERENCE: {
    border: 'border-violet-500/50 bg-nova-surface',
    badge: 'bg-violet-500/10 text-violet-300 border-violet-500/30',
    Icon: Code2,
  },
  GITHUB_COMMIT: {
    border: 'border-amber-500/50 bg-nova-surface',
    badge: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    Icon: GitCommit,
  },
  GITHUB_PULL_REQUEST: {
    border: 'border-sky-500/50 bg-nova-surface',
    badge: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
    Icon: GitPullRequest,
  },
};

export function ArtifactGraphNode({ data, selected }: NodeProps) {
  const nodeData = data as unknown as GraphNodeData & {
    dimmed?: boolean;
    highlighted?: boolean;
  };
  const style = ARTIFACT_STYLES[nodeData.artifactType] || ARTIFACT_STYLES.REQUIREMENT;
  const Icon = style.Icon;

  return (
    <div
      className={`w-[230px] rounded-xl border p-3 shadow-lg transition ${style.border} ${
        selected || nodeData.highlighted
          ? 'ring-2 ring-nova-cyan shadow-nova-cyan/25'
          : ''
      } ${nodeData.dimmed ? 'opacity-30' : 'opacity-100'}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !bg-nova-cyan !border-nova-bg"
      />

      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${style.badge}`}
        >
          <Icon className="w-3 h-3" />
          {getArtifactTypeLabel(nodeData.artifactType)}
        </span>
        {nodeData.isExternal && (
          <span
            className="inline-flex items-center gap-0.5 text-[10px] text-amber-400"
            title="Unverified external reference"
          >
            <AlertCircle className="w-3 h-3" />
            Ref
          </span>
        )}
      </div>

      <div className="font-mono text-xs font-semibold text-nova-text truncate" title={nodeData.label}>
        {nodeData.label}
      </div>
      {nodeData.sublabel && (
        <div className="text-[11px] text-nova-text-dim truncate mt-0.5" title={nodeData.sublabel}>
          {nodeData.sublabel}
        </div>
      )}

      <div className="flex items-center justify-between text-[10px] text-nova-text-muted mt-2 pt-1.5 border-t border-nova-border/60">
        <span>In: {nodeData.incomingCount}</span>
        <span>Out: {nodeData.outgoingCount}</span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !bg-nova-cyan !border-nova-bg"
      />
    </div>
  );
}
