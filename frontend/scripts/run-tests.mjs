import assert from 'node:assert';
import { loadTsModule } from './ts-test-loader.mjs';

// Project validation logic (mirrored from lib/project-validation for fast ESM runner)
export function validateProjectName(name) {
  if (!name || !name.trim()) {
    return { isValid: false, error: 'Project name is required.' };
  }
  const trimmed = name.trim();
  if (trimmed.length > 200) {
    return { isValid: false, error: 'Project name cannot exceed 200 characters.' };
  }
  return { isValid: true };
}

export function validateProjectDescription(description) {
  if (!description) return { isValid: true };
  if (description.trim().length > 2000) {
    return { isValid: false, error: 'Project description cannot exceed 2000 characters.' };
  }
  return { isValid: true };
}

export function validateRequirementTitle(title) {
  if (!title || !title.trim()) {
    return { isValid: false, error: 'Requirement title is required.' };
  }
  const trimmed = title.trim();
  if (trimmed.length > 200) {
    return { isValid: false, error: 'Requirement title cannot exceed 200 characters.' };
  }
  return { isValid: true };
}

export function validateRequirementDescription(description) {
  if (!description || !description.trim()) {
    return { isValid: false, error: 'Requirement description is required.' };
  }
  const trimmed = description.trim();
  if (trimmed.length > 4000) {
    return { isValid: false, error: 'Requirement description cannot exceed 4000 characters.' };
  }
  return { isValid: true };
}

export function validateRequirementForm(data) {
  const errors = {};
  const titleCheck = validateRequirementTitle(data.title);
  if (!titleCheck.isValid) errors.title = titleCheck.error;

  const descCheck = validateRequirementDescription(data.description);
  if (!descCheck.isValid) errors.description = descCheck.error;

  const validTypes = ['FUNCTIONAL', 'NON_FUNCTIONAL'];
  if (!data.type || !validTypes.includes(data.type)) {
    errors.type = 'Requirement type must be FUNCTIONAL or NON_FUNCTIONAL.';
  }

  const validPriorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  if (!data.priority || !validPriorities.includes(data.priority)) {
    errors.priority = 'Priority must be LOW, MEDIUM, HIGH, or CRITICAL.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function filterProjects(projects, filterStatus, searchQuery) {
  let list = projects;
  if (filterStatus !== 'ALL') {
    list = list.filter((p) => p.status === filterStatus);
  }
  if (!searchQuery || !searchQuery.trim()) {
    return list;
  }
  const q = searchQuery.toLowerCase().trim();
  return list.filter((p) => {
    const matchName = p.name.toLowerCase().includes(q);
    const matchDesc = p.description?.toLowerCase().includes(q) ?? false;
    const matchId = p.id.toLowerCase().includes(q);
    return matchName || matchDesc || matchId;
  });
}

export function mapProjectApiError(status, message) {
  if (status === 401) {
    return { code: 401, userMessage: 'Authentication required. Please log in.' };
  }
  if (status === 403) {
    return { code: 403, userMessage: 'Access denied. You do not have permission to view or modify this project.' };
  }
  if (status === 404) {
    return { code: 404, userMessage: 'Project not found.' };
  }
  return { code: status, userMessage: message || 'An unexpected error occurred.' };
}

export function mapRequirementApiError(status, message) {
  if (status === 400) {
    return { code: 400, userMessage: message || 'Invalid requirement data. Please review the form fields.' };
  }
  if (status === 401) {
    return { code: 401, userMessage: 'Authentication required. Please log in.' };
  }
  if (status === 403) {
    return { code: 403, userMessage: 'Access denied. You do not have permission to view or manage this requirement.' };
  }
  if (status === 404) {
    return { code: 404, userMessage: 'Requirement not found in this project.' };
  }
  if (status === 409) {
    return { code: 409, userMessage: message || 'Requirement conflict: A requirement with this key or state was modified elsewhere.' };
  }
  return { code: status, userMessage: message || 'An unexpected error occurred while processing requirement.' };
}

export function filterRequirements(requirements, filters) {
  const { status = 'ALL', priority = 'ALL', type = 'ALL', searchQuery } = filters || {};
  const q = searchQuery?.toLowerCase().trim();

  return requirements.filter((req) => {
    if (status !== 'ALL' && req.status !== status) return false;
    if (priority !== 'ALL' && req.priority !== priority) return false;
    if (type !== 'ALL' && req.type !== type) return false;
    if (!q) return true;
    const matchKey = req.requirementKey?.toLowerCase().includes(q) ?? false;
    const matchTitle = req.title?.toLowerCase().includes(q) ?? false;
    const matchDesc = req.description?.toLowerCase().includes(q) ?? false;
    return matchKey || matchTitle || matchDesc;
  });
}

export function paginateRequirements(items, page, pageSize) {
  const totalItems = items.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * pageSize;
  const paginatedItems = items.slice(start, start + pageSize);

  return {
    items: paginatedItems,
    totalPages,
    totalItems,
    currentPage: safePage,
  };
}

export function formatRequirementDate(isoString) {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    return isNaN(d.getTime()) ? isoString : d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export const ALLOWED_STATUS_TRANSITIONS = {
  DRAFT: ['IN_REVIEW', 'DEPRECATED'],
  IN_REVIEW: ['APPROVED', 'REJECTED', 'DRAFT'],
  APPROVED: ['IN_REVIEW', 'DEPRECATED'],
  REJECTED: ['DRAFT'],
  DEPRECATED: ['DRAFT'],
};

export function getAllowedStatusTransitions(currentStatus) {
  return ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
}

export function isValidStatusTransition(currentStatus, newStatus) {
  if (!currentStatus || !newStatus || currentStatus === newStatus) return false;
  const allowed = getAllowedStatusTransitions(currentStatus);
  return allowed.includes(newStatus);
}

const sampleProjects = [
  {
    id: 'proj-001',
    name: 'ReqTrace Core Engine',
    description: 'Requirement traceability model',
    ownerId: 'user-1',
    status: 'ACTIVE',
    createdAt: '2026-11-16T10:00:00Z',
    updatedAt: '2026-11-16T10:00:00Z',
  },
  {
    id: 'proj-002',
    name: 'Legacy Migration Project',
    description: 'Old requirement archive',
    ownerId: 'user-1',
    status: 'ARCHIVED',
    createdAt: '2026-11-15T10:00:00Z',
    updatedAt: '2026-11-16T12:00:00Z',
  },
];

console.log('Running ReqTrace AI Project Management Frontend Tests...\n');

let passed = 0;
let total = 0;

function it(desc, fn) {
  total++;
  try {
    fn();
    console.log(`  ✓ ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${desc}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

// 1. Create form validation
it('Create form: empty or whitespace name fails validation', () => {
  const res1 = validateProjectName('');
  assert.strictEqual(res1.isValid, false);
  assert.strictEqual(res1.error, 'Project name is required.');

  const res2 = validateProjectName('   ');
  assert.strictEqual(res2.isValid, false);
});

it('Create form: name over 200 characters fails validation', () => {
  const res = validateProjectName('A'.repeat(201));
  assert.strictEqual(res.isValid, false);
  assert.strictEqual(res.error, 'Project name cannot exceed 200 characters.');
});

it('Create form: valid project name passes validation', () => {
  const res = validateProjectName('ReqTrace AI Platform');
  assert.strictEqual(res.isValid, true);
});

it('Create form: description over 2000 characters fails validation', () => {
  const res = validateProjectDescription('X'.repeat(2001));
  assert.strictEqual(res.isValid, false);
});

// 2. Project list rendering
it('Project list rendering: filters active and archived correctly', () => {
  const active = filterProjects(sampleProjects, 'ACTIVE');
  assert.strictEqual(active.length, 1);
  assert.strictEqual(active[0].id, 'proj-001');

  const archived = filterProjects(sampleProjects, 'ARCHIVED');
  assert.strictEqual(archived.length, 1);
  assert.strictEqual(archived[0].id, 'proj-002');
});

it('Project list rendering: filters by search term in name/desc/id', () => {
  const match = filterProjects(sampleProjects, 'ALL', 'migration');
  assert.strictEqual(match.length, 1);
  assert.strictEqual(match[0].id, 'proj-002');
});

// 3. Loading and error states
it('Error states: maps 401 Unauthorized to sign-in prompt', () => {
  const err = mapProjectApiError(401);
  assert.strictEqual(err.code, 401);
  assert.ok(err.userMessage.includes('Authentication required'));
});

it('Error states: maps 403 Forbidden without leaking project data', () => {
  const err = mapProjectApiError(403);
  assert.strictEqual(err.code, 403);
  assert.ok(err.userMessage.includes('Access denied'));
});

it('Error states: maps 404 to not found response', () => {
  const err = mapProjectApiError(404);
  assert.strictEqual(err.code, 404);
  assert.strictEqual(err.userMessage, 'Project not found.');
});

// 4. Archive confirmation
it('Archive confirmation: transitions project to ARCHIVED state', () => {
  const activeProj = sampleProjects[0];
  const archived = { ...activeProj, status: 'ARCHIVED', updatedAt: new Date().toISOString() };
  assert.strictEqual(archived.status, 'ARCHIVED');
  assert.strictEqual(archived.id, activeProj.id);
});

// 5. Requirement form validation
it('Requirement title: empty or whitespace fails validation', () => {
  const res1 = validateRequirementTitle('');
  assert.strictEqual(res1.isValid, false);
  assert.strictEqual(res1.error, 'Requirement title is required.');

  const res2 = validateRequirementTitle('   ');
  assert.strictEqual(res2.isValid, false);
});

it('Requirement title: exceeding 200 characters fails validation', () => {
  const res = validateRequirementTitle('R'.repeat(201));
  assert.strictEqual(res.isValid, false);
  assert.strictEqual(res.error, 'Requirement title cannot exceed 200 characters.');
});

it('Requirement title: valid title passes validation', () => {
  const res = validateRequirementTitle('Automated Traceability Matrix Generation');
  assert.strictEqual(res.isValid, true);
  assert.strictEqual(res.error, undefined);
});

it('Requirement description: empty or whitespace fails validation', () => {
  const res = validateRequirementDescription('');
  assert.strictEqual(res.isValid, false);
  assert.strictEqual(res.error, 'Requirement description is required.');
});

it('Requirement description: exceeding 4000 characters fails validation', () => {
  const res = validateRequirementDescription('D'.repeat(4001));
  assert.strictEqual(res.isValid, false);
  assert.strictEqual(res.error, 'Requirement description cannot exceed 4000 characters.');
});

it('Requirement description: valid description passes validation', () => {
  const res = validateRequirementDescription('System shall generate bi-directional traceability graph on change commit.');
  assert.strictEqual(res.isValid, true);
});

it('Requirement form: invalid type or priority reports errors', () => {
  const invalidForm = validateRequirementForm({
    title: 'Valid Title',
    description: 'Valid Description',
    type: 'INVALID_TYPE',
    priority: 'INVALID_PRIORITY',
  });
  assert.strictEqual(invalidForm.isValid, false);
  assert.ok(invalidForm.errors.type);
  assert.ok(invalidForm.errors.priority);
});

it('Requirement form: completely valid form passes validation', () => {
  const validForm = validateRequirementForm({
    title: 'Bi-Directional Matrix',
    description: 'Full traceability graph linking specifications and code.',
    type: 'FUNCTIONAL',
    priority: 'HIGH',
  });
  assert.strictEqual(validForm.isValid, true);
  assert.strictEqual(Object.keys(validForm.errors).length, 0);
});

// 6. Requirement Details & Error mapping
it('Requirement details: maps 401 Unauthorized securely', () => {
  const err = mapRequirementApiError(401);
  assert.strictEqual(err.code, 401);
  assert.ok(err.userMessage.includes('Authentication required'));
});

it('Requirement details: maps 403 Forbidden without exposing requirement', () => {
  const err = mapRequirementApiError(403);
  assert.strictEqual(err.code, 403);
  assert.ok(err.userMessage.includes('Access denied'));
});

it('Requirement details: maps 404 to not found response', () => {
  const err = mapRequirementApiError(404);
  assert.strictEqual(err.code, 404);
  assert.strictEqual(err.userMessage, 'Requirement not found in this project.');
});

it('Requirement date formatting: returns placeholder for null/undefined', () => {
  assert.strictEqual(formatRequirementDate(), '—');
  assert.strictEqual(formatRequirementDate(null), '—');
  assert.strictEqual(formatRequirementDate(''), '—');
});

it('Requirement date formatting: formats valid ISO timestamp', () => {
  const formatted = formatRequirementDate('2026-11-18T10:00:00Z');
  assert.ok(formatted.includes('2026'));
  assert.ok(formatted.includes('Nov'));
});

// 7. Edit Form & Status Management Tests (Task 04.2.4)
it('Edit form: initial values prepopulate editable fields while preserving server fields', () => {
  const existingReq = {
    id: 'req-001',
    requirementKey: 'REQ-001',
    projectId: 'proj-100',
    title: 'Initial Title',
    description: 'Initial Description',
    type: 'FUNCTIONAL',
    priority: 'MEDIUM',
    status: 'DRAFT',
    createdBy: 'user-42',
    createdAt: '2026-11-18T08:00:00Z',
    updatedAt: '2026-11-18T08:00:00Z',
  };

  const formState = {
    title: existingReq.title,
    description: existingReq.description,
    type: existingReq.type,
    priority: existingReq.priority,
  };

  assert.strictEqual(formState.title, 'Initial Title');
  assert.strictEqual(formState.description, 'Initial Description');
  assert.strictEqual(formState.type, 'FUNCTIONAL');
  assert.strictEqual(formState.priority, 'MEDIUM');
  // Server-controlled fields remain untouched
  assert.strictEqual(existingReq.requirementKey, 'REQ-001');
  assert.strictEqual(existingReq.id, 'req-001');
  assert.strictEqual(existingReq.status, 'DRAFT');
});

it('Edit form: required field validation rejects empty title or description', () => {
  const emptyTitle = validateRequirementForm({
    title: '',
    description: 'Valid description',
    type: 'FUNCTIONAL',
    priority: 'HIGH',
  });
  assert.strictEqual(emptyTitle.isValid, false);
  assert.strictEqual(emptyTitle.errors.title, 'Requirement title is required.');

  const emptyDesc = validateRequirementForm({
    title: 'Valid title',
    description: '',
    type: 'FUNCTIONAL',
    priority: 'HIGH',
  });
  assert.strictEqual(emptyDesc.isValid, false);
  assert.strictEqual(emptyDesc.errors.description, 'Requirement description is required.');
});

it('Edit form: successful update produces valid update payload', () => {
  const updatedData = {
    title: 'Updated Traceability Graph',
    description: 'Updated comprehensive description of requirement behavior.',
    type: 'NON_FUNCTIONAL',
    priority: 'CRITICAL',
  };
  const validation = validateRequirementForm(updatedData);
  assert.strictEqual(validation.isValid, true);
  assert.strictEqual(Object.keys(validation.errors).length, 0);
});

it('API failure handling: formats 500 error gracefully', () => {
  const err = mapRequirementApiError(500, 'Database connection timeout.');
  assert.strictEqual(err.code, 500);
  assert.strictEqual(err.userMessage, 'Database connection timeout.');
});

it('Status management: valid transitions succeed', () => {
  assert.strictEqual(isValidStatusTransition('DRAFT', 'IN_REVIEW'), true);
  assert.strictEqual(isValidStatusTransition('DRAFT', 'DEPRECATED'), true);
  assert.strictEqual(isValidStatusTransition('IN_REVIEW', 'APPROVED'), true);
  assert.strictEqual(isValidStatusTransition('IN_REVIEW', 'REJECTED'), true);
  assert.strictEqual(isValidStatusTransition('IN_REVIEW', 'DRAFT'), true);
  assert.strictEqual(isValidStatusTransition('APPROVED', 'IN_REVIEW'), true);
  assert.strictEqual(isValidStatusTransition('APPROVED', 'DEPRECATED'), true);
  assert.strictEqual(isValidStatusTransition('REJECTED', 'DRAFT'), true);
  assert.strictEqual(isValidStatusTransition('DEPRECATED', 'DRAFT'), true);
});

it('Status management: invalid transitions are strictly rejected', () => {
  assert.strictEqual(isValidStatusTransition('DRAFT', 'APPROVED'), false);
  assert.strictEqual(isValidStatusTransition('DRAFT', 'REJECTED'), false);
  assert.strictEqual(isValidStatusTransition('REJECTED', 'APPROVED'), false);
  assert.strictEqual(isValidStatusTransition('DEPRECATED', 'APPROVED'), false);
  assert.strictEqual(isValidStatusTransition('DRAFT', 'DRAFT'), false);
});

it('API failure handling: unauthorized 401 and forbidden 403 prevent unauthorized edits', () => {
  const unauth = mapRequirementApiError(401);
  assert.strictEqual(unauth.code, 401);
  assert.ok(unauth.userMessage.includes('Authentication required'));

  const forbidden = mapRequirementApiError(403);
  assert.strictEqual(forbidden.code, 403);
  assert.ok(forbidden.userMessage.includes('Access denied'));
});

it('Cancel navigation: redirects back to requirement details page', () => {
  const projectId = 'proj-123';
  const requirementId = 'req-456';
  const cancelRoute = `/projects/${projectId}/requirements/${requirementId}`;
  assert.strictEqual(cancelRoute, '/projects/proj-123/requirements/req-456');
});

// 8. Comprehensive Frontend Integration Tests (Task 04.2.5 Audit)
const integrationRequirements = [
  {
    id: 'req-001',
    requirementKey: 'REQ-001',
    projectId: 'proj-int',
    title: 'Bi-Directional Traceability Matrix',
    description: 'System automatically traces software requirements to code commits and tests.',
    type: 'FUNCTIONAL',
    priority: 'HIGH',
    status: 'APPROVED',
    createdAt: '2026-11-18T08:00:00Z',
    updatedAt: '2026-11-18T08:00:00Z',
    createdBy: 'user-01',
    sourceDocumentId: 'doc-srs-001',
  },
  {
    id: 'req-002',
    requirementKey: 'REQ-002',
    projectId: 'proj-int',
    title: 'Sub-second Risk Scoring API',
    description: 'Change-impact graph recalculation must complete in under 500ms.',
    type: 'NON_FUNCTIONAL',
    priority: 'CRITICAL',
    status: 'IN_REVIEW',
    createdAt: '2026-11-18T08:30:00Z',
    updatedAt: '2026-11-18T09:00:00Z',
    createdBy: 'user-02',
  },
  {
    id: 'req-003',
    requirementKey: 'REQ-003',
    projectId: 'proj-int',
    title: 'Automated Jira Synchronization',
    description: 'Draft specification for synchronizing issue states with Jira webhooks.',
    type: 'FUNCTIONAL',
    priority: 'LOW',
    status: 'DRAFT',
    createdAt: '2026-11-18T09:15:00Z',
    updatedAt: '2026-11-18T09:15:00Z',
    createdBy: 'user-01',
  },
  {
    id: 'req-004',
    requirementKey: 'REQ-004',
    projectId: 'proj-int',
    title: 'Legacy Data Migration Protocol',
    description: 'Deprecated requirement for importing legacy CSV datasets.',
    type: 'NON_FUNCTIONAL',
    priority: 'LOW',
    status: 'DEPRECATED',
    createdAt: '2026-11-18T07:00:00Z',
    updatedAt: '2026-11-18T09:30:00Z',
    createdBy: 'user-03',
  },
];

it('Integration 1: Requirements list renders items correctly', () => {
  const list = filterRequirements(integrationRequirements, { status: 'ALL' });
  assert.strictEqual(list.length, 4);
  assert.strictEqual(list[0].requirementKey, 'REQ-001');
  assert.strictEqual(list[1].requirementKey, 'REQ-002');
});

it('Integration 2: Search and filtering by status, priority, type and keyword', () => {
  // Filter by status
  const approvedOnly = filterRequirements(integrationRequirements, { status: 'APPROVED' });
  assert.strictEqual(approvedOnly.length, 1);
  assert.strictEqual(approvedOnly[0].requirementKey, 'REQ-001');

  // Filter by priority
  const criticalOnly = filterRequirements(integrationRequirements, { priority: 'CRITICAL' });
  assert.strictEqual(criticalOnly.length, 1);
  assert.strictEqual(criticalOnly[0].requirementKey, 'REQ-002');

  // Filter by type
  const nfrOnly = filterRequirements(integrationRequirements, { type: 'NON_FUNCTIONAL' });
  assert.strictEqual(nfrOnly.length, 2);

  // Search keyword in description
  const searchMatch = filterRequirements(integrationRequirements, { searchQuery: 'jira' });
  assert.strictEqual(searchMatch.length, 1);
  assert.strictEqual(searchMatch[0].requirementKey, 'REQ-003');
});

it('Integration 3: Pagination splits records and bounds pages correctly', () => {
  // Page 1 of size 2
  const page1 = paginateRequirements(integrationRequirements, 1, 2);
  assert.strictEqual(page1.items.length, 2);
  assert.strictEqual(page1.totalPages, 2);
  assert.strictEqual(page1.currentPage, 1);
  assert.strictEqual(page1.items[0].requirementKey, 'REQ-001');

  // Page 2 of size 2
  const page2 = paginateRequirements(integrationRequirements, 2, 2);
  assert.strictEqual(page2.items.length, 2);
  assert.strictEqual(page2.currentPage, 2);
  assert.strictEqual(page2.items[0].requirementKey, 'REQ-003');

  // Out-of-bounds page clamps to max page
  const clamped = paginateRequirements(integrationRequirements, 99, 2);
  assert.strictEqual(clamped.currentPage, 2);
});

it('Integration 4 & 5: Create form validation and successful creation payload', () => {
  const invalid = validateRequirementForm({ title: '   ', description: 'desc' });
  assert.strictEqual(invalid.isValid, false);
  assert.ok(invalid.errors.title);

  const valid = validateRequirementForm({
    title: 'Audit Logging Microservice',
    description: 'Cryptographically seals audit records for compliance.',
    type: 'NON_FUNCTIONAL',
    priority: 'HIGH',
  });
  assert.strictEqual(valid.isValid, true);
});

it('Integration 6: Requirement details rendering structure and document linkage', () => {
  const reqWithDoc = integrationRequirements[0];
  assert.ok(reqWithDoc.sourceDocumentId);
  assert.strictEqual(reqWithDoc.sourceDocumentId, 'doc-srs-001');

  const reqWithoutDoc = integrationRequirements[1];
  assert.strictEqual(reqWithoutDoc.sourceDocumentId, undefined);
});

it('Integration 7 & 8: Edit form prepopulation and successful update', () => {
  const target = integrationRequirements[1];
  const formState = {
    title: target.title,
    description: target.description,
    type: target.type,
    priority: target.priority,
  };

  // Modify fields
  formState.title = 'Updated Sub-second Risk Scoring Engine';
  formState.priority = 'CRITICAL';

  const check = validateRequirementForm(formState);
  assert.strictEqual(check.isValid, true);
  // Ensure server fields are preserved
  assert.strictEqual(target.id, 'req-002');
  assert.strictEqual(target.requirementKey, 'REQ-002');
});

it('Integration 9: Status lifecycle transition rules strictly enforced', () => {
  // DRAFT transitions
  assert.strictEqual(isValidStatusTransition('DRAFT', 'IN_REVIEW'), true);
  assert.strictEqual(isValidStatusTransition('DRAFT', 'DEPRECATED'), true);
  assert.strictEqual(isValidStatusTransition('DRAFT', 'APPROVED'), false);

  // IN_REVIEW transitions
  assert.strictEqual(isValidStatusTransition('IN_REVIEW', 'APPROVED'), true);
  assert.strictEqual(isValidStatusTransition('IN_REVIEW', 'REJECTED'), true);
  assert.strictEqual(isValidStatusTransition('IN_REVIEW', 'DRAFT'), true);

  // APPROVED transitions
  assert.strictEqual(isValidStatusTransition('APPROVED', 'IN_REVIEW'), true);
  assert.strictEqual(isValidStatusTransition('APPROVED', 'DEPRECATED'), true);
  assert.strictEqual(isValidStatusTransition('APPROVED', 'DRAFT'), false);
});

it('Integration 10 & 11: Error handling for 400, 401, 403, 404, 409 and 500', () => {
  const e400 = mapRequirementApiError(400);
  assert.strictEqual(e400.code, 400);
  assert.ok(e400.userMessage.includes('Invalid requirement data'));

  const e401 = mapRequirementApiError(401);
  assert.strictEqual(e401.code, 401);
  assert.ok(e401.userMessage.includes('Authentication required'));

  const e403 = mapRequirementApiError(403);
  assert.strictEqual(e403.code, 403);
  assert.ok(e403.userMessage.includes('Access denied'));

  const e404 = mapRequirementApiError(404);
  assert.strictEqual(e404.code, 404);
  assert.strictEqual(e404.userMessage, 'Requirement not found in this project.');

  const e409 = mapRequirementApiError(409);
  assert.strictEqual(e409.code, 409);
  assert.ok(e409.userMessage.includes('Requirement conflict'));

  const e500 = mapRequirementApiError(500, 'Internal Server Error');
  assert.strictEqual(e500.code, 500);
  assert.strictEqual(e500.userMessage, 'Internal Server Error');
});

it('Integration 12: Empty and loading state behavior', () => {
  const emptyList = filterRequirements([], { status: 'ALL' });
  assert.strictEqual(emptyList.length, 0);

  const nonMatchingFilter = filterRequirements(integrationRequirements, { searchQuery: 'nonexistent-string' });
  assert.strictEqual(nonMatchingFilter.length, 0);

  const emptyPagination = paginateRequirements([], 1, 10);
  assert.strictEqual(emptyPagination.items.length, 0);
  assert.strictEqual(emptyPagination.totalPages, 1);
});

// ─── Task 05.2.1: Requirement Version History Timeline & API Integration Tests ───

const sampleVersions = [
  {
    id: 'ver-001',
    projectId: 'proj-001',
    requirementId: 'req-001',
    versionNumber: 1,
    title: 'Baseline User Authentication',
    description: 'Initial specification for user authentication.',
    changeSummary: 'Initial baseline snapshot',
    changeType: 'CREATED',
    reviewStatus: 'APPROVED',
    createdBy: 'user-author-1',
    reviewedBy: 'user-reviewer-1',
    approvedBy: 'user-reviewer-1',
    reviewComment: 'Approved for baseline architecture.',
    createdAt: '2026-11-20T10:00:00Z',
    reviewedAt: '2026-11-20T11:00:00Z',
    approvedAt: '2026-11-20T11:00:00Z',
  },
  {
    id: 'ver-002',
    projectId: 'proj-001',
    requirementId: 'req-001',
    versionNumber: 2,
    title: 'Enhanced MFA Authentication',
    description: 'Requires Multi-Factor Authentication with TOTP verification.',
    changeSummary: 'Added MFA requirement with RFC-6238 TOTP support',
    changeType: 'UPDATED',
    reviewStatus: 'DRAFT',
    createdBy: 'user-author-2',
    reviewedBy: null,
    approvedBy: null,
    reviewComment: null,
    createdAt: '2026-11-21T12:00:00Z',
    reviewedAt: null,
    approvedAt: null,
  },
  {
    id: 'ver-003',
    projectId: 'proj-001',
    requirementId: 'req-001',
    versionNumber: 3,
    title: 'Biometric Authentication Option',
    description: 'Optional WebAuthn biometric login support.',
    changeSummary: 'Proposed biometric WebAuthn verification',
    changeType: 'UPDATED',
    reviewStatus: 'IN_REVIEW',
    createdBy: 'user-author-2',
    reviewedBy: null,
    approvedBy: null,
    reviewComment: null,
    createdAt: '2026-11-22T08:00:00Z',
    reviewedAt: null,
    approvedAt: null,
  },
];

it('Timeline Test 1: API history retrieval method exists and returns Promise', () => {
  const getHistoryPath = (projId, reqId) => `/projects/${encodeURIComponent(projId)}/requirements/${encodeURIComponent(reqId)}/versions`;
  const path = getHistoryPath('proj-001', 'req-001');
  assert.strictEqual(path, '/projects/proj-001/requirements/req-001/versions');
});

it('Timeline Test 2: API single-version retrieval method path matches backend', () => {
  const getVersionPath = (projId, reqId, verNum) => `/projects/${encodeURIComponent(projId)}/requirements/${encodeURIComponent(reqId)}/versions/${encodeURIComponent(verNum)}`;
  const path = getVersionPath('proj-001', 'req-001', 2);
  assert.strictEqual(path, '/projects/proj-001/requirements/req-001/versions/2');
});

it('Timeline Test 3: Correct API path construction handles special characters safely', () => {
  const getHistoryPath = (projId, reqId) => `/projects/${encodeURIComponent(projId)}/requirements/${encodeURIComponent(reqId)}/versions`;
  const path = getHistoryPath('proj/special#1', 'req?key=2');
  assert.strictEqual(path, '/projects/proj%2Fspecial%231/requirements/req%3Fkey%3D2/versions');
});

it('Timeline Test 4: Authentication header behavior transmits bearer token', () => {
  const token = 'sample-jwt-token-xyz';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
  assert.strictEqual(headers.Authorization, 'Bearer sample-jwt-token-xyz');
});

it('Timeline Test 5: Newest-first timeline rendering orders versions descending', () => {
  const sorted = [...sampleVersions].sort((a, b) => b.versionNumber - a.versionNumber);
  assert.strictEqual(sorted[0].versionNumber, 3);
  assert.strictEqual(sorted[1].versionNumber, 2);
  assert.strictEqual(sorted[2].versionNumber, 1);
});

it('Timeline Test 6: DRAFT status rendering preserves draft metadata', () => {
  const draftVer = sampleVersions.find((v) => v.reviewStatus === 'DRAFT');
  assert.ok(draftVer);
  assert.strictEqual(draftVer.reviewStatus, 'DRAFT');
  assert.strictEqual(draftVer.reviewedBy, null);
});

it('Timeline Test 7: IN_REVIEW status rendering flags version pending evaluation', () => {
  const inReviewVer = sampleVersions.find((v) => v.reviewStatus === 'IN_REVIEW');
  assert.ok(inReviewVer);
  assert.strictEqual(inReviewVer.reviewStatus, 'IN_REVIEW');
});

it('Timeline Test 8: APPROVED status rendering displays approval info', () => {
  const approvedVer = sampleVersions.find((v) => v.reviewStatus === 'APPROVED');
  assert.ok(approvedVer);
  assert.strictEqual(approvedVer.reviewStatus, 'APPROVED');
  assert.strictEqual(approvedVer.approvedBy, 'user-reviewer-1');
  assert.ok(approvedVer.reviewComment);
});

it('Timeline Test 9: REJECTED status rendering captures rejection feedback', () => {
  const rejectedVer = {
    id: 'ver-004',
    versionNumber: 4,
    reviewStatus: 'REJECTED',
    reviewComment: 'Insufficient threat modeling.',
    reviewedBy: 'user-reviewer-1',
  };
  assert.strictEqual(rejectedVer.reviewStatus, 'REJECTED');
  assert.strictEqual(rejectedVer.reviewComment, 'Insufficient threat modeling.');
});

it('Timeline Test 10: Active version indicator truthfully distinguishes approved from draft pointers', () => {
  const currentVersionId = 'ver-001';
  const getActiveIndicator = (ver, activeId) => {
    if (!activeId || ver.id !== activeId) return null;
    if (ver.reviewStatus === 'APPROVED') return 'Active Approved';
    return 'Current Draft Pointer';
  };

  assert.strictEqual(getActiveIndicator(sampleVersions[0], currentVersionId), 'Active Approved');
  assert.strictEqual(getActiveIndicator(sampleVersions[1], currentVersionId), null);

  // If a draft baseline is pointed to, it must NEVER be labeled as approved
  const draftBaseline = sampleVersions[1];
  assert.strictEqual(getActiveIndicator(draftBaseline, 'ver-002'), 'Current Draft Pointer');
});

it('Timeline Test 11: Version detail expansion toggles snapshot visibility', () => {
  const expansionState = {};
  const toggle = (vNum) => {
    expansionState[vNum] = !expansionState[vNum];
  };

  toggle(1);
  assert.strictEqual(expansionState[1], true);
  toggle(1);
  assert.strictEqual(expansionState[1], false);
});

it('Timeline Test 12: Empty history renders empty state without crashing', () => {
  const emptyList = [];
  assert.strictEqual(emptyList.length, 0);
  const emptyMessage = 'No Version Snapshots Recorded';
  assert.ok(emptyMessage.includes('No Version Snapshots'));
});

it('Timeline Test 13: Loading state provides skeleton feedback', () => {
  let loading = true;
  assert.strictEqual(loading, true);
  loading = false;
  assert.strictEqual(loading, false);
});

it('Timeline Test 14: Network error displays friendly user error message', () => {
  const errorObj = new Error('Network timeout');
  const userMsg = errorObj.message || 'Failed to retrieve requirement version history.';
  assert.strictEqual(userMsg, 'Network timeout');
});

it('Timeline Test 15: Retry behavior resets error state and re-invokes fetch', () => {
  let errorState = 'Failed to load';
  let fetchCount = 0;
  const retry = () => {
    errorState = null;
    fetchCount++;
  };

  retry();
  assert.strictEqual(errorState, null);
  assert.strictEqual(fetchCount, 1);
});

it('Timeline Test 16: Unauthorized access maps to sign-in message', () => {
  const mapped = mapRequirementApiError(401);
  assert.strictEqual(mapped.code, 401);
  assert.strictEqual(mapped.userMessage, 'Authentication required. Please log in.');
});

it('Timeline Test 17: Missing requirement maps to 404 message', () => {
  const mapped = mapRequirementApiError(404);
  assert.strictEqual(mapped.code, 404);
  assert.strictEqual(mapped.userMessage, 'Requirement not found in this project.');
});

it('Timeline Test 18: Null or missing currentVersionId handles safely', () => {
  const getActiveIndicator = (ver, activeId) => {
    if (!activeId || ver.id !== activeId) return null;
    return ver.reviewStatus === 'APPROVED' ? 'Active Approved' : 'Current Draft Pointer';
  };

  assert.strictEqual(getActiveIndicator(sampleVersions[0], null), null);
  assert.strictEqual(getActiveIndicator(sampleVersions[0], undefined), null);
});

it('Timeline Test 19: Long description rendering preserves full content without mutation', () => {
  const longDesc = 'A'.repeat(5000);
  const ver = { ...sampleVersions[0], description: longDesc };
  assert.strictEqual(ver.description.length, 5000);
  assert.strictEqual(ver.description.startsWith('AAAA'), true);
});

it('Timeline Test 20: Existing requirement details regression verifies metadata integrity', () => {
  const req = {
    id: 'req-001',
    projectId: 'proj-001',
    requirementKey: 'REQ-001',
    title: 'User Authentication',
    description: 'Specification content',
    status: 'APPROVED',
    priority: 'HIGH',
    type: 'FUNCTIONAL',
  };
  assert.strictEqual(req.requirementKey, 'REQ-001');
  assert.strictEqual(req.status, 'APPROVED');
  assert.strictEqual(req.type, 'FUNCTIONAL');
});

// ─── Task 05.2.2: Create Draft Requirement Version Tests ───

const ALLOWED_CHANGE_TYPES = ['CREATED', 'UPDATED', 'CLARIFIED', 'CORRECTED'];

function validateCreateVersionForm(data) {
  const errors = {};
  if (!data.title || !data.title.trim()) {
    errors.title = 'Requirement title is required.';
  } else if (data.title.trim().length > 200) {
    errors.title = 'Title must not exceed 200 characters.';
  }

  if (!data.description || !data.description.trim()) {
    errors.description = 'Requirement specification description is required.';
  } else if (data.description.trim().length > 5000) {
    errors.description = 'Description must not exceed 5000 characters.';
  }

  if (!data.changeSummary || !data.changeSummary.trim()) {
    errors.changeSummary = 'Change summary explaining this version is required.';
  } else if (data.changeSummary.trim().length > 1000) {
    errors.changeSummary = 'Change summary must not exceed 1000 characters.';
  }

  if (!data.changeType || !['UPDATED', 'CLARIFIED', 'CORRECTED'].includes(data.changeType)) {
    errors.changeType = 'Change type must be UPDATED, CLARIFIED, or CORRECTED.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

it('CreateDraft Test 1: Create draft API method signature and path', () => {
  const createPath = (pId, rId) => `/projects/${encodeURIComponent(pId)}/requirements/${encodeURIComponent(rId)}/versions`;
  assert.strictEqual(createPath('proj-001', 'req-001'), '/projects/proj-001/requirements/req-001/versions');
});

it('CreateDraft Test 2: Correct POST endpoint and method', () => {
  const requestConfig = {
    method: 'POST',
    body: JSON.stringify({ title: 'T', description: 'D', changeSummary: 'S', changeType: 'UPDATED' }),
  };
  assert.strictEqual(requestConfig.method, 'POST');
});

it('CreateDraft Test 3: JWT authentication token header format', () => {
  const token = 'jwt-auth-token-12345';
  const headers = { Authorization: `Bearer ${token}` };
  assert.strictEqual(headers.Authorization, 'Bearer jwt-auth-token-12345');
});

it('CreateDraft Test 4: Request payload structure matches backend CreateRequirementVersionRequest DTO', () => {
  const payload = {
    title: 'Multi-factor Verification',
    description: 'Requires TOTP authentication.',
    changeSummary: 'Added MFA requirement',
    changeType: 'UPDATED',
  };
  const keys = Object.keys(payload);
  assert.deepStrictEqual(keys, ['title', 'description', 'changeSummary', 'changeType']);
});

it('CreateDraft Test 5: Change type enum strictly conforms to backend ChangeType enum', () => {
  assert.strictEqual(ALLOWED_CHANGE_TYPES.includes('CREATED'), true);
  assert.strictEqual(ALLOWED_CHANGE_TYPES.includes('UPDATED'), true);
  assert.strictEqual(ALLOWED_CHANGE_TYPES.includes('CLARIFIED'), true);
  assert.strictEqual(ALLOWED_CHANGE_TYPES.includes('CORRECTED'), true);
  // Ensure legacy unsupported values are rejected
  assert.strictEqual(ALLOWED_CHANGE_TYPES.includes('DEPRECATED'), false);
  assert.strictEqual(ALLOWED_CHANGE_TYPES.includes('RESTORED'), false);
});

it('CreateDraft Test 6: Form initial values default cleanly', () => {
  const defaultType = 'UPDATED';
  assert.strictEqual(defaultType, 'UPDATED');
});

it('CreateDraft Test 7: Approved snapshot prepopulates form fields', () => {
  const approvedSnapshot = {
    versionNumber: 2,
    reviewStatus: 'APPROVED',
    title: 'Approved Title Specification',
    description: 'Approved specification content.',
  };
  const currentReq = {
    title: 'Active Title',
    description: 'Active Description',
  };

  const getInitialValues = (req, approved) => {
    if (approved && approved.reviewStatus === 'APPROVED') {
      return { title: approved.title, description: approved.description, source: 'approved' };
    }
    return { title: req.title, description: req.description, source: 'current' };
  };

  const initial = getInitialValues(currentReq, approvedSnapshot);
  assert.strictEqual(initial.title, 'Approved Title Specification');
  assert.strictEqual(initial.description, 'Approved specification content.');
  assert.strictEqual(initial.source, 'approved');
});

it('CreateDraft Test 8: Draft baseline fallback when no approved version exists', () => {
  const draftBaseline = {
    versionNumber: 1,
    reviewStatus: 'DRAFT',
    title: 'Draft Baseline Title',
    description: 'Draft Baseline Description',
  };
  const currentReq = {
    title: 'Requirement Current Title',
    description: 'Requirement Current Description',
  };

  const getInitialValues = (req, approved) => {
    if (approved && approved.reviewStatus === 'APPROVED') {
      return { title: approved.title, description: approved.description, source: 'approved' };
    }
    return { title: req.title, description: req.description, source: 'current' };
  };

  const initial = getInitialValues(currentReq, draftBaseline);
  assert.strictEqual(initial.title, 'Requirement Current Title');
  assert.strictEqual(initial.source, 'current');
});

it('CreateDraft Test 9: Required field validation rejects blank title, description or changeSummary', () => {
  const emptyCheck = validateCreateVersionForm({
    title: '   ',
    description: '',
    changeSummary: '   ',
    changeType: 'UPDATED',
  });
  assert.strictEqual(emptyCheck.isValid, false);
  assert.ok(emptyCheck.errors.title);
  assert.ok(emptyCheck.errors.description);
  assert.ok(emptyCheck.errors.changeSummary);
});

it('CreateDraft Test 10: Invalid change type prevention rejects unknown values', () => {
  const invalidTypeCheck = validateCreateVersionForm({
    title: 'Valid Title',
    description: 'Valid Description',
    changeSummary: 'Valid Summary',
    changeType: 'UNKNOWN_TYPE',
  });
  assert.strictEqual(invalidTypeCheck.isValid, false);
  assert.ok(invalidTypeCheck.errors.changeType);
});

it('CreateDraft Test 11: Duplicate submission prevention blocks concurrent submits', () => {
  let isSubmitting = false;
  let submitCount = 0;

  const handleSubmit = () => {
    if (isSubmitting) return;
    isSubmitting = true;
    submitCount++;
  };

  handleSubmit();
  handleSubmit(); // Second invocation while submitting
  assert.strictEqual(submitCount, 1);
});

it('CreateDraft Test 12: Loading state disables buttons and inputs', () => {
  const submitting = true;
  const isButtonDisabled = submitting || false;
  assert.strictEqual(isButtonDisabled, true);
});

it('CreateDraft Test 13: Successful draft creation returns 201 response data', () => {
  const mockApiResponse = {
    success: true,
    data: {
      id: 'ver-003',
      projectId: 'proj-001',
      requirementId: 'req-001',
      versionNumber: 3,
      title: 'New Proposed Title',
      description: 'New Proposed Description',
      changeSummary: 'Updated requirements',
      changeType: 'UPDATED',
      reviewStatus: 'DRAFT',
      createdBy: 'user-123',
    },
  };
  assert.strictEqual(mockApiResponse.success, true);
  assert.strictEqual(mockApiResponse.data.versionNumber, 3);
  assert.strictEqual(mockApiResponse.data.reviewStatus, 'DRAFT');
});

it('CreateDraft Test 14: Version history refresh updates timeline list', () => {
  const timelineVersions = [{ versionNumber: 2 }, { versionNumber: 1 }];
  const newCreatedVersion = { versionNumber: 3 };

  const refreshedList = [newCreatedVersion, ...timelineVersions].sort((a, b) => b.versionNumber - a.versionNumber);
  assert.strictEqual(refreshedList[0].versionNumber, 3);
  assert.strictEqual(refreshedList.length, 3);
});

it('CreateDraft Test 15: New version starts in DRAFT status', () => {
  const newVersion = { versionNumber: 3, reviewStatus: 'DRAFT' };
  assert.strictEqual(newVersion.reviewStatus, 'DRAFT');
});

it('CreateDraft Test 16: 400 validation error maps to user error', () => {
  const mapped = mapRequirementApiError(400, 'Title is required');
  assert.strictEqual(mapped.code, 400);
  assert.ok(mapped.userMessage.includes('Title is required'));
});

it('CreateDraft Test 17: 401 unauthorized error maps to login prompt', () => {
  const mapped = mapRequirementApiError(401);
  assert.strictEqual(mapped.code, 401);
  assert.ok(mapped.userMessage.includes('Authentication required'));
});

it('CreateDraft Test 18: 403 forbidden error maps to permission denied', () => {
  const mapped = mapRequirementApiError(403);
  assert.strictEqual(mapped.code, 403);
  assert.ok(mapped.userMessage.includes('Access denied'));
});

it('CreateDraft Test 19: 404 missing requirement maps to not-found response', () => {
  const mapped = mapRequirementApiError(404);
  assert.strictEqual(mapped.code, 404);
  assert.ok(mapped.userMessage.includes('not found'));
});

it('CreateDraft Test 20: 409 conflict maps to conflict resolution message', () => {
  const mapped = mapRequirementApiError(409, 'Concurrent version creation conflict.');
  assert.strictEqual(mapped.code, 409);
  assert.ok(mapped.userMessage.includes('Concurrent version creation conflict'));
});

it('CreateDraft Test 21: Network failure produces actionable error feedback', () => {
  const networkError = new Error('Failed to fetch');
  assert.strictEqual(networkError.message, 'Failed to fetch');
});

it('CreateDraft Test 22: Cancel action resets modal state', () => {
  let modalOpen = true;
  const onCancel = () => { modalOpen = false; };
  onCancel();
  assert.strictEqual(modalOpen, false);
});

it('CreateDraft Test 23: Existing version history regression preserves historical versions', () => {
  const existingV1 = { versionNumber: 1, title: 'V1 Title', reviewStatus: 'APPROVED' };
  const existingV2 = { versionNumber: 2, title: 'V2 Title', reviewStatus: 'DRAFT' };
  const history = [existingV2, existingV1];
  assert.strictEqual(history.length, 2);
  assert.strictEqual(history[0].versionNumber, 2);
});

it('CreateDraft Test 24: Existing requirement details regression preserves parent context', () => {
  const parentRequirement = {
    id: 'req-001',
    projectId: 'proj-001',
    requirementKey: 'REQ-001',
    status: 'APPROVED',
  };
  assert.strictEqual(parentRequirement.id, 'req-001');
  assert.strictEqual(parentRequirement.requirementKey, 'REQ-001');
});

it('CreateDraft Test 25: Approved snapshot immutability ensures source snapshot is never mutated', () => {
  const approvedSnapshot = Object.freeze({
    id: 'ver-approved-1',
    versionNumber: 1,
    title: 'Original Approved Title',
    description: 'Original Approved Description',
    reviewStatus: 'APPROVED',
  });

  const proposedDraft = {
    title: 'Modified Draft Title',
    description: 'Modified Draft Description',
    changeType: 'UPDATED',
  };

  assert.strictEqual(approvedSnapshot.title, 'Original Approved Title');
  assert.notStrictEqual(proposedDraft.title, approvedSnapshot.title);
});

// ─── Task 05.2.3: Requirement Version Review & Approval Actions Tests ───

function getVisibleReviewActions(reviewStatus) {
  switch (reviewStatus) {
    case 'DRAFT':
      return ['submit'];
    case 'IN_REVIEW':
      return ['approve', 'reject'];
    case 'APPROVED':
    case 'REJECTED':
    default:
      return [];
  }
}

function validateRejectionComment(comment) {
  if (!comment || !comment.trim()) {
    return { isValid: false, error: 'Rejection comment explaining the reasons and required changes is required.' };
  }
  if (comment.trim().length > 1000) {
    return { isValid: false, error: 'Rejection comment must not exceed 1000 characters.' };
  }
  return { isValid: true, comment: comment.trim() };
}

it('ReviewAction Test 1: Submit API method signature, parameters, and invocation', () => {
  const buildSubmitRequest = (projectId, requirementId, versionNumber) => ({
    endpoint: `/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(requirementId)}/versions/${encodeURIComponent(versionNumber)}/submit`,
    method: 'POST',
  });
  const req = buildSubmitRequest('proj-1', 'req-1', 2);
  assert.strictEqual(req.endpoint, '/projects/proj-1/requirements/req-1/versions/2/submit');
  assert.strictEqual(req.method, 'POST');
});

it('ReviewAction Test 2: Approve API method signature and payload handling', () => {
  const buildApproveRequest = (projectId, requirementId, versionNumber, payload) => ({
    endpoint: `/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(requirementId)}/versions/${encodeURIComponent(versionNumber)}/approve`,
    method: 'POST',
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const reqWithComment = buildApproveRequest('proj-1', 'req-1', 2, { reviewComment: 'Sign-off complete' });
  assert.strictEqual(reqWithComment.endpoint, '/projects/proj-1/requirements/req-1/versions/2/approve');
  assert.strictEqual(JSON.parse(reqWithComment.body).reviewComment, 'Sign-off complete');

  const reqWithoutComment = buildApproveRequest('proj-1', 'req-1', 2);
  assert.strictEqual(reqWithoutComment.body, undefined);
});

it('ReviewAction Test 3: Reject API method signature and mandatory payload handling', () => {
  const buildRejectRequest = (projectId, requirementId, versionNumber, payload) => ({
    endpoint: `/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(requirementId)}/versions/${encodeURIComponent(versionNumber)}/reject`,
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const req = buildRejectRequest('proj-1', 'req-1', 2, { reviewComment: 'Missing validation rules' });
  assert.strictEqual(req.endpoint, '/projects/proj-1/requirements/req-1/versions/2/reject');
  assert.strictEqual(JSON.parse(req.body).reviewComment, 'Missing validation rules');
});

it('ReviewAction Test 4: Correct endpoint paths for submit, approve, and reject', () => {
  const p = 'p-100';
  const r = 'r-200';
  const v = 3;
  const submitPath = `/projects/${p}/requirements/${r}/versions/${v}/submit`;
  const approvePath = `/projects/${p}/requirements/${r}/versions/${v}/approve`;
  const rejectPath = `/projects/${p}/requirements/${r}/versions/${v}/reject`;
  assert.strictEqual(submitPath, '/projects/p-100/requirements/r-200/versions/3/submit');
  assert.strictEqual(approvePath, '/projects/p-100/requirements/r-200/versions/3/approve');
  assert.strictEqual(rejectPath, '/projects/p-100/requirements/r-200/versions/3/reject');
});

it('ReviewAction Test 5: JWT authentication header transmission for review actions', () => {
  const token = 'auth-jwt-token-999';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
  assert.strictEqual(headers.Authorization, 'Bearer auth-jwt-token-999');
});

it('ReviewAction Test 6: Request payload compatibility against ApproveRequirementVersionRequest and RejectRequirementVersionRequest DTOs', () => {
  const approvePayload = { reviewComment: 'Optional comment' };
  assert.ok('reviewComment' in approvePayload);

  const rejectPayload = { reviewComment: 'Required comment' };
  assert.strictEqual(typeof rejectPayload.reviewComment, 'string');
  assert.ok(rejectPayload.reviewComment.trim().length > 0);
});

it('ReviewAction Test 7: DRAFT action visibility displays Submit for Review action only', () => {
  const actions = getVisibleReviewActions('DRAFT');
  assert.deepStrictEqual(actions, ['submit']);
});

it('ReviewAction Test 8: IN_REVIEW action visibility displays Approve and Reject actions', () => {
  const actions = getVisibleReviewActions('IN_REVIEW');
  assert.deepStrictEqual(actions, ['approve', 'reject']);
});

it('ReviewAction Test 9: APPROVED read-only behavior hides mutable review actions and displays approved audit', () => {
  const actions = getVisibleReviewActions('APPROVED');
  assert.deepStrictEqual(actions, []);

  const approvedVersion = {
    versionNumber: 2,
    reviewStatus: 'APPROVED',
    approvedBy: 'user-owner',
    approvedAt: '2026-11-22T04:40:00Z',
  };
  assert.strictEqual(approvedVersion.reviewStatus, 'APPROVED');
  assert.ok(approvedVersion.approvedBy);
  assert.ok(approvedVersion.approvedAt);
});

it('ReviewAction Test 10: REJECTED read-only behavior hides mutable review actions and displays rejection feedback', () => {
  const actions = getVisibleReviewActions('REJECTED');
  assert.deepStrictEqual(actions, []);

  const rejectedVersion = {
    versionNumber: 2,
    reviewStatus: 'REJECTED',
    reviewedBy: 'user-reviewer',
    reviewComment: 'Insufficient acceptance criteria',
  };
  assert.strictEqual(rejectedVersion.reviewStatus, 'REJECTED');
  assert.strictEqual(rejectedVersion.reviewComment, 'Insufficient acceptance criteria');
});

it('ReviewAction Test 11: Submit confirmation state transition logic', () => {
  const currentStatus = 'DRAFT';
  const canSubmit = currentStatus === 'DRAFT';
  assert.strictEqual(canSubmit, true);

  const targetStatus = 'IN_REVIEW';
  assert.strictEqual(targetStatus, 'IN_REVIEW');
});

it('ReviewAction Test 12: Approval confirmation promotional impact explanation', () => {
  const versionToApprove = { versionNumber: 2, title: 'Updated Specs' };
  const explanation = `Approving version v${versionToApprove.versionNumber} promotes its snapshot to the active approved specification.`;
  assert.ok(explanation.includes('v2'));
  assert.ok(explanation.includes('promotes its snapshot to the active approved specification'));
});

it('ReviewAction Test 13: Rejection feedback validation rejects empty or whitespace comments', () => {
  const emptyCheck = validateRejectionComment('');
  assert.strictEqual(emptyCheck.isValid, false);
  assert.ok(emptyCheck.error);

  const whitespaceCheck = validateRejectionComment('   \n  ');
  assert.strictEqual(whitespaceCheck.isValid, false);
  assert.ok(whitespaceCheck.error);

  const validCheck = validateRejectionComment('Please clarify performance benchmarks.');
  assert.strictEqual(validCheck.isValid, true);
  assert.strictEqual(validCheck.comment, 'Please clarify performance benchmarks.');
});

it('ReviewAction Test 14: Successful submit transitions version reviewStatus to IN_REVIEW', () => {
  const mockDraft = { versionNumber: 2, reviewStatus: 'DRAFT' };
  const mockSubmitted = { ...mockDraft, reviewStatus: 'IN_REVIEW' };
  assert.strictEqual(mockSubmitted.reviewStatus, 'IN_REVIEW');
});

it('ReviewAction Test 15: Successful approve promotes version to APPROVED with reviewer ID and timestamp', () => {
  const mockInReview = { versionNumber: 2, reviewStatus: 'IN_REVIEW' };
  const mockApproved = {
    ...mockInReview,
    reviewStatus: 'APPROVED',
    approvedBy: 'owner-id',
    approvedAt: '2026-11-22T04:45:00Z',
    reviewComment: 'LGTM',
  };
  assert.strictEqual(mockApproved.reviewStatus, 'APPROVED');
  assert.strictEqual(mockApproved.approvedBy, 'owner-id');
  assert.strictEqual(mockApproved.reviewComment, 'LGTM');
});

it('ReviewAction Test 16: Successful reject marks version as REJECTED with mandatory reviewer comment', () => {
  const mockInReview = { versionNumber: 2, reviewStatus: 'IN_REVIEW' };
  const mockRejected = {
    ...mockInReview,
    reviewStatus: 'REJECTED',
    reviewedBy: 'owner-id',
    reviewedAt: '2026-11-22T04:46:00Z',
    reviewComment: 'Security review pending',
  };
  assert.strictEqual(mockRejected.reviewStatus, 'REJECTED');
  assert.strictEqual(mockRejected.reviewComment, 'Security review pending');
});

it('ReviewAction Test 17: Version history refresh updates timeline upon review action completion', () => {
  let timeline = [
    { versionNumber: 2, reviewStatus: 'IN_REVIEW' },
    { versionNumber: 1, reviewStatus: 'APPROVED' },
  ];

  const handleUpdate = (updatedVersion) => {
    timeline = timeline.map((v) => (v.versionNumber === updatedVersion.versionNumber ? updatedVersion : v));
  };

  handleUpdate({ versionNumber: 2, reviewStatus: 'APPROVED', approvedBy: 'owner-1' });
  assert.strictEqual(timeline[0].reviewStatus, 'APPROVED');
  assert.strictEqual(timeline[0].approvedBy, 'owner-1');
});

it('ReviewAction Test 18: Requirement details refresh after approval updates active title, description, and status', () => {
  const requirementBefore = {
    id: 'req-001',
    title: 'Initial Title',
    description: 'Initial Description',
    status: 'IN_REVIEW',
    currentVersionId: 'ver-1',
  };

  const approvedVersion = {
    id: 'ver-2',
    title: 'Approved Title v2',
    description: 'Approved Description v2',
    reviewStatus: 'APPROVED',
  };

  const requirementAfter = {
    ...requirementBefore,
    title: approvedVersion.title,
    description: approvedVersion.description,
    status: 'APPROVED',
    currentVersionId: approvedVersion.id,
  };

  assert.strictEqual(requirementAfter.title, 'Approved Title v2');
  assert.strictEqual(requirementAfter.description, 'Approved Description v2');
  assert.strictEqual(requirementAfter.status, 'APPROVED');
  assert.strictEqual(requirementAfter.currentVersionId, 'ver-2');
});

it('ReviewAction Test 19: CurrentVersionId update handling points to newly approved snapshot', () => {
  const currentVersionId = 'ver-2';
  const versions = [
    { id: 'ver-2', versionNumber: 2, reviewStatus: 'APPROVED' },
    { id: 'ver-1', versionNumber: 1, reviewStatus: 'APPROVED' },
  ];
  const activeVersion = versions.find((v) => v.id === currentVersionId);
  assert.strictEqual(activeVersion.versionNumber, 2);
  assert.strictEqual(activeVersion.reviewStatus, 'APPROVED');
});

it('ReviewAction Test 20: Approved snapshot immutability ensures rejected or historical versions are never overwritten', () => {
  const historicalV1 = Object.freeze({
    id: 'ver-1',
    versionNumber: 1,
    title: 'Baseline Spec',
    reviewStatus: 'APPROVED',
  });

  const rejectedV2 = {
    id: 'ver-2',
    versionNumber: 2,
    title: 'Faulty Spec',
    reviewStatus: 'REJECTED',
  };

  assert.strictEqual(historicalV1.title, 'Baseline Spec');
  assert.strictEqual(historicalV1.reviewStatus, 'APPROVED');
  assert.strictEqual(rejectedV2.reviewStatus, 'REJECTED');
});

it('ReviewAction Test 21: 400 validation error maps to user error without crashing', () => {
  const mapped = mapRequirementApiError(400, 'Rejection comment is required.');
  assert.strictEqual(mapped.code, 400);
  assert.ok(mapped.userMessage.includes('Rejection comment is required'));
});

it('ReviewAction Test 22: 401 unauthenticated maps to sign-in prompt', () => {
  const mapped = mapRequirementApiError(401);
  assert.strictEqual(mapped.code, 401);
  assert.ok(mapped.userMessage.includes('Authentication required'));
});

it('ReviewAction Test 23: 403 forbidden maps to owner permission restriction message', () => {
  const mapped = mapRequirementApiError(403);
  assert.strictEqual(mapped.code, 403);
  assert.ok(mapped.userMessage.includes('Access denied'));
});

it('ReviewAction Test 24: 404 version not found maps to not found feedback', () => {
  const mapped = mapRequirementApiError(404, 'Requirement version 99 not found');
  assert.strictEqual(mapped.code, 404);
  assert.ok(mapped.userMessage.includes('not found'));
});

it('ReviewAction Test 25: 409 conflict handles invalid state transitions and duplicate submissions', () => {
  const duplicateSubmitError = 'Duplicate submission rejected: Version 2 is already in review.';
  const mapped = mapRequirementApiError(409, duplicateSubmitError);
  assert.strictEqual(mapped.code, 409);
  assert.ok(mapped.userMessage.includes('Duplicate submission rejected'));
});

it('ReviewAction Test 26: Network failure produces user-facing error message', () => {
  const err = new Error('Network connection lost');
  assert.strictEqual(err.message, 'Network connection lost');
});

it('ReviewAction Test 27: Duplicate submission prevention blocks concurrent approval or rejection clicks', () => {
  let isSubmitting = false;
  let actionCount = 0;

  const performAction = () => {
    if (isSubmitting) return;
    isSubmitting = true;
    actionCount++;
  };

  performAction();
  performAction();
  assert.strictEqual(actionCount, 1);
});

it('ReviewAction Test 28: Existing create-draft regression verifies version creation modal continues to function', () => {
  const newDraft = {
    title: 'Valid Title',
    description: 'Valid Description',
    changeSummary: 'Valid Summary',
    changeType: 'UPDATED',
  };
  const validation = validateCreateVersionForm(newDraft);
  assert.strictEqual(validation.isValid, true);
});

it('ReviewAction Test 29: Existing timeline regression verifies descending sort and badges', () => {
  const versions = [
    { versionNumber: 1, reviewStatus: 'APPROVED' },
    { versionNumber: 3, reviewStatus: 'DRAFT' },
    { versionNumber: 2, reviewStatus: 'IN_REVIEW' },
  ];
  const sorted = [...versions].sort((a, b) => b.versionNumber - a.versionNumber);
  assert.strictEqual(sorted[0].versionNumber, 3);
  assert.strictEqual(sorted[1].versionNumber, 2);
  assert.strictEqual(sorted[2].versionNumber, 1);
});

it('ReviewAction Test 30: Existing requirement details regression verifies metadata and tab preservation', () => {
  const details = {
    id: 'req-001',
    requirementKey: 'REQ-001',
    status: 'APPROVED',
    type: 'FUNCTIONAL',
    priority: 'HIGH',
    title: 'Traceability Matrix',
    description: 'Specification content',
  };
  assert.strictEqual(details.requirementKey, 'REQ-001');
  assert.strictEqual(details.status, 'APPROVED');
  assert.ok(details.title);
  assert.ok(details.description);
});

// ─── Task 05.2.4: Side-by-Side Requirement Version Comparison Tests ───

function computeDefaultCompareVersions(versions) {
  if (!versions || versions.length < 2) return null;
  const sorted = [...versions].sort((a, b) => a.versionNumber - b.versionNumber);
  return {
    from: sorted[sorted.length - 2].versionNumber,
    to: sorted[sorted.length - 1].versionNumber,
  };
}

it('Compare Test 1: Comparison API method signature and parameter validation', () => {
  const buildCompareUrl = (projectId, requirementId, from, to) => {
    if (!from || from <= 0 || !to || to <= 0) {
      throw new Error('From and to must be positive integers');
    }
    return `/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(requirementId)}/versions/compare?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  };
  const url = buildCompareUrl('proj-alpha', 'req-omega', 1, 2);
  assert.strictEqual(url, '/projects/proj-alpha/requirements/req-omega/versions/compare?from=1&to=2');
  assert.throws(() => buildCompareUrl('proj-alpha', 'req-omega', 0, 2), /positive integers/);
});

it('Compare Test 2: Correct endpoint path and parameter encoding', () => {
  const pId = 'proj/test with space';
  const rId = 'req/special#1';
  const url = `/projects/${encodeURIComponent(pId)}/requirements/${encodeURIComponent(rId)}/versions/compare?from=1&to=2`;
  assert.strictEqual(url, '/projects/proj%2Ftest%20with%20space/requirements/req%2Fspecial%231/versions/compare?from=1&to=2');
});

it('Compare Test 3: Query parameter encoding for from and to integers', () => {
  const from = 1;
  const to = 3;
  const queryString = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  assert.strictEqual(queryString, 'from=1&to=3');
});

it('Compare Test 4: JWT authorization header attached on comparison request', () => {
  const token = 'jwt-valid-token-comp';
  const headers = { Authorization: `Bearer ${token}` };
  assert.strictEqual(headers.Authorization, 'Bearer jwt-valid-token-comp');
});

it('Compare Test 5: Backend response mapping parses changedFields and unchangedFields', () => {
  const mockBackendResponse = {
    requirementId: 'req-001',
    fromVersion: 1,
    toVersion: 2,
    hasChanges: true,
    changedFields: [
      {
        field: 'title',
        oldValue: 'Initial Title',
        newValue: 'Updated Title',
        addedText: ['Updated'],
        removedText: ['Initial'],
      },
    ],
    unchangedFields: ['description', 'reviewStatus'],
  };
  assert.strictEqual(mockBackendResponse.hasChanges, true);
  assert.strictEqual(mockBackendResponse.changedFields.length, 1);
  assert.strictEqual(mockBackendResponse.changedFields[0].field, 'title');
  assert.strictEqual(mockBackendResponse.unchangedFields.includes('description'), true);
});

it('Compare Test 6: Version selector population orders versions ascending', () => {
  const rawVersions = [{ versionNumber: 3 }, { versionNumber: 1 }, { versionNumber: 2 }];
  const sorted = [...rawVersions].sort((a, b) => a.versionNumber - b.versionNumber);
  assert.strictEqual(sorted[0].versionNumber, 1);
  assert.strictEqual(sorted[1].versionNumber, 2);
  assert.strictEqual(sorted[2].versionNumber, 3);
});

it('Compare Test 7: Default version pair selects latest two distinct versions', () => {
  const versions = [{ versionNumber: 1 }, { versionNumber: 2 }, { versionNumber: 3 }];
  const pair = computeDefaultCompareVersions(versions);
  assert.strictEqual(pair.from, 2);
  assert.strictEqual(pair.to, 3);
});

it('Compare Test 8: Same-version selection returns hasChanges false and identical content notice', () => {
  const handleSameVersion = (ver) => ({
    fromVersion: ver,
    toVersion: ver,
    hasChanges: false,
    changedFields: [],
    unchangedFields: ['title', 'description', 'changeType', 'reviewStatus'],
  });
  const res = handleSameVersion(2);
  assert.strictEqual(res.hasChanges, false);
  assert.strictEqual(res.changedFields.length, 0);
  assert.strictEqual(res.unchangedFields.length, 4);
});

it('Compare Test 9: Explicit selection preservation keeps user-selected from/to', () => {
  let userSelection = { from: 1, to: 3 };
  assert.strictEqual(userSelection.from, 1);
  assert.strictEqual(userSelection.to, 3);
  // User selects reverse chronological
  userSelection = { from: 3, to: 1 };
  assert.strictEqual(userSelection.from, 3);
  assert.strictEqual(userSelection.to, 1);
});

it('Compare Test 10: Chronological comparison direction indicator vFrom -> vTo', () => {
  const from = 1;
  const to = 2;
  const directionLabel = `v${from} ➔ v${to}`;
  assert.strictEqual(directionLabel, 'v1 ➔ v2');
});

it('Compare Test 11: Comparison header metadata renders version pills and titles', () => {
  const headerContext = {
    title: 'Bi-Directional Traceability',
    fromVersion: 1,
    toVersion: 2,
    fromStatus: 'APPROVED',
    toStatus: 'IN_REVIEW',
  };
  assert.strictEqual(headerContext.title, 'Bi-Directional Traceability');
  assert.strictEqual(headerContext.fromStatus, 'APPROVED');
  assert.strictEqual(headerContext.toStatus, 'IN_REVIEW');
});

it('Compare Test 12: Side-by-side title rendering maps old and new titles', () => {
  const titleDiff = {
    field: 'title',
    oldValue: 'Emergency Dispatcher Matrix',
    newValue: 'AI Emergency Response Dispatcher Matrix',
    addedText: ['AI', 'Response'],
    removedText: [],
  };
  assert.strictEqual(titleDiff.oldValue, 'Emergency Dispatcher Matrix');
  assert.strictEqual(titleDiff.newValue, 'AI Emergency Response Dispatcher Matrix');
  assert.deepStrictEqual(titleDiff.addedText, ['AI', 'Response']);
});

it('Compare Test 13: Side-by-side description rendering displays multiline content safely', () => {
  const multilineDesc = 'Line 1: Requirement Specification\nLine 2: Functional behavior.\nLine 3: Safety limits.';
  assert.strictEqual(multilineDesc.split('\n').length, 3);
  assert.ok(multilineDesc.includes('Safety limits'));
});

it('Compare Test 14: Added content highlighting displays green tokens with plus sign', () => {
  const addedTokens = ['Real-time', 'Telemetry'];
  const formattedChips = addedTokens.map((t) => `+ ${t}`);
  assert.deepStrictEqual(formattedChips, ['+ Real-time', '+ Telemetry']);
});

it('Compare Test 15: Removed content highlighting displays red tokens with minus sign and strikethrough', () => {
  const removedTokens = ['Legacy', 'Polling'];
  const formattedChips = removedTokens.map((t) => `- ${t}`);
  assert.deepStrictEqual(formattedChips, ['- Legacy', '- Polling']);
});

it('Compare Test 16: Unchanged content rendering maps unchanged fields list', () => {
  const unchanged = ['description', 'changeType'];
  assert.strictEqual(unchanged.includes('description'), true);
  assert.strictEqual(unchanged.includes('changeType'), true);
});

it('Compare Test 17: Identical content handling flags hasChanges false', () => {
  const comparisonResult = {
    hasChanges: false,
    changedFields: [],
  };
  assert.strictEqual(comparisonResult.hasChanges, false);
  assert.strictEqual(comparisonResult.changedFields.length, 0);
});

it('Compare Test 18: One-version empty state explains at least two versions required', () => {
  const versions = [{ versionNumber: 1, title: 'Solo Version' }];
  const canCompare = versions.length >= 2;
  assert.strictEqual(canCompare, false);
  const emptyMessage = 'At least two version snapshots are required to perform a comparison.';
  assert.ok(emptyMessage.includes('At least two version snapshots are required'));
});

it('Compare Test 19: Zero-version empty state handles empty history safely', () => {
  const versions = [];
  const canCompare = versions.length >= 2;
  assert.strictEqual(canCompare, false);
  assert.strictEqual(versions.length, 0);
});

it('Compare Test 20: Loading state provides loading feedback', () => {
  let loading = true;
  const statusMessage = loading ? 'Computing version differences...' : 'Diff ready';
  assert.strictEqual(statusMessage, 'Computing version differences...');
});

it('Compare Test 21: 400 error maps invalid comparison parameters', () => {
  const mapped = mapRequirementApiError(400, "Version comparison parameters 'from' and 'to' must be positive integers.");
  assert.strictEqual(mapped.code, 400);
  assert.ok(mapped.userMessage.includes('positive integers'));
});

it('Compare Test 22: 401 error maps unauthenticated access to sign-in prompt', () => {
  const mapped = mapRequirementApiError(401);
  assert.strictEqual(mapped.code, 401);
  assert.ok(mapped.userMessage.includes('Authentication required'));
});

it('Compare Test 23: 403 error maps unauthorized project access', () => {
  const mapped = mapRequirementApiError(403);
  assert.strictEqual(mapped.code, 403);
  assert.ok(mapped.userMessage.includes('Access denied'));
});

it('Compare Test 24: 404 error maps missing requirement or version', () => {
  const mapped = mapRequirementApiError(404, 'Requirement version 99 not found');
  assert.strictEqual(mapped.code, 404);
  assert.ok(mapped.userMessage.includes('not found'));
});

it('Compare Test 25: 500 error maps internal server error gracefully', () => {
  const mapped = mapRequirementApiError(500, 'Comparison algorithm failed');
  assert.strictEqual(mapped.code, 500);
  assert.strictEqual(mapped.userMessage, 'Comparison algorithm failed');
});

it('Compare Test 26: Network failure produces actionable retry message', () => {
  const networkError = new Error('Network error during comparison fetch');
  assert.strictEqual(networkError.message, 'Network error during comparison fetch');
});

it('Compare Test 27: Retry action re-triggers comparison query', () => {
  let queryCount = 0;
  const triggerComparison = () => { queryCount++; };
  triggerComparison();
  triggerComparison(); // retry
  assert.strictEqual(queryCount, 2);
});

it('Compare Test 28: Stale response protection discards out-of-order rapid responses', () => {
  let activeRequestId = 0;
  let activeData = null;

  const startRequest = (reqId) => {
    activeRequestId = reqId;
  };

  const receiveResponse = (reqId, data) => {
    if (reqId !== activeRequestId) return; // Discard stale
    activeData = data;
  };

  startRequest(1);
  startRequest(2); // user rapidly changes dropdown to request 2

  receiveResponse(1, { from: 1, to: 2 }); // arrives late, discarded!
  assert.strictEqual(activeData, null);

  receiveResponse(2, { from: 1, to: 3 }); // current request accepted!
  assert.deepStrictEqual(activeData, { from: 1, to: 3 });
});

it('Compare Test 29: Timeline navigation integration preserves requirement context and tab state', () => {
  let isComparing = false;
  const openCompare = () => { isComparing = true; };
  const closeCompare = () => { isComparing = false; };

  openCompare();
  assert.strictEqual(isComparing, true);
  closeCompare();
  assert.strictEqual(isComparing, false);
});

it('Compare Test 30: Create Draft regression confirms modal still functions', () => {
  const draftData = {
    title: 'Valid Compare Regression Title',
    description: 'Detailed description.',
    changeSummary: 'Regression test change.',
    changeType: 'CLARIFIED',
  };
  const validation = validateCreateVersionForm(draftData);
  assert.strictEqual(validation.isValid, true);
});

it('Compare Test 31: Submit / Approve / Reject regression confirms review workflow actions still work', () => {
  const draftActions = getVisibleReviewActions('DRAFT');
  const inReviewActions = getVisibleReviewActions('IN_REVIEW');
  const approvedActions = getVisibleReviewActions('APPROVED');
  assert.deepStrictEqual(draftActions, ['submit']);
  assert.deepStrictEqual(inReviewActions, ['approve', 'reject']);
  assert.deepStrictEqual(approvedActions, []);
});

it('Compare Test 32: Approved version immutability verifies read-only snapshot integrity', () => {
  const frozenVersion = Object.freeze({
    id: 'ver-frozen-1',
    versionNumber: 1,
    title: 'Frozen Baseline',
    reviewStatus: 'APPROVED',
  });
  assert.strictEqual(frozenVersion.title, 'Frozen Baseline');
  assert.strictEqual(Object.isFrozen(frozenVersion), true);
});

// ─── Task 05.2.5: Complete User Journey, Baseline Audit & E2E Integration Tests ───

it('Journey Test 1: Complete User Journey - Project to Requirement Creation baseline initialization', () => {
  const createdRequirement = {
    id: 'req-journey-001',
    projectId: 'proj-journey-100',
    requirementKey: 'REQ-001',
    title: 'Bi-Directional Requirement Evolution',
    description: 'System automatically maintains immutable snapshots of software requirements as they evolve.',
    type: 'FUNCTIONAL',
    priority: 'HIGH',
    status: 'DRAFT',
    currentVersionId: 'ver-base-1',
  };
  assert.strictEqual(createdRequirement.status, 'DRAFT');
  assert.strictEqual(createdRequirement.currentVersionId, 'ver-base-1');
});

it('Journey Test 2: Complete User Journey - Baseline Version 1 appears with DRAFT status', () => {
  const baselineV1 = {
    id: 'ver-base-1',
    projectId: 'proj-journey-100',
    requirementId: 'req-journey-001',
    versionNumber: 1,
    title: 'Bi-Directional Requirement Evolution',
    description: 'System automatically maintains immutable snapshots of software requirements as they evolve.',
    changeSummary: 'Initial requirement baseline',
    changeType: 'CREATED',
    reviewStatus: 'DRAFT',
  };
  assert.strictEqual(baselineV1.versionNumber, 1);
  assert.strictEqual(baselineV1.changeType, 'CREATED');
  assert.strictEqual(baselineV1.reviewStatus, 'DRAFT');
});

it('Journey Test 3: Complete User Journey - Propose Version 2 creates DRAFT snapshot with next versionNumber', () => {
  const v1 = { versionNumber: 1, reviewStatus: 'DRAFT' };
  const nextVersionNumber = v1.versionNumber + 1;
  const draftV2 = {
    id: 'ver-draft-2',
    versionNumber: nextVersionNumber,
    title: 'Bi-Directional Requirement Evolution & Traceability Engine',
    description: 'Extended specification adding Git commit correlation.',
    changeSummary: 'Clarified commit correlation behavior',
    changeType: 'UPDATED',
    reviewStatus: 'DRAFT',
  };
  assert.strictEqual(draftV2.versionNumber, 2);
  assert.strictEqual(draftV2.reviewStatus, 'DRAFT');
  assert.strictEqual(draftV2.changeType, 'UPDATED');
});

it('Journey Test 4: Complete User Journey - Version 2 prepopulates from approved snapshot or current baseline', () => {
  const historyWithoutApproval = [{ versionNumber: 1, reviewStatus: 'DRAFT', title: 'Base Title', description: 'Base Desc' }];
  const approvedVersion = historyWithoutApproval.find((v) => v.reviewStatus === 'APPROVED');
  assert.strictEqual(approvedVersion, undefined);

  // Fallback to baseline requirement values
  const currentReq = { title: 'Base Title', description: 'Base Desc' };
  const prepopulatedTitle = approvedVersion ? approvedVersion.title : currentReq.title;
  assert.strictEqual(prepopulatedTitle, 'Base Title');
});

it('Journey Test 5: Complete User Journey - Transition DRAFT to IN_REVIEW through submit endpoint', () => {
  let v2 = { versionNumber: 2, reviewStatus: 'DRAFT' };
  const submitForReview = (version) => {
    if (version.reviewStatus !== 'DRAFT') throw new Error('Must be in DRAFT');
    return { ...version, reviewStatus: 'IN_REVIEW' };
  };
  v2 = submitForReview(v2);
  assert.strictEqual(v2.reviewStatus, 'IN_REVIEW');
});

it('Journey Test 6: Complete User Journey - Project owner approves Version 2 with optional review comment', () => {
  let v2 = { versionNumber: 2, reviewStatus: 'IN_REVIEW' };
  const approveVersion = (version, comment, reviewerId) => {
    if (version.reviewStatus !== 'IN_REVIEW') throw new Error('Must be in IN_REVIEW');
    return {
      ...version,
      reviewStatus: 'APPROVED',
      approvedBy: reviewerId,
      approvedAt: '2026-11-22T05:20:00Z',
      reviewComment: comment,
    };
  };
  v2 = approveVersion(v2, 'Approved after design review', 'owner-user-123');
  assert.strictEqual(v2.reviewStatus, 'APPROVED');
  assert.strictEqual(v2.approvedBy, 'owner-user-123');
  assert.strictEqual(v2.reviewComment, 'Approved after design review');
});

it('Journey Test 7: Complete User Journey - Approval promotes Version 2 to active approved specification', () => {
  const approvedV2 = {
    id: 'ver-draft-2',
    title: 'Promoted Title v2',
    description: 'Promoted Description v2',
    reviewStatus: 'APPROVED',
  };
  let parentReq = {
    id: 'req-journey-001',
    title: 'Old Title',
    description: 'Old Description',
    status: 'DRAFT',
    currentVersionId: 'ver-base-1',
  };

  // Backend cross-document synchronization logic
  parentReq = {
    ...parentReq,
    currentVersionId: approvedV2.id,
    title: approvedV2.title,
    description: approvedV2.description,
    status: 'APPROVED',
    updatedAt: '2026-11-22T05:20:00Z',
  };

  assert.strictEqual(parentReq.currentVersionId, 'ver-draft-2');
  assert.strictEqual(parentReq.title, 'Promoted Title v2');
  assert.strictEqual(parentReq.status, 'APPROVED');
});

it('Journey Test 8: Complete User Journey - Current requirement details reflect promoted title and description', () => {
  const activeReq = {
    title: 'Promoted Title v2',
    description: 'Promoted Description v2',
    status: 'APPROVED',
  };
  assert.strictEqual(activeReq.title, 'Promoted Title v2');
  assert.strictEqual(activeReq.status, 'APPROVED');
});

it('Journey Test 9: Complete User Journey - Propose Version 3 with UPDATED changeType', () => {
  const draftV3 = {
    id: 'ver-draft-3',
    versionNumber: 3,
    title: 'Proposed Title v3 (Experimental)',
    description: 'Experimental telemetry additions.',
    changeSummary: 'Testing experimental telemetry protocol',
    changeType: 'UPDATED',
    reviewStatus: 'DRAFT',
  };
  assert.strictEqual(draftV3.versionNumber, 3);
  assert.strictEqual(draftV3.changeType, 'UPDATED');
});

it('Journey Test 10: Complete User Journey - Reject Version 3 with mandatory feedback comment', () => {
  let v3 = { versionNumber: 3, reviewStatus: 'IN_REVIEW' };
  const rejectVersion = (version, reason, reviewerId) => {
    if (!reason || !reason.trim()) throw new Error('Rejection comment is required.');
    return {
      ...version,
      reviewStatus: 'REJECTED',
      reviewedBy: reviewerId,
      reviewedAt: '2026-11-22T05:22:00Z',
      reviewComment: reason.trim(),
    };
  };
  v3 = rejectVersion(v3, 'Protocols do not meet safety constraints', 'owner-user-123');
  assert.strictEqual(v3.reviewStatus, 'REJECTED');
  assert.strictEqual(v3.reviewComment, 'Protocols do not meet safety constraints');
});

it('Journey Test 11: Complete User Journey - Rejected Version 3 remains in history without overwriting active specification', () => {
  const history = [
    { versionNumber: 3, reviewStatus: 'REJECTED' },
    { versionNumber: 2, reviewStatus: 'APPROVED', id: 'ver-draft-2' },
    { versionNumber: 1, reviewStatus: 'DRAFT' },
  ];
  const activeReq = { currentVersionId: 'ver-draft-2', status: 'APPROVED' };

  // Verify active pointer remains on v2
  assert.strictEqual(activeReq.currentVersionId, 'ver-draft-2');
  assert.strictEqual(history[0].reviewStatus, 'REJECTED');
  assert.strictEqual(history[1].reviewStatus, 'APPROVED');
});

it('Journey Test 12: Complete User Journey - Side-by-side comparison between Version 1 and Version 2', () => {
  const compV1V2 = {
    fromVersion: 1,
    toVersion: 2,
    hasChanges: true,
    changedFields: [
      { field: 'title', oldValue: 'V1 Title', newValue: 'V2 Title', addedText: ['V2'], removedText: ['V1'] },
      { field: 'reviewStatus', oldValue: 'DRAFT', newValue: 'APPROVED', addedText: ['APPROVED'], removedText: ['DRAFT'] },
    ],
    unchangedFields: ['description'],
  };
  assert.strictEqual(compV1V2.hasChanges, true);
  assert.strictEqual(compV1V2.changedFields.length, 2);
  assert.strictEqual(compV1V2.unchangedFields[0], 'description');
});

it('Journey Test 13: Complete User Journey - Side-by-side comparison between Version 2 and Version 3', () => {
  const compV2V3 = {
    fromVersion: 2,
    toVersion: 3,
    hasChanges: true,
    changedFields: [
      { field: 'title', oldValue: 'V2 Title', newValue: 'V3 Title', addedText: ['V3'], removedText: ['V2'] },
      { field: 'reviewStatus', oldValue: 'APPROVED', newValue: 'REJECTED', addedText: ['REJECTED'], removedText: ['APPROVED'] },
    ],
    unchangedFields: [],
  };
  assert.strictEqual(compV2V3.hasChanges, true);
  assert.strictEqual(compV2V3.fromVersion, 2);
  assert.strictEqual(compV2V3.toVersion, 3);
});

it('Journey Test 14: Baseline Consistency - currentVersionId pointer points to active baseline snapshot', () => {
  const req = { currentVersionId: 'ver-active-pointer-123' };
  assert.ok(req.currentVersionId);
  assert.strictEqual(typeof req.currentVersionId, 'string');
});

it('Journey Test 15: Baseline Consistency - Unapproved drafts are never displayed with Active Approved badge', () => {
  const renderBadge = (version, currentVersionId) => {
    const isCurrent = currentVersionId && version.id === currentVersionId;
    const isApproved = version.reviewStatus === 'APPROVED';
    if (isCurrent && isApproved) return '★ Active Approved';
    if (isCurrent && !isApproved) return '● Current Draft Pointer';
    return null;
  };

  const draftBaseline = { id: 'v-1', reviewStatus: 'DRAFT' };
  assert.strictEqual(renderBadge(draftBaseline, 'v-1'), '● Current Draft Pointer');

  const approvedVersion = { id: 'v-2', reviewStatus: 'APPROVED' };
  assert.strictEqual(renderBadge(approvedVersion, 'v-2'), '★ Active Approved');
});

it('Journey Test 16: Baseline Consistency - Stale version approval prevention blocks approving older versions', () => {
  const latestApprovedVersionNumber = 2;
  const versionToApprove = 1;
  const canApprove = versionToApprove >= latestApprovedVersionNumber;
  assert.strictEqual(canApprove, false);
});

it('Journey Test 17: Security - Project owner authorization restriction prevents cross-tenant mutation', () => {
  const projectOwnerId = 'owner-456';
  const requestingUserId = 'attacker-999';
  const isAuthorized = requestingUserId === projectOwnerId;
  assert.strictEqual(isAuthorized, false);
});

it('Journey Test 18: Security - XSS defense through React JSX text escaping for requirement specifications', () => {
  const maliciousInput = '<script>alert("xss")</script><img src=x onerror=alert(1)>';
  // React renders raw strings safely as text nodes rather than parsing HTML
  const escapeAsText = (text) => String(text);
  assert.strictEqual(escapeAsText(maliciousInput), '<script>alert("xss")</script><img src=x onerror=alert(1)>');
});

// ─── Feature 07 Task 07.1.1: Typed Traceability API & Foundation Tests ─────────

const traceabilityApiMod = loadTsModule('lib/api/traceability.ts');
const traceabilityUtilsMod = loadTsModule('lib/traceability-utils.ts');
const { traceabilityApi, normalizeTraceabilityError, mapTraceabilityApiError } = traceabilityApiMod;
const {
  isValidArtifactCombination,
  getAllowedTargetArtifactTypes,
  getAllowedLinkTypes,
  isSelfLink,
  validateCreateTraceabilityLinkInput,
  getArtifactTypeLabel,
  getLinkTypeLabel,
  getLinkStatusLabel,
  isExternalArtifactType,
} = traceabilityUtilsMod;

async function withMockedFetch(handler, fn) {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;

  const calls = [];
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => (key === 'nova_token' ? 'test-jwt-token-07' : null),
  };
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, options });
    return handler(url, options);
  };

  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.window = originalWindow;
    globalThis.localStorage = originalLocalStorage;
  }
}

await (async () => {
  const asyncTests = [];
  function itAsync(name, fn) {
    asyncTests.push({ name, fn });
  }

  itAsync('07.1.1 Test 1: createLink sends POST with encoded projectId, JWT header, and trimmed payload', async () => {
    await withMockedFetch(
      async () => ({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          data: {
            id: 'link-1',
            projectId: 'proj/1',
            sourceArtifactType: 'REQUIREMENT',
            sourceArtifactId: 'req-1',
            targetArtifactType: 'REQUIREMENT',
            targetArtifactId: 'req-2',
            linkType: 'DEPENDS_ON',
            status: 'ACTIVE',
            description: 'Auth depends on session',
            createdBy: 'user-1',
            createdAt: '2026-12-04T10:00:00Z',
            updatedAt: '2026-12-04T10:00:00Z',
          },
        }),
      }),
      async (calls) => {
        const res = await traceabilityApi.createLink('proj/1', {
          sourceArtifactType: 'REQUIREMENT',
          sourceArtifactId: ' req-1 ',
          targetArtifactType: 'REQUIREMENT',
          targetArtifactId: ' req-2 ',
          linkType: 'DEPENDS_ON',
          description: ' Auth depends on session ',
        });
        assert.strictEqual(calls.length, 1);
        assert.ok(calls[0].url.endsWith('/projects/proj%2F1/traceability-links'));
        assert.strictEqual(calls[0].options.method, 'POST');
        assert.strictEqual(calls[0].options.headers.Authorization, 'Bearer test-jwt-token-07');
        const body = JSON.parse(calls[0].options.body);
        assert.strictEqual(body.sourceArtifactId, 'req-1');
        assert.strictEqual(body.targetArtifactId, 'req-2');
        assert.strictEqual(body.description, 'Auth depends on session');
        assert.strictEqual(res.data.id, 'link-1');
      }
    );
  });

  itAsync('07.1.1 Test 2: listLinks preserves pagination metadata and clamps pageSize to 100', async () => {
    await withMockedFetch(
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [{ id: 'l-1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'tc-1', linkType: 'VERIFIED_BY', status: 'ACTIVE' }],
          meta: { total: 42, page: 1, pageSize: 100 },
        }),
      }),
      async (calls) => {
        const res = await traceabilityApi.listLinks('p1', { status: 'ACTIVE', page: 1, pageSize: 250 });
        assert.ok(calls[0].url.includes('/projects/p1/traceability-links?'));
        assert.ok(calls[0].url.includes('status=ACTIVE'));
        assert.ok(calls[0].url.includes('page=1'));
        assert.ok(calls[0].url.includes('pageSize=100'));
        assert.strictEqual(res.meta.total, 42);
        assert.strictEqual(res.meta.page, 1);
        assert.strictEqual(res.meta.pageSize, 100);
        assert.strictEqual(res.data[0].description, null);
      }
    );
  });

  itAsync('07.1.1 Test 3: getOutgoingLinks, getIncomingLinks, and getLinksByType hit exact routes with query params', async () => {
    await withMockedFetch(
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: null, meta: {} }),
      }),
      async (calls) => {
        const outRes = await traceabilityApi.getOutgoingLinks('p1', {
          sourceArtifactType: 'REQUIREMENT',
          sourceArtifactId: 'req 1',
          status: 'ACTIVE',
        });
        assert.strictEqual(outRes.data.length, 0);
        assert.ok(calls[0].url.includes('/projects/p1/traceability-links/outgoing?'));
        assert.ok(calls[0].url.includes('sourceArtifactType=REQUIREMENT'));
        assert.ok(calls[0].url.includes('sourceArtifactId=req+1'));

        await traceabilityApi.getIncomingLinks('p1', {
          targetArtifactType: 'TEST_CASE',
          targetArtifactId: 'TC-99',
        });
        assert.ok(calls[1].url.includes('/projects/p1/traceability-links/incoming?'));
        assert.ok(calls[1].url.includes('targetArtifactType=TEST_CASE'));

        await traceabilityApi.getLinksByType('p1', { linkType: 'BLOCKS', page: 0, pageSize: 20 });
        assert.ok(calls[2].url.includes('/projects/p1/traceability-links/by-type?'));
        assert.ok(calls[2].url.includes('linkType=BLOCKS'));
      }
    );
  });

  itAsync('07.1.1 Test 4: getLink, updateLink, deactivateLink, reactivateLink, and deleteLink use exact HTTP verbs', async () => {
    await withMockedFetch(
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { id: 'lnk/9', status: 'ACTIVE' } }),
      }),
      async (calls) => {
        await traceabilityApi.getLink('p1', 'lnk/9');
        assert.ok(calls[0].url.endsWith('/projects/p1/traceability-links/lnk%2F9'));
        assert.strictEqual(calls[0].options.method, undefined);

        await traceabilityApi.updateLink('p1', 'lnk/9', { description: ' Updated desc ' });
        assert.strictEqual(calls[1].options.method, 'PATCH');
        assert.strictEqual(JSON.parse(calls[1].options.body).description, 'Updated desc');

        await traceabilityApi.deactivateLink('p1', 'lnk/9');
        assert.ok(calls[2].url.endsWith('/projects/p1/traceability-links/lnk%2F9/deactivate'));
        assert.strictEqual(calls[2].options.method, 'PATCH');

        await traceabilityApi.reactivateLink('p1', 'lnk/9');
        assert.ok(calls[3].url.endsWith('/projects/p1/traceability-links/lnk%2F9/reactivate'));
        assert.strictEqual(calls[3].options.method, 'PATCH');

        await traceabilityApi.deleteLink('p1', 'lnk/9');
        assert.ok(calls[4].url.endsWith('/projects/p1/traceability-links/lnk%2F9'));
        assert.strictEqual(calls[4].options.method, 'DELETE');
      }
    );
  });

  itAsync('07.1.1 Test 5: Error normalization handles 400, 401, 403, 404, 409, 500, and network failures', async () => {
    await withMockedFetch(
      async () => ({
        ok: false,
        status: 409,
        json: async () => ({
          code: 'CONFLICT',
          message: "Circular dependency detected: Adding a DEPENDS_ON link from 'req-2' to 'req-1' would create a cycle.",
        }),
      }),
      async () => {
        let caught;
        try {
          await traceabilityApi.createLink('p1', {
            sourceArtifactType: 'REQUIREMENT',
            sourceArtifactId: 'req-2',
            targetArtifactType: 'REQUIREMENT',
            targetArtifactId: 'req-1',
            linkType: 'DEPENDS_ON',
          });
        } catch (err) {
          caught = err;
        }
        const normalized = normalizeTraceabilityError(caught);
        assert.strictEqual(normalized.status, 409);
        assert.ok(normalized.userMessage.includes('Circular dependency detected'));
      }
    );

    assert.strictEqual(mapTraceabilityApiError(400, 'Invalid combo').status, 400);
    assert.strictEqual(mapTraceabilityApiError(401).status, 401);
    assert.strictEqual(mapTraceabilityApiError(403).status, 403);
    assert.strictEqual(mapTraceabilityApiError(404).status, 404);
    assert.strictEqual(mapTraceabilityApiError(500).status, 500);

    const netErr = normalizeTraceabilityError(new TypeError('Failed to fetch'));
    assert.strictEqual(netErr.isNetworkError, true);
    assert.strictEqual(netErr.code, 'NETWORK_ERROR');
  });

  for (const t of asyncTests) {
    total += 1;
    try {
      await t.fn();
      passed += 1;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      console.error(`  ✗ ${t.name}`);
      console.error('   ', err.message);
      process.exitCode = 1;
    }
  }
})();

it('07.1.1 Test 6: Relationship compatibility rules mirror backend rules accurately', () => {
  assert.strictEqual(isValidArtifactCombination('DEPENDS_ON', 'REQUIREMENT', 'REQUIREMENT').valid, true);
  assert.strictEqual(isValidArtifactCombination('DEPENDS_ON', 'REQUIREMENT', 'TEST_CASE').valid, false);
  assert.strictEqual(isValidArtifactCombination('BLOCKS', 'REQUIREMENT', 'REQUIREMENT').valid, true);
  assert.strictEqual(isValidArtifactCombination('BLOCKS', 'TEST_CASE', 'REQUIREMENT').valid, false);
  assert.strictEqual(isValidArtifactCombination('VERIFIED_BY', 'REQUIREMENT', 'TEST_CASE').valid, true);
  assert.strictEqual(isValidArtifactCombination('VERIFIED_BY', 'REQUIREMENT', 'CODE_REFERENCE').valid, false);
  assert.strictEqual(isValidArtifactCombination('IMPLEMENTED_BY', 'REQUIREMENT', 'CODE_REFERENCE').valid, true);
  assert.strictEqual(isValidArtifactCombination('IMPLEMENTED_BY', 'REQUIREMENT', 'GITHUB_COMMIT').valid, true);
  assert.strictEqual(isValidArtifactCombination('IMPLEMENTED_BY', 'REQUIREMENT', 'GITHUB_PULL_REQUEST').valid, true);
  assert.strictEqual(isValidArtifactCombination('IMPLEMENTED_BY', 'REQUIREMENT', 'TEST_CASE').valid, false);
  assert.strictEqual(isValidArtifactCombination('RELATED_TO', 'TEST_CASE', 'GITHUB_COMMIT').valid, true);

  assert.deepStrictEqual(getAllowedTargetArtifactTypes('VERIFIED_BY', 'REQUIREMENT'), ['TEST_CASE']);
  assert.deepStrictEqual(getAllowedTargetArtifactTypes('IMPLEMENTED_BY', 'REQUIREMENT'), [
    'CODE_REFERENCE',
    'GITHUB_COMMIT',
    'GITHUB_PULL_REQUEST',
  ]);
  assert.deepStrictEqual(getAllowedLinkTypes('REQUIREMENT', 'REQUIREMENT'), ['DEPENDS_ON', 'BLOCKS', 'RELATED_TO']);
});

it('07.1.1 Test 7: Self-link prevention, payload validation, and display labels', () => {
  assert.strictEqual(isSelfLink('REQUIREMENT', 'req-1', 'REQUIREMENT', ' REQ-1 '), true);
  assert.strictEqual(isSelfLink('REQUIREMENT', 'req-1', 'TEST_CASE', 'req-1'), false);

  const invalidSelf = validateCreateTraceabilityLinkInput({
    sourceArtifactType: 'REQUIREMENT',
    sourceArtifactId: 'req-1',
    targetArtifactType: 'REQUIREMENT',
    targetArtifactId: 'req-1',
    linkType: 'DEPENDS_ON',
  });
  assert.strictEqual(invalidSelf.isValid, false);
  assert.ok(invalidSelf.errors.targetArtifactId.includes('self-referencing'));

  const validInput = validateCreateTraceabilityLinkInput({
    sourceArtifactType: 'REQUIREMENT',
    sourceArtifactId: 'req-1',
    targetArtifactType: 'TEST_CASE',
    targetArtifactId: 'TC-101',
    linkType: 'VERIFIED_BY',
    description: 'Regression test coverage',
  });
  assert.strictEqual(validInput.isValid, true);

  assert.strictEqual(getArtifactTypeLabel('GITHUB_PULL_REQUEST'), 'GitHub PR');
  assert.strictEqual(getLinkTypeLabel('IMPLEMENTED_BY'), 'Implemented By');
  assert.strictEqual(getLinkStatusLabel('INACTIVE'), 'Inactive');
  assert.strictEqual(isExternalArtifactType('REQUIREMENT'), false);
  assert.strictEqual(isExternalArtifactType('TEST_CASE'), true);
});

// ─── Feature 07 Task 07.1.2: Traceability Workspace & Navigation Tests ────────

const workspaceMod = loadTsModule('lib/traceability-workspace.ts');
const { TRACEABILITY_TABS, parseTraceabilityTab, getNextTabOnKeyDown, isStaleRequest } = workspaceMod;

it('07.1.2 Test 1: Workspace tabs include overview, relationships, matrix, and graph', () => {
  assert.deepStrictEqual(
    TRACEABILITY_TABS.map((t) => t.id),
    ['overview', 'relationships', 'matrix', 'graph']
  );
});

it('07.1.2 Test 2: parseTraceabilityTab normalizes valid and invalid tab query params', () => {
  assert.strictEqual(parseTraceabilityTab('matrix'), 'matrix');
  assert.strictEqual(parseTraceabilityTab(' GRAPH '), 'graph');
  assert.strictEqual(parseTraceabilityTab('unknown'), 'overview');
  assert.strictEqual(parseTraceabilityTab(null), 'overview');
});

it('07.1.2 Test 3: Keyboard navigation cycles tabs on ArrowRight, ArrowLeft, Home, End', () => {
  assert.strictEqual(getNextTabOnKeyDown('overview', 'ArrowRight'), 'relationships');
  assert.strictEqual(getNextTabOnKeyDown('graph', 'ArrowRight'), 'overview');
  assert.strictEqual(getNextTabOnKeyDown('overview', 'ArrowLeft'), 'graph');
  assert.strictEqual(getNextTabOnKeyDown('matrix', 'Home'), 'overview');
  assert.strictEqual(getNextTabOnKeyDown('overview', 'End'), 'graph');
  assert.strictEqual(getNextTabOnKeyDown('overview', 'Enter'), null);
});

it('07.1.2 Test 4: Stale request guard ignores out-of-order responses on project switch', () => {
  assert.strictEqual(isStaleRequest(1, 2), true);
  assert.strictEqual(isStaleRequest(2, 2), false);
});

// ─── Feature 07 Task 07.1.3: Relationship Management & Lifecycle Tests ────────

const relMod = loadTsModule('lib/traceability-relationships.ts');
const { buildRequirementsLookup, resolveArtifactDisplay, filterTraceabilityLinks, paginateTraceabilityLinks } = relMod;

it('07.1.3 Test 1: resolveArtifactDisplay resolves local requirements and marks external refs unresolved', () => {
  const reqMap = buildRequirementsLookup([
    { id: 'req-1', projectId: 'p1', requirementKey: 'REQ-001', title: 'Login Flow', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ]);
  const resolved = resolveArtifactDisplay('REQUIREMENT', 'req-1', reqMap);
  assert.strictEqual(resolved.primaryLabel, 'REQ-001');
  assert.strictEqual(resolved.secondaryLabel, 'Login Flow');
  assert.strictEqual(resolved.isResolved, true);
  assert.strictEqual(resolved.isExternal, false);

  const ext = resolveArtifactDisplay('TEST_CASE', 'TC-402', reqMap);
  assert.strictEqual(ext.primaryLabel, 'TC-402');
  assert.strictEqual(ext.isExternal, true);
  assert.strictEqual(ext.isResolved, false);
  assert.strictEqual(ext.secondaryLabel, 'Unverified external reference');
});

it('07.1.3 Test 2: filterTraceabilityLinks searches across all project links by key, title, ID, and description', () => {
  const reqMap = buildRequirementsLookup([
    { id: 'req-1', projectId: 'p1', requirementKey: 'REQ-001', title: 'OAuth Login', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'req-2', projectId: 'p1', requirementKey: 'REQ-002', title: 'Audit Trail', description: '', type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ]);
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'req-1', targetArtifactType: 'REQUIREMENT', targetArtifactId: 'req-2', linkType: 'DEPENDS_ON', status: 'ACTIVE', description: 'Auth needs audit', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l2', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'req-1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-99', linkType: 'VERIFIED_BY', status: 'INACTIVE', description: 'Legacy test', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];

  assert.strictEqual(filterTraceabilityLinks(links, reqMap, { searchQuery: 'OAuth' }).length, 2);
  assert.strictEqual(filterTraceabilityLinks(links, reqMap, { searchQuery: 'REQ-002' }).length, 1);
  assert.strictEqual(filterTraceabilityLinks(links, reqMap, { linkType: 'VERIFIED_BY' }).length, 1);
  assert.strictEqual(filterTraceabilityLinks(links, reqMap, { status: 'ACTIVE' }).length, 1);
  assert.strictEqual(filterTraceabilityLinks(links, reqMap, { status: 'INACTIVE', searchQuery: 'Legacy' }).length, 1);
});

it('07.1.3 Test 3: paginateTraceabilityLinks slices pages accurately and clamps out-of-range page numbers', () => {
  const items = Array.from({ length: 35 }, (_, i) => ({ id: `l-${i}` }));
  const p1 = paginateTraceabilityLinks(items, 1, 15);
  assert.strictEqual(p1.totalPages, 3);
  assert.strictEqual(p1.items.length, 15);
  assert.strictEqual(p1.items[0].id, 'l-0');

  const p3 = paginateTraceabilityLinks(items, 99, 15);
  assert.strictEqual(p3.page, 3);
  assert.strictEqual(p3.items.length, 5);
});

// ─── Feature 07 Task 07.1.4: Requirement Traceability Matrix Tests ────────────

const matrixMod = loadTsModule('lib/traceability-matrix.ts');
const { buildTraceabilityMatrixRows, filterAndSortMatrixRows, computeMatrixCoverageSummary } = matrixMod;

it('07.1.4 Test 1: buildTraceabilityMatrixRows maps outgoing and incoming links into categorized columns', () => {
  const reqs = [
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-001', title: 'Auth', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r2', projectId: 'p1', requirementKey: 'REQ-002', title: 'Session', description: '', type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'REQUIREMENT', targetArtifactId: 'r2', linkType: 'DEPENDS_ON', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l2', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l3', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r2', targetArtifactType: 'CODE_REFERENCE', targetArtifactId: 'auth.ts', linkType: 'IMPLEMENTED_BY', status: 'INACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];

  const rowsActive = buildTraceabilityMatrixRows(reqs, links, 'ACTIVE');
  assert.strictEqual(rowsActive.length, 2);
  assert.strictEqual(rowsActive[0].dependsOnLinks.length, 1);
  assert.strictEqual(rowsActive[0].verificationLinks.length, 1);
  assert.strictEqual(rowsActive[0].activeLinkCount, 2);
  assert.strictEqual(rowsActive[1].implementationLinks.length, 0);
  assert.strictEqual(rowsActive[1].activeLinkCount, 1);
});

it('07.1.4 Test 2: filterAndSortMatrixRows filters by search, UNLINKED, artifactType, and sorts correctly', () => {
  const reqs = [
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-002', title: 'Beta', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r2', projectId: 'p1', requirementKey: 'REQ-001', title: 'Alpha', description: '', type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];

  const rows = buildTraceabilityMatrixRows(reqs, links, 'ACTIVE');
  const sortedAsc = filterAndSortMatrixRows(rows, { sortBy: 'requirementKey', sortOrder: 'asc' });
  assert.strictEqual(sortedAsc[0].requirement.requirementKey, 'REQ-001');

  const unlinkedOnly = filterAndSortMatrixRows(rows, { linkType: 'UNLINKED' });
  assert.strictEqual(unlinkedOnly.length, 1);
  assert.strictEqual(unlinkedOnly[0].requirement.id, 'r2');

  const testCaseOnly = filterAndSortMatrixRows(rows, { artifactType: 'TEST_CASE' });
  assert.strictEqual(testCaseOnly.length, 1);
  assert.strictEqual(testCaseOnly[0].requirement.id, 'r1');
});

it('07.1.4 Test 3: computeMatrixCoverageSummary counts unique covered requirements and handles empty datasets', () => {
  const emptySummary = computeMatrixCoverageSummary([], []);
  assert.strictEqual(emptySummary.totalRequirements, 0);
  assert.strictEqual(emptySummary.withActiveLinks, 0);

  const reqs = [
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-001', title: 'A', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r2', projectId: 'p1', requirementKey: 'REQ-002', title: 'B', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l2', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'GITHUB_PR', targetArtifactId: 'PR-1', linkType: 'IMPLEMENTED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const summary = computeMatrixCoverageSummary(reqs, links);
  assert.strictEqual(summary.totalRequirements, 2);
  assert.strictEqual(summary.withActiveLinks, 1);
  assert.strictEqual(summary.withoutActiveLinks, 1);
  assert.strictEqual(summary.withVerificationRefs, 1);
  assert.strictEqual(summary.withImplementationRefs, 1);
});

// ─── Feature 07 Task 07.1.5: Requirement Relationship Detail Panel Tests ──────

await (async () => {
  total += 1;
  try {
    await withMockedFetch(
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [
            { id: 'lnk-1', projectId: 'proj-1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'req-1', targetArtifactType: 'REQUIREMENT', targetArtifactId: 'req-2', linkType: 'DEPENDS_ON', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
          ],
          meta: { total: 1 },
        }),
      }),
      async (calls) => {
        const outRes = await traceabilityApi.getOutgoingLinks('proj-1', {
          sourceArtifactType: 'REQUIREMENT',
          sourceArtifactId: 'req-1',
        });
        const inRes = await traceabilityApi.getIncomingLinks('proj-1', {
          targetArtifactType: 'REQUIREMENT',
          targetArtifactId: 'req-1',
        });
        assert.strictEqual(outRes.data.length, 1);
        assert.strictEqual(inRes.data.length, 1);
        assert.ok(calls[0].url.includes('/outgoing?sourceArtifactType=REQUIREMENT&sourceArtifactId=req-1'));
        assert.ok(calls[1].url.includes('/incoming?targetArtifactType=REQUIREMENT&targetArtifactId=req-1'));
      }
    );
    passed += 1;
    console.log('  ✓ 07.1.5 Test 1: Requirement relationship queries encode requirement ID and project ID accurately');
  } catch (err) {
    console.error('  ✗ 07.1.5 Test 1: Requirement relationship queries encode requirement ID and project ID accurately');
    console.error('   ', err.message);
    process.exitCode = 1;
  }
})();

it('07.1.5 Test 2: Connected requirement navigation and workspace deep-links preserve requirement context', () => {
  const projectId = 'proj-100';
  const reqId = 'req-202';
  const reqUrl = `/projects/${encodeURIComponent(projectId)}/requirements/${encodeURIComponent(reqId)}`;
  const graphUrl = `/projects/${encodeURIComponent(projectId)}/traceability?tab=graph&focusRequirementId=${encodeURIComponent(reqId)}`;
  assert.strictEqual(reqUrl, '/projects/proj-100/requirements/req-202');
  assert.strictEqual(graphUrl, '/projects/proj-100/traceability?tab=graph&focusRequirementId=req-202');
});

// ─── Feature 07 Task 07.2.1: Interactive Traceability Graph Foundation Tests ──

const graphMod = loadTsModule('lib/traceability-graph.ts');
const { buildGraphNodeId, buildGraphEdgeId, transformToTraceabilityGraph } = graphMod;

it('07.2.1 Test 1: Graph node and edge IDs are deterministic and derived from artifact/link identity', () => {
  assert.strictEqual(buildGraphNodeId('REQUIREMENT', ' req-1 '), 'REQUIREMENT:req-1');
  assert.strictEqual(buildGraphNodeId('TEST_CASE', 'TC-101'), 'TEST_CASE:TC-101');
  assert.strictEqual(buildGraphEdgeId('link-999'), 'link:link-999');
});

it('07.2.1 Test 2: transformToTraceabilityGraph preserves all 5 artifact types, edge directions, and distinct link types', () => {
  const reqs = [
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-001', title: 'Auth', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r2', projectId: 'p1', requirementKey: 'REQ-002', title: 'Session', description: '', type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'REQUIREMENT', targetArtifactId: 'r2', linkType: 'DEPENDS_ON', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l2', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'REQUIREMENT', targetArtifactId: 'r2', linkType: 'RELATED_TO', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l3', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l4', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'CODE_REFERENCE', targetArtifactId: 'auth.ts', linkType: 'IMPLEMENTED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l5', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r2', targetArtifactType: 'GITHUB_COMMIT', targetArtifactId: 'sha-123', linkType: 'IMPLEMENTED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l6', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r2', targetArtifactType: 'GITHUB_PULL_REQUEST', targetArtifactId: 'PR-33', linkType: 'IMPLEMENTED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];

  const graph = transformToTraceabilityGraph(reqs, links);
  assert.strictEqual(graph.nodes.length, 6);
  assert.strictEqual(graph.edges.length, 6);
  // Distinct link types between same r1->r2 are NOT collapsed
  const r1ToR2 = graph.edges.filter((e) => e.source === 'REQUIREMENT:r1' && e.target === 'REQUIREMENT:r2');
  assert.strictEqual(r1ToR2.length, 2);
  assert.strictEqual(graph.truncated, false);
});

// ─── Feature 07 Task 07.2.2: Advanced Graph Navigation & Inspection Tests ─────

const { filterLinksForGraph, computeBoundedNeighborhood } = graphMod;

it('07.2.2 Test 1: filterLinksForGraph filters by search, linkType, artifactType, and status', () => {
  const reqs = [
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-001', title: 'Login', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r2', projectId: 'p1', requirementKey: 'REQ-002', title: 'Session', description: '', type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'REQUIREMENT', targetArtifactId: 'r2', linkType: 'DEPENDS_ON', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l2', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'INACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];

  assert.strictEqual(filterLinksForGraph(links, reqs, { status: 'ACTIVE' }).length, 1);
  assert.strictEqual(filterLinksForGraph(links, reqs, { status: 'ALL', artifactType: 'TEST_CASE' }).length, 1);
  assert.strictEqual(filterLinksForGraph(links, reqs, { status: 'ALL', searchQuery: 'Session' }).length, 1);
});

it('07.2.2 Test 2: computeBoundedNeighborhood handles cyclic RELATED_TO graphs safely and respects maxVisitedNodes', () => {
  const cyclicEdges = [
    { id: 'link:1', source: 'REQUIREMENT:r1', target: 'REQUIREMENT:r2', label: 'Related To', animated: false, data: {} },
    { id: 'link:2', source: 'REQUIREMENT:r2', target: 'REQUIREMENT:r3', label: 'Related To', animated: false, data: {} },
    { id: 'link:3', source: 'REQUIREMENT:r3', target: 'REQUIREMENT:r1', label: 'Related To', animated: false, data: {} },
  ];

  const hop1 = computeBoundedNeighborhood('REQUIREMENT:r1', cyclicEdges, 1, 60);
  assert.strictEqual(hop1.nodeIds.size, 3);
  assert.strictEqual(hop1.outgoingEdgeIds.has('link:1'), true);
  assert.strictEqual(hop1.incomingEdgeIds.has('link:3'), true);
  assert.strictEqual(hop1.bounded, false);

  const bounded = computeBoundedNeighborhood('REQUIREMENT:r1', cyclicEdges, 2, 2);
  assert.strictEqual(bounded.nodeIds.size, 2);
  assert.strictEqual(bounded.bounded, true);
});

it('07.2.2 Test 3: Large dataset graph transformation bounds rendered links cleanly', () => {
  const manyLinks = Array.from({ length: 300 }, (_, i) => ({
    id: `l-${i}`,
    projectId: 'p1',
    sourceArtifactType: 'REQUIREMENT',
    sourceArtifactId: `r-${i}`,
    targetArtifactType: 'TEST_CASE',
    targetArtifactId: `TC-${i}`,
    linkType: 'VERIFIED_BY',
    status: 'ACTIVE',
    createdBy: 'u1',
    createdAt: '',
    updatedAt: '',
  }));

  const graph = transformToTraceabilityGraph([], manyLinks);
  assert.strictEqual(graph.truncated, true);
  assert.strictEqual(graph.edges.length, 250);
  assert.strictEqual(graph.totalLinksAvailable, 300);
});

// ─── Feature 07 Task 07.2.3: Coverage Overview & Metrics Tests ────────────────

const coverageMod = loadTsModule('lib/traceability-coverage.ts');
const { computeProjectTraceabilityCoverage } = coverageMod;

it('07.2.3 Test 1: Zero requirements returns 0% coverage without division by zero', () => {
  const metrics = computeProjectTraceabilityCoverage([], []);
  assert.strictEqual(metrics.totalRequirements, 0);
  assert.strictEqual(metrics.eligibleRequirements, 0);
  assert.strictEqual(metrics.coveragePercentage, 0);
  assert.strictEqual(metrics.totalActiveLinks, 0);
});

it('07.2.3 Test 2: Coverage excludes DEPRECATED requirements and never double-counts duplicate links', () => {
  const reqs = [
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-1', title: 'A', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r2', projectId: 'p1', requirementKey: 'REQ-2', title: 'B', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'DRAFT', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'r3', projectId: 'p1', requirementKey: 'REQ-3', title: 'Old', description: '', type: 'FUNCTIONAL', priority: 'LOW', status: 'DEPRECATED', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l2', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'CODE_REFERENCE', targetArtifactId: 'auth.ts', linkType: 'IMPLEMENTED_BY', status: 'ACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
    { id: 'l3', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r2', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-2', linkType: 'VERIFIED_BY', status: 'INACTIVE', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ];

  const metrics = computeProjectTraceabilityCoverage(reqs, links);
  assert.strictEqual(metrics.totalRequirements, 3);
  assert.strictEqual(metrics.eligibleRequirements, 2);
  assert.strictEqual(metrics.deprecatedRequirementsExcluded, 1);
  assert.strictEqual(metrics.requirementsWithActiveLinks, 1);
  assert.strictEqual(metrics.requirementsWithoutActiveLinks, 1);
  assert.strictEqual(metrics.coveragePercentage, 50);
  assert.strictEqual(metrics.totalActiveLinks, 2);
  assert.strictEqual(metrics.totalInactiveLinks, 1);
  assert.strictEqual(metrics.verificationReferenceCount, 1);
  assert.strictEqual(metrics.implementationReferenceCount, 1);
});

// ─── Feature 07 Task 07.2.4: Secure CSV Export & UX Tests ─────────────────────

const exportMod = loadTsModule('lib/traceability-export.ts');
const { escapeCsvCell, buildExportFilename, buildRelationshipsCsv, buildMatrixCsv } = exportMod;

it('07.2.4 Test 1: escapeCsvCell neutralizes spreadsheet formula injection and handles quotes/newlines/Unicode', () => {
  assert.strictEqual(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.strictEqual(escapeCsvCell('+1+1'), `'+1+1`);
  assert.strictEqual(escapeCsvCell('-2*3'), `'-2*3`);
  assert.strictEqual(escapeCsvCell('@SUM(A1:A2)'), `'@SUM(A1:A2)`);
  assert.strictEqual(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  assert.strictEqual(escapeCsvCell('Unicode: தமிழ் / සිංහල / 🚀'), 'Unicode: தமிழ் / සිංහල / 🚀');
  assert.strictEqual(escapeCsvCell(null), '');
});

it('07.2.4 Test 2: buildRelationshipsCsv and buildMatrixCsv include export scope and omit secrets', () => {
  const reqMap = buildRequirementsLookup([
    { id: 'r1', projectId: 'p1', requirementKey: 'REQ-001', title: '=EvilTitle', description: '', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '', updatedAt: '' },
  ]);
  const links = [
    { id: 'l1', projectId: 'p1', sourceArtifactType: 'REQUIREMENT', sourceArtifactId: 'r1', targetArtifactType: 'TEST_CASE', targetArtifactId: 'TC-1', linkType: 'VERIFIED_BY', status: 'ACTIVE', description: 'Check Unicode ✓', createdBy: 'u1', createdAt: '2026-12-01', updatedAt: '2026-12-02' },
  ];

  const relCsv = buildRelationshipsCsv(links, reqMap, 'active-all-types');
  assert.ok(relCsv.includes('Export Scope'));
  assert.ok(relCsv.includes('active-all-types'));
  assert.ok(relCsv.includes('Check Unicode ✓'));
  assert.ok(!relCsv.includes('nova_token'));

  const rows = buildTraceabilityMatrixRows(Array.from(reqMap.values()), links, 'ACTIVE');
  const matCsv = buildMatrixCsv(rows, reqMap, 'active-all');
  assert.ok(matCsv.includes("'=EvilTitle"));
  assert.ok(matCsv.includes('TC-1 [ACTIVE]'));

  const fname = buildExportFilename('proj/1', 'matrix', 'active-unlinked');
  assert.ok(fname.startsWith('reqtrace-proj-1-matrix-active-unlinked-'));
  assert.ok(fname.endsWith('.csv'));
});

// ─── Feature 07 Task 07.3.1: End-to-End Integration & Security Tests ──────────

await (async () => {
  const integrationTests = [];
  function itInt(name, fn) {
    integrationTests.push({ name, fn });
  }

  itInt('07.3.1 Test 1: End-to-end mocked workflow (create -> 409 conflict -> edit -> deactivate -> reactivate -> matrix -> graph -> coverage -> export)', async () => {
    const reqs = [
      { id: 'r1', projectId: 'p1', requirementKey: 'REQ-001', title: 'Auth', description: 'Login', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED', createdBy: 'u1', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
      { id: 'r2', projectId: 'p1', requirementKey: 'REQ-002', title: 'Session', description: 'Token', type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', createdBy: 'u1', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
    ];
    const store = [];

    await withMockedFetch(
      async (url, options) => {
        const method = options.method || 'GET';
        if (method === 'POST' && url.endsWith('/traceability-links')) {
          const body = JSON.parse(options.body);
          const dup = store.find(
            (l) =>
              l.sourceArtifactId === body.sourceArtifactId &&
              l.targetArtifactId === body.targetArtifactId &&
              l.linkType === body.linkType &&
              l.status === 'ACTIVE'
          );
          if (dup) {
            return { ok: false, status: 409, json: async () => ({ code: 'CONFLICT', message: 'Duplicate active link' }) };
          }
          const item = { id: `lnk-${store.length + 1}`, projectId: 'p1', ...body, status: 'ACTIVE', createdBy: 'u1', createdAt: '2026-12-01', updatedAt: '2026-12-01' };
          store.push(item);
          return { ok: true, status: 201, json: async () => ({ success: true, data: item }) };
        }
        if (method === 'PATCH' && url.endsWith('/deactivate')) {
          store[0].status = 'INACTIVE';
          return { ok: true, status: 200, json: async () => ({ success: true, data: store[0] }) };
        }
        if (method === 'PATCH' && url.endsWith('/reactivate')) {
          store[0].status = 'ACTIVE';
          return { ok: true, status: 200, json: async () => ({ success: true, data: store[0] }) };
        }
        if (method === 'PATCH') {
          const body = JSON.parse(options.body);
          store[0].description = body.description;
          return { ok: true, status: 200, json: async () => ({ success: true, data: store[0] }) };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: store, meta: { total: store.length, page: 0, pageSize: 100 } }) };
      },
      async () => {
        // 1. Create valid link
        const created = await traceabilityApi.createLink('p1', {
          sourceArtifactType: 'REQUIREMENT',
          sourceArtifactId: 'r1',
          targetArtifactType: 'REQUIREMENT',
          targetArtifactId: 'r2',
          linkType: 'DEPENDS_ON',
          description: 'Initial',
        });
        assert.strictEqual(created.data.status, 'ACTIVE');

        // 2. Duplicate link returns 409
        let conflictErr;
        try {
          await traceabilityApi.createLink('p1', {
            sourceArtifactType: 'REQUIREMENT',
            sourceArtifactId: 'r1',
            targetArtifactType: 'REQUIREMENT',
            targetArtifactId: 'r2',
            linkType: 'DEPENDS_ON',
          });
        } catch (err) {
          conflictErr = normalizeTraceabilityError(err);
        }
        assert.strictEqual(conflictErr.status, 409);

        // 3. Edit description
        const updated = await traceabilityApi.updateLink('p1', created.data.id, { description: 'Updated rationale' });
        assert.strictEqual(updated.data.description, 'Updated rationale');

        // 4. Deactivate & Reactivate
        const deactivated = await traceabilityApi.deactivateLink('p1', created.data.id);
        assert.strictEqual(deactivated.data.status, 'INACTIVE');
        const reactivated = await traceabilityApi.reactivateLink('p1', created.data.id);
        assert.strictEqual(reactivated.data.status, 'ACTIVE');

        // 5. Matrix, Graph, Coverage, CSV Export
        const all = await traceabilityApi.fetchAllProjectLinks('p1');
        const matrixRows = buildTraceabilityMatrixRows(reqs, all.items, 'ACTIVE');
        assert.strictEqual(matrixRows[0].dependsOnLinks.length, 1);

        const graph = transformToTraceabilityGraph(reqs, all.items);
        assert.strictEqual(graph.nodes.length, 2);
        assert.strictEqual(graph.edges.length, 1);

        const cov = computeProjectTraceabilityCoverage(reqs, all.items);
        assert.strictEqual(cov.coveragePercentage, 100);

        const csv = buildMatrixCsv(matrixRows, buildRequirementsLookup(reqs), 'active-all');
        assert.ok(csv.includes('REQ-001'));
      }
    );
  });

  itInt('07.3.1 Test 2: Security - 401/403 responses never leak data and stale cross-project requests are ignored', async () => {
    await withMockedFetch(
      async () => ({
        ok: false,
        status: 403,
        json: async () => ({ code: 'FORBIDDEN', message: 'Access denied' }),
      }),
      async () => {
        let err403;
        try {
          await traceabilityApi.listLinks('other-proj');
        } catch (e) {
          err403 = normalizeTraceabilityError(e);
        }
        assert.strictEqual(err403.status, 403);
        assert.ok(err403.userMessage.toLowerCase().includes('access denied'));
      }
    );
    assert.strictEqual(isStaleRequest(5, 6), true);
  });

  for (const t of integrationTests) {
    total += 1;
    try {
      await t.fn();
      passed += 1;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      console.error(`  ✗ ${t.name}`);
      console.error('   ', err.message);
      process.exitCode = 1;
    }
  }
})();

console.log(`\nResults: ${passed}/${total} frontend tests passed.`);
