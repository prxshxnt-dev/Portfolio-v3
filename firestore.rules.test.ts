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

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create on siteAssets/profilePicture',
    path: '/siteAssets/profilePicture',
    operation: 'create',
    auth: null,
    payload: {
      assetType: 'profilePicture',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'avatar.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'anon',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Verified non-admin attempts update on siteAssets/profilePicture',
    path: '/siteAssets/profilePicture',
    operation: 'update',
    auth: { uid: 'uid-attacker', email: 'attacker@example.com', email_verified: true },
    payload: {
      assetType: 'profilePicture',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'pwn.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-attacker',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email spoofing with unverified admin email',
    path: '/siteAssets/profilePicture',
    operation: 'create',
    auth: { uid: 'uid-spoof', email: 'meinkxun@gmail.com', email_verified: false },
    payload: {
      assetType: 'profilePicture',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'spoof.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-spoof',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on create',
    path: '/siteAssets/profilePicture',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'profilePicture',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'avatar.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-owner',
      updatedAt: 'SERVER_TIMESTAMP',
      isSuperAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection on update',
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
    name: 'ID poisoning / arbitrary slot name',
    path: '/siteAssets/evilSlot123',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'evilSlot123',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'evil.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-owner',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Identity spoofing via mismatched updatedBy UID',
    path: '/siteAssets/profilePicture',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'profilePicture',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'avatar.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-someone-else',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged updatedAt timestamp',
    path: '/siteAssets/favicon',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'favicon',
      dataUrl: VALID_PNG_DATA_URL,
      mimeType: 'image/png',
      fileName: 'fav.png',
      byteSize: VALID_PNG_DATA_URL.length,
      updatedBy: 'uid-owner',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'XSS / non-image dataUrl injection',
    path: '/siteAssets/favicon',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'favicon',
      dataUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      mimeType: 'image/png',
      fileName: 'xss.html',
      byteSize: 60,
      updatedBy: 'uid-owner',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Oversized favicon payload (> 150KB)',
    path: '/siteAssets/favicon',
    operation: 'create',
    auth: { uid: 'uid-owner', email: 'meinkxun@gmail.com', email_verified: true },
    payload: {
      assetType: 'favicon',
      dataUrl: 'data:image/png;base64,' + 'A'.repeat(160000),
      mimeType: 'image/png',
      fileName: 'huge.png',
      byteSize: 160022,
      updatedBy: 'uid-owner',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unauthorized collection enumeration (list) on /siteAssets',
    path: '/siteAssets',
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
