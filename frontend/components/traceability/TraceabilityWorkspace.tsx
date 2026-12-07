'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  ProjectItem,
  RequirementItem,
  TraceabilityLinkItem,
  projectsApi,
  requirementsApi,
  traceabilityApi,
  normalizeTraceabilityError,
  NormalizedTraceabilityError,
} from '@/lib/api/client';
import {
  TRACEABILITY_TABS,
  TraceabilityTabId,
  parseTraceabilityTab,
  getNextTabOnKeyDown,
  isStaleRequest,
} from '@/lib/traceability-workspace';
import {
  ArrowLeft,
  GitBranch,
  LayoutDashboard,
  Link2,
  Table2,
  Network,
  RefreshCw,
  AlertTriangle,
  Lock,
  FileCode,
  Clock,
} from 'lucide-react';
import { RelationshipsPanel } from './RelationshipsPanel';
import { TraceabilityMatrixPanel } from './TraceabilityMatrixPanel';
import { TraceabilityGraphPanel } from './TraceabilityGraphPanel';

interface TraceabilityWorkspaceProps {
  projectId: string;
  initialTab?: string | null;
  initialFocusRequirementId?: string | null;
}

const TAB_ICONS: Record<TraceabilityTabId, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  relationships: Link2,
  matrix: Table2,
  graph: Network,
};

export function TraceabilityWorkspace({
  projectId,
  initialTab,
  initialFocusRequirementId,
}: TraceabilityWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TraceabilityTabId>(() => parseTraceabilityTab(initialTab));
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [links, setLinks] = useState<TraceabilityLinkItem[]>([]);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [totalLinks, setTotalLinks] = useState<number>(0);
  const [truncated, setTruncated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<NormalizedTraceabilityError | null>(null);

  const requestSeqRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setActiveTab(parseTraceabilityTab(initialTab));
  }, [initialTab]);

  const loadWorkspaceData = useCallback(async () => {
    if (!projectId) {
      setLoading(false);
      setError({
        status: 404,
        code: 'NOT_FOUND',
        userMessage: 'Project identifier is missing.',
        isNetworkError: false,
        isAborted: false,
      });
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const seq = ++requestSeqRef.current;

    // Clear stale cross-project state immediately
    setProject(null);
    setLinks([]);
    setRequirements([]);
    setTotalLinks(0);
    setTruncated(false);
    setError(null);
    setLoading(true);

    try {
      const [projectRes, linksRes, reqsRes] = await Promise.all([
        projectsApi.getById(projectId),
        traceabilityApi.fetchAllProjectLinks(projectId, { signal: controller.signal }),
        requirementsApi.list(projectId, { page: 1, pageSize: 100 }),
      ]);

      if (isStaleRequest(seq, requestSeqRef.current) || controller.signal.aborted) {
        return;
      }

      if (projectRes.success && projectRes.data) {
        setProject(projectRes.data);
      }

      setLinks(linksRes.items);
      setTotalLinks(linksRes.total);
      setTruncated(linksRes.truncated);

      if (reqsRes.success && Array.isArray(reqsRes.data)) {
        setRequirements(reqsRes.data);
      }
    } catch (err: unknown) {
      if (isStaleRequest(seq, requestSeqRef.current) || controller.signal.aborted) {
        return;
      }
      const normalized = normalizeTraceabilityError(err);
      if (!normalized.isAborted) {
        setError(normalized);
      }
    } finally {
      if (!isStaleRequest(seq, requestSeqRef.current) && !controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [projectId]);

  useEffect(() => {
    loadWorkspaceData();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [loadWorkspaceData]);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, tabId: TraceabilityTabId) => {
    const nextTab = getNextTabOnKeyDown(tabId, event.key);
    if (nextTab) {
      event.preventDefault();
      setActiveTab(nextTab);
      tabButtonRefs.current[nextTab]?.focus();
    }
  };

  const activeCount = links.filter((l) => l.status === 'ACTIVE').length;
  const inactiveCount = links.filter((l) => l.status === 'INACTIVE').length;

  return (
    <div className="min-h-screen bg-nova-bg text-nova-text">
      {/* Top Breadcrumb Bar */}
      <header className="border-b border-nova-border bg-nova-surface/60 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-nova-text-dim min-w-0">
            <Link href="/projects" className="hover:text-nova-cyan transition shrink-0">
              Projects
            </Link>
            <span>/</span>
            <Link
              href={`/projects/${encodeURIComponent(projectId)}`}
              className="text-nova-text-dim hover:text-nova-cyan transition truncate max-w-[140px] sm:max-w-xs"
            >
              {project?.name || projectId}
            </Link>
            <span>/</span>
            <span className="text-nova-text font-semibold shrink-0">Traceability</span>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/requirements`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 text-nova-text text-xs sm:text-sm transition"
            >
              <FileCode className="w-4 h-4 text-nova-cyan" />
              <span className="hidden sm:inline">Requirements</span>
            </Link>
            <button
              type="button"
              onClick={() => loadWorkspaceData()}
              disabled={loading}
              aria-label="Refresh traceability workspace"
              className="p-2 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 text-nova-text-dim hover:text-nova-text transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-nova-cyan' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Workspace Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-nova-border">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-nova-cyan uppercase tracking-wider mb-1">
              <GitBranch className="w-4 h-4" />
              <span>Requirement Traceability Workspace</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-nova-text">
              {project ? `${project.name} — Traceability` : 'Project Traceability'}
            </h1>
            <p className="text-xs sm:text-sm text-nova-text-dim mt-1">
              Inspect bi-directional requirement relationships, dependency chains, verification references, and coverage.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            {project && (
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                  project.status === 'ARCHIVED'
                    ? 'bg-zinc-800/60 border-zinc-700 text-zinc-400'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                }`}
              >
                {project.status}
              </span>
            )}
            <Link
              href={`/projects/${encodeURIComponent(projectId)}`}
              className="px-3 py-1.5 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 text-nova-text text-xs flex items-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-nova-cyan" />
              Project Dashboard
            </Link>
          </div>
        </div>

        {/* Accessible Tab Navigation */}
        <div
          role="tablist"
          aria-label="Traceability Workspace Views"
          className="flex flex-wrap gap-2 border-b border-nova-border pb-3"
        >
          {TRACEABILITY_TABS.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                id={`traceability-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={isSelected}
                aria-controls={`traceability-tabpanel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-nova-cyan/60 ${
                  isSelected
                    ? 'bg-nova-cyan text-nova-bg shadow-md shadow-nova-cyan/15 font-semibold'
                    : 'bg-nova-surface border border-nova-border text-nova-text-dim hover:text-nova-text hover:bg-nova-surface2'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="space-y-4" aria-busy="true" aria-label="Loading traceability workspace">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-nova-surface border border-nova-border animate-pulse" />
              ))}
            </div>
            <div className="h-64 rounded-xl bg-nova-surface border border-nova-border animate-pulse" />
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div
            role="alert"
            className={`p-6 rounded-xl border text-sm space-y-3 ${
              error.status === 403
                ? 'bg-red-950/20 border-red-800/40 text-red-200'
                : 'bg-nova-surface border-red-800/50 text-nova-text'
            }`}
          >
            <div className="flex items-center gap-3">
              {error.status === 403 ? (
                <Lock className="w-5 h-5 text-red-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <h2 className="font-semibold text-base">
                {error.status === 401
                  ? 'Authentication Required'
                  : error.status === 403
                  ? 'Access Denied'
                  : error.status === 404
                  ? 'Resource Not Found'
                  : 'Unable to Load Traceability Workspace'}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-nova-text-dim">{error.userMessage}</p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => loadWorkspaceData()}
                className="px-4 py-2 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold hover:bg-nova-cyan-dim transition"
              >
                Retry
              </button>
              <Link
                href="/projects"
                className="px-4 py-2 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-surface text-xs text-nova-text transition"
              >
                Back to Projects
              </Link>
            </div>
          </div>
        )}

        {/* Loaded Workspace Content */}
        {!loading && !error && (
          <div
            id={`traceability-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`traceability-tab-${activeTab}`}
            className="space-y-6"
          >
            {truncated && (
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-300">
                Showing the first {links.length} of {totalLinks} traceability links due to pagination safety bounds.
              </div>
            )}

            {/* Empty State Banner when project has no links */}
            {links.length === 0 && (
              <div className="p-8 text-center rounded-xl border border-dashed border-nova-border bg-nova-surface/40 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-nova-cyan/10 text-nova-cyan mx-auto flex items-center justify-center">
                  <GitBranch className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-nova-text">No Traceability Relationships Yet</h2>
                <p className="text-xs sm:text-sm text-nova-text-dim max-w-md mx-auto">
                  This project currently has {requirements.length} requirement{requirements.length === 1 ? '' : 's'} and 0
                  recorded traceability links.
                </p>
                <div className="pt-2">
                  <Link
                    href={`/projects/${encodeURIComponent(projectId)}/requirements`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-nova-border bg-nova-surface hover:bg-nova-surface2 text-xs font-medium text-nova-text transition"
                  >
                    <FileCode className="w-4 h-4 text-nova-cyan" />
                    Browse Project Requirements
                  </Link>
                </div>
              </div>
            )}

            {/* Tab Panels */}
            {activeTab === 'relationships' ? (
              <RelationshipsPanel
                projectId={projectId}
                links={links}
                requirements={requirements}
                onRefresh={loadWorkspaceData}
              />
            ) : activeTab === 'matrix' ? (
              <TraceabilityMatrixPanel
                projectId={projectId}
                requirements={requirements}
                links={links}
              />
            ) : activeTab === 'graph' ? (
              <TraceabilityGraphPanel
                projectId={projectId}
                requirements={requirements}
                links={links}
                initialFocusRequirementId={initialFocusRequirementId}
              />
            ) : (
              <div className="p-6 rounded-xl border border-nova-border bg-nova-surface space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-nova-text">
                      {TRACEABILITY_TABS.find((t) => t.id === activeTab)?.label} View
                    </h2>
                    <p className="text-xs text-nova-text-dim mt-0.5">
                      {TRACEABILITY_TABS.find((t) => t.id === activeTab)?.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-nova-surface2 border border-nova-border text-nova-text-dim">
                    <Clock className="w-3.5 h-3.5 text-nova-cyan" />
                    Module Preview
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="p-4 rounded-lg bg-nova-bg/60 border border-nova-border">
                    <span className="text-[11px] uppercase tracking-wider text-nova-text-dim">Project Requirements</span>
                    <p className="text-2xl font-bold font-display text-nova-text mt-1">{requirements.length}</p>
                  </div>
                  <div className="p-4 rounded-lg bg-nova-bg/60 border border-nova-border">
                    <span className="text-[11px] uppercase tracking-wider text-emerald-400">Active Links</span>
                    <p className="text-2xl font-bold font-display text-emerald-400 mt-1">{activeCount}</p>
                  </div>
                  <div className="p-4 rounded-lg bg-nova-bg/60 border border-nova-border">
                    <span className="text-[11px] uppercase tracking-wider text-zinc-400">Inactive Links</span>
                    <p className="text-2xl font-bold font-display text-zinc-400 mt-1">{inactiveCount}</p>
                  </div>
                </div>

                <p className="text-xs text-nova-text-dim pt-2 border-t border-nova-border">
                  Interactive {activeTab} controls are being delivered in the next Feature 07 increments.
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
