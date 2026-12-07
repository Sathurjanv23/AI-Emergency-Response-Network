'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { TraceabilityWorkspace } from '@/components/traceability/TraceabilityWorkspace';

function TraceabilityPageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = typeof params?.id === 'string' ? params.id : '';
  const initialTab = searchParams?.get('tab');
  const focusRequirementId = searchParams?.get('focusRequirementId');

  return (
    <TraceabilityWorkspace
      projectId={projectId}
      initialTab={initialTab}
      initialFocusRequirementId={focusRequirementId}
    />
  );
}

export default function ProjectTraceabilityPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-nova-bg text-nova-text flex items-center justify-center">
          <div className="text-sm text-nova-text-dim">Loading traceability workspace...</div>
        </div>
      }
    >
      <TraceabilityPageContent />
    </Suspense>
  );
}
