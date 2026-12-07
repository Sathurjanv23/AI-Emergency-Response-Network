# ReqTrace AI — Feature 07: Requirement Traceability Matrix & Interactive Graph Visualization

## 1. Feature Overview

Feature 07 delivers the complete frontend module for ReqTrace AI's **Requirement Traceability Matrix & Interactive Graph Visualization**, integrating directly with the Feature 06.1 Spring Boot & MongoDB Atlas backend (`/api/projects/{projectId}/traceability-links`).

Key capabilities:
- **Typed API Foundation:** Strict TypeScript client covering all 10 backend endpoints with centralized JWT authentication, URL encoding, pagination metadata preservation, and normalized error handling (`400`, `401`, `403`, `404`, `409`, `500`, network/abort).
- **Project Traceability Workspace:** Accessible tabbed workspace (`/projects/[id]/traceability`) integrated into Project Dashboard and Requirements navigation, with stale-request protection (`AbortController` + monotonic sequence guard) on project switches.
- **Relationship Management & Lifecycle:** Project-wide search, relationship type & status filtering, pagination, creation modal with backend-aligned compatibility rules & self-link prevention, description-only edit modal, and confirmation-gated deactivate/reactivate lifecycle actions.
- **Requirement Traceability Matrix:** Categorized requirement-to-artifact matrix (`DEPENDS_ON`, `BLOCKS`, `VERIFIED_BY`, `IMPLEMENTED_BY`, `RELATED_TO`), sorting, filtering, bounded pagination, and row inspection panel.
- **Requirement Detail Integration:** Dedicated **Traceability Links** tab inside `RequirementDetailsView` showing incoming/outgoing relationships, connected requirement links, and shortcuts to Create, Matrix, and Graph views.
- **Interactive Dependency Graph:** Built with `@xyflow/react` (React Flow), supporting all 5 artifact types and all 5 relationship types, directional edges, MiniMap, zoom/pan/fit/reset controls, node/edge inspection, cycle-safe bounded neighborhood exploration (`1`-hop / `2`-hop), and an accessible relationship list alternative.
- **Coverage Overview:** Accurate project coverage metrics and relationship type distributions with explicit distinction between recorded references and verified test/code execution.
- **Secure CSV Exports:** Filtered CSV exports for Relationships and Matrix views with RFC-4180 escaping, UTF-8 BOM Unicode support, and spreadsheet formula injection protection.

---

## 2. Architecture & Component Structure

### API & Domain Logic (`frontend/lib/`)
- `frontend/lib/api/traceability.ts` — Typed API client (`traceabilityApi`), enums, error normalizer (`normalizeTraceabilityError`), and paginated `fetchAllProjectLinks`.
- `frontend/lib/api/client.ts` — `ApiError` subclass preserving HTTP status and error code; re-exports `traceabilityApi`.
- `frontend/lib/traceability-utils.ts` — Relationship compatibility rules, self-link validation, payload validation, and display labels.
- `frontend/lib/traceability-workspace.ts` — Tab metadata, keyboard navigation, and stale-request guard helpers.
- `frontend/lib/traceability-relationships.ts` — Artifact resolution, project-wide search/filtering, and pagination helpers.
- `frontend/lib/traceability-matrix.ts` — Matrix row transformation, sorting, filtering, and coverage summary calculations.
- `frontend/lib/traceability-graph.ts` — Deterministic node/edge transformation (`type:id` / `link:id`), layered layout, graph filtering, and cycle-safe `computeBoundedNeighborhood`.
- `frontend/lib/traceability-coverage.ts` — Project coverage percentage and distribution calculations.
- `frontend/lib/traceability-export.ts` — RFC-4180 CSV escaping, formula injection neutralization, and Blob download helper.

### UI Components (`frontend/components/traceability/` & `frontend/app/projects/[id]/traceability/`)
- `frontend/app/projects/[id]/traceability/page.tsx` — App Router entry point with `Suspense` boundary for `useSearchParams`.
- `TraceabilityWorkspace.tsx` — Main workspace shell, ARIA tablist, loading/error/empty states, and cross-tab navigation shortcuts.
- `TraceabilityOverviewPanel.tsx` — Coverage hero card, metric cards, distribution bars, and filtered view shortcuts.
- `RelationshipsPanel.tsx` — Searchable, filterable, paginated relationship table/cards + CSV export.
- `CreateTraceabilityLinkModal.tsx` — Accessible creation form with compatibility constraints and external artifact notice.
- `EditTraceabilityLinkModal.tsx` — Description-only editor preserving immutable link identity.
- `LinkLifecycleModal.tsx` — Confirmation dialog for soft-deactivation (`INACTIVE`) and reactivation (`ACTIVE`).
- `TraceabilityMatrixPanel.tsx` — Semantic matrix table, sorting, filtering, row inspection, and CSV export.
- `RequirementRelationshipsPanel.tsx` — Integrated into `RequirementDetailsView.tsx` as the **Traceability Links** tab.
- `TraceabilityGraphPanel.tsx` & `ArtifactGraphNode.tsx` — Interactive `@xyflow/react` graph canvas, MiniMap, inspector panels, and accessible list alternative.

---

## 3. Coverage Calculation Definition

$$\text{Coverage (\%)} = \begin{cases} 0 & \text{if } |\text{Eligible}| = 0 \\ \text{round}\left(\frac{|\{r \in \text{Eligible} \mid r \text{ has } \ge 1 \text{ ACTIVE link}\}|}{|\text{Eligible}|} \times 100, 1\right) & \text{otherwise} \end{cases}$$

- **Included:** All project requirements whose status is not `DEPRECATED`.
- **Excluded:** `DEPRECATED` requirements (reported transparently in the UI).
- **Duplicate links:** Multiple active links on the same requirement count once toward covered requirements.
- **Truthful labeling:** `VERIFIED_BY` and `IMPLEMENTED_BY` links represent *recorded references* only, never executed/passing tests or verified code deployments.

---

## 4. Authentication & Security Model

- All requests use `apiFetch` with centralized `Bearer` JWT from `getAuthToken()` (`localStorage.getItem('nova_token')`).
- Every route is project-scoped (`/api/projects/{projectId}/traceability-links...`) with `encodeURIComponent` applied to path parameters.
- `401 Unauthorized` prompts sign-in; `403 Forbidden` displays an access-denied message without leaking project data.
- React JSX text rendering prevents XSS; no `dangerouslySetInnerHTML` is used.
- CSV exports prefix leading `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` to neutralize spreadsheet formula injection, and never include JWTs or credentials.

---

## 5. Known Backend Limitations

1. **Concurrent dependency creation:** Concurrent `DEPENDS_ON`/`BLOCKS` requests may bypass graph-wide BFS cycle detection without distributed locking.
2. **Mock-based repository tests:** Existing backend repository tests are mock-based rather than live MongoDB Atlas integration tests.
3. **Incomplete external artifact validation:** `TEST_CASE`, `CODE_REFERENCE`, `GITHUB_COMMIT`, and `GITHUB_PULL_REQUEST` identifiers are stored as unverified string references; the UI explicitly labels them as unverified.
4. **Index migration:** Existing deployed MongoDB collections may require index migration review for `project_source_target_type_unique_idx`.
5. **Requirement-level linking:** Traceability links reference `requirementId` rather than specific `requirementVersionId` snapshots.

---

## 6. Manual Verification Instructions

1. Start Spring Boot backend (`mvn spring-boot:run`) and Next.js frontend (`npm run dev`).
2. Sign in as a project owner, open a project, and click **Traceability** from the Project Dashboard or Requirements page.
3. Verify **Overview** metrics, **Relationships** CRUD/deactivate/reactivate + CSV export, **Matrix** filtering/sorting/inspection + CSV export, **Graph** pan/zoom/node/edge inspection + Accessible List, and the **Traceability Links** tab on a Requirement Detail page.

---

## 7. Feature 08 Handover Notes (AI Conflict Detection)

For Janu's upcoming Feature 08 (AI Conflict Detection & Impact Analysis):
- **Graph & Relationship Data:** Reuse `traceabilityApi.fetchAllProjectLinks` and `computeBoundedNeighborhood` / `transformToTraceabilityGraph` in `frontend/lib/traceability-graph.ts`.
- **UI Extension Points:** `TraceabilityWorkspace.tsx` supports adding a dedicated AI Conflict / Impact tab or badge overlays on `ArtifactGraphNode.tsx` (`GraphNodeData`).
- **Distinction:** Feature 07 graph traversal is strictly deterministic structural neighborhood exploration (1-hop / 2-hop BFS) and is intentionally not labeled as AI change impact analysis.
