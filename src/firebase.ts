import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  ADMIN_EMAILS,
  app,
  ASSET_CONSTRAINTS,
  db,
  deleteDoc,
  doc,
  FILE_NAME_MAX_LENGTH,
  getDoc,
  handleFirestoreError,
  isValidAssetDataUrl,
  OperationType,
  registerAuthSnapshotProvider,
  serverTimestamp,
  setDoc,
  testConnection,
  validateSiteAssetPayload,
  type FirestoreAuthSnapshot,
  type FirestoreErrorInfo,
  type SiteAssetDoc,
  type SiteAssetId,
  type SiteAssetWritePayload,
  type Timestamp,
} from './firebase-core';

let cachedAuth: Auth | null = null;

/**
 * Lazily initializes Firebase Auth without eagerly injecting cross-origin
 * popup/redirect iframe scripts (apis.google.com) on page load.
 */
export function getAdminAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  try {
    cachedAuth = initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
    });
  } catch {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

registerAuthSnapshotProvider((): FirestoreAuthSnapshot => {
  const currentUser = cachedAuth?.currentUser ?? null;
  return {
    userId: currentUser?.uid,
    email: currentUser?.email,
    emailVerified: currentUser?.emailVerified,
    isAnonymous: currentUser?.isAnonymous,
    tenantId: currentUser?.tenantId,
    providerInfo:
      currentUser?.providerData.map((provider) => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL,
      })) || [],
  };
});

export function isAuthorizedAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      typeof user.email === 'string' &&
      ADMIN_EMAILS.includes(user.email.toLowerCase())
  );
}

export {
  ADMIN_EMAILS,
  app,
  ASSET_CONSTRAINTS,
  browserPopupRedirectResolver,
  db,
  deleteDoc,
  doc,
  FILE_NAME_MAX_LENGTH,
  getDoc,
  GoogleAuthProvider,
  handleFirestoreError,
  isValidAssetDataUrl,
  onAuthStateChanged,
  OperationType,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
  testConnection,
  validateSiteAssetPayload,
};
export type {
  Auth,
  FirestoreAuthSnapshot,
  FirestoreErrorInfo,
  SiteAssetDoc,
  SiteAssetId,
  SiteAssetWritePayload,
  Timestamp,
  User,
};
