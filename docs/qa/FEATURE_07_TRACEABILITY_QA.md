# Feature 07 — Traceability Frontend QA & Security Report

**Feature:** Requirement Traceability Matrix & Interactive Graph Visualization  
**Developer:** Sathu (`Sathurjanv23`)  
**Reviewer:** Janu (`januka-karunakaran`)  
**Scope:** Stacked increments `07.1.1` through `07.3.1`

---

## 1. Automated Test Coverage

All frontend unit, integration, and security tests execute via `node scripts/run-tests.mjs` (using `ts-test-loader.mjs` to transpile and execute actual TypeScript modules under mocked `fetch` and `localStorage`).

| Area | Verification Scope |
|---|---|
| `07.1.1` Typed API Client | All 10 endpoints, HTTP verbs, URL encoding, JWT headers, pagination clamping (`<= 100`), error normalization (`400/401/403/404/409/500`, network), compatibility rules, self-link check |
| `07.1.2` Workspace & Navigation | Tab list (`overview`, `relationships`, `matrix`, `graph`), query param parsing, keyboard navigation (`ArrowLeft/Right/Home/End`), stale-request sequence guard |
| `07.1.3` Relationship Management | Artifact resolution, external unresolved labeling, project-wide search & filtering, pagination, validation |
| `07.1.4` Traceability Matrix | Matrix row categorization, `UNLINKED` & artifact filtering, sorting, coverage summary counts |
| `07.1.5` Requirement Detail Panel | Incoming/outgoing queries, connected requirement & graph deep-link URLs |
| `07.2.1` Graph Foundation | Deterministic `type:id` node IDs & `link:id` edge IDs, all 5 artifact types, all 5 edge types, no silent edge collapsing |
| `07.2.2` Graph Interactions | Graph filtering, cycle-safe `computeBoundedNeighborhood` on cyclic `RELATED_TO`, `maxVisitedNodes` bound, `MAX_GRAPH_LINKS` truncation |
| `07.2.3` Coverage Overview | Zero-requirement `0%` safety, `DEPRECATED` exclusion, duplicate link non-double-counting |
| `07.2.4` Secure CSV Exports | RFC-4180 quoting, Unicode preservation, formula injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), scope-tagged filenames |
| `07.3.1` Integration & Security | End-to-end mocked workflow (load, create, 409 conflict, edit, deactivate, reactivate, matrix, graph, export, 401/403, empty project, stale cross-project guard) |

> **Honesty Note:** Frontend tests use mocked `fetch` and `localStorage` rather than a live browser E2E runner or live MongoDB Atlas cluster. Backend tests (`mvn clean test`) verify the Spring Boot layer with mocked repositories.

---

## 2. Security Verification Checklist

- [x] **Project-scoped requests:** All endpoints target `/api/projects/{projectId}/traceability-links...` with `encodeURIComponent`.
- [x] **Centralized JWT authentication:** Uses `apiFetch` + `getAuthToken()` (`nova_token`). No duplicate auth storage.
- [x] **No credential or secret exposure:** Verified zero hardcoded tokens/secrets and CSV exports never include auth headers or tokens.
- [x] **No unsafe HTML rendering:** React JSX text escaping only; zero `dangerouslySetInnerHTML` usage in traceability components.
- [x] **Safe CSV exports:** Neutralizes `=`, `+`, `-`, `@`, `\t`, `\r` prefixes with `'`.
- [x] **No client-controlled audit metadata:** `CreateTraceabilityLinkPayload` and `UpdateTraceabilityLinkPayload` exclude `id`, `projectId`, `status`, `createdBy`, `createdAt`, `updatedAt`.
- [x] **401 / 403 handling:** Mapped to safe sign-in / access-denied messages without leaking project data.
- [x] **Backend remains authoritative:** Frontend validation mirrors backend rules for UX, while `400` and `409` backend responses are surfaced faithfully.

---

## 3. Known Limitations

- Concurrent dependency creation may bypass graph-wide cycle detection on the backend.
- Backend repository tests are mock-based.
- External artifact identifiers (`TEST_CASE`, `CODE_REFERENCE`, `GITHUB_COMMIT`, `GITHUB_PULL_REQUEST`) are not verified against external systems.
- Existing deployed MongoDB collections may require index migration review.
- Links reference `requirementId` rather than `requirementVersionId`.
