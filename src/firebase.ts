import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const ADMIN_EMAILS: readonly string[] = [
  'meinkxun@gmail.com',
  'prashant260208@gmail.com',
];

export type SiteAssetId =
  | 'profilePicture'
  | 'favicon'
  | 'footerStanding'
  | 'landingImage1'
  | 'landingImage2'
  | 'landingImage3';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export interface SiteAssetDoc {
  assetType: SiteAssetId;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface SiteAssetWritePayload {
  assetType: SiteAssetId;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
  updatedBy: string;
}

// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const ASSET_CONSTRAINTS: Record<
  SiteAssetId,
  {
    maxDataLen: number;
    allowedMimes: readonly string[];
    dataUrlPattern: RegExp;
  }
> = {
  profilePicture: {
    maxDataLen: 520000,
    allowedMimes: ['image/png', 'image/jpeg', 'image/webp'] as const,
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  favicon: {
    maxDataLen: 150000,
    allowedMimes: [
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/x-icon',
      'image/vnd.microsoft.icon',
    ] as const,
    dataUrlPattern:
      /^data:image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/,
  },
  footerStanding: {
    maxDataLen: 520000,
    allowedMimes: ['image/png', 'image/jpeg', 'image/webp'] as const,
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  landingImage1: {
    maxDataLen: 520000,
    allowedMimes: ['image/png', 'image/jpeg', 'image/webp'] as const,
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  landingImage2: {
    maxDataLen: 520000,
    allowedMimes: ['image/png', 'image/jpeg', 'image/webp'] as const,
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  landingImage3: {
    maxDataLen: 520000,
    allowedMimes: ['image/png', 'image/jpeg', 'image/webp'] as const,
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
};

export const FILE_NAME_MAX_LENGTH = 160;

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    // Permission-denied or not-found on the probe doc confirms live Firestore reachability.
  }
}

export function isValidAssetDataUrl(assetId: SiteAssetId, dataUrl: string): boolean {
  const rules = ASSET_CONSTRAINTS[assetId];
  return (
    typeof dataUrl === 'string' &&
    dataUrl.length >= 20 &&
    dataUrl.length <= rules.maxDataLen &&
    rules.dataUrlPattern.test(dataUrl)
  );
}

export function validateSiteAssetPayload(payload: SiteAssetWritePayload): string | null {
  const rules = ASSET_CONSTRAINTS[payload.assetType];
  if (!rules) return 'Unsupported asset slot.';
  if (!rules.allowedMimes.includes(payload.mimeType)) {
    return `Unsupported image format (${payload.mimeType}).`;
  }
  if (!isValidAssetDataUrl(payload.assetType, payload.dataUrl)) {
    return `Encoded image exceeds the ${(rules.maxDataLen / 1024).toFixed(0)} KB limit or has an invalid format.`;
  }
  if (!payload.fileName || payload.fileName.length > FILE_NAME_MAX_LENGTH) {
    return 'Invalid file name.';
  }
  if (
    !Number.isInteger(payload.byteSize) ||
    payload.byteSize < 1 ||
    payload.byteSize > rules.maxDataLen
  ) {
    return 'Encoded image size is out of bounds.';
  }
  if (!payload.updatedBy || payload.updatedBy.length > 128) {
    return 'Missing authenticated admin UID.';
  }
  return null;
}

export function isAuthorizedAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      typeof user.email === 'string' &&
      ADMIN_EMAILS.includes(user.email.toLowerCase())
  );
}

export {
  deleteDoc,
  doc,
  getDoc,
  GoogleAuthProvider,
  onAuthStateChanged,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
};
export type { Timestamp, User };
