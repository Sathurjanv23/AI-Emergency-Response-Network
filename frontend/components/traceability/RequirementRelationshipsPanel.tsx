'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  RequirementItem,
  TraceabilityLinkItem,
  requirementsApi,
  traceabilityApi,
  normalizeTraceabilityError,
} from '@/lib/api/client';
import { buildRequirementsLookup, resolveArtifactDisplay } from '@/lib/traceability-relationships';
import { getArtifactTypeLabel, getLinkStatusLabel, getLinkTypeLabel } from '@/lib/traceability-utils';
import { CreateTraceabilityLinkModal } from './CreateTraceabilityLinkModal';
import {
  GitBranch,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Table2,
  Network,
  AlertTriangle,
  Loader2,
  Info,
  ExternalLink,
} from 'lucide-react';

interface RequirementRelationshipsPanelProps {
  projectId: string;
  requirement: RequirementItem;
}

export function RequirementRelationshipsPanel({
  projectId,
  requirement,
}: RequirementRelationshipsPanelProps) {
  const [outgoing, setOutgoing] = useState<TraceabilityLinkItem[]>([]);
  const [incoming, setIncoming] = useState<TraceabilityLinkItem[]>([]);
  const [projectRequirements, setProjectRequirements] = useState<RequirementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadRelationships = useCallback(async () => {
    if (!projectId || !requirement.id) return;
    try {
      setLoading(true);
      setError(null);

      const [outRes, inRes, reqsRes] = await Promise.all([
        traceabilityApi.getOutgoingLinks(projectId, {
          sourceArtifactType: 'REQUIREMENT',
          sourceArtifactId: requirement.id,
        }),
        traceabilityApi.getIncomingLinks(projectId, {
          targetArtifactType: 'REQUIREMENT',
          targetArtifactId: requirement.id,
        }),
        requirementsApi.list(projectId, { page: 1, pageSize: 100 }),
      ]);

      setOutgoing(outRes.data);
      setIncoming(inRes.data);
      if (reqsRes.success && Array.isArray(reqsRes.data)) {
        setProjectRequirements(reqsRes.data);
      }
    } catch (err: unknown) {
      setError(normalizeTraceabilityError(err).userMessage);
    } finally {
      setLoading(false);
    }
  }, [projectId, requirement.id]);

  useEffect(() => {
    loadRelationships();
  }, [loadRelationships]);

  const requirementsMap = useMemo(
    () => buildRequirementsLookup(projectRequirements),
    [projectRequirements]
  );

  const activeCount = useMemo(() => {
    const map = new Map<string, TraceabilityLinkItem>();
    for (const l of outgoing) map.set(l.id, l);
    for (const l of incoming) map.set(l.id, l);
    return Array.from(map.values()).filter((l) => l.status === 'ACTIVE').length;
  }, [outgoing, incoming]);

  return (
    <section
      aria-labelledby="req-relationships-heading"
      className="p-6 bg-nova-surface border border-nova-border rounded-2xl shadow-lg space-y-5"
    >
      {/* Header & Shortcuts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-nova-border/60">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-nova-cyan" />
            <h2
              id="req-relationships-heading"
              className="text-sm font-semibold text-nova-text uppercase tracking-wider"
            >
              Requirement Traceability Relationships
            </h2>
          </div>
          <p className="text-[11px] text-nova-text-dim mt-1">
            Traceability links reference requirement IDs ({requirement.requirementKey}), not specific requirement versions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold hover:bg-nova-cyan-dim transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Relationship
          </button>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/traceability?tab=matrix`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition"
          >
            <Table2 className="w-3.5 h-3.5 text-nova-cyan" />
            View in Matrix
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/traceability?tab=graph&focusRequirementId=${encodeURIComponent(requirement.id)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition"
          >
            <Network className="w-3.5 h-3.5 text-nova-cyan" />
            View in Graph
          </Link>
        </div>
      </div>

      {requirement.status === 'DEPRECATED' && (
        <div className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700 text-xs text-zinc-300 flex items-center gap-2">
          <Info className="w-4 h-4 text-zinc-400 shrink-0" />
          <span>
            This requirement is marked DEPRECATED. Existing traceability links remain inspectable for audit history.
          </span>
        </div>
      )}

      {loading && (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-nova-text-dim">
          <Loader2 className="w-4 h-4 animate-spin text-nova-cyan" />
          Loading traceability relationships...
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 space-y-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>Failed to load relationships</span>
          </div>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => loadRelationships()}
            className="px-3 py-1.5 rounded-lg bg-red-900/50 hover:bg-red-800/50 border border-red-700/60 text-xs"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Summary Counters */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-nova-bg/60 border border-nova-border">
              <span className="text-[11px] text-nova-text-dim uppercase">Outgoing</span>
              <p className="text-lg font-bold font-display text-nova-text mt-0.5">{outgoing.length}</p>
            </div>
            <div className="p-3 rounded-lg bg-nova-bg/60 border border-nova-border">
              <span className="text-[11px] text-nova-text-dim uppercase">Incoming</span>
              <p className="text-lg font-bold font-display text-nova-text mt-0.5">{incoming.length}</p>
            </div>
            <div className="p-3 rounded-lg bg-nova-bg/60 border border-nova-border">
              <span className="text-[11px] text-emerald-400 uppercase">Active Total</span>
              <p className="text-lg font-bold font-display text-emerald-400 mt-0.5">{activeCount}</p>
            </div>
          </div>

          {/* Outgoing & Incoming Lists */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Outgoing */}
            <div className="p-4 rounded-xl bg-nova-bg/50 border border-nova-border space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-nova-text">
                <ArrowUpRight className="w-4 h-4 text-nova-cyan" />
                <span>Outgoing Relationships ({outgoing.length})</span>
              </div>
              {outgoing.length === 0 ? (
                <p className="text-xs text-nova-text-muted">No outgoing relationships recorded.</p>
              ) : (
                <ul className="space-y-2.5">
                  {outgoing.map((link) => {
                    const target = resolveArtifactDisplay(
                      link.targetArtifactType,
                      link.targetArtifactId,
                      requirementsMap
                    );
                    return (
                      <li
                        key={link.id}
                        className="p-3 rounded-lg bg-nova-surface border border-nova-border text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-nova-cyan/10 text-nova-cyan font-medium">
                            {getLinkTypeLabel(link.linkType)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] border ${
                              link.status === 'ACTIVE'
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                            }`}
                          >
                            {getLinkStatusLabel(link.status)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          {target.requirement ? (
                            <Link
                              href={`/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(target.requirement.id)}`}
                              className="font-mono font-semibold text-nova-cyan hover:underline inline-flex items-center gap-1"
                            >
                              {target.primaryLabel} — {target.secondaryLabel}
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          ) : (
                            <span className="font-mono text-nova-text">
                              {getArtifactTypeLabel(link.targetArtifactType)}: {target.primaryLabel}
                            </span>
                          )}
                        </div>
                        {link.description && (
                          <p className="text-[11px] text-nova-text-dim">{link.description}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Incoming */}
            <div className="p-4 rounded-xl bg-nova-bg/50 border border-nova-border space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-nova-text">
                <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                <span>Incoming Relationships ({incoming.length})</span>
              </div>
              {incoming.length === 0 ? (
                <p className="text-xs text-nova-text-muted">No incoming relationships recorded.</p>
              ) : (
                <ul className="space-y-2.5">
                  {incoming.map((link) => {
                    const source = resolveArtifactDisplay(
                      link.sourceArtifactType,
                      link.sourceArtifactId,
                      requirementsMap
                    );
                    return (
                      <li
                        key={link.id}
                        className="p-3 rounded-lg bg-nova-surface border border-nova-border text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-medium">
                            {getLinkTypeLabel(link.linkType)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] border ${
                              link.status === 'ACTIVE'
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                            }`}
                          >
                            {getLinkStatusLabel(link.status)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          {source.requirement ? (
                            <Link
                              href={`/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(source.requirement.id)}`}
                              className="font-mono font-semibold text-nova-cyan hover:underline inline-flex items-center gap-1"
                            >
                              {source.primaryLabel} — {source.secondaryLabel}
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          ) : (
                            <span className="font-mono text-nova-text">
                              {getArtifactTypeLabel(link.sourceArtifactType)}: {source.primaryLabel}
                            </span>
                          )}
                        </div>
                        {link.description && (
                          <p className="text-[11px] text-nova-text-dim">{link.description}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      <CreateTraceabilityLinkModal
        open={createOpen}
        projectId={projectId}
        requirements={projectRequirements.length > 0 ? projectRequirements : [requirement]}
        defaultSourceRequirementId={requirement.id}
        onClose={() => setCreateOpen(false)}
        onCreated={() => loadRelationships()}
      />
    </section>
  );
}
