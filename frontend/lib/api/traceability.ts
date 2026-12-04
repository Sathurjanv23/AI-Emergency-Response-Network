import { apiFetch, ApiResponseWrapper } from './client';

export const TRACEABILITY_ARTIFACT_TYPES = [
  'REQUIREMENT',
  'TEST_CASE',
  'CODE_REFERENCE',
  'GITHUB_COMMIT',
  'GITHUB_PULL_REQUEST',
] as const;

export type TraceabilityArtifactType = (typeof TRACEABILITY_ARTIFACT_TYPES)[number];

export const TRACEABILITY_LINK_TYPES = [
  'DEPENDS_ON',
  'BLOCKS',
  'VERIFIED_BY',
  'IMPLEMENTED_BY',
  'RELATED_TO',
] as const;

export type TraceabilityLinkType = (typeof TRACEABILITY_LINK_TYPES)[number];

export const TRACEABILITY_LINK_STATUSES = ['ACTIVE', 'INACTIVE'] as const;

export type TraceabilityLinkStatus = (typeof TRACEABILITY_LINK_STATUSES)[number];

export interface TraceabilityLinkItem {
  id: string;
  projectId: string;
  sourceArtifactType: TraceabilityArtifactType;
  sourceArtifactId: string;
  targetArtifactType: TraceabilityArtifactType;
  targetArtifactId: string;
  linkType: TraceabilityLinkType;
  status: TraceabilityLinkStatus;
  description?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTraceabilityLinkPayload {
  sourceArtifactType: TraceabilityArtifactType;
  sourceArtifactId: string;
  targetArtifactType: TraceabilityArtifactType;
  targetArtifactId: string;
  linkType: TraceabilityLinkType;
  description?: string;
}

export interface UpdateTraceabilityLinkPayload {
  description?: string;
}

export interface TraceabilityPaginationMeta {
  total: number;
  page?: number;
  pageSize?: number;
}

export interface ListTraceabilityLinksParams {
  status?: TraceabilityLinkStatus;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

export interface OutgoingTraceabilityLinksParams {
  sourceArtifactType: TraceabilityArtifactType;
  sourceArtifactId: string;
  status?: TraceabilityLinkStatus;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

export interface IncomingTraceabilityLinksParams {
  targetArtifactType: TraceabilityArtifactType;
  targetArtifactId: string;
  status?: TraceabilityLinkStatus;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

export interface ByTypeTraceabilityLinksParams {
  linkType: TraceabilityLinkType;
  status?: TraceabilityLinkStatus;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

export interface NormalizedTraceabilityError {
  status: number;
  code: string;
  userMessage: string;
  isNetworkError: boolean;
  isAborted: boolean;
}

export const DEFAULT_TRACEABILITY_PAGE_SIZE = 20;
export const MAX_TRACEABILITY_PAGE_SIZE = 100;

function normalizePageParams(page?: number, pageSize?: number): { page?: number; pageSize?: number } {
  const result: { page?: number; pageSize?: number } = {};
  if (typeof page === 'number' && Number.isFinite(page)) {
    result.page = Math.max(0, Math.floor(page));
  }
  if (typeof pageSize === 'number' && Number.isFinite(pageSize) && pageSize > 0) {
    result.pageSize = Math.min(Math.floor(pageSize), MAX_TRACEABILITY_PAGE_SIZE);
  }
  return result;
}

function buildTraceabilityQuery(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      searchParams.append(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

function normalizeLinkItem(item: TraceabilityLinkItem): TraceabilityLinkItem {
  return {
    ...item,
    description: item.description ?? null,
    createdBy: item.createdBy || '',
    createdAt: item.createdAt || '',
    updatedAt: item.updatedAt || '',
  };
}

function normalizeListResponse(
  res: ApiResponseWrapper<TraceabilityLinkItem[] | null | undefined>,
  fallbackPage?: number,
  fallbackPageSize?: number
): ApiResponseWrapper<TraceabilityLinkItem[]> & { meta: TraceabilityPaginationMeta } {
  const items = Array.isArray(res.data) ? res.data.map(normalizeLinkItem) : [];
  const total = typeof res.meta?.total === 'number' ? res.meta.total : items.length;
  const page = typeof res.meta?.page === 'number' ? res.meta.page : fallbackPage;
  const pageSize = typeof res.meta?.pageSize === 'number' ? res.meta.pageSize : fallbackPageSize;

  return {
    ...res,
    data: items,
    meta: {
      total,
      page,
      pageSize,
    },
  };
}

function normalizeSingleResponse(
  res: ApiResponseWrapper<TraceabilityLinkItem>
): ApiResponseWrapper<TraceabilityLinkItem> {
  return {
    ...res,
    data: res.data ? normalizeLinkItem(res.data) : res.data,
  };
}

export function mapTraceabilityApiError(
  status: number,
  backendMessage?: string,
  backendCode?: string
): NormalizedTraceabilityError {
  const safeMsg = backendMessage?.trim();

  switch (status) {
    case 400:
      return {
        status: 400,
        code: backendCode || 'BAD_REQUEST',
        userMessage: safeMsg || 'Invalid traceability link request. Please check your inputs.',
        isNetworkError: false,
        isAborted: false,
      };
    case 401:
      return {
        status: 401,
        code: backendCode || 'UNAUTHORIZED',
        userMessage: 'Authentication required. Please sign in to manage traceability links.',
        isNetworkError: false,
        isAborted: false,
      };
    case 403:
      return {
        status: 403,
        code: backendCode || 'FORBIDDEN',
        userMessage: 'Access denied. You do not have permission to access traceability for this project.',
        isNetworkError: false,
        isAborted: false,
      };
    case 404:
      return {
        status: 404,
        code: backendCode || 'NOT_FOUND',
        userMessage: safeMsg || 'The requested traceability link, requirement, or project was not found.',
        isNetworkError: false,
        isAborted: false,
      };
    case 409:
      return {
        status: 409,
        code: backendCode || 'CONFLICT',
        userMessage: safeMsg || 'Conflict: This relationship already exists or creates a circular dependency.',
        isNetworkError: false,
        isAborted: false,
      };
    case 500:
    case 502:
    case 503:
      return {
        status,
        code: backendCode || 'SERVER_ERROR',
        userMessage: 'Server error while processing traceability request. Please try again shortly.',
        isNetworkError: false,
        isAborted: false,
      };
    default:
      return {
        status,
        code: backendCode || 'UNKNOWN_ERROR',
        userMessage: safeMsg || 'An unexpected error occurred while communicating with the traceability service.',
        isNetworkError: false,
        isAborted: false,
      };
  }
}

export function normalizeTraceabilityError(error: unknown): NormalizedTraceabilityError {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return {
      status: 0,
      code: 'ABORTED',
      userMessage: 'Request was cancelled.',
      isNetworkError: false,
      isAborted: true,
    };
  }

  if (error instanceof Error && error.name === 'AbortError') {
    return {
      status: 0,
      code: 'ABORTED',
      userMessage: 'Request was cancelled.',
      isNetworkError: false,
      isAborted: true,
    };
  }

  if (error && typeof error === 'object') {
    const errObj = error as { status?: unknown; code?: unknown; message?: unknown; name?: unknown };
    if (typeof errObj.status === 'number' && errObj.status > 0) {
      return mapTraceabilityApiError(
        errObj.status,
        typeof errObj.message === 'string' ? errObj.message : undefined,
        typeof errObj.code === 'string' ? errObj.code : undefined
      );
    }

    const msg = typeof errObj.message === 'string' ? errObj.message : '';
    const lower = msg.toLowerCase();

    if (
      errObj.name === 'TypeError' ||
      lower.includes('failed to fetch') ||
      lower.includes('networkerror') ||
      lower.includes('network request failed') ||
      lower.includes('econnrefused')
    ) {
      return {
        status: 0,
        code: 'NETWORK_ERROR',
        userMessage: 'Unable to reach the traceability server. Check your connection and try again.',
        isNetworkError: true,
        isAborted: false,
      };
    }

    if (lower.includes('401') || lower.includes('unauthorized') || lower.includes('authentication required')) {
      return mapTraceabilityApiError(401, msg);
    }
    if (lower.includes('403') || lower.includes('forbidden') || lower.includes('access denied')) {
      return mapTraceabilityApiError(403, msg);
    }
    if (lower.includes('404') || lower.includes('not found')) {
      return mapTraceabilityApiError(404, msg);
    }
    if (lower.includes('409') || lower.includes('circular') || lower.includes('already exists') || lower.includes('conflict')) {
      return mapTraceabilityApiError(409, msg);
    }
    if (lower.includes('400') || lower.includes('invalid') || lower.includes('required') || lower.includes('self-referencing')) {
      return mapTraceabilityApiError(400, msg);
    }
    if (lower.includes('500') || lower.includes('internal server')) {
      return mapTraceabilityApiError(500, msg);
    }

    return {
      status: 0,
      code: 'UNKNOWN_ERROR',
      userMessage: msg || 'An unexpected error occurred.',
      isNetworkError: false,
      isAborted: false,
    };
  }

  return {
    status: 0,
    code: 'UNKNOWN_ERROR',
    userMessage: 'An unexpected error occurred.',
    isNetworkError: false,
    isAborted: false,
  };
}

function basePath(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/traceability-links`;
}

export const traceabilityApi = {
  /**
   * 1. POST /api/projects/{projectId}/traceability-links
   */
  createLink: async (
    projectId: string,
    payload: CreateTraceabilityLinkPayload
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem>> => {
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem>>(basePath(projectId), {
      method: 'POST',
      body: JSON.stringify({
        sourceArtifactType: payload.sourceArtifactType,
        sourceArtifactId: payload.sourceArtifactId.trim(),
        targetArtifactType: payload.targetArtifactType,
        targetArtifactId: payload.targetArtifactId.trim(),
        linkType: payload.linkType,
        ...(payload.description !== undefined ? { description: payload.description.trim() } : {}),
      }),
    });
    return normalizeSingleResponse(res);
  },

  /**
   * 2. GET /api/projects/{projectId}/traceability-links
   */
  listLinks: async (
    projectId: string,
    params?: ListTraceabilityLinksParams
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem[]> & { meta: TraceabilityPaginationMeta }> => {
    const { page, pageSize } = normalizePageParams(params?.page, params?.pageSize);
    const qs = buildTraceabilityQuery({
      status: params?.status,
      page,
      pageSize,
    });
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem[]>>(
      `${basePath(projectId)}${qs}`,
      params?.signal ? { signal: params.signal } : undefined
    );
    return normalizeListResponse(res, page, pageSize);
  },

  /**
   * 3. GET /api/projects/{projectId}/traceability-links/outgoing
   */
  getOutgoingLinks: async (
    projectId: string,
    params: OutgoingTraceabilityLinksParams
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem[]> & { meta: TraceabilityPaginationMeta }> => {
    const { page, pageSize } = normalizePageParams(params.page, params.pageSize);
    const qs = buildTraceabilityQuery({
      sourceArtifactType: params.sourceArtifactType,
      sourceArtifactId: params.sourceArtifactId.trim(),
      status: params.status,
      page,
      pageSize,
    });
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem[]>>(
      `${basePath(projectId)}/outgoing${qs}`,
      params.signal ? { signal: params.signal } : undefined
    );
    return normalizeListResponse(res, page, pageSize);
  },

  /**
   * 4. GET /api/projects/{projectId}/traceability-links/incoming
   */
  getIncomingLinks: async (
    projectId: string,
    params: IncomingTraceabilityLinksParams
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem[]> & { meta: TraceabilityPaginationMeta }> => {
    const { page, pageSize } = normalizePageParams(params.page, params.pageSize);
    const qs = buildTraceabilityQuery({
      targetArtifactType: params.targetArtifactType,
      targetArtifactId: params.targetArtifactId.trim(),
      status: params.status,
      page,
      pageSize,
    });
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem[]>>(
      `${basePath(projectId)}/incoming${qs}`,
      params.signal ? { signal: params.signal } : undefined
    );
    return normalizeListResponse(res, page, pageSize);
  },

  /**
   * 5. GET /api/projects/{projectId}/traceability-links/by-type
   */
  getLinksByType: async (
    projectId: string,
    params: ByTypeTraceabilityLinksParams
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem[]> & { meta: TraceabilityPaginationMeta }> => {
    const { page, pageSize } = normalizePageParams(params.page, params.pageSize);
    const qs = buildTraceabilityQuery({
      linkType: params.linkType,
      status: params.status,
      page,
      pageSize,
    });
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem[]>>(
      `${basePath(projectId)}/by-type${qs}`,
      params.signal ? { signal: params.signal } : undefined
    );
    return normalizeListResponse(res, page, pageSize);
  },

  /**
   * 6. GET /api/projects/{projectId}/traceability-links/{linkId}
   */
  getLink: async (
    projectId: string,
    linkId: string,
    signal?: AbortSignal
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem>> => {
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem>>(
      `${basePath(projectId)}/${encodeURIComponent(linkId)}`,
      signal ? { signal } : undefined
    );
    return normalizeSingleResponse(res);
  },

  /**
   * 7. PATCH /api/projects/{projectId}/traceability-links/{linkId}
   */
  updateLink: async (
    projectId: string,
    linkId: string,
    payload: UpdateTraceabilityLinkPayload
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem>> => {
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem>>(
      `${basePath(projectId)}/${encodeURIComponent(linkId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          description: payload.description !== undefined ? payload.description.trim() : '',
        }),
      }
    );
    return normalizeSingleResponse(res);
  },

  /**
   * 8. PATCH /api/projects/{projectId}/traceability-links/{linkId}/deactivate
   */
  deactivateLink: async (
    projectId: string,
    linkId: string
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem>> => {
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem>>(
      `${basePath(projectId)}/${encodeURIComponent(linkId)}/deactivate`,
      {
        method: 'PATCH',
      }
    );
    return normalizeSingleResponse(res);
  },

  /**
   * 9. PATCH /api/projects/{projectId}/traceability-links/{linkId}/reactivate
   */
  reactivateLink: async (
    projectId: string,
    linkId: string
  ): Promise<ApiResponseWrapper<TraceabilityLinkItem>> => {
    const res = await apiFetch<ApiResponseWrapper<TraceabilityLinkItem>>(
      `${basePath(projectId)}/${encodeURIComponent(linkId)}/reactivate`,
      {
        method: 'PATCH',
      }
    );
    return normalizeSingleResponse(res);
  },

  /**
   * 10. DELETE /api/projects/{projectId}/traceability-links/{linkId}
   */
  deleteLink: async (
    projectId: string,
    linkId: string
  ): Promise<ApiResponseWrapper<null>> => {
    return apiFetch<ApiResponseWrapper<null>>(
      `${basePath(projectId)}/${encodeURIComponent(linkId)}`,
      {
        method: 'DELETE',
      }
    );
  },

  /**
   * Fetch all project links across pages with an explicit safety limit.
   */
  fetchAllProjectLinks: async (
    projectId: string,
    options?: { status?: TraceabilityLinkStatus; maxPages?: number; signal?: AbortSignal }
  ): Promise<{ items: TraceabilityLinkItem[]; total: number; truncated: boolean }> => {
    const maxPages = options?.maxPages ?? 25;
    const allItems: TraceabilityLinkItem[] = [];
    let currentPage = 0;
    let total = 0;
    let truncated = false;

    while (currentPage < maxPages) {
      const res = await traceabilityApi.listLinks(projectId, {
        status: options?.status,
        page: currentPage,
        pageSize: MAX_TRACEABILITY_PAGE_SIZE,
        signal: options?.signal,
      });

      allItems.push(...res.data);
      total = res.meta.total;

      if (allItems.length >= total || res.data.length < MAX_TRACEABILITY_PAGE_SIZE) {
        break;
      }
      currentPage += 1;
      if (currentPage >= maxPages && allItems.length < total) {
        truncated = true;
      }
    }

    return { items: allItems, total, truncated };
  },
};
