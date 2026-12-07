'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  RequirementItem,
  TRACEABILITY_LINK_TYPES,
  TraceabilityLinkItem,
  TraceabilityLinkStatus,
  TraceabilityLinkType,
} from '@/lib/api/client';
import {
  buildRequirementsLookup,
  filterTraceabilityLinks,
  paginateTraceabilityLinks,
  resolveArtifactDisplay,
} from '@/lib/traceability-relationships';
import {
  formatTraceabilityDate,
  getArtifactTypeLabel,
  getLinkStatusLabel,
  getLinkTypeLabel,
} from '@/lib/traceability-utils';
import {
  buildExportFilename,
  buildRelationshipsCsv,
  triggerCsvDownload,
} from '@/lib/traceability-export';
import { CreateTraceabilityLinkModal } from './CreateTraceabilityLinkModal';
import { EditTraceabilityLinkModal } from './EditTraceabilityLinkModal';
import { LinkLifecycleModal } from './LinkLifecycleModal';
import {
  Plus,
  Search,
  RefreshCw,
  Edit3,
  Power,
  PowerOff,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Link2,
  Download,
} from 'lucide-react';

interface RelationshipsPanelProps {
  projectId: string;
  links: TraceabilityLinkItem[];
  requirements: RequirementItem[];
  onRefresh: () => void;
  initialStatusFilter?: TraceabilityLinkStatus | 'ALL';
  initialLinkTypeFilter?: TraceabilityLinkType | 'ALL';
}

export function RelationshipsPanel({
  projectId,
  links,
  requirements,
  onRefresh,
  initialStatusFilter = 'ALL',
  initialLinkTypeFilter = 'ALL',
}: RelationshipsPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [linkTypeFilter, setLinkTypeFilter] = useState<TraceabilityLinkType | 'ALL'>(initialLinkTypeFilter);
  const [statusFilter, setStatusFilter] = useState<TraceabilityLinkStatus | 'ALL'>(initialStatusFilter);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [createOpen, setCreateOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<TraceabilityLinkItem | null>(null);
  const [lifecycleTarget, setLifecycleTarget] = useState<{
    link: TraceabilityLinkItem;
    action: 'deactivate' | 'reactivate';
  } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    setLinkTypeFilter(initialLinkTypeFilter);
  }, [initialLinkTypeFilter]);

  const requirementsMap = useMemo(() => buildRequirementsLookup(requirements), [requirements]);

  const filteredLinks = useMemo(
    () =>
      filterTraceabilityLinks(links, requirementsMap, {
        searchQuery,
        linkType: linkTypeFilter,
        status: statusFilter,
      }),
    [links, requirementsMap, searchQuery, linkTypeFilter, statusFilter]
  );

  const paginated = useMemo(
    () => paginateTraceabilityLinks(filteredLinks, page, pageSize),
    [filteredLinks, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, linkTypeFilter, statusFilter]);

  const handleSuccessFeedback = (msg: string) => {
    setFeedback(msg);
    onRefresh();
  };

  const handleExportCsv = () => {
    const scopeParts = [
      statusFilter === 'ALL' ? 'all-statuses' : statusFilter.toLowerCase(),
      linkTypeFilter === 'ALL' ? 'all-types' : linkTypeFilter.toLowerCase(),
      searchQuery.trim() ? 'filtered' : 'full',
    ];
    const scopeLabel = scopeParts.join('-');
    const csv = buildRelationshipsCsv(filteredLinks, requirementsMap, scopeLabel);
    const filename = buildExportFilename(projectId, 'relationships', scopeLabel);
    triggerCsvDownload(csv, filename);
    setFeedback(`Exported ${filteredLinks.length} relationships (${scopeLabel}) to ${filename}.`);
  };

  return (
    <div className="space-y-4">
      {/* Action & Filter Toolbar */}
      <div className="p-4 rounded-xl border border-nova-border bg-nova-surface flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-nova-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search across all project links (keys, IDs, descriptions)..."
              aria-label="Search traceability relationships"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs sm:text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
            />
          </div>

          <select
            value={linkTypeFilter}
            onChange={(e) => setLinkTypeFilter(e.target.value as TraceabilityLinkType | 'ALL')}
            aria-label="Filter by relationship type"
            className="px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs sm:text-sm text-nova-text"
          >
            <option value="ALL">All Types</option>
            {TRACEABILITY_LINK_TYPES.map((lt) => (
              <option key={lt} value={lt}>
                {getLinkTypeLabel(lt)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TraceabilityLinkStatus | 'ALL')}
            aria-label="Filter by link status"
            className="px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs sm:text-sm text-nova-text"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLinks.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-nova-cyan" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition"
          >
            <RefreshCw className="w-3.5 h-3.5 text-nova-cyan" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold hover:bg-nova-cyan-dim transition shadow-md shadow-nova-cyan/15"
          >
            <Plus className="w-4 h-4" />
            New Relationship
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-emerald-200 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Results Summary */}
      <div className="flex items-center justify-between text-xs text-nova-text-dim px-1">
        <span>
          Showing {paginated.items.length} of {filteredLinks.length} matching relationships (project total: {links.length})
        </span>
        {(searchQuery || linkTypeFilter !== 'ALL' || statusFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setLinkTypeFilter('ALL');
              setStatusFilter('ALL');
            }}
            className="text-nova-cyan hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Empty Results */}
      {paginated.items.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-nova-border bg-nova-surface/40 space-y-2">
          <Link2 className="w-8 h-8 text-nova-text-muted mx-auto" />
          <p className="text-sm font-medium text-nova-text">No matching relationships found</p>
          <p className="text-xs text-nova-text-dim">
            Adjust your filters or create a new traceability link between project artifacts.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-xl border border-nova-border bg-nova-surface overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-nova-border bg-nova-surface2/60 text-nova-text-dim uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Source Artifact</th>
                  <th className="py-3 px-4">Relationship</th>
                  <th className="py-3 px-4">Target Artifact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nova-border">
                {paginated.items.map((link) => {
                  const src = resolveArtifactDisplay(link.sourceArtifactType, link.sourceArtifactId, requirementsMap);
                  const tgt = resolveArtifactDisplay(link.targetArtifactType, link.targetArtifactId, requirementsMap);
                  return (
                    <tr key={link.id} className="hover:bg-nova-surface2/40 transition">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-nova-text">
                          {src.requirement ? (
                            <Link
                              href={`/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(src.requirement.id)}`}
                              className="text-nova-cyan hover:underline"
                            >
                              {src.primaryLabel}
                            </Link>
                          ) : (
                            src.primaryLabel
                          )}
                        </div>
                        <div className="text-[11px] text-nova-text-dim flex items-center gap-1 mt-0.5">
                          <span>{getArtifactTypeLabel(link.sourceArtifactType)}</span>
                          {!src.isResolved && (
                            <span className="inline-flex items-center gap-0.5 text-amber-400" title="Unverified reference">
                              <AlertCircle className="w-3 h-3" />
                              Unresolved
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 rounded bg-nova-cyan/10 border border-nova-cyan/20 text-nova-cyan font-medium">
                          {getLinkTypeLabel(link.linkType)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-nova-text">
                          {tgt.requirement ? (
                            <Link
                              href={`/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(tgt.requirement.id)}`}
                              className="text-nova-cyan hover:underline"
                            >
                              {tgt.primaryLabel}
                            </Link>
                          ) : (
                            tgt.primaryLabel
                          )}
                        </div>
                        <div className="text-[11px] text-nova-text-dim flex items-center gap-1 mt-0.5">
                          <span>{getArtifactTypeLabel(link.targetArtifactType)}</span>
                          {!tgt.isResolved && (
                            <span className="inline-flex items-center gap-0.5 text-amber-400" title="Unverified external reference">
                              <AlertCircle className="w-3 h-3" />
                              Unresolved
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            link.status === 'ACTIVE'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                              : 'bg-zinc-800/70 border-zinc-700 text-zinc-400'
                          }`}
                        >
                          {getLinkStatusLabel(link.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-[240px]">
                        <p className="text-nova-text-dim truncate" title={link.description || ''}>
                          {link.description || '—'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-nova-text-muted whitespace-nowrap">
                        <div>{formatTraceabilityDate(link.updatedAt)}</div>
                        <div className="text-[10px]">Created: {formatTraceabilityDate(link.createdAt)}</div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingLink(link)}
                            title="Edit description"
                            className="p-1.5 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-nova-text-dim hover:text-nova-cyan transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {link.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() => setLifecycleTarget({ link, action: 'deactivate' })}
                              title="Deactivate relationship"
                              className="p-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 transition"
                            >
                              <PowerOff className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setLifecycleTarget({ link, action: 'reactivate' })}
                              title="Reactivate relationship"
                              className="p-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 transition"
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {paginated.items.map((link) => {
              const src = resolveArtifactDisplay(link.sourceArtifactType, link.sourceArtifactId, requirementsMap);
              const tgt = resolveArtifactDisplay(link.targetArtifactType, link.targetArtifactId, requirementsMap);
              return (
                <div key={link.id} className="p-4 rounded-xl border border-nova-border bg-nova-surface space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-nova-cyan/10 border border-nova-cyan/20 text-nova-cyan font-medium">
                      {getLinkTypeLabel(link.linkType)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        link.status === 'ACTIVE'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-zinc-800/70 border-zinc-700 text-zinc-400'
                      }`}
                    >
                      {getLinkStatusLabel(link.status)}
                    </span>
                  </div>
                  <div className="font-mono text-nova-text">
                    {src.primaryLabel} → {tgt.primaryLabel}
                  </div>
                  <p className="text-nova-text-dim">{link.description || 'No description'}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-nova-border">
                    <span className="text-[11px] text-nova-text-muted">{formatTraceabilityDate(link.updatedAt)}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLink(link)}
                        className="px-2.5 py-1 rounded border border-nova-border bg-nova-surface2 text-nova-text"
                      >
                        Edit
                      </button>
                      {link.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => setLifecycleTarget({ link, action: 'deactivate' })}
                          className="px-2.5 py-1 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300"
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLifecycleTarget({ link, action: 'reactivate' })}
                          className="px-2.5 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        >
                          Reactivate
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {paginated.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-nova-text-dim">
                Page {paginated.page} of {paginated.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={paginated.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={paginated.page >= paginated.totalPages}
                  onClick={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <CreateTraceabilityLinkModal
        open={createOpen}
        projectId={projectId}
        requirements={requirements}
        onClose={() => setCreateOpen(false)}
        onCreated={() => handleSuccessFeedback('Traceability relationship created successfully.')}
      />

      <EditTraceabilityLinkModal
        open={Boolean(editingLink)}
        projectId={projectId}
        link={editingLink}
        onClose={() => setEditingLink(null)}
        onUpdated={() => handleSuccessFeedback('Relationship description updated successfully.')}
      />

      <LinkLifecycleModal
        open={Boolean(lifecycleTarget)}
        projectId={projectId}
        link={lifecycleTarget?.link || null}
        action={lifecycleTarget?.action || 'deactivate'}
        onClose={() => setLifecycleTarget(null)}
        onCompleted={() =>
          handleSuccessFeedback(
            lifecycleTarget?.action === 'reactivate'
              ? 'Traceability relationship reactivated.'
              : 'Traceability relationship deactivated.'
          )
        }
      />
    </div>
  );
}
