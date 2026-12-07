'use client';

import { useState } from 'react';
import {
  TraceabilityLinkItem,
  traceabilityApi,
  normalizeTraceabilityError,
} from '@/lib/api/client';
import { getLinkTypeLabel } from '@/lib/traceability-utils';
import { AlertTriangle, Power, PowerOff, Loader2, X } from 'lucide-react';

interface LinkLifecycleModalProps {
  open: boolean;
  projectId: string;
  link: TraceabilityLinkItem | null;
  action: 'deactivate' | 'reactivate';
  onClose: () => void;
  onCompleted: (updated: TraceabilityLinkItem) => void;
}

export function LinkLifecycleModal({
  open,
  projectId,
  link,
  action,
  onClose,
  onCompleted,
}: LinkLifecycleModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !link) return null;

  const isDeactivate = action === 'deactivate';

  const handleConfirm = async () => {
    if (submitting) return;
    try {
      setSubmitting(true);
      setError(null);
      const res = isDeactivate
        ? await traceabilityApi.deactivateLink(projectId, link.id)
        : await traceabilityApi.reactivateLink(projectId, link.id);

      if (res.success && res.data) {
        onCompleted(res.data);
        onClose();
      } else {
        setError(res.message || `Failed to ${action} traceability link.`);
      }
    } catch (err: unknown) {
      setError(normalizeTraceabilityError(err).userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lifecycle-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-nova-border bg-nova-surface shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-nova-border">
          <div className="flex items-center gap-2">
            {isDeactivate ? (
              <PowerOff className="w-5 h-5 text-amber-400" />
            ) : (
              <Power className="w-5 h-5 text-emerald-400" />
            )}
            <h2 id="lifecycle-modal-title" className="text-base font-semibold text-nova-text">
              {isDeactivate ? 'Deactivate Traceability Link' : 'Reactivate Traceability Link'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-nova-text-dim hover:text-nova-text hover:bg-nova-surface2 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-sm text-nova-text-dim">
            {isDeactivate
              ? 'Deactivating this relationship marks it INACTIVE and excludes it from active coverage and cycle checks. You can reactivate it later without losing history.'
              : 'Reactivating this relationship restores it to ACTIVE status after verifying no circular dependencies were introduced.'}
          </p>

          <div className="p-3 rounded-lg bg-nova-bg/70 border border-nova-border text-xs font-mono text-nova-text">
            {link.sourceArtifactId} — [{getLinkTypeLabel(link.linkType)}] → {link.targetArtifactId}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs font-medium text-nova-text transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition disabled:opacity-50 ${
                isDeactivate
                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
              }`}
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {submitting
                ? isDeactivate
                  ? 'Deactivating...'
                  : 'Reactivating...'
                : isDeactivate
                ? 'Confirm Deactivate'
                : 'Confirm Reactivate'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
