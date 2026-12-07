'use client';

import { useMemo } from 'react';
import {
  RequirementItem,
  TraceabilityLinkItem,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from '@/lib/api/client';
import { computeProjectTraceabilityCoverage } from '@/lib/traceability-coverage';
import { getLinkTypeLabel } from '@/lib/traceability-utils';
import { EDGE_TYPE_COLORS } from '@/lib/traceability-graph';
import {
  CheckCircle2,
  AlertCircle,
  Link2,
  GitBranch,
  ShieldAlert,
  ArrowRight,
  Info,
} from 'lucide-react';

interface TraceabilityOverviewPanelProps {
  requirements: RequirementItem[];
  links: TraceabilityLinkItem[];
  onNavigateToMatrix: (filter?: TraceabilityLinkType | 'ALL' | 'UNLINKED') => void;
  onNavigateToRelationships: (
    statusFilter?: TraceabilityLinkStatus | 'ALL',
    linkTypeFilter?: TraceabilityLinkType | 'ALL'
  ) => void;
}

export function TraceabilityOverviewPanel({
  requirements,
  links,
  onNavigateToMatrix,
  onNavigateToRelationships,
}: TraceabilityOverviewPanelProps) {
  const metrics = useMemo(
    () => computeProjectTraceabilityCoverage(requirements, links),
    [requirements, links]
  );

  return (
    <div className="space-y-6">
      {/* Coverage Hero Card */}
      <section
        aria-label="Traceability coverage summary"
        className="p-6 rounded-xl border border-nova-border bg-nova-surface space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-nova-cyan uppercase tracking-wider">
              <GitBranch className="w-4 h-4" />
              <span>Project Traceability Coverage</span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-bold font-display text-nova-text">
                {metrics.coveragePercentage}%
              </span>
              <span className="text-xs sm:text-sm text-nova-text-dim">
                ({metrics.requirementsWithActiveLinks} of {metrics.eligibleRequirements} eligible requirements linked)
              </span>
            </div>
            <p className="text-xs text-nova-text-muted">
              Formula: Eligible requirements (excluding DEPRECATED) with at least one ACTIVE traceability link ÷ total
              eligible requirements × 100.
              {metrics.deprecatedRequirementsExcluded > 0 &&
                ` (${metrics.deprecatedRequirementsExcluded} deprecated requirement(s) excluded.)`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateToMatrix('UNLINKED')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-300 transition"
            >
              View Unlinked ({metrics.requirementsWithoutActiveLinks})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateToRelationships('ACTIVE', 'ALL')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold hover:bg-nova-cyan-dim transition"
            >
              Manage Relationships ({metrics.totalActiveLinks})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Coverage Progress Bar */}
        <div className="w-full h-2.5 rounded-full bg-nova-bg border border-nova-border overflow-hidden">
          <div
            className="h-full bg-nova-cyan transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, metrics.coveragePercentage))}%` }}
            role="progressbar"
            aria-valuenow={metrics.coveragePercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Traceability coverage percentage"
          />
        </div>
      </section>

      {/* Core Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-nova-text-dim">Total Reqs</span>
          <p className="text-2xl font-bold font-display text-nova-text mt-1">{metrics.totalRequirements}</p>
        </div>
        <div className="p-4 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-emerald-400">With Active Links</span>
          <p className="text-2xl font-bold font-display text-emerald-400 mt-1">
            {metrics.requirementsWithActiveLinks}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-amber-400">Without Active Links</span>
          <p className="text-2xl font-bold font-display text-amber-400 mt-1">
            {metrics.requirementsWithoutActiveLinks}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToRelationships('ACTIVE', 'ALL')}
          className="p-4 rounded-xl bg-nova-surface border border-nova-border hover:border-nova-cyan/50 text-left transition"
        >
          <span className="text-[11px] uppercase tracking-wider text-nova-cyan">Active Links</span>
          <p className="text-2xl font-bold font-display text-nova-cyan mt-1">{metrics.totalActiveLinks}</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateToRelationships('INACTIVE', 'ALL')}
          className="p-4 rounded-xl bg-nova-surface border border-nova-border hover:border-zinc-500 text-left transition"
        >
          <span className="text-[11px] uppercase tracking-wider text-zinc-400">Inactive Links</span>
          <p className="text-2xl font-bold font-display text-zinc-400 mt-1">{metrics.totalInactiveLinks}</p>
        </button>
        <div className="p-4 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-rose-400">Blocking Links</span>
          <p className="text-2xl font-bold font-display text-rose-400 mt-1">{metrics.blockingLinkCount}</p>
        </div>
      </div>

      {/* Relationship Category Breakdown & Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl border border-nova-border bg-nova-surface space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-nova-text flex items-center gap-2">
              <Link2 className="w-4 h-4 text-nova-cyan" />
              Active Relationship Type Distribution
            </h3>
            <span className="text-xs text-nova-text-muted">{metrics.totalActiveLinks} active</span>
          </div>

          <div className="space-y-3">
            {metrics.distribution.map((item) => (
              <div key={item.linkType} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onNavigateToRelationships('ACTIVE', item.linkType)}
                    className="font-medium text-nova-text hover:text-nova-cyan transition"
                  >
                    {getLinkTypeLabel(item.linkType)}
                  </button>
                  <span className="text-nova-text-dim font-mono">
                    {item.activeCount} ({item.percentageOfActive}%)
                    {item.inactiveCount > 0 ? ` · ${item.inactiveCount} inactive` : ''}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-nova-bg overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${item.percentageOfActive}%`,
                      backgroundColor: EDGE_TYPE_COLORS[item.linkType],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-nova-border bg-nova-surface space-y-4">
          <h3 className="text-sm font-semibold text-nova-text flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-nova-cyan" />
            Recorded Reference Summary
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigateToMatrix('DEPENDS_ON')}
              className="p-3.5 rounded-lg bg-nova-bg/60 border border-nova-border hover:border-nova-cyan/40 text-left transition"
            >
              <div className="text-nova-text-dim">Dependency Links</div>
              <div className="text-xl font-bold text-nova-cyan mt-1">{metrics.dependencyLinkCount}</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateToMatrix('BLOCKS')}
              className="p-3.5 rounded-lg bg-nova-bg/60 border border-nova-border hover:border-rose-400/40 text-left transition"
            >
              <div className="text-nova-text-dim">Blocking Links</div>
              <div className="text-xl font-bold text-rose-400 mt-1">{metrics.blockingLinkCount}</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateToMatrix('VERIFIED_BY')}
              className="p-3.5 rounded-lg bg-nova-bg/60 border border-nova-border hover:border-emerald-400/40 text-left transition"
            >
              <div className="text-nova-text-dim flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Verification Refs
              </div>
              <div className="text-xl font-bold text-emerald-400 mt-1">
                {metrics.verificationReferenceCount}
              </div>
              <div className="text-[10px] text-nova-text-muted mt-0.5">Recorded test case links</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateToMatrix('IMPLEMENTED_BY')}
              className="p-3.5 rounded-lg bg-nova-bg/60 border border-nova-border hover:border-violet-400/40 text-left transition"
            >
              <div className="text-nova-text-dim flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-violet-400" />
                Implementation Refs
              </div>
              <div className="text-xl font-bold text-violet-400 mt-1">
                {metrics.implementationReferenceCount}
              </div>
              <div className="text-[10px] text-nova-text-muted mt-0.5">Recorded code/commit/PR links</div>
            </button>
          </div>

          <div className="p-3 rounded-lg bg-nova-bg/50 border border-nova-border text-[11px] text-nova-text-dim flex items-start gap-2">
            <Info className="w-4 h-4 text-nova-cyan shrink-0 mt-0.5" />
            <span>
              Verification and implementation counts reflect recorded traceability references only, not automated test
              execution results or verified code deployment.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
