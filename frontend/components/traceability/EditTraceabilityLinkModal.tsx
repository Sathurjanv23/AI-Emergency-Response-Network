'use client';

import { useState, useEffect } from 'react';
import {
  TraceabilityLinkItem,
  traceabilityApi,
  normalizeTraceabilityError,
} from '@/lib/api/client';
import { getArtifactTypeLabel, getLinkTypeLabel } from '@/lib/traceability-utils';
import { X, Loader2, AlertTriangle, Edit3 } from 'lucide-react';

interface EditTraceabilityLinkModalProps {
  open: boolean;
  projectId: string;
  link: TraceabilityLinkItem | null;
  onClose: () => void;
  onUpdated: (updated: TraceabilityLinkItem) => void;
}

export function EditTraceabilityLinkModal({
  open,
  projectId,
  link,
  onClose,
  onUpdated,
}: EditTraceabilityLinkModalProps) {
  const [description, setDescription] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open && link) {
      setDescription(link.description || '');
      setError(null);
      setSubmitting(false);
    }
  }, [open, link]);

  if (!open || !link) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (description.trim().length > 1000) {
      setError('Description must not exceed 1000 characters.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const res = await traceabilityApi.updateLink(projectId, link.id, {
        description: description.trim(),
      });
      if (res.success && res.data) {
        onUpdated(res.data);
        onClose();
      } else {
        setError(res.message || 'Failed to update relationship description.');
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
      aria-labelledby="edit-link-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-nova-border bg-nova-surface shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-nova-border">
          <div className="flex items-center gap-2">
            <Edit3 className="w-5 h-5 text-nova-cyan" />
            <h2 id="edit-link-modal-title" className="text-lg font-semibold text-nova-text">
              Edit Relationship Description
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Read-only immutable identity context */}
          <div className="p-3 rounded-lg bg-nova-bg/70 border border-nova-border text-xs space-y-1.5">
            <div className="text-nova-text-muted uppercase tracking-wider text-[10px]">
              Immutable Relationship Identity
            </div>
            <div className="flex flex-wrap items-center gap-2 text-nova-text">
              <span className="font-mono">
                {getArtifactTypeLabel(link.sourceArtifactType)}: {link.sourceArtifactId}
              </span>
              <span className="px-2 py-0.5 rounded bg-nova-cyan/10 text-nova-cyan font-semibold">
                {getLinkTypeLabel(link.linkType)}
              </span>
              <span className="font-mono">
                {getArtifactTypeLabel(link.targetArtifactType)}: {link.targetArtifactId}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="edit-link-description" className="block text-xs font-medium text-nova-text-dim mb-1.5">
              Description
            </label>
            <textarea
              id="edit-link-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Describe the rationale for this traceability link..."
              className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
            />
            <div className="text-right text-[11px] text-nova-text-muted mt-1">{description.length}/1000</div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-nova-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-nova-border bg-nova-surface2 hover:bg-nova-bg text-xs font-medium text-nova-text transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-nova-cyan text-nova-bg text-xs font-semibold hover:bg-nova-cyan-dim transition disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {submitting ? 'Saving...' : 'Save Description'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
