'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  RequirementItem,
  TRACEABILITY_ARTIFACT_TYPES,
  TRACEABILITY_LINK_TYPES,
  TraceabilityArtifactType,
  TraceabilityLinkItem,
  TraceabilityLinkType,
  traceabilityApi,
  normalizeTraceabilityError,
} from '@/lib/api/client';
import {
  getArtifactTypeLabel,
  getLinkTypeLabel,
  getAllowedTargetArtifactTypes,
  getAllowedSourceArtifactTypes,
  isExternalArtifactType,
  validateCreateTraceabilityLinkInput,
} from '@/lib/traceability-utils';
import { X, Loader2, AlertTriangle, Link2, Info } from 'lucide-react';

interface CreateTraceabilityLinkModalProps {
  open: boolean;
  projectId: string;
  requirements: RequirementItem[];
  defaultSourceRequirementId?: string;
  onClose: () => void;
  onCreated: (created: TraceabilityLinkItem) => void;
}

export function CreateTraceabilityLinkModal({
  open,
  projectId,
  requirements,
  defaultSourceRequirementId,
  onClose,
  onCreated,
}: CreateTraceabilityLinkModalProps) {
  const [linkType, setLinkType] = useState<TraceabilityLinkType>('DEPENDS_ON');
  const [sourceType, setSourceType] = useState<TraceabilityArtifactType>('REQUIREMENT');
  const [sourceId, setSourceId] = useState<string>('');
  const [targetType, setTargetType] = useState<TraceabilityArtifactType>('REQUIREMENT');
  const [targetId, setTargetId] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setLinkType('DEPENDS_ON');
      setSourceType('REQUIREMENT');
      setSourceId(defaultSourceRequirementId || '');
      setTargetType('REQUIREMENT');
      setTargetId('');
      setDescription('');
      setFieldErrors({});
      setSubmitError(null);
      setSubmitting(false);
    }
  }, [open, defaultSourceRequirementId]);

  const allowedSourceTypes = useMemo(() => getAllowedSourceArtifactTypes(linkType), [linkType]);
  const allowedTargetTypes = useMemo(
    () => getAllowedTargetArtifactTypes(linkType, sourceType),
    [linkType, sourceType]
  );

  const handleLinkTypeChange = (nextLinkType: TraceabilityLinkType) => {
    setLinkType(nextLinkType);
    const nextAllowedSources = getAllowedSourceArtifactTypes(nextLinkType);
    const nextSourceType = nextAllowedSources.includes(sourceType) ? sourceType : nextAllowedSources[0];
    if (nextSourceType !== sourceType) {
      setSourceType(nextSourceType);
      setSourceId('');
    }
    const nextAllowedTargets = getAllowedTargetArtifactTypes(nextLinkType, nextSourceType);
    if (!nextAllowedTargets.includes(targetType)) {
      setTargetType(nextAllowedTargets[0] || 'REQUIREMENT');
      setTargetId('');
    }
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleSourceTypeChange = (nextSourceType: TraceabilityArtifactType) => {
    setSourceType(nextSourceType);
    setSourceId('');
    const nextAllowedTargets = getAllowedTargetArtifactTypes(linkType, nextSourceType);
    if (!nextAllowedTargets.includes(targetType)) {
      setTargetType(nextAllowedTargets[0] || 'REQUIREMENT');
      setTargetId('');
    }
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleTargetTypeChange = (nextTargetType: TraceabilityArtifactType) => {
    setTargetType(nextTargetType);
    setTargetId('');
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const validation = validateCreateTraceabilityLinkInput({
      sourceArtifactType: sourceType,
      sourceArtifactId: sourceId,
      targetArtifactType: targetType,
      targetArtifactId: targetId,
      linkType,
      description,
    });

    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    try {
      setSubmitting(true);
      setFieldErrors({});
      setSubmitError(null);

      const res = await traceabilityApi.createLink(projectId, {
        sourceArtifactType: sourceType,
        sourceArtifactId: sourceId.trim(),
        targetArtifactType: targetType,
        targetArtifactId: targetId.trim(),
        linkType,
        ...(description.trim() ? { description: description.trim() } : {}),
      });

      if (res.success && res.data) {
        onCreated(res.data);
        onClose();
      } else {
        setSubmitError(res.message || 'Failed to create traceability link.');
      }
    } catch (err: unknown) {
      const normalized = normalizeTraceabilityError(err);
      setSubmitError(normalized.userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const hasExternalSelection = isExternalArtifactType(sourceType) || isExternalArtifactType(targetType);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-link-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-nova-border bg-nova-surface shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-nova-border">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-nova-cyan" />
            <h2 id="create-link-modal-title" className="text-lg font-semibold text-nova-text">
              Create Traceability Relationship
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {submitError && (
            <div role="alert" className="p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Relationship Type */}
          <div>
            <label htmlFor="create-link-type" className="block text-xs font-medium text-nova-text-dim mb-1.5">
              Relationship Type
            </label>
            <select
              id="create-link-type"
              value={linkType}
              onChange={(e) => handleLinkTypeChange(e.target.value as TraceabilityLinkType)}
              className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
            >
              {TRACEABILITY_LINK_TYPES.map((lt) => (
                <option key={lt} value={lt}>
                  {getLinkTypeLabel(lt)} ({lt})
                </option>
              ))}
            </select>
            {fieldErrors.linkType && (
              <p className="text-xs text-red-400 mt-1">{fieldErrors.linkType}</p>
            )}
          </div>

          {/* Source Artifact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-source-type" className="block text-xs font-medium text-nova-text-dim mb-1.5">
                Source Artifact Type
              </label>
              <select
                id="create-source-type"
                value={sourceType}
                onChange={(e) => handleSourceTypeChange(e.target.value as TraceabilityArtifactType)}
                className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
              >
                {TRACEABILITY_ARTIFACT_TYPES.filter((t) => allowedSourceTypes.includes(t)).map((t) => (
                  <option key={t} value={t}>
                    {getArtifactTypeLabel(t)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="create-source-id" className="block text-xs font-medium text-nova-text-dim mb-1.5">
                Source Artifact
              </label>
              {sourceType === 'REQUIREMENT' ? (
                <select
                  id="create-source-id"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
                >
                  <option value="">Select requirement...</option>
                  {requirements.map((req) => (
                    <option key={req.id} value={req.id}>
                      {req.requirementKey} — {req.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="create-source-id"
                  type="text"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  placeholder="e.g. TC-101, src/auth.ts, commit-sha"
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
                />
              )}
              {fieldErrors.sourceArtifactId && (
                <p className="text-xs text-red-400 mt-1">{fieldErrors.sourceArtifactId}</p>
              )}
            </div>
          </div>

          {/* Target Artifact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-target-type" className="block text-xs font-medium text-nova-text-dim mb-1.5">
                Target Artifact Type
              </label>
              <select
                id="create-target-type"
                value={targetType}
                onChange={(e) => handleTargetTypeChange(e.target.value as TraceabilityArtifactType)}
                className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
              >
                {TRACEABILITY_ARTIFACT_TYPES.filter((t) => allowedTargetTypes.includes(t)).map((t) => (
                  <option key={t} value={t}>
                    {getArtifactTypeLabel(t)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="create-target-id" className="block text-xs font-medium text-nova-text-dim mb-1.5">
                Target Artifact
              </label>
              {targetType === 'REQUIREMENT' ? (
                <select
                  id="create-target-id"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
                >
                  <option value="">Select requirement...</option>
                  {requirements.map((req) => (
                    <option key={req.id} value={req.id}>
                      {req.requirementKey} — {req.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="create-target-id"
                  type="text"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  placeholder="e.g. TC-101, src/auth.ts, PR#42"
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
                />
              )}
              {fieldErrors.targetArtifactId && (
                <p className="text-xs text-red-400 mt-1">{fieldErrors.targetArtifactId}</p>
              )}
            </div>
          </div>

          {hasExternalSelection && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                External artifact references (Test Case, Code Reference, GitHub Commit/PR) are stored as unverified
                identifiers and are not validated against external systems.
              </span>
            </div>
          )}

          {/* Description */}
          <div>
            <label htmlFor="create-link-description" className="block text-xs font-medium text-nova-text-dim mb-1.5">
              Description (Optional)
            </label>
            <textarea
              id="create-link-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Explain the rationale or context for this relationship..."
              className="w-full px-3 py-2 rounded-lg bg-nova-bg border border-nova-border text-sm text-nova-text focus:outline-none focus:ring-2 focus:ring-nova-cyan/50"
            />
            <div className="flex justify-between text-[11px] text-nova-text-muted mt-1">
              <span>{fieldErrors.description || ''}</span>
              <span>{description.length}/1000</span>
            </div>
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
              {submitting ? 'Creating...' : 'Create Relationship'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
