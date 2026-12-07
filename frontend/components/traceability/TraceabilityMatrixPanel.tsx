'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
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
  buildTraceabilityMatrixRows,
  filterAndSortMatrixRows,
  computeMatrixCoverageSummary,
  TraceabilityMatrixRow,
} from '@/lib/traceability-matrix';
import { buildRequirementsLookup, paginateTraceabilityLinks, resolveArtifactDisplay } from '@/lib/traceability-relationships';
import { getArtifactTypeLabel, getLinkTypeLabel } from '@/lib/traceability-utils';
import { buildExportFilename, buildMatrixCsv, triggerCsvDownload } from '@/lib/traceability-export';
import {
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Table2,
  X,
  Download,
} from 'lucide-react';

interface TraceabilityMatrixPanelProps {
  projectId: string;
  requirements: RequirementItem[];
  links: TraceabilityLinkItem[];
  initialLinkTypeFilter?: TraceabilityLinkType | 'ALL' | 'UNLINKED';
}

export function TraceabilityMatrixPanel({
  projectId,
  requirements,
  links,
  initialLinkTypeFilter = 'ALL',
}: TraceabilityMatrixPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [linkTypeFilter, setLinkTypeFilter] = useState<TraceabilityLinkType | 'ALL' | 'UNLINKED'>(
    initialLinkTypeFilter
  );
  const [artifactTypeFilter, setArtifactTypeFilter] = useState<TraceabilityArtifactType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<TraceabilityLinkStatus | 'ALL'>('ACTIVE');
  const [sortBy, setSortBy] = useState<'requirementKey' | 'title' | 'status' | 'activeLinkCount'>(
    'requirementKey'
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [selectedRow, setSelectedRow] = useState<TraceabilityMatrixRow | null>(null);
  const pageSize = 15;

  useEffect(() => {
    setLinkTypeFilter(initialLinkTypeFilter);
  }, [initialLinkTypeFilter]);

  const requirementsMap = useMemo(() => buildRequirementsLookup(requirements), [requirements]);

  const coverage = useMemo(
    () => computeMatrixCoverageSummary(requirements, links),
    [requirements, links]
  );

  const matrixRows = useMemo(
    () => buildTraceabilityMatrixRows(requirements, links, statusFilter),
    [requirements, links, statusFilter]
  );

  const filteredRows = useMemo(
    () =>
      filterAndSortMatrixRows(matrixRows, {
        searchQuery,
        linkType: linkTypeFilter,
        artifactType: artifactTypeFilter,
        linkStatus: statusFilter,
        sortBy,
        sortOrder,
      }),
    [matrixRows, searchQuery, linkTypeFilter, artifactTypeFilter, statusFilter, sortBy, sortOrder]
  );

  const paginated = useMemo(
    () => paginateTraceabilityLinks(filteredRows, page, pageSize),
    [filteredRows, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, linkTypeFilter, artifactTypeFilter, statusFilter, sortBy, sortOrder]);

  const toggleSort = (col: 'requirementKey' | 'title' | 'status' | 'activeLinkCount') => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
  };

  const renderCellBadges = (cellLinks: TraceabilityLinkItem[], reqId: string, emptyLabel: string) => {
    if (cellLinks.length === 0) {
      return <span className="text-nova-text-muted text-[11px]">{emptyLabel}</span>;
    }

    const preview = cellLinks.slice(0, 3);
    const remaining = cellLinks.length - preview.length;

    return (
      <div className="flex flex-wrap gap-1">
        {preview.map((l) => {
          const isSource = l.sourceArtifactType === 'REQUIREMENT' && l.sourceArtifactId === reqId;
          const peerType = isSource ? l.targetArtifactType : l.sourceArtifactType;
          const peerId = isSource ? l.targetArtifactId : l.sourceArtifactId;
          const resolved = resolveArtifactDisplay(peerType, peerId, requirementsMap);
          return (
            <span
              key={l.id}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono border ${
                l.status === 'ACTIVE'
                  ? 'bg-nova-bg border-nova-border text-nova-text'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
              }`}
              title={`${getArtifactTypeLabel(peerType)}: ${resolved.primaryLabel}`}
            >
              {resolved.primaryLabel}
            </span>
          );
        })}
        {remaining > 0 && (
          <span className="px-1.5 py-0.5 rounded text-[11px] bg-nova-surface2 text-nova-text-dim">
            +{remaining} more
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Coverage Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-emerald-400">Linked Reqs</span>
          <p className="text-xl font-bold font-display text-emerald-400 mt-1">{coverage.withActiveLinks}</p>
          <span className="text-[11px] text-nova-text-muted">Active relationships</span>
        </div>
        <div className="p-3.5 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-amber-400">Unlinked Reqs</span>
          <p className="text-xl font-bold font-display text-amber-400 mt-1">{coverage.withoutActiveLinks}</p>
          <span className="text-[11px] text-nova-text-muted">No active links</span>
        </div>
        <div className="p-3.5 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-nova-cyan">Dependencies</span>
          <p className="text-xl font-bold font-display text-nova-cyan mt-1">{coverage.withDependencyLinks}</p>
          <span className="text-[11px] text-nova-text-muted">Depends On / Blocks</span>
        </div>
        <div className="p-3.5 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-sky-400">Verification Refs</span>
          <p className="text-xl font-bold font-display text-sky-400 mt-1">{coverage.withVerificationRefs}</p>
          <span className="text-[11px] text-nova-text-muted">Unverified test refs</span>
        </div>
        <div className="p-3.5 rounded-xl bg-nova-surface border border-nova-border">
          <span className="text-[11px] uppercase tracking-wider text-violet-400">Impl. Refs</span>
          <p className="text-xl font-bold font-display text-violet-400 mt-1">{coverage.withImplementationRefs}</p>
          <span className="text-[11px] text-nova-text-muted">Unverified code/PR refs</span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="p-4 rounded-xl border border-nova-border bg-nova-surface flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-nova-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search requirement key or title..."
            aria-label="Search traceability matrix"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs sm:text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
          />
        </div>

        <select
          value={linkTypeFilter}
          onChange={(e) =>
            setLinkTypeFilter(e.target.value as TraceabilityLinkType | 'ALL' | 'UNLINKED')
          }
          aria-label="Filter matrix by relationship type"
          className="px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text"
        >
          <option value="ALL">All Relationships</option>
          <option value="UNLINKED">Unlinked Only</option>
          {TRACEABILITY_LINK_TYPES.map((lt) => (
            <option key={lt} value={lt}>
              {getLinkTypeLabel(lt)}
            </option>
          ))}
        </select>

        <select
          value={artifactTypeFilter}
          onChange={(e) => setArtifactTypeFilter(e.target.value as TraceabilityArtifactType | 'ALL')}
          aria-label="Filter matrix by artifact type"
          className="px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text"
        >
          <option value="ALL">All Artifact Types</option>
          {TRACEABILITY_ARTIFACT_TYPES.map((at) => (
            <option key={at} value={at}>
              {getArtifactTypeLabel(at)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TraceabilityLinkStatus | 'ALL')}
          aria-label="Filter matrix by link status"
          className="px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-xs text-nova-text"
        >
          <option value="ACTIVE">Active Links</option>
          <option value="INACTIVE">Inactive Links</option>
          <option value="ALL">All Link Statuses</option>
        </select>

        {(searchQuery || linkTypeFilter !== 'ALL' || artifactTypeFilter !== 'ALL' || statusFilter !== 'ACTIVE') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setLinkTypeFilter('ALL');
              setArtifactTypeFilter('ALL');
              setStatusFilter('ACTIVE');
            }}
            className="px-3 py-2 rounded-lg border border-nova-border text-xs text-nova-cyan hover:bg-nova-surface2 transition"
          >
            Clear Filters
          </button>
        )}

        <button
          type="button"
          disabled={filteredRows.length === 0}
          onClick={() => {
            const scopeLabel = `${statusFilter.toLowerCase()}-${linkTypeFilter.toLowerCase()}`;
            const csv = buildMatrixCsv(filteredRows, requirementsMap, scopeLabel);
            const filename = buildExportFilename(projectId, 'matrix', scopeLabel);
            triggerCsvDownload(csv, filename);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs text-nova-text transition disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5 text-nova-cyan" />
          Export Matrix CSV
        </button>
      </div>

      {/* Matrix Table */}
      {paginated.items.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-nova-border bg-nova-surface/40 space-y-2">
          <Table2 className="w-8 h-8 text-nova-text-muted mx-auto" />
          <p className="text-sm font-medium text-nova-text">No requirements match the matrix filters</p>
        </div>
      ) : (
        <div className="rounded-xl border border-nova-border bg-nova-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[920px]">
            <thead>
              <tr className="border-b border-nova-border bg-nova-surface2/60 text-nova-text-dim uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('requirementKey')}
                    className="inline-flex items-center gap-1 hover:text-nova-cyan"
                  >
                    Requirement <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th scope="col" className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-nova-cyan"
                  >
                    Req Status <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th scope="col" className="py-3 px-4">Depends On</th>
                <th scope="col" className="py-3 px-4">Blocks</th>
                <th scope="col" className="py-3 px-4">Verified By (Refs)</th>
                <th scope="col" className="py-3 px-4">Implemented By (Refs)</th>
                <th scope="col" className="py-3 px-4">Related</th>
                <th scope="col" className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('activeLinkCount')}
                    className="inline-flex items-center gap-1 hover:text-nova-cyan"
                  >
                    Coverage <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nova-border">
              {paginated.items.map((row) => {
                const isSelected = selectedRow?.requirement.id === row.requirement.id;
                return (
                  <tr
                    key={row.requirement.id}
                    tabIndex={0}
                    onClick={() => setSelectedRow(row)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRow(row);
                      }
                    }}
                    className={`cursor-pointer transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-nova-cyan/50 ${
                      isSelected ? 'bg-nova-cyan/10' : 'hover:bg-nova-surface2/40'
                    }`}
                  >
                    <td className="py-3 px-4 max-w-[230px]">
                      <div className="font-mono font-semibold text-nova-cyan">{row.requirement.requirementKey}</div>
                      <div className="text-nova-text truncate" title={row.requirement.title}>
                        {row.requirement.title}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[11px] border border-nova-border bg-nova-bg text-nova-text-dim">
                        {row.requirement.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">{renderCellBadges(row.dependsOnLinks, row.requirement.id, '—')}</td>
                    <td className="py-3 px-4">{renderCellBadges(row.blockingLinks, row.requirement.id, '—')}</td>
                    <td className="py-3 px-4">{renderCellBadges(row.verificationLinks, row.requirement.id, 'None')}</td>
                    <td className="py-3 px-4">{renderCellBadges(row.implementationLinks, row.requirement.id, 'None')}</td>
                    <td className="py-3 px-4">{renderCellBadges(row.relatedLinks, row.requirement.id, '—')}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {row.hasActiveLinks ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {row.activeLinkCount} active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          <XCircle className="w-3.5 h-3.5" />
                          Unlinked
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {paginated.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-nova-text-dim">
          <span>
            Page {paginated.page} of {paginated.totalPages} ({filteredRows.length} requirements)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={paginated.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 disabled:opacity-40"
              aria-label="Previous matrix page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={paginated.page >= paginated.totalPages}
              onClick={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 disabled:opacity-40"
              aria-label="Next matrix page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Row Detail Inspection Panel */}
      {selectedRow && (
        <div className="p-5 rounded-xl border border-nova-cyan/30 bg-nova-surface space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-nova-cyan">{selectedRow.requirement.requirementKey}</div>
              <h3 className="text-base font-semibold text-nova-text">{selectedRow.requirement.title}</h3>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(selectedRow.requirement.id)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold hover:bg-nova-cyan-dim transition"
              >
                Open Requirement <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                aria-label="Close inspection panel"
                className="p-1.5 rounded-lg border border-nova-border text-nova-text-dim hover:text-nova-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-lg bg-nova-bg/60 border border-nova-border space-y-2">
              <div className="font-semibold text-nova-text">
                Outgoing Relationships ({selectedRow.outgoingLinks.length})
              </div>
              {selectedRow.outgoingLinks.length === 0 ? (
                <p className="text-nova-text-muted">No outgoing relationships.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedRow.outgoingLinks.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2">
                      <span className="font-mono text-nova-text">
                        [{getLinkTypeLabel(l.linkType)}] → {l.targetArtifactId}
                      </span>
                      <span className="text-[11px] text-nova-text-dim">{l.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-3 rounded-lg bg-nova-bg/60 border border-nova-border space-y-2">
              <div className="font-semibold text-nova-text">
                Incoming Relationships ({selectedRow.incomingLinks.length})
              </div>
              {selectedRow.incomingLinks.length === 0 ? (
                <p className="text-nova-text-muted">No incoming relationships.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedRow.incomingLinks.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2">
                      <span className="font-mono text-nova-text">
                        {l.sourceArtifactId} → [{getLinkTypeLabel(l.linkType)}]
                      </span>
                      <span className="text-[11px] text-nova-text-dim">{l.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-amber-300/90 pt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Verification and implementation references indicate recorded links, not automated test execution or build confirmation.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
