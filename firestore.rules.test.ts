/**
 * Firestore Security Rules TDD Specification (Dirty Dozen Adversarial Suite)
 * Verifies all 12 adversarial payloads from security_spec.md must receive PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function baseProject(uid: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'custom-app',
    title: 'Custom App',
    category: 'Web application',
    summary: 'Short project summary.',
    details: 'Extended project details.',
    stack: ['TypeScript', 'React'],
    outcome: 'Shipped fast',
    liveUrl: 'https://example.com',
    sourceUrl: 'https://github.com/prxshxnt-dev',
    demoUrl: '',
    thumbnailUrl: VALID_PNG_DATA_URL,
    thumbnailFileName: 'thumb.png',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
    isBuiltIn: false,
    updatedBy: uid,
    updatedAt: 'SERVER_TIMESTAMP',
    ...overrides,
  };
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create on projects/custom-app',
    path: '/projects/custom-app',
    operation: 'create',
    auth: null,
    payload: baseProject('anon'),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Verified non-admin attempts update on projects/smartops',
    path: '/projects/smartops',
    operation: 'update',
    auth: { uid: 'uid-attacker', email: 'attacker@example.com', email_verified: true },
    payload: baseProject('uid-attacker', { id: 'smartops', isBuiltIn: true }),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email spoofing with unverified admin email',
    path: '/projects/custom-app',
    operation: 'create',
    auth: { uid: 'uid-spoof', email: 'meinkxun@gmail.com', email_verified: false },
    payload: baseProject('uid-spoof'),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on project create',
    path: '/projects/custom-app',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: baseProject('uid-owner', { isSuperAdmin: true }),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection on siteAssets/favicon update',
    path: '/siteAssets/favicon',
    operation: 'update',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'favicon',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'fav.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-owner',
      updatedAt: 'SERVER_TIMESTAMP',
      ghostKey: 'injected',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID poisoning / invalid project ID',
    path: '/projects/bad id with spaces!',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: baseProject('uid-owner', { id: 'bad id with spaces!' }),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Identity spoofing via mismatched updatedBy UID',
    path: '/projects/custom-app',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: baseProject('uid-someone-else'),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged updatedAt timestamp on projectsIndex',
    path: '/portfolioConfig/projectsIndex',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      configType: 'projectsIndex',
      projectIds: ['smartops'],
      deletedDefaultIds: [],
      updatedBy: 'uid-owner',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'XSS / javascript: URL injection in liveUrl',
    path: '/projects/custom-app',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: baseProject('uid-owner', { liveUrl: 'javascript:alert(1)' }),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Denial-of-Wallet oversized thumbnailUrl (> 360KB)',
    path: '/projects/custom-app',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: baseProject('uid-owner', {
      thumbnailUrl: 'data:image/png;base64,' + 'A'.repeat(370000),
    }),
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unauthorized collection enumeration (list) on /projects',
    path: '/projects',
    operation: 'list',
    auth: { uid: 'uid-anyone', email: 'viewer@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Privilege escalation self-write on /admins',
    path: '/admins/uid-attacker',
    operation: 'create',
    auth: { uid: 'uid-attacker', email: 'attacker@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
];
