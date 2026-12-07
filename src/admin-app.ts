import {
  ASSET_CONSTRAINTS,
  browserPopupRedirectResolver,
  db,
  deleteDoc,
  doc,
  FILE_NAME_MAX_LENGTH,
  getAdminAuth,
  getDoc,
  GoogleAuthProvider,
  handleFirestoreError,
  isAuthorizedAdmin,
  isValidAssetDataUrl,
  onAuthStateChanged,
  OperationType,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
  testConnection,
  validateSiteAssetPayload,
  type SiteAssetId,
  type Timestamp,
  type User,
} from './firebase';
import {
  BUILT_IN_PROJECT_IDS,
  getDefaultProject,
  isBuiltInProjectId,
  isValidProjectFileUrl,
  isValidProjectId,
  isValidThumbnailUrl,
  normalizeRawProject,
  PROJECT_CONSTRAINTS,
  resolveMergedProjects,
  slugifyProjectId,
  validateProjectPayload,
  type PortfolioProject,
  type ProjectsIndexState,
  type RawProjectRecord,
} from './projects-data';
import {
  CROWD_POSITION_BOUNDS,
  DEFAULT_CROWD_POSITION,
  applyCrowdPositionToDom,
  crowdPositionsEqual,
  isDefaultCrowdPosition,
  normalizeCrowdPosition,
  validateCrowdPosition,
  writeCrowdPositionCache,
  type CrowdPositionConfig,
  type CrowdViewportSettings,
} from './crowd-position';

declare global {
  interface Window {
    __PORTFOLIO_CROWD_API__?: {
      mountScene: (
        scene: HTMLElement,
        opts?: { manual?: boolean; settings?: CrowdViewportSettings }
      ) => unknown;
      updateScene: (scene: HTMLElement, settings: CrowdViewportSettings) => void;
      refreshScene: (scene: HTMLElement) => void;
      destroyScene: (scene: HTMLElement) => void;
    };
  }
}

const DEFAULT_PROFILE_SRC = '/bg.jpg';
const DEFAULT_FOOTER_STANDING_SRC = '/footer/bengaluru/prashant-standing.webp';

const DEFAULT_FAVICON_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="#141414"/>' +
      '<text x="32" y="43" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-size="30" font-weight="700" fill="#f7f4f0">P.</text>' +
      '</svg>'
  );

type LandingSlotId = 'landingImage1' | 'landingImage2' | 'landingImage3';
const LANDING_SLOT_IDS: readonly LandingSlotId[] = [
  'landingImage1',
  'landingImage2',
  'landingImage3',
];
const ALL_ASSET_SLOTS: readonly SiteAssetId[] = [
  'profilePicture',
  'favicon',
  'footerStanding',
  'landingImage1',
  'landingImage2',
  'landingImage3',
];

function isLandingSlotId(assetId: SiteAssetId): assetId is LandingSlotId {
  return (
    assetId === 'landingImage1' ||
    assetId === 'landingImage2' ||
    assetId === 'landingImage3'
  );
}

const CACHE_KEYS: Record<SiteAssetId, string> = {
  profilePicture: 'portfolio-asset-profilePicture',
  favicon: 'portfolio-asset-favicon',
  footerStanding: 'portfolio-asset-footerStanding',
  landingImage1: 'portfolio-asset-landingImage1',
  landingImage2: 'portfolio-asset-landingImage2',
  landingImage3: 'portfolio-asset-landingImage3',
};
const PROJECTS_CACHE_KEY = 'portfolio-projects-v2';

interface SavedAssetState {
  dataUrl: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
  updatedAtLabel: string;
}

interface StagedImage {
  dataUrl: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
  width: number;
  height: number;
}

interface ServerAssetSlot {
  dataUrl?: string;
  mimeType?: string;
  fileName?: string;
  byteSize?: number;
  updatedAtMs?: number;
  resetAtMs?: number;
}

interface ServerProjectsResponse {
  index?: ProjectsIndexState | null;
  projects?: Record<string, RawProjectRecord | null>;
}

interface ProjectDraft {
  mode: 'create' | 'edit';
  id: string;
  isBuiltIn: boolean;
  title: string;
  category: string;
  summary: string;
  details: string;
  stackInput: string;
  outcome: string;
  liveUrl: string;
  sourceUrl: string;
  demoUrl: string;
  thumbnailUrl: string;
  thumbnailFileName: string;
  projectFileUrl: string;
  projectFileName: string;
  projectFileSize: number;
}

interface AdminState {
  authStatus: 'loading' | 'signed-out' | 'unauthorized' | 'authorized';
  authMethod: 'google' | 'password' | null;
  activeTab: 'identity' | 'projects';
  user: User | null;
  // Held strictly in JS memory (never localStorage/sessionStorage); restored via HttpOnly cookie
  passwordToken: string | null;
  passwordAuthed: boolean;
  firebaseReady: boolean;
  passwordVisible: boolean;
  authError: string | null;
  passwordError: string | null;
  authBusy: boolean;
  passwordBusy: boolean;
  assetsLoading: boolean;
  saved: Record<SiteAssetId, SavedAssetState | null>;
  staged: Record<SiteAssetId, StagedImage | null>;
  busy: Record<SiteAssetId, boolean>;
  confirmReset: Record<SiteAssetId, boolean>;
  notice: Record<SiteAssetId, { kind: 'ok' | 'err'; text: string } | null>;
  landingPreviewProgress: number;
  // Footer crowd position state (separate Desktop & Mobile controls)
  crowdSaved: CrowdPositionConfig;
  crowdHasCustom: boolean;
  crowdUpdatedLabel: string;
  crowdDraft: CrowdPositionConfig;
  crowdViewport: 'desktop' | 'mobile';
  crowdBusy: boolean;
  crowdConfirmReset: boolean;
  crowdNotice: { kind: 'ok' | 'err'; text: string } | null;
  // Projects workspace state
  projectsLoading: boolean;
  projects: PortfolioProject[];
  deletedDefaultIds: string[];
  hasCustomProjectState: boolean;
  projectDraft: ProjectDraft | null;
  projectBusy: boolean;
  projectUploadBusy: 'thumb' | 'file' | null;
  confirmDeleteProjectId: string | null;
  confirmRestoreDefaults: boolean;
  projectNotice: { kind: 'ok' | 'err'; text: string } | null;
}

const state: AdminState = {
  authStatus: 'loading',
  authMethod: null,
  activeTab: 'identity',
  user: null,
  passwordToken: null,
  passwordAuthed: false,
  firebaseReady: false,
  passwordVisible: false,
  authError: null,
  passwordError: null,
  authBusy: false,
  passwordBusy: false,
  assetsLoading: false,
  saved: {
    profilePicture: null,
    favicon: null,
    footerStanding: null,
    landingImage1: null,
    landingImage2: null,
    landingImage3: null,
  },
  staged: {
    profilePicture: null,
    favicon: null,
    footerStanding: null,
    landingImage1: null,
    landingImage2: null,
    landingImage3: null,
  },
  busy: {
    profilePicture: false,
    favicon: false,
    footerStanding: false,
    landingImage1: false,
    landingImage2: false,
    landingImage3: false,
  },
  confirmReset: {
    profilePicture: false,
    favicon: false,
    footerStanding: false,
    landingImage1: false,
    landingImage2: false,
    landingImage3: false,
  },
  notice: {
    profilePicture: null,
    favicon: null,
    footerStanding: null,
    landingImage1: null,
    landingImage2: null,
    landingImage3: null,
  },
  landingPreviewProgress: 0,
  crowdSaved: { ...DEFAULT_CROWD_POSITION },
  crowdHasCustom: false,
  crowdUpdatedLabel: '',
  crowdDraft: { ...DEFAULT_CROWD_POSITION },
  crowdViewport: 'desktop',
  crowdBusy: false,
  crowdConfirmReset: false,
  crowdNotice: null,
  projectsLoading: false,
  projects: [],
  deletedDefaultIds: [],
  hasCustomProjectState: false,
  projectDraft: null,
  projectBusy: false,
  projectUploadBusy: null,
  confirmDeleteProjectId: null,
  confirmRestoreDefaults: false,
  projectNotice: null,
};

function getPasswordAuthHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (state.passwordToken) {
    headers.Authorization = `Bearer ${state.passwordToken}`;
  }
  return headers;
}

function sanitizeFileName(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/[\r\n\t]+/g, ' ');
  if (!cleaned) return fallback;
  return cleaned.slice(0, FILE_NAME_MAX_LENGTH);
}

function formatBytes(len: number): string {
  if (len < 1024) return `${len} B`;
  return `${(len / 1024).toFixed(1)} KB`;
}

function formatDateMs(ms: number | null | undefined): string {
  if (!ms) return 'Saved';
  try {
    return new Date(ms).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return 'Saved';
  }
}

function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return 'Saved';
  }
}

function syncCacheAndLiveDom(
  assetId: SiteAssetId,
  value: { dataUrl: string; mimeType: string; fileName?: string; updatedAtMs?: number } | null
): void {
  try {
    if (!value) {
      localStorage.removeItem(CACHE_KEYS[assetId]);
    } else {
      localStorage.setItem(CACHE_KEYS[assetId], JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota restrictions
  }
  const bridge = window.__PORTFOLIO_ASSETS__;
  if (bridge) {
    if (assetId === 'favicon') {
      bridge.applyFavicon(value ? value.dataUrl : null, value?.mimeType);
    } else if (assetId === 'footerStanding') {
      bridge.applyFooterStandingImage(value ? value.dataUrl : null);
    } else if (isLandingSlotId(assetId)) {
      bridge.applyLandingScrollImage(assetId, value ? value.dataUrl : null);
    } else {
      bridge.applyProfilePicture(value ? value.dataUrl : null);
    }
  }
}

function syncProjectsCache(projects: PortfolioProject[], hasCustom: boolean): void {
  try {
    if (!hasCustom) {
      localStorage.removeItem(PROJECTS_CACHE_KEY);
    } else {
      localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify(projects));
    }
  } catch {
    // Ignore storage quota restrictions
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read selected file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Browser could not decode this image file.'));
    img.src = src;
  });
}

function parseMimeFromDataUrl(dataUrl: string): string {
  const m = dataUrl.match(/^data:([^;]+);base64,/);
  return m ? m[1] : 'image/png';
}

async function processProfileImage(file: File): Promise<StagedImage> {
  const accepted = ['image/png', 'image/jpeg', 'image/webp'];
  if (!accepted.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image for the profile picture.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large (maximum 15 MB source file).');
  }

  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);
  const maxLen = ASSET_CONSTRAINTS.profilePicture.maxDataLen;

  const dimensions = [960, 800, 680, 560, 460];
  const qualities = [0.88, 0.8, 0.72, 0.62, 0.5];
  const formats: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is unavailable in this browser.');

  for (const maxDim of dimensions) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const fmt of formats) {
      for (const q of qualities) {
        const candidate = canvas.toDataURL(fmt, q);
        const actualMime = parseMimeFromDataUrl(candidate);
        if (
          ASSET_CONSTRAINTS.profilePicture.allowedMimes.includes(actualMime) &&
          isValidAssetDataUrl('profilePicture', candidate) &&
          candidate.length <= maxLen
        ) {
          return {
            dataUrl: candidate,
            mimeType: actualMime,
            fileName: sanitizeFileName(file.name, 'profile-picture.webp'),
            byteSize: candidate.length,
            width,
            height,
          };
        }
      }
    }
  }

  throw new Error('Could not optimize this image under the storage limit. Try a smaller photo.');
}

async function processFooterStandingImage(file: File): Promise<StagedImage> {
  const accepted = ['image/png', 'image/jpeg', 'image/webp'];
  if (!accepted.includes(file.type)) {
    throw new Error('Please upload a PNG, WebP, or JPG image for the footer standing portrait.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large (maximum 15 MB source file).');
  }

  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);
  const maxLen = ASSET_CONSTRAINTS.footerStanding.maxDataLen;
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;

  // Preserve original transparent WebP/PNG verbatim when already within size and dimension budgets
  if (
    (file.type === 'image/webp' || file.type === 'image/png') &&
    natH <= 1600 &&
    natW <= 1200 &&
    rawUrl.length <= maxLen &&
    isValidAssetDataUrl('footerStanding', rawUrl)
  ) {
    return {
      dataUrl: rawUrl,
      mimeType: parseMimeFromDataUrl(rawUrl),
      fileName: sanitizeFileName(file.name, 'footer-standing.webp'),
      byteSize: rawUrl.length,
      width: natW,
      height: natH,
    };
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is unavailable in this browser.');

  // Preserve transparency for PNG/WebP cutouts by encoding WebP first, then PNG; only use JPEG if input was JPEG
  const isJpegInput = file.type === 'image/jpeg';
  const maxDims = [1200, 960, 800, 680, 560, 440];
  const qualities = [0.92, 0.85, 0.78, 0.68, 0.56];
  const formats: Array<'image/webp' | 'image/png' | 'image/jpeg'> = isJpegInput
    ? ['image/webp', 'image/jpeg']
    : ['image/webp', 'image/png'];

  for (const maxDim of maxDims) {
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    for (const fmt of formats) {
      const qList = fmt === 'image/png' ? [1] : qualities;
      for (const q of qList) {
        const candidate = fmt === 'image/png' ? canvas.toDataURL(fmt) : canvas.toDataURL(fmt, q);
        const actualMime = parseMimeFromDataUrl(candidate);
        if (
          ASSET_CONSTRAINTS.footerStanding.allowedMimes.includes(actualMime) &&
          isValidAssetDataUrl('footerStanding', candidate) &&
          candidate.length <= maxLen
        ) {
          return {
            dataUrl: candidate,
            mimeType: actualMime,
            fileName: sanitizeFileName(file.name, 'footer-standing.webp'),
            byteSize: candidate.length,
            width,
            height,
          };
        }
      }
    }
  }

  throw new Error('Could not optimize this image under the storage limit. Try a smaller cutout.');
}

async function processFaviconImage(file: File): Promise<StagedImage> {
  const lower = file.name.toLowerCase();
  const isIco =
    file.type === 'image/x-icon' ||
    file.type === 'image/vnd.microsoft.icon' ||
    lower.endsWith('.ico');
  const accepted = [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/svg+xml',
    'image/x-icon',
    'image/vnd.microsoft.icon',
  ];

  if (!isIco && !accepted.includes(file.type)) {
    throw new Error('Please upload a PNG, ICO, SVG, JPG, or WebP icon for the favicon.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Favicon file is too large (maximum 5 MB source file).');
  }

  const rawUrl = await readFileAsDataUrl(file);
  const maxLen = ASSET_CONSTRAINTS.favicon.maxDataLen;

  try {
    const img = await loadImage(rawUrl);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    for (const size of [128, 96, 64, 48]) {
      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);

      const srcW = img.naturalWidth || size;
      const srcH = img.naturalHeight || size;
      const ratio = Math.min(size / srcW, size / srcH);
      const drawW = Math.round(srcW * ratio);
      const drawH = Math.round(srcH * ratio);
      const offsetX = Math.round((size - drawW) / 2);
      const offsetY = Math.round((size - drawH) / 2);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

      const candidate = canvas.toDataURL('image/png');
      if (isValidAssetDataUrl('favicon', candidate) && candidate.length <= maxLen) {
        return {
          dataUrl: candidate,
          mimeType: 'image/png',
          fileName: sanitizeFileName(file.name, 'favicon.png'),
          byteSize: candidate.length,
          width: size,
          height: size,
        };
      }
    }
  } catch (canvasErr) {
    if (isIco) {
      const normalized = rawUrl.replace(/^data:[^;]*;base64,/, 'data:image/x-icon;base64,');
      if (isValidAssetDataUrl('favicon', normalized) && normalized.length <= maxLen) {
        return {
          dataUrl: normalized,
          mimeType: 'image/x-icon',
          fileName: sanitizeFileName(file.name, 'favicon.ico'),
          byteSize: normalized.length,
          width: 64,
          height: 64,
        };
      }
    }
    throw canvasErr instanceof Error
      ? canvasErr
      : new Error('Unable to process the selected favicon image.');
  }

  throw new Error('Could not optimize this favicon under the 150 KB limit.');
}

async function processProjectThumbnail(file: File): Promise<{ dataUrl: string; fileName: string }> {
  const accepted = ['image/png', 'image/jpeg', 'image/webp'];
  if (!accepted.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image for the project thumbnail.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Thumbnail image is too large (maximum 15 MB source file).');
  }

  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);
  const maxLen = PROJECT_CONSTRAINTS.maxThumbnailLen;

  const widths = [1200, 960, 800, 640, 520];
  const qualities = [0.86, 0.78, 0.68, 0.56];
  const formats: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is unavailable in this browser.');

  for (const maxW of widths) {
    const scale = Math.min(1, maxW / Math.max(img.naturalWidth || 1, 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || Math.round(maxW * 0.62)) * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const fmt of formats) {
      for (const q of qualities) {
        const candidate = canvas.toDataURL(fmt, q);
        if (isValidThumbnailUrl(candidate) && candidate.length <= maxLen) {
          return {
            dataUrl: candidate,
            fileName: sanitizeFileName(file.name, 'project-thumbnail.webp'),
          };
        }
      }
    }
  }

  throw new Error('Could not compress this thumbnail under the 350 KB limit.');
}

async function processProjectFileUpload(
  file: File
): Promise<{ dataUrl: string; fileName: string; fileSize: number }> {
  const allowedMimes: Record<string, string> = {
    'application/pdf': 'application/pdf',
    'application/zip': 'application/zip',
    'application/x-zip-compressed': 'application/zip',
    'application/json': 'application/json',
    'text/plain': 'text/plain',
    'text/markdown': 'text/markdown',
    'application/octet-stream': 'application/octet-stream',
  };

  const lower = file.name.toLowerCase();
  let mime = allowedMimes[file.type] || '';
  if (!mime) {
    if (lower.endsWith('.pdf')) mime = 'application/pdf';
    else if (lower.endsWith('.zip')) mime = 'application/zip';
    else if (lower.endsWith('.json')) mime = 'application/json';
    else if (lower.endsWith('.md')) mime = 'text/markdown';
    else if (lower.endsWith('.txt')) mime = 'text/plain';
  }

  if (!mime) {
    throw new Error(
      'Supported direct uploads: PDF, ZIP, JSON, MD, or TXT. For larger builds (e.g. APK/ROM zips), paste an external HTTPS download link below.'
    );
  }

  if (file.size > 260 * 1024) {
    throw new Error(
      'Direct file upload limit is 250 KB. For larger files, paste an external HTTPS download link (Google Drive, GitHub Releases, etc.).'
    );
  }

  const raw = await readFileAsDataUrl(file);
  const normalized = raw.replace(/^data:[^;]*;base64,/, `data:${mime};base64,`);
  if (!isValidProjectFileUrl(normalized) || normalized.length > PROJECT_CONSTRAINTS.maxFileLen) {
    throw new Error('Encoded file exceeds the 350 KB storage limit. Use an external HTTPS link instead.');
  }

  return {
    dataUrl: normalized,
    fileName: sanitizeFileName(file.name, 'project-file'),
    fileSize: normalized.length,
  };
}

async function fetchServerAssets(): Promise<Record<SiteAssetId, ServerAssetSlot | null>> {
  const empty: Record<SiteAssetId, ServerAssetSlot | null> = {
    profilePicture: null,
    favicon: null,
    footerStanding: null,
    landingImage1: null,
    landingImage2: null,
    landingImage3: null,
  };
  try {
    const res = await fetch('/api/site-assets', { cache: 'no-store' });
    if (!res.ok) return empty;
    const data = (await res.json()) as Partial<Record<SiteAssetId, ServerAssetSlot | null>>;
    return {
      profilePicture: data.profilePicture || null,
      favicon: data.favicon || null,
      footerStanding: data.footerStanding || null,
      landingImage1: data.landingImage1 || null,
      landingImage2: data.landingImage2 || null,
      landingImage3: data.landingImage3 || null,
    };
  } catch {
    return empty;
  }
}

async function fetchServerProjects(): Promise<ServerProjectsResponse> {
  try {
    const res = await fetch('/api/projects', { cache: 'no-store' });
    if (!res.ok) return {};
    return (await res.json()) as ServerProjectsResponse;
  } catch {
    return {};
  }
}

async function loadSavedAssetsData(): Promise<void> {
  const slots: readonly SiteAssetId[] = ALL_ASSET_SLOTS;
  const serverAssets = await fetchServerAssets();

  await Promise.all(
    slots.map(async (assetId) => {
      const path = `siteAssets/${assetId}`;
      let fsRecord: {
        saved: SavedAssetState;
        updatedAtMs: number;
      } | null = null;

      try {
        const snap = await getDoc(doc(db, 'siteAssets', assetId));
        if (snap.exists()) {
          const data = snap.data();
          const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : '';
          const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'image/png';
          if (isValidAssetDataUrl(assetId, dataUrl)) {
            const ts = data.updatedAt as Timestamp | null;
            const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1;
            fsRecord = {
              saved: {
                dataUrl,
                mimeType,
                fileName:
                  typeof data.fileName === 'string' ? data.fileName : `${assetId}.png`,
                byteSize: typeof data.byteSize === 'number' ? data.byteSize : dataUrl.length,
                updatedAtLabel: formatTimestamp(ts),
              },
              updatedAtMs: ms,
            };
          }
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Continue with server state if Firestore read failed
        }
      }

      const srv = serverAssets[assetId];
      const srvReset = srv?.resetAtMs || 0;
      const srvTime = srv?.updatedAtMs || 0;
      const fsTime = fsRecord?.updatedAtMs || 0;

      if (srvReset > 0 && srvReset >= fsTime && srvReset >= srvTime) {
        state.saved[assetId] = null;
        syncCacheAndLiveDom(assetId, null);
        return;
      }

      const srvSaved =
        srv && typeof srv.dataUrl === 'string' && isValidAssetDataUrl(assetId, srv.dataUrl)
          ? {
              dataUrl: srv.dataUrl,
              mimeType: srv.mimeType || 'image/png',
              fileName: srv.fileName || `${assetId}.png`,
              byteSize: srv.byteSize || srv.dataUrl.length,
              updatedAtLabel: formatDateMs(srvTime),
            }
          : null;

      let chosen: SavedAssetState | null = null;
      let chosenTime = 0;

      if (srvSaved && fsRecord) {
        if (srvTime >= fsTime) {
          chosen = srvSaved;
          chosenTime = srvTime;
        } else {
          chosen = fsRecord.saved;
          chosenTime = fsTime;
        }
      } else if (srvSaved) {
        chosen = srvSaved;
        chosenTime = srvTime;
      } else if (fsRecord) {
        chosen = fsRecord.saved;
        chosenTime = fsTime;
      }

      state.saved[assetId] = chosen;
      syncCacheAndLiveDom(
        assetId,
        chosen
          ? {
              dataUrl: chosen.dataUrl,
              mimeType: chosen.mimeType,
              fileName: chosen.fileName,
              updatedAtMs: chosenTime,
            }
          : null
      );
    })
  );
}

async function loadSavedProjects(): Promise<void> {
  state.projectsLoading = true;
  render();

  const [srvData, fsIndexSnap] = await Promise.all([
    fetchServerProjects(),
    getDoc(doc(db, 'portfolioConfig', 'projectsIndex')).catch(() => null),
  ]);

  let fsIndex: ProjectsIndexState | null = null;
  if (fsIndexSnap && fsIndexSnap.exists()) {
    const data = fsIndexSnap.data();
    const ts = data.updatedAt as Timestamp | null;
    fsIndex = {
      projectIds: Array.isArray(data.projectIds)
        ? data.projectIds.filter((id): id is string => typeof id === 'string' && isValidProjectId(id))
        : [],
      deletedDefaultIds: Array.isArray(data.deletedDefaultIds)
        ? data.deletedDefaultIds.filter(
            (id): id is string => typeof id === 'string' && isValidProjectId(id)
          )
        : [],
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1,
    };
  }

  const srvIndex = srvData.index || null;
  const srvProjects = srvData.projects || {};

  const candidateIds = new Set<string>(BUILT_IN_PROJECT_IDS);
  fsIndex?.projectIds.forEach((id) => candidateIds.add(id));
  srvIndex?.projectIds.forEach((id) => candidateIds.add(id));

  const fsProjects: Record<string, PortfolioProject | null> = {};
  await Promise.all(
    Array.from(candidateIds).map(async (id) => {
      try {
        const snap = await getDoc(doc(db, 'projects', id));
        if (!snap.exists()) {
          fsProjects[id] = null;
          return;
        }
        const data = snap.data();
        const ts = data.updatedAt as Timestamp | null;
        fsProjects[id] = normalizeRawProject(id, {
          ...(data as RawProjectRecord),
          updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1,
        });
      } catch {
        fsProjects[id] = null;
      }
    })
  );

  const merged = resolveMergedProjects({
    fsIndex,
    srvIndex,
    fsProjects,
    srvProjects,
  });

  state.projects = merged.projects;
  state.deletedDefaultIds = merged.deletedDefaultIds;
  state.hasCustomProjectState = merged.hasCustomState;
  syncProjectsCache(merged.projects, merged.hasCustomState);

  state.projectsLoading = false;
  render();
}

async function fetchServerCrowdPosition(): Promise<CrowdPositionConfig | null> {
  try {
    const res = await fetch('/api/crowd-position', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { crowdPosition?: CrowdPositionConfig | null };
    if (!data.crowdPosition || typeof data.crowdPosition !== 'object') return null;
    return normalizeCrowdPosition(data.crowdPosition);
  } catch {
    return null;
  }
}

async function loadSavedCrowdPosition(): Promise<void> {
  const path = 'portfolioConfig/crowdPosition';
  const [srvCfg, fsRecord] = await Promise.all([
    fetchServerCrowdPosition(),
    (async (): Promise<{ cfg: CrowdPositionConfig; label: string } | null> => {
      try {
        const snap = await getDoc(doc(db, 'portfolioConfig', 'crowdPosition'));
        if (!snap.exists()) return null;
        const data = snap.data();
        const ts = data.updatedAt as Timestamp | null;
        const updatedAtMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1;
        return {
          cfg: normalizeCrowdPosition({ ...data, updatedAtMs }),
          label: formatTimestamp(ts),
        };
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Continue with server state if Firestore read failed
        }
        return null;
      }
    })(),
  ]);

  const fsTime = fsRecord?.cfg.updatedAtMs || 0;
  const srvReset = srvCfg?.resetAtMs || 0;
  const srvTime = srvCfg?.updatedAtMs || 0;

  let chosen: CrowdPositionConfig | null = null;
  let updatedLabel = '';

  if (srvReset > 0 && srvReset >= fsTime && srvReset >= srvTime) {
    chosen = null;
  } else {
    const validSrv = srvCfg && srvTime > 0 ? srvCfg : null;
    const validFs = fsRecord && fsTime > 0 ? fsRecord : null;
    if (validSrv && validFs) {
      if (srvTime >= fsTime) {
        chosen = validSrv;
        updatedLabel = formatDateMs(srvTime);
      } else {
        chosen = validFs.cfg;
        updatedLabel = validFs.label;
      }
    } else if (validSrv) {
      chosen = validSrv;
      updatedLabel = formatDateMs(srvTime);
    } else if (validFs) {
      chosen = validFs.cfg;
      updatedLabel = validFs.label;
    }
  }

  if (chosen && !isDefaultCrowdPosition(chosen)) {
    state.crowdSaved = { ...chosen };
    state.crowdDraft = { ...chosen };
    state.crowdHasCustom = true;
    state.crowdUpdatedLabel = updatedLabel || 'Saved';
    writeCrowdPositionCache(chosen);
    applyCrowdPositionToDom(chosen);
  } else {
    state.crowdSaved = { ...DEFAULT_CROWD_POSITION };
    state.crowdDraft = { ...DEFAULT_CROWD_POSITION };
    state.crowdHasCustom = false;
    state.crowdUpdatedLabel = '';
    writeCrowdPositionCache(null);
    applyCrowdPositionToDom(null);
  }
}

async function loadIdentityData(): Promise<void> {
  state.assetsLoading = true;
  render();
  try {
    await Promise.all([loadSavedAssetsData(), loadSavedCrowdPosition()]);
  } finally {
    state.assetsLoading = false;
    render();
  }
}

async function loadAllAdminData(): Promise<void> {
  await Promise.all([loadIdentityData(), loadSavedProjects()]);
}

function handlePasswordSessionExpired(): void {
  state.passwordAuthed = false;
  state.passwordToken = null;
  recomputeAuthState();
  state.passwordError = 'Your password session expired. Please sign in again.';
  render();
}

function recomputeAuthState(): void {
  if (isAuthorizedAdmin(state.user)) {
    state.authStatus = 'authorized';
    state.authMethod = 'google';
    return;
  }
  if (state.passwordAuthed) {
    state.authStatus = 'authorized';
    state.authMethod = 'password';
    return;
  }
  if (!state.firebaseReady) {
    state.authStatus = 'loading';
    state.authMethod = null;
    return;
  }
  if (state.user) {
    state.authStatus = 'unauthorized';
    state.authMethod = null;
    return;
  }
  state.authStatus = 'signed-out';
  state.authMethod = null;
}

async function handleSignIn(): Promise<void> {
  if (state.authBusy) return;
  state.authBusy = true;
  state.authError = null;
  state.passwordError = null;
  render();
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(getAdminAuth(), provider, browserPopupRedirectResolver);
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      state.authError = 'Sign-in popup was closed before completing authentication.';
    } else if (code === 'auth/popup-blocked') {
      state.authError =
        'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    } else {
      state.authError =
        error instanceof Error ? error.message : 'Google sign-in failed. Please try again.';
    }
  } finally {
    state.authBusy = false;
    render();
  }
}

async function handlePasswordLogin(password: string): Promise<void> {
  if (state.passwordBusy) return;
  const trimmed = password.trim();
  if (!trimmed) {
    state.passwordError = 'Please enter the admin password.';
    render();
    return;
  }

  state.passwordBusy = true;
  state.passwordError = null;
  state.authError = null;
  render();

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ password: trimmed }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string;
      error?: string;
    };

    if (!res.ok || !data.ok || !data.token) {
      state.passwordError = data.error || 'Incorrect admin password.';
      return;
    }

    state.passwordToken = data.token;
    state.passwordAuthed = true;
    recomputeAuthState();
    render();
    await loadAllAdminData();
  } catch {
    state.passwordError = 'Could not reach the server to verify password. Please try again.';
  } finally {
    state.passwordBusy = false;
    render();
  }
}

async function handleSignOut(): Promise<void> {
  state.authBusy = true;
  render();
  try {
    if (state.passwordAuthed || state.passwordToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(),
      }).catch(() => {});
    }
    state.passwordAuthed = false;
    state.passwordToken = null;

    const adminAuth = getAdminAuth();
    if (adminAuth.currentUser) {
      await signOut(adminAuth);
    }

    state.staged = {
      profilePicture: null,
      favicon: null,
      footerStanding: null,
      landingImage1: null,
      landingImage2: null,
      landingImage3: null,
    };
    state.confirmReset = {
      profilePicture: false,
      favicon: false,
      footerStanding: false,
      landingImage1: false,
      landingImage2: false,
      landingImage3: false,
    };
    state.notice = {
      profilePicture: null,
      favicon: null,
      footerStanding: null,
      landingImage1: null,
      landingImage2: null,
      landingImage3: null,
    };
    state.crowdDraft = { ...state.crowdSaved };
    state.crowdConfirmReset = false;
    state.crowdNotice = null;
    state.projectDraft = null;
    state.projectNotice = null;
    state.confirmDeleteProjectId = null;
    state.confirmRestoreDefaults = false;
    state.authError = null;
    state.passwordError = null;
    recomputeAuthState();
  } finally {
    state.authBusy = false;
    render();
  }
}

/* ============================================================================
   Site Asset Handlers (Profile Picture, Favicon & Footer Standing Image)
   ============================================================================ */

async function handleFileSelected(assetId: SiteAssetId, file: File | null): Promise<void> {
  if (!file) return;
  state.notice[assetId] = null;
  state.confirmReset[assetId] = false;
  state.busy[assetId] = true;
  render();

  try {
    const processed =
      assetId === 'profilePicture' || isLandingSlotId(assetId)
        ? await processProfileImage(file)
        : assetId === 'footerStanding'
          ? await processFooterStandingImage(file)
          : await processFaviconImage(file);
    state.staged[assetId] = processed;
    if (assetId === 'landingImage1') state.landingPreviewProgress = 0;
    else if (assetId === 'landingImage2') state.landingPreviewProgress = 50;
    else if (assetId === 'landingImage3') state.landingPreviewProgress = 100;
  } catch (error) {
    state.staged[assetId] = null;
    state.notice[assetId] = {
      kind: 'err',
      text: error instanceof Error ? error.message : 'Unable to process image.',
    };
  } finally {
    state.busy[assetId] = false;
    render();
  }
}

async function handleSaveAsset(assetId: SiteAssetId): Promise<void> {
  const staged = state.staged[assetId];
  if (!staged || state.busy[assetId]) return;

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  const payload = {
    assetType: assetId,
    dataUrl: staged.dataUrl,
    mimeType: staged.mimeType,
    fileName: staged.fileName,
    byteSize: staged.byteSize,
    updatedBy: isGoogleMode && state.user ? state.user.uid : 'password-admin',
  };

  const validationError = validateSiteAssetPayload(payload);
  if (validationError) {
    state.notice[assetId] = { kind: 'err', text: validationError };
    render();
    return;
  }

  state.busy[assetId] = true;
  state.notice[assetId] = null;
  render();

  const path = `siteAssets/${assetId}`;
  try {
    if (isGoogleMode && state.user) {
      await setDoc(doc(db, 'siteAssets', assetId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      const res = await fetch(`/api/admin/site-assets/${assetId}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(true),
        body: JSON.stringify({
          dataUrl: staged.dataUrl,
          mimeType: staged.mimeType,
          fileName: staged.fileName,
        }),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Failed to save asset.');
      }
    }

    const nowMs = Date.now();
    state.saved[assetId] = {
      dataUrl: staged.dataUrl,
      mimeType: staged.mimeType,
      fileName: staged.fileName,
      byteSize: staged.byteSize,
      updatedAtLabel: 'Just now',
    };
    state.staged[assetId] = null;
    syncCacheAndLiveDom(assetId, {
      dataUrl: staged.dataUrl,
      mimeType: staged.mimeType,
      fileName: staged.fileName,
      updatedAtMs: nowMs,
    });
    state.notice[assetId] = {
      kind: 'ok',
      text:
        assetId === 'profilePicture'
          ? 'Profile picture saved and updated across the portfolio.'
          : assetId === 'footerStanding'
            ? 'Footer standing image saved and updated across the footer scene.'
            : assetId === 'landingImage1'
              ? 'Landing Image 1 (Hero Start) saved and live on the landing page.'
              : assetId === 'landingImage2'
                ? 'Landing Image 2 (Mid Scroll) saved and live on the landing page.'
                : assetId === 'landingImage3'
                  ? 'Landing Image 3 (Bio End) saved and live on the landing page.'
                  : 'Site favicon saved and updated across all pages.',
    };
  } catch (error) {
    if (isGoogleMode) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        state.notice[assetId] = {
          kind: 'err',
          text: 'Permission denied or network error while saving. Please verify admin access.',
        };
      }
    } else {
      state.notice[assetId] = {
        kind: 'err',
        text: error instanceof Error ? error.message : 'Could not save asset.',
      };
    }
  } finally {
    state.busy[assetId] = false;
    render();
  }
}

async function handleResetAsset(assetId: SiteAssetId): Promise<void> {
  if (state.busy[assetId]) return;
  if (!state.confirmReset[assetId]) {
    state.confirmReset[assetId] = true;
    state.notice[assetId] = null;
    render();
    return;
  }

  state.busy[assetId] = true;
  state.confirmReset[assetId] = false;
  state.notice[assetId] = null;
  render();

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const path = `siteAssets/${assetId}`;

  try {
    if (isGoogleMode) {
      await deleteDoc(doc(db, 'siteAssets', assetId));
      if (state.passwordAuthed) {
        await fetch(`/api/admin/site-assets/${assetId}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: getPasswordAuthHeaders(),
        }).catch(() => {});
      }
    } else {
      const res = await fetch(`/api/admin/site-assets/${assetId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not reset asset on server.');
      }
    }

    state.saved[assetId] = null;
    state.staged[assetId] = null;
    syncCacheAndLiveDom(assetId, null);
    state.notice[assetId] = {
      kind: 'ok',
      text:
        assetId === 'profilePicture'
          ? 'Profile picture restored to default.'
          : assetId === 'footerStanding'
            ? 'Footer standing image restored to default.'
            : assetId === 'landingImage1'
              ? 'Landing Image 1 cleared.'
              : assetId === 'landingImage2'
                ? 'Landing Image 2 cleared.'
                : assetId === 'landingImage3'
                  ? 'Landing Image 3 cleared.'
                  : 'Site favicon restored to default.',
    };
  } catch (error) {
    if (isGoogleMode) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        state.notice[assetId] = {
          kind: 'err',
          text: 'Could not reset this asset. Please try again.',
        };
      }
    } else {
      state.notice[assetId] = {
        kind: 'err',
        text: error instanceof Error ? error.message : 'Could not reset this asset.',
      };
    }
  } finally {
    state.busy[assetId] = false;
    render();
  }
}

/* ============================================================================
   Footer Crowd Position Handlers (Desktop & Mobile Independent Controls)
   ============================================================================ */

function getViewportSettings(
  cfg: CrowdPositionConfig,
  viewport: 'desktop' | 'mobile'
): CrowdViewportSettings {
  if (viewport === 'mobile') {
    return {
      backY: cfg.mobileBackY,
      frontY: cfg.mobileFrontY,
      scale: cfg.mobileScale,
      portraitY: cfg.mobilePortraitY,
    };
  }
  return {
    backY: cfg.desktopBackY,
    frontY: cfg.desktopFrontY,
    scale: cfg.desktopScale,
    portraitY: cfg.desktopPortraitY,
  };
}

function formatOffsetVal(val: number): string {
  return val > 0 ? `+${val}%` : `${val}%`;
}

function formatViewportSummary(cfg: CrowdPositionConfig, viewport: 'desktop' | 'mobile'): string {
  const s = getViewportSettings(cfg, viewport);
  return `Back ${formatOffsetVal(s.backY)} · Front ${formatOffsetVal(s.frontY)} · Size ${s.scale}% · Portrait ${formatOffsetVal(s.portraitY)}`;
}

async function handleSaveCrowdPosition(): Promise<void> {
  if (state.crowdBusy) return;
  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  const normalized = normalizeCrowdPosition(state.crowdDraft);
  const validationError = validateCrowdPosition(normalized);
  if (validationError) {
    state.crowdNotice = { kind: 'err', text: validationError };
    render();
    return;
  }

  state.crowdBusy = true;
  state.crowdConfirmReset = false;
  state.crowdNotice = null;
  render();

  const path = 'portfolioConfig/crowdPosition';
  try {
    if (isGoogleMode && state.user) {
      await setDoc(doc(db, 'portfolioConfig', 'crowdPosition'), {
        configType: 'crowdPosition',
        desktopBackY: normalized.desktopBackY,
        desktopFrontY: normalized.desktopFrontY,
        desktopScale: normalized.desktopScale,
        desktopPortraitY: normalized.desktopPortraitY,
        mobileBackY: normalized.mobileBackY,
        mobileFrontY: normalized.mobileFrontY,
        mobileScale: normalized.mobileScale,
        mobilePortraitY: normalized.mobilePortraitY,
        updatedBy: state.user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      const res = await fetch('/api/admin/crowd-position', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(true),
        body: JSON.stringify({
          desktopBackY: normalized.desktopBackY,
          desktopFrontY: normalized.desktopFrontY,
          desktopScale: normalized.desktopScale,
          desktopPortraitY: normalized.desktopPortraitY,
          mobileBackY: normalized.mobileBackY,
          mobileFrontY: normalized.mobileFrontY,
          mobileScale: normalized.mobileScale,
          mobilePortraitY: normalized.mobilePortraitY,
        }),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not save crowd position.');
      }
    }

    const nowMs = Date.now();
    const savedCfg: CrowdPositionConfig = { ...normalized, updatedAtMs: nowMs };
    state.crowdSaved = savedCfg;
    state.crowdDraft = { ...savedCfg };
    state.crowdHasCustom = !isDefaultCrowdPosition(savedCfg);
    state.crowdUpdatedLabel = 'Just now';
    writeCrowdPositionCache(state.crowdHasCustom ? savedCfg : null);
    applyCrowdPositionToDom(state.crowdHasCustom ? savedCfg : null);
    state.crowdNotice = {
      kind: 'ok',
      text: 'Desktop and mobile crowd positions saved and applied across the portfolio.',
    };
  } catch (error) {
    if (isGoogleMode) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        state.crowdNotice = {
          kind: 'err',
          text: 'Permission denied or network error while saving crowd position.',
        };
      }
    } else {
      state.crowdNotice = {
        kind: 'err',
        text: error instanceof Error ? error.message : 'Could not save crowd position.',
      };
    }
  } finally {
    state.crowdBusy = false;
    render();
  }
}

async function handleResetCrowdPosition(): Promise<void> {
  if (state.crowdBusy) return;
  if (!state.crowdConfirmReset) {
    state.crowdConfirmReset = true;
    state.crowdNotice = null;
    render();
    return;
  }

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  state.crowdBusy = true;
  state.crowdConfirmReset = false;
  state.crowdNotice = null;
  render();

  const path = 'portfolioConfig/crowdPosition';
  try {
    if (isGoogleMode) {
      await deleteDoc(doc(db, 'portfolioConfig', 'crowdPosition')).catch(() => {});
      if (state.passwordAuthed) {
        await fetch('/api/admin/crowd-position', {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: getPasswordAuthHeaders(),
        }).catch(() => {});
      }
    } else {
      const res = await fetch('/api/admin/crowd-position', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not reset crowd position on server.');
      }
    }

    state.crowdSaved = { ...DEFAULT_CROWD_POSITION };
    state.crowdDraft = { ...DEFAULT_CROWD_POSITION };
    state.crowdHasCustom = false;
    state.crowdUpdatedLabel = '';
    writeCrowdPositionCache(null);
    applyCrowdPositionToDom(null);
    state.crowdNotice = {
      kind: 'ok',
      text: 'Desktop and mobile crowd positions restored to default.',
    };
  } catch (error) {
    if (isGoogleMode) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        state.crowdNotice = {
          kind: 'err',
          text: 'Could not reset crowd position. Please try again.',
        };
      }
    } else {
      state.crowdNotice = {
        kind: 'err',
        text: error instanceof Error ? error.message : 'Could not reset crowd position.',
      };
    }
  } finally {
    state.crowdBusy = false;
    render();
  }
}

/* ============================================================================
   Projects CRUD Handlers (Create, Edit, Delete, Reorder, Thumbnail, Project File)
   ============================================================================ */

function openNewProjectEditor(): void {
  state.projectNotice = null;
  state.confirmDeleteProjectId = null;
  state.confirmRestoreDefaults = false;
  state.projectDraft = {
    mode: 'create',
    id: '',
    isBuiltIn: false,
    title: '',
    category: '',
    summary: '',
    details: '',
    stackInput: '',
    outcome: '',
    liveUrl: '',
    sourceUrl: '',
    demoUrl: '',
    thumbnailUrl: '',
    thumbnailFileName: '',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
  };
  render();
}

function openEditProjectEditor(projectId: string): void {
  const existing = state.projects.find((p) => p.id === projectId);
  if (!existing) return;
  state.projectNotice = null;
  state.confirmDeleteProjectId = null;
  state.confirmRestoreDefaults = false;
  state.projectDraft = {
    mode: 'edit',
    id: existing.id,
    isBuiltIn: existing.isBuiltIn,
    title: existing.title,
    category: existing.category,
    summary: existing.summary,
    details: existing.details,
    stackInput: existing.stack.join(', '),
    outcome: existing.outcome,
    liveUrl: existing.liveUrl,
    sourceUrl: existing.sourceUrl,
    demoUrl: existing.demoUrl,
    thumbnailUrl: existing.thumbnailUrl,
    thumbnailFileName: existing.thumbnailFileName,
    projectFileUrl: existing.projectFileUrl,
    projectFileName: existing.projectFileName,
    projectFileSize: existing.projectFileSize,
  };
  render();
}

function syncDraftFromFormInputs(root: HTMLElement): void {
  const draft = state.projectDraft;
  if (!draft) return;
  const val = (name: string): string => {
    const el = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      `[data-project-field="${name}"]`
    );
    return el ? el.value : '';
  };
  draft.title = val('title');
  draft.category = val('category');
  draft.summary = val('summary');
  draft.details = val('details');
  draft.stackInput = val('stackInput');
  draft.outcome = val('outcome');
  draft.liveUrl = val('liveUrl');
  draft.sourceUrl = val('sourceUrl');
  draft.demoUrl = val('demoUrl');

  const fileUrlInput = root.querySelector<HTMLInputElement>('[data-project-field="projectFileExternalUrl"]');
  const fileNameInput = root.querySelector<HTMLInputElement>('[data-project-field="projectFileName"]');
  if (fileUrlInput && fileUrlInput.value.trim()) {
    const externalUrl = fileUrlInput.value.trim();
    if (externalUrl !== draft.projectFileUrl && !draft.projectFileUrl.startsWith('data:')) {
      draft.projectFileUrl = externalUrl;
      draft.projectFileSize = externalUrl.length;
    }
  }
  if (fileNameInput && !draft.projectFileUrl.startsWith('data:')) {
    draft.projectFileName = fileNameInput.value.trim();
  }
}

async function handleProjectThumbnailSelected(file: File | null): Promise<void> {
  if (!file || !state.projectDraft) return;
  const root = document.getElementById('admin-root');
  if (root) syncDraftFromFormInputs(root);

  state.projectNotice = null;
  state.projectUploadBusy = 'thumb';
  render();
  try {
    const processed = await processProjectThumbnail(file);
    if (state.projectDraft) {
      state.projectDraft.thumbnailUrl = processed.dataUrl;
      state.projectDraft.thumbnailFileName = processed.fileName;
    }
  } catch (error) {
    state.projectNotice = {
      kind: 'err',
      text: error instanceof Error ? error.message : 'Unable to process thumbnail image.',
    };
  } finally {
    state.projectUploadBusy = null;
    render();
  }
}

async function handleProjectFileSelected(file: File | null): Promise<void> {
  if (!file || !state.projectDraft) return;
  const root = document.getElementById('admin-root');
  if (root) syncDraftFromFormInputs(root);

  state.projectNotice = null;
  state.projectUploadBusy = 'file';
  render();
  try {
    const processed = await processProjectFileUpload(file);
    if (state.projectDraft) {
      state.projectDraft.projectFileUrl = processed.dataUrl;
      state.projectDraft.projectFileName = processed.fileName;
      state.projectDraft.projectFileSize = processed.fileSize;
    }
  } catch (error) {
    state.projectNotice = {
      kind: 'err',
      text: error instanceof Error ? error.message : 'Unable to process project file.',
    };
  } finally {
    state.projectUploadBusy = null;
    render();
  }
}

async function persistProjectsIndexToFirestore(
  uid: string,
  projectIds: string[],
  deletedDefaultIds: string[]
): Promise<void> {
  await setDoc(doc(db, 'portfolioConfig', 'projectsIndex'), {
    configType: 'projectsIndex',
    projectIds,
    deletedDefaultIds,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });
}

async function handleSaveProject(root: HTMLElement): Promise<void> {
  if (!state.projectDraft || state.projectBusy) return;
  syncDraftFromFormInputs(root);

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  const draft = state.projectDraft;
  const existingIds = new Set(state.projects.map((p) => p.id));
  const projectId =
    draft.mode === 'create' ? slugifyProjectId(draft.title, existingIds) : draft.id;

  const stack = draft.stackInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const externalFileEl = root.querySelector<HTMLInputElement>(
    '[data-project-field="projectFileExternalUrl"]'
  );
  const fileNameEl = root.querySelector<HTMLInputElement>(
    '[data-project-field="projectFileName"]'
  );
  let projectFileUrl = draft.projectFileUrl;
  let projectFileName = draft.projectFileName;
  let projectFileSize = draft.projectFileSize;

  if (!projectFileUrl.startsWith('data:') && externalFileEl) {
    projectFileUrl = externalFileEl.value.trim();
    projectFileName = fileNameEl ? fileNameEl.value.trim() : '';
    projectFileSize = projectFileUrl ? projectFileUrl.length : 0;
    if (projectFileUrl && !projectFileName) {
      projectFileName = 'Download file';
    }
  } else if (projectFileUrl.startsWith('data:') && fileNameEl && fileNameEl.value.trim()) {
    projectFileName = fileNameEl.value.trim();
  }

  const candidate: PortfolioProject = {
    id: projectId,
    title: draft.title.trim(),
    category: draft.category.trim(),
    summary: draft.summary.trim(),
    details: draft.details.trim(),
    stack,
    outcome: draft.outcome.trim(),
    liveUrl: draft.liveUrl.trim(),
    sourceUrl: draft.sourceUrl.trim(),
    demoUrl: draft.demoUrl.trim(),
    thumbnailUrl: draft.thumbnailUrl.trim(),
    thumbnailFileName: draft.thumbnailFileName.trim(),
    projectFileUrl,
    projectFileName,
    projectFileSize,
    isBuiltIn: draft.mode === 'edit' ? draft.isBuiltIn : false,
    updatedAtMs: Date.now(),
  };

  const err = validateProjectPayload(candidate);
  if (err) {
    state.projectNotice = { kind: 'err', text: err };
    render();
    return;
  }

  if (draft.mode === 'create' && state.projects.length >= PROJECT_CONSTRAINTS.maxProjects) {
    state.projectNotice = {
      kind: 'err',
      text: `You can have up to ${PROJECT_CONSTRAINTS.maxProjects} featured projects.`,
    };
    render();
    return;
  }

  state.projectBusy = true;
  state.projectNotice = null;
  render();

  const nextProjects =
    draft.mode === 'create'
      ? [...state.projects, candidate]
      : state.projects.map((p) => (p.id === projectId ? candidate : p));
  const nextIds = nextProjects.map((p) => p.id);
  const nextDeleted = state.deletedDefaultIds.filter((id) => id !== projectId);

  try {
    if (isGoogleMode && state.user) {
      await setDoc(doc(db, 'projects', projectId), {
        id: candidate.id,
        title: candidate.title,
        category: candidate.category,
        summary: candidate.summary,
        details: candidate.details,
        stack: candidate.stack,
        outcome: candidate.outcome,
        liveUrl: candidate.liveUrl,
        sourceUrl: candidate.sourceUrl,
        demoUrl: candidate.demoUrl,
        thumbnailUrl: candidate.thumbnailUrl,
        thumbnailFileName: candidate.thumbnailFileName,
        projectFileUrl: candidate.projectFileUrl,
        projectFileName: candidate.projectFileName,
        projectFileSize: candidate.projectFileSize,
        isBuiltIn: candidate.isBuiltIn,
        updatedBy: state.user.uid,
        updatedAt: serverTimestamp(),
      });
      await persistProjectsIndexToFirestore(state.user.uid, nextIds, nextDeleted);
    } else {
      const res = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(true),
        body: JSON.stringify(candidate),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not save project.');
      }
    }

    state.projects = nextProjects;
    state.deletedDefaultIds = nextDeleted;
    state.hasCustomProjectState = true;
    syncProjectsCache(nextProjects, true);
    state.projectDraft = null;
    state.projectNotice = {
      kind: 'ok',
      text:
        draft.mode === 'create'
          ? `Added "${candidate.title}" to your featured projects.`
          : `Saved changes to "${candidate.title}".`,
    };
  } catch (error) {
    if (isGoogleMode) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
      } catch {
        state.projectNotice = {
          kind: 'err',
          text: 'Permission denied or network error while saving project.',
        };
      }
    } else {
      state.projectNotice = {
        kind: 'err',
        text: error instanceof Error ? error.message : 'Could not save project.',
      };
    }
  } finally {
    state.projectBusy = false;
    render();
  }
}

async function handleDeleteProject(projectId: string): Promise<void> {
  if (state.projectBusy) return;
  if (state.confirmDeleteProjectId !== projectId) {
    state.confirmDeleteProjectId = projectId;
    state.projectNotice = null;
    render();
    return;
  }

  const target = state.projects.find((p) => p.id === projectId);
  if (!target) return;

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  state.projectBusy = true;
  state.confirmDeleteProjectId = null;
  state.projectNotice = null;
  render();

  const nextProjects = state.projects.filter((p) => p.id !== projectId);
  const nextIds = nextProjects.map((p) => p.id);
  const nextDeleted =
    isBuiltInProjectId(projectId) && !state.deletedDefaultIds.includes(projectId)
      ? [...state.deletedDefaultIds, projectId]
      : [...state.deletedDefaultIds];

  try {
    if (isGoogleMode && state.user) {
      await deleteDoc(doc(db, 'projects', projectId)).catch(() => {});
      await persistProjectsIndexToFirestore(state.user.uid, nextIds, nextDeleted);
      if (state.passwordAuthed) {
        await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: getPasswordAuthHeaders(),
        }).catch(() => {});
      }
    } else {
      const res = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not delete project on server.');
      }
    }

    state.projects = nextProjects;
    state.deletedDefaultIds = nextDeleted;
    state.hasCustomProjectState = true;
    syncProjectsCache(nextProjects, true);
    state.projectNotice = {
      kind: 'ok',
      text: `Removed "${target.title}" from your portfolio.`,
    };
  } catch (error) {
    state.projectNotice = {
      kind: 'err',
      text: error instanceof Error ? error.message : 'Could not delete project.',
    };
  } finally {
    state.projectBusy = false;
    render();
  }
}

async function handleMoveProject(projectId: string, direction: -1 | 1): Promise<void> {
  if (state.projectBusy) return;
  const idx = state.projects.findIndex((p) => p.id === projectId);
  const targetIdx = idx + direction;
  if (idx === -1 || targetIdx < 0 || targetIdx >= state.projects.length) return;

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  const nextProjects = [...state.projects];
  const [moved] = nextProjects.splice(idx, 1);
  nextProjects.splice(targetIdx, 0, moved);
  const nextIds = nextProjects.map((p) => p.id);

  state.projectBusy = true;
  state.projectNotice = null;
  render();

  try {
    if (isGoogleMode && state.user) {
      await persistProjectsIndexToFirestore(state.user.uid, nextIds, state.deletedDefaultIds);
    } else {
      const res = await fetch('/api/admin/projects-order', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(true),
        body: JSON.stringify({
          projectIds: nextIds,
          deletedDefaultIds: state.deletedDefaultIds,
        }),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not update project order.');
      }
    }

    state.projects = nextProjects;
    state.hasCustomProjectState = true;
    syncProjectsCache(nextProjects, true);
  } catch (error) {
    state.projectNotice = {
      kind: 'err',
      text: error instanceof Error ? error.message : 'Could not reorder project.',
    };
  } finally {
    state.projectBusy = false;
    render();
  }
}

async function handleRestoreDefaultProjects(): Promise<void> {
  if (state.projectBusy) return;
  if (!state.confirmRestoreDefaults) {
    state.confirmRestoreDefaults = true;
    state.projectNotice = null;
    render();
    return;
  }

  const isGoogleMode = state.authMethod === 'google' && state.user;
  const isPasswordMode = state.authMethod === 'password' && state.passwordAuthed;
  if (!isGoogleMode && !isPasswordMode) return;

  state.projectBusy = true;
  state.confirmRestoreDefaults = false;
  state.projectNotice = null;
  render();

  const customProjects = state.projects.filter((p) => !isBuiltInProjectId(p.id));
  const defaults = BUILT_IN_PROJECT_IDS.map((id) => getDefaultProject(id)).filter(
    (p): p is PortfolioProject => p !== null
  );
  const nextProjects = [...defaults, ...customProjects].slice(0, PROJECT_CONSTRAINTS.maxProjects);
  const nextIds = nextProjects.map((p) => p.id);

  try {
    if (isGoogleMode && state.user) {
      await Promise.all(
        BUILT_IN_PROJECT_IDS.map((id) => deleteDoc(doc(db, 'projects', id)).catch(() => {}))
      );
      await persistProjectsIndexToFirestore(state.user.uid, nextIds, []);
      if (state.passwordAuthed) {
        await fetch('/api/admin/projects/restore-defaults', {
          method: 'POST',
          credentials: 'same-origin',
          headers: getPasswordAuthHeaders(),
        }).catch(() => {});
      }
    } else {
      const res = await fetch('/api/admin/projects/restore-defaults', {
        method: 'POST',
        credentials: 'same-origin',
        headers: getPasswordAuthHeaders(),
      });
      if (res.status === 401) {
        handlePasswordSessionExpired();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not restore default projects.');
      }
    }

    state.projects = nextProjects;
    state.deletedDefaultIds = [];
    state.hasCustomProjectState = customProjects.length > 0;
    syncProjectsCache(nextProjects, state.hasCustomProjectState);
    state.projectNotice = {
      kind: 'ok',
      text: 'Default portfolio projects restored (custom projects preserved).',
    };
  } catch (error) {
    state.projectNotice = {
      kind: 'err',
      text: error instanceof Error ? error.message : 'Could not restore defaults.',
    };
  } finally {
    state.projectBusy = false;
    render();
  }
}

/* ============================================================================
   HTML Rendering Helpers
   ============================================================================ */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPasswordForm(idSuffix: string): string {
  const inputType = state.passwordVisible ? 'text' : 'password';
  return `
    <form class="admin-password-form" id="admin-password-form-${idSuffix}" novalidate>
      <label class="admin-field-label" for="admin-password-input-${idSuffix}">Admin Password</label>
      <div class="admin-input-wrap">
        <input
          id="admin-password-input-${idSuffix}"
          class="admin-input"
          type="${inputType}"
          name="password"
          autocomplete="current-password"
          placeholder="Enter admin password"
          ${state.passwordBusy ? 'disabled' : ''}
          required
        />
        <button
          type="button"
          class="admin-eye-btn"
          id="admin-toggle-pw-${idSuffix}"
          aria-label="${state.passwordVisible ? 'Hide password' : 'Show password'}"
        >
          ${
            state.passwordVisible
              ? '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>'
              : '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
          }
        </button>
      </div>
      ${
        state.passwordError
          ? `<p class="admin-notice is-error" role="alert">${escapeHtml(state.passwordError)}</p>`
          : ''
      }
      <button type="submit" class="admin-btn admin-btn-ghost admin-google-btn" ${state.passwordBusy ? 'disabled' : ''}>
        ${state.passwordBusy ? 'Verifying…' : 'Unlock with Password'}
      </button>
    </form>
  `;
}

function bindPasswordForm(idSuffix: string): void {
  const form = document.getElementById(
    `admin-password-form-${idSuffix}`
  ) as HTMLFormElement | null;
  const input = document.getElementById(
    `admin-password-input-${idSuffix}`
  ) as HTMLInputElement | null;
  const toggleBtn = document.getElementById(`admin-toggle-pw-${idSuffix}`);

  toggleBtn?.addEventListener('click', () => {
    const currentValue = input?.value || '';
    state.passwordVisible = !state.passwordVisible;
    render();
    const nextInput = document.getElementById(
      `admin-password-input-${idSuffix}`
    ) as HTMLInputElement | null;
    if (nextInput) {
      nextInput.value = currentValue;
      nextInput.focus();
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    void handlePasswordLogin(input?.value || '');
  });
}

function renderAssetCard(assetId: SiteAssetId): string {
  const isProfile = assetId === 'profilePicture';
  const isFooterStanding = assetId === 'footerStanding';
  const title = isProfile
    ? 'Profile Picture'
    : isFooterStanding
      ? 'Footer Standing Image'
      : 'Site Favicon';
  const subtitle = isProfile
    ? 'Updates the portrait across the hero and biography sections.'
    : isFooterStanding
      ? 'Updates the standing cutout figure in the animated footer crowd scene. Transparent PNG or WebP recommended.'
      : 'Updates the browser tab icon globally across all pages.';
  const accept =
    isProfile || isFooterStanding
      ? 'image/png,image/jpeg,image/webp'
      : 'image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico';
  const formatHint = isFooterStanding
    ? 'Transparent PNG, WebP, or JPG'
    : isProfile
      ? 'PNG, JPG, or WebP'
      : 'PNG, ICO, SVG, JPG, or WebP';

  const saved = state.saved[assetId];
  const staged = state.staged[assetId];
  const busy = state.busy[assetId];
  const confirmingReset = state.confirmReset[assetId];
  const notice = state.notice[assetId];

  const liveSrc = saved
    ? saved.dataUrl
    : isProfile
      ? DEFAULT_PROFILE_SRC
      : isFooterStanding
        ? DEFAULT_FOOTER_STANDING_SRC
        : DEFAULT_FAVICON_SVG;
  const previewSrc = staged ? staged.dataUrl : liveSrc;
  const statusLabel = staged
    ? 'Preview — unsaved'
    : saved
      ? `Custom · ${saved.updatedAtLabel}`
      : 'Default asset';

  const previewMarkup = isProfile
    ? `
      <div class="admin-profile-previews">
        <div class="admin-preview-box">
          <span class="admin-preview-label">Hero / Bio Portrait</span>
          <div class="admin-portrait-frame">
            <img src="${previewSrc}" alt="Profile picture portrait preview" />
          </div>
        </div>
        <div class="admin-preview-box">
          <span class="admin-preview-label">Grayscale Hero Crop</span>
          <div class="admin-portrait-frame is-grayscale">
            <img src="${previewSrc}" alt="Grayscale hero portrait preview" />
          </div>
        </div>
      </div>
    `
    : isFooterStanding
      ? `
        <div class="admin-preview-box">
          <span class="admin-preview-label">Footer Crowd Stage Preview</span>
          <div class="admin-footer-stage-preview">
            <span class="admin-footer-stage-wordmark" aria-hidden="true">PRASHANT.</span>
            <img src="${previewSrc}" alt="Footer standing cutout preview" />
            <span class="admin-footer-stage-ground" aria-hidden="true"></span>
          </div>
        </div>
      `
      : `
        <div class="admin-favicon-previews">
          <div class="admin-preview-box">
            <span class="admin-preview-label">Browser Tab Preview</span>
            <div class="admin-browser-tab">
              <img src="${previewSrc}" alt="Favicon tab preview" class="admin-tab-icon" />
              <span class="admin-tab-title">Prashant Kumar | Web Developer</span>
              <span class="admin-tab-close" aria-hidden="true">&times;</span>
            </div>
          </div>
          <div class="admin-preview-box">
            <span class="admin-preview-label">Icon Detail (64&times;64)</span>
            <div class="admin-favicon-tile">
              <img src="${previewSrc}" alt="Favicon 64x64 preview" />
            </div>
          </div>
        </div>
      `;

  const metaLine = staged
    ? `Ready to save: <strong>${escapeHtml(staged.fileName)}</strong> (${staged.width}&times;${staged.height}, ${formatBytes(staged.byteSize)})`
    : saved
      ? `Active file: <strong>${escapeHtml(saved.fileName)}</strong> (${formatBytes(saved.byteSize)})`
      : isProfile
        ? 'Currently using the default portfolio photo (bg.jpg).'
        : isFooterStanding
          ? 'Currently using the default standing figure (prashant-standing.webp).'
          : 'Currently using the default P. monogram icon.';

  return `
    <section class="admin-card ${isFooterStanding ? 'admin-card-wide' : ''}" data-asset-card="${assetId}" aria-labelledby="heading-${assetId}">
      <div class="admin-card-head">
        <div>
          <h2 id="heading-${assetId}">${title}</h2>
          <p class="admin-card-sub">${subtitle}</p>
        </div>
        <span class="admin-state-tag ${staged ? 'is-pending' : ''}">${escapeHtml(statusLabel)}</span>
      </div>

      ${previewMarkup}

      <p class="admin-meta-line">${metaLine}</p>

      <label class="admin-dropzone ${busy ? 'is-busy' : ''}" data-dropzone="${assetId}" for="file-${assetId}">
        <input
          id="file-${assetId}"
          type="file"
          accept="${accept}"
          data-file-input="${assetId}"
          ${busy ? 'disabled' : ''}
        />
        <span class="admin-dropzone-icon" aria-hidden="true">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
        </span>
        <span class="admin-dropzone-copy">
          <strong>${staged ? 'Choose a different image' : `Upload ${title.toLowerCase()}`}</strong>
          <span>Drag &amp; drop here or click to browse &middot; ${formatHint}</span>
        </span>
      </label>

      ${
        notice
          ? `<p class="admin-notice ${notice.kind === 'err' ? 'is-error' : 'is-ok'}" role="status">${escapeHtml(notice.text)}</p>`
          : ''
      }

      <div class="admin-card-actions">
        ${
          staged
            ? `
              <button type="button" class="admin-btn admin-btn-primary" data-action="save" data-asset="${assetId}" ${busy ? 'disabled' : ''}>
                ${busy ? 'Saving…' : `Save ${title}`}
              </button>
              <button type="button" class="admin-btn admin-btn-ghost" data-action="discard" data-asset="${assetId}" ${busy ? 'disabled' : ''}>
                Discard Preview
              </button>
            `
            : ''
        }
        ${
          saved && !staged
            ? confirmingReset
              ? `
                <button type="button" class="admin-btn admin-btn-danger" data-action="reset" data-asset="${assetId}" ${busy ? 'disabled' : ''}>
                  ${busy ? 'Resetting…' : 'Confirm Reset to Default'}
                </button>
                <button type="button" class="admin-btn admin-btn-ghost" data-action="cancel-reset" data-asset="${assetId}" ${busy ? 'disabled' : ''}>
                  Cancel
                </button>
              `
              : `
                <button type="button" class="admin-btn admin-btn-ghost" data-action="reset" data-asset="${assetId}" ${busy ? 'disabled' : ''}>
                  Reset to Default
                </button>
              `
            : ''
        }
      </div>
    </section>
  `;
}

function getResolvedLandingPreviewImages(): [string, string, string] {
  const base =
    state.staged.profilePicture?.dataUrl ||
    state.saved.profilePicture?.dataUrl ||
    DEFAULT_PROFILE_SRC;
  const s1 = state.staged.landingImage1?.dataUrl || state.saved.landingImage1?.dataUrl || null;
  const s2 = state.staged.landingImage2?.dataUrl || state.saved.landingImage2?.dataUrl || null;
  const s3 = state.staged.landingImage3?.dataUrl || state.saved.landingImage3?.dataUrl || null;
  const img1 = s1 || base;
  const img2 = s2 || s1 || base;
  const img3 = s3 || s2 || s1 || base;
  return [img1, img2, img3];
}

function computeLandingPreviewBlends(pct: number): {
  midOpacity: number;
  endOpacity: number;
  activeIdx: number;
  phaseLabel: string;
} {
  const t = Math.max(0, Math.min(1, pct / 100));
  const smoothstep = (e0: number, e1: number, x: number): number => {
    const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return u * u * (3 - 2 * u);
  };
  const midOpacity = smoothstep(0.14, 0.38, t);
  const endOpacity = smoothstep(0.62, 0.86, t);
  const activeIdx = t < 0.28 ? 0 : t < 0.74 ? 1 : 2;
  const phaseLabel =
    activeIdx === 0
      ? 'Image 1 · Hero Start'
      : activeIdx === 1
        ? 'Image 2 · Mid Scroll'
        : 'Image 3 · Bio Settled';
  return { midOpacity, endOpacity, activeIdx, phaseLabel };
}

async function handleSaveAllStagedLandingImages(): Promise<void> {
  for (const slotId of LANDING_SLOT_IDS) {
    if (state.staged[slotId] && !state.busy[slotId]) {
      await handleSaveAsset(slotId);
    }
  }
}

function renderLandingScrollImagesCard(): string {
  const slotMeta: Array<{
    id: LandingSlotId;
    num: string;
    title: string;
    hint: string;
  }> = [
    {
      id: 'landingImage1',
      num: 'Frame 01',
      title: 'Top / Hero Start',
      hint: 'Shown at 0% scroll when landing page opens',
    },
    {
      id: 'landingImage2',
      num: 'Frame 02',
      title: 'Mid Scroll',
      hint: 'Crossfades in smoothly during mid-scroll',
    },
    {
      id: 'landingImage3',
      num: 'Frame 03',
      title: 'Lower Scroll / Bio',
      hint: 'Settles cleanly in the biography portrait',
    },
  ];

  const [img1, img2, img3] = getResolvedLandingPreviewImages();
  const stagedSlots = LANDING_SLOT_IDS.filter((id) => Boolean(state.staged[id]));
  const savedCount = LANDING_SLOT_IDS.filter((id) => Boolean(state.saved[id])).length;
  const anyBusy = LANDING_SLOT_IDS.some((id) => state.busy[id]);
  const pct = state.landingPreviewProgress;
  const blends = computeLandingPreviewBlends(pct);

  const badgeLabel =
    stagedSlots.length > 0
      ? `${stagedSlots.length} unsaved preview${stagedSlots.length > 1 ? 's' : ''}`
      : savedCount > 0
        ? `${savedCount} / 3 custom active`
        : 'Using default photo';

  const slotsHtml = slotMeta
    .map((meta, idx) => {
      const saved = state.saved[meta.id];
      const staged = state.staged[meta.id];
      const busy = state.busy[meta.id];
      const confirmingReset = state.confirmReset[meta.id];
      const notice = state.notice[meta.id];
      const previewSrc = idx === 0 ? img1 : idx === 1 ? img2 : img3;

      const slotTag = staged ? 'Unsaved' : saved ? 'Custom' : 'Fallback';
      const slotInfo = staged
        ? `Ready: <strong>${escapeHtml(staged.fileName)}</strong> (${formatBytes(staged.byteSize)})`
        : saved
          ? `Saved: <strong>${escapeHtml(saved.fileName)}</strong> (${formatBytes(saved.byteSize)})`
          : meta.hint;

      return `
        <div class="admin-landing-slot" data-asset-card="${meta.id}">
          <div class="admin-landing-slot-head">
            <div>
              <span class="admin-landing-slot-num">${meta.num}</span>
              <h3 class="admin-landing-slot-title">${meta.title}</h3>
            </div>
            <span class="admin-state-tag ${staged ? 'is-pending' : ''}">${slotTag}</span>
          </div>

          <div class="admin-landing-slot-thumb">
            <img src="${previewSrc}" alt="${escapeHtml(meta.title)} preview" />
          </div>

          <p class="admin-meta-line">${slotInfo}</p>

          <label class="admin-dropzone admin-dropzone-compact ${busy ? 'is-busy' : ''}" data-dropzone="${meta.id}" for="file-${meta.id}">
            <input
              id="file-${meta.id}"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              data-file-input="${meta.id}"
              ${busy ? 'disabled' : ''}
            />
            <span class="admin-dropzone-icon" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
            </span>
            <span class="admin-dropzone-copy">
              <strong>${staged || saved ? 'Replace image' : `Upload Image ${idx + 1}`}</strong>
              <span>PNG, JPG, or WebP</span>
            </span>
          </label>

          ${
            notice
              ? `<p class="admin-notice ${notice.kind === 'err' ? 'is-error' : 'is-ok'}" role="status">${escapeHtml(notice.text)}</p>`
              : ''
          }

          <div class="admin-landing-slot-actions">
            ${
              staged
                ? `
                  <button type="button" class="admin-btn admin-btn-primary admin-btn-sm" data-action="save" data-asset="${meta.id}" ${busy ? 'disabled' : ''}>
                    ${busy ? 'Saving…' : 'Save'}
                  </button>
                  <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-action="discard" data-asset="${meta.id}" ${busy ? 'disabled' : ''}>
                    Discard
                  </button>
                `
                : ''
            }
            ${
              saved && !staged
                ? confirmingReset
                  ? `
                    <button type="button" class="admin-btn admin-btn-danger admin-btn-sm" data-action="reset" data-asset="${meta.id}" ${busy ? 'disabled' : ''}>
                      ${busy ? 'Clearing…' : 'Confirm Clear'}
                    </button>
                    <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-action="cancel-reset" data-asset="${meta.id}" ${busy ? 'disabled' : ''}>
                      Cancel
                    </button>
                  `
                  : `
                    <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-action="reset" data-asset="${meta.id}" ${busy ? 'disabled' : ''}>
                      Clear Slot
                    </button>
                  `
                : ''
            }
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <section class="admin-card admin-card-wide" id="admin-landing-scroll-card" aria-labelledby="heading-landing-scroll">
      <div class="admin-card-head">
        <div>
          <h2 id="heading-landing-scroll">Landing Page Scroll Images (3 Frames)</h2>
          <p class="admin-card-sub">Add 3 photos for the landing page that smoothly transition from Image 1 &rarr; Image 2 &rarr; Image 3 as visitors scroll down.</p>
        </div>
        <span class="admin-state-tag ${stagedSlots.length > 0 ? 'is-pending' : ''}">${escapeHtml(badgeLabel)}</span>
      </div>

      <div class="admin-landing-preview-panel">
        <div class="admin-landing-stage" id="admin-landing-preview-stage" aria-label="Interactive scroll transition preview">
          <img src="${img1}" alt="Landing scroll frame 1" style="z-index:1" />
          <img src="${img2}" alt="Landing scroll frame 2" id="admin-landing-layer-2" style="z-index:2;opacity:${blends.midOpacity.toFixed(4)}" />
          <img src="${img3}" alt="Landing scroll frame 3" id="admin-landing-layer-3" style="z-index:3;opacity:${blends.endOpacity.toFixed(4)}" />
          <span class="admin-landing-stage-dots" aria-hidden="true">
            <span class="admin-landing-stage-dot ${blends.activeIdx === 0 ? 'is-active' : ''}" data-preview-dot="0"></span>
            <span class="admin-landing-stage-dot ${blends.activeIdx === 1 ? 'is-active' : ''}" data-preview-dot="1"></span>
            <span class="admin-landing-stage-dot ${blends.activeIdx === 2 ? 'is-active' : ''}" data-preview-dot="2"></span>
          </span>
        </div>

        <div class="admin-landing-scrub-controls">
          <div class="admin-landing-scrub-head">
            <label class="admin-landing-scrub-title" for="admin-landing-scroll-scrub">Live Scroll Transition Preview</label>
            <span class="admin-slider-val" id="admin-landing-scrub-readout">${pct}% &middot; ${escapeHtml(blends.phaseLabel)}</span>
          </div>
          <p class="admin-slider-desc">Drag the slider to test how your 3 uploaded images crossfade as visitors scroll down the landing page.</p>
          <input
            id="admin-landing-scroll-scrub"
            class="admin-range-input"
            type="range"
            min="0"
            max="100"
            step="1"
            value="${pct}"
          />
          <div class="admin-slider-ticks">
            <span>0% (Image 1)</span>
            <span>50% (Image 2)</span>
            <span>100% (Image 3)</span>
          </div>
          <div class="admin-landing-scrub-stops">
            <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-landing-jump="0">Preview Frame 1</button>
            <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-landing-jump="50">Preview Frame 2</button>
            <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-landing-jump="100">Preview Frame 3</button>
          </div>
        </div>
      </div>

      <div class="admin-landing-slots-grid">
        ${slotsHtml}
      </div>

      ${
        stagedSlots.length > 1
          ? `
            <div class="admin-card-actions">
              <button type="button" class="admin-btn admin-btn-primary" id="admin-save-all-landing-btn" ${anyBusy ? 'disabled' : ''}>
                ${anyBusy ? 'Saving…' : `Save All ${stagedSlots.length} Staged Images`}
              </button>
            </div>
          `
          : ''
      }
    </section>
  `;
}

function renderCrowdPositionCard(): string {
  const vp = state.crowdViewport;
  const isMobile = vp === 'mobile';
  const active = getViewportSettings(state.crowdDraft, vp);
  const dirty = !crowdPositionsEqual(state.crowdDraft, state.crowdSaved);
  const busy = state.crowdBusy;
  const notice = state.crowdNotice;

  const standingSrc =
    state.staged.footerStanding?.dataUrl ||
    state.saved.footerStanding?.dataUrl ||
    DEFAULT_FOOTER_STANDING_SRC;

  const statusLabel = dirty
    ? 'Preview — unsaved'
    : state.crowdHasCustom
      ? `Custom · ${state.crowdUpdatedLabel}`
      : 'Default layout';

  const prefix = isMobile ? 'mobile' : 'desktop';
  const backField = isMobile ? 'mobileBackY' : 'desktopBackY';
  const frontField = isMobile ? 'mobileFrontY' : 'desktopFrontY';
  const scaleField = isMobile ? 'mobileScale' : 'desktopScale';
  const portraitField = isMobile ? 'mobilePortraitY' : 'desktopPortraitY';

  const vpIsDefault =
    active.backY === 0 &&
    active.frontY === 0 &&
    active.scale === 100 &&
    active.portraitY === 0;

  return `
    <section class="admin-card admin-card-wide" id="admin-crowd-position-card" aria-labelledby="heading-crowd-position">
      <div class="admin-card-head">
        <div>
          <h2 id="heading-crowd-position">Footer Crowd Position</h2>
          <p class="admin-card-sub">Adjust the moving cartoon crowd height, scale, and standing portrait position separately for desktop and mobile screens.</p>
        </div>
        <span id="crowd-status-tag" class="admin-state-tag ${dirty ? 'is-pending' : ''}">${escapeHtml(statusLabel)}</span>
      </div>

      <div class="admin-crowd-toolbar">
        <div class="admin-device-switch" role="tablist" aria-label="Target viewport">
          <button
            type="button"
            role="tab"
            aria-selected="${!isMobile}"
            class="admin-device-btn ${!isMobile ? 'is-active' : ''}"
            data-crowd-viewport="desktop"
            ${busy ? 'disabled' : ''}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>
            <span>Desktop View</span>
            <span class="admin-device-bp">&gt; 680px</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="${isMobile}"
            class="admin-device-btn ${isMobile ? 'is-active' : ''}"
            data-crowd-viewport="mobile"
            ${busy ? 'disabled' : ''}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>
            <span>Mobile View</span>
            <span class="admin-device-bp">&le; 680px</span>
          </button>
        </div>

        <button
          type="button"
          id="crowd-reset-vp-btn"
          class="admin-btn admin-btn-ghost admin-btn-sm"
          data-crowd-action="reset-viewport"
          ${busy || vpIsDefault ? 'disabled' : ''}
        >
          Reset ${isMobile ? 'Mobile' : 'Desktop'} Sliders
        </button>
      </div>

      <div class="admin-crowd-preview-shell">
        <div class="admin-crowd-preview-bar">
          <span><strong>Live ${isMobile ? 'Mobile (360px)' : 'Desktop'} Preview</strong> &mdash; Drag any slider below to position the crowd in real time</span>
          <span>50% Behind &middot; Portrait &middot; 50% In Front</span>
        </div>
        <div class="admin-crowd-preview-frame ${isMobile ? 'is-mobile' : ''}" id="admin-crowd-preview-frame">
          <div
            class="footer-crowd-scene admin-crowd-preview-scene"
            id="admin-crowd-preview-scene"
            data-crowd-manual="true"
            role="img"
            aria-label="Live preview of ${isMobile ? 'mobile' : 'desktop'} footer crowd layout"
          >
            <img
              class="footer-crowd-portrait"
              data-admin-preview="true"
              src="${escapeHtml(standingSrc)}"
              alt="Standing portrait preview"
              decoding="async"
            />
          </div>
        </div>
      </div>

      <div class="admin-crowd-sliders" data-active-prefix="${prefix}">
        <div class="admin-slider-card">
          <div class="admin-slider-head">
            <label class="admin-slider-label" for="crowd-slider-backY">Back Crowd Height (Behind You)</label>
            <span class="admin-slider-val" data-crowd-readout="${backField}">${formatOffsetVal(active.backY)}</span>
          </div>
          <p class="admin-slider-desc">Moves the 50% crowd lane walking behind your standing portrait up or down.</p>
          <input
            id="crowd-slider-backY"
            class="admin-range-input"
            type="range"
            min="${CROWD_POSITION_BOUNDS.backY.min}"
            max="${CROWD_POSITION_BOUNDS.backY.max}"
            step="1"
            value="${active.backY}"
            data-crowd-field="${backField}"
            ${busy ? 'disabled' : ''}
          />
          <div class="admin-slider-ticks">
            <span>Lower (${CROWD_POSITION_BOUNDS.backY.min}%)</span>
            <span>Default (0%)</span>
            <span>Higher (+${CROWD_POSITION_BOUNDS.backY.max}%)</span>
          </div>
        </div>

        <div class="admin-slider-card">
          <div class="admin-slider-head">
            <label class="admin-slider-label" for="crowd-slider-frontY">Front Crowd Height (In Front of You)</label>
            <span class="admin-slider-val" data-crowd-readout="${frontField}">${formatOffsetVal(active.frontY)}</span>
          </div>
          <p class="admin-slider-desc">Moves the 50% foreground crowd lane passing in front of your portrait up or down.</p>
          <input
            id="crowd-slider-frontY"
            class="admin-range-input"
            type="range"
            min="${CROWD_POSITION_BOUNDS.frontY.min}"
            max="${CROWD_POSITION_BOUNDS.frontY.max}"
            step="1"
            value="${active.frontY}"
            data-crowd-field="${frontField}"
            ${busy ? 'disabled' : ''}
          />
          <div class="admin-slider-ticks">
            <span>Lower (${CROWD_POSITION_BOUNDS.frontY.min}%)</span>
            <span>Default (0%)</span>
            <span>Higher (+${CROWD_POSITION_BOUNDS.frontY.max}%)</span>
          </div>
        </div>

        <div class="admin-slider-card">
          <div class="admin-slider-head">
            <label class="admin-slider-label" for="crowd-slider-scale">Crowd Character Scale</label>
            <span class="admin-slider-val" data-crowd-readout="${scaleField}">${active.scale}%</span>
          </div>
          <p class="admin-slider-desc">Fine-tunes the cartoon crowd character size for ${isMobile ? 'mobile' : 'desktop'} screens without altering your portrait.</p>
          <input
            id="crowd-slider-scale"
            class="admin-range-input"
            type="range"
            min="${CROWD_POSITION_BOUNDS.scale.min}"
            max="${CROWD_POSITION_BOUNDS.scale.max}"
            step="1"
            value="${active.scale}"
            data-crowd-field="${scaleField}"
            ${busy ? 'disabled' : ''}
          />
          <div class="admin-slider-ticks">
            <span>Smaller (${CROWD_POSITION_BOUNDS.scale.min}%)</span>
            <span>Default (100%)</span>
            <span>Larger (${CROWD_POSITION_BOUNDS.scale.max}%)</span>
          </div>
        </div>

        <div class="admin-slider-card">
          <div class="admin-slider-head">
            <label class="admin-slider-label" for="crowd-slider-portraitY">Standing Portrait Vertical Offset</label>
            <span class="admin-slider-val" data-crowd-readout="${portraitField}">${formatOffsetVal(active.portraitY)}</span>
          </div>
          <p class="admin-slider-desc">Shifts your centered standing cutout up or down inside the ${isMobile ? 'mobile' : 'desktop'} footer stage.</p>
          <input
            id="crowd-slider-portraitY"
            class="admin-range-input"
            type="range"
            min="${CROWD_POSITION_BOUNDS.portraitY.min}"
            max="${CROWD_POSITION_BOUNDS.portraitY.max}"
            step="1"
            value="${active.portraitY}"
            data-crowd-field="${portraitField}"
            ${busy ? 'disabled' : ''}
          />
          <div class="admin-slider-ticks">
            <span>Lower (${CROWD_POSITION_BOUNDS.portraitY.min}%)</span>
            <span>Default (0%)</span>
            <span>Higher (+${CROWD_POSITION_BOUNDS.portraitY.max}%)</span>
          </div>
        </div>
      </div>

      <div class="admin-crowd-summary-strip">
        <div class="admin-crowd-summary-pill ${!isMobile ? 'is-active' : ''}">
          <strong>Desktop Settings (&gt; 680px)</strong>
          <span id="crowd-summary-desktop">${escapeHtml(formatViewportSummary(state.crowdDraft, 'desktop'))}</span>
        </div>
        <div class="admin-crowd-summary-pill ${isMobile ? 'is-active' : ''}">
          <strong>Mobile Settings (&le; 680px)</strong>
          <span id="crowd-summary-mobile">${escapeHtml(formatViewportSummary(state.crowdDraft, 'mobile'))}</span>
        </div>
      </div>

      ${
        notice
          ? `<p class="admin-notice ${notice.kind === 'err' ? 'is-error' : 'is-ok'}" role="status">${escapeHtml(notice.text)}</p>`
          : ''
      }

      <div class="admin-card-actions">
        <button
          type="button"
          id="crowd-save-btn"
          class="admin-btn admin-btn-primary"
          data-crowd-action="save"
          ${busy || !dirty ? 'disabled' : ''}
        >
          ${busy ? 'Saving…' : 'Save Crowd Position'}
        </button>
        <button
          type="button"
          id="crowd-discard-btn"
          class="admin-btn admin-btn-ghost"
          data-crowd-action="discard"
          ${busy || !dirty ? 'disabled' : ''}
        >
          Discard Changes
        </button>
        ${
          state.crowdHasCustom
            ? state.crowdConfirmReset
              ? `
                <button type="button" class="admin-btn admin-btn-danger" data-crowd-action="reset-all" ${busy ? 'disabled' : ''}>
                  ${busy ? 'Resetting…' : 'Confirm Reset All to Default'}
                </button>
                <button type="button" class="admin-btn admin-btn-ghost" data-crowd-action="cancel-reset" ${busy ? 'disabled' : ''}>
                  Cancel
                </button>
              `
              : `
                <button type="button" class="admin-btn admin-btn-ghost" data-crowd-action="reset-all" ${busy ? 'disabled' : ''}>
                  Reset All to Default
                </button>
              `
            : ''
        }
      </div>
    </section>
  `;
}

function renderProjectEditor(draft: ProjectDraft): string {
  const busy = state.projectBusy || state.projectUploadBusy !== null;
  const hasUploadedFile = draft.projectFileUrl.startsWith('data:');
  const hasExternalFile =
    draft.projectFileUrl.startsWith('http://') || draft.projectFileUrl.startsWith('https://');
  const hasThumb = Boolean(draft.thumbnailUrl && isValidThumbnailUrl(draft.thumbnailUrl));

  return `
    <section class="admin-editor-card" aria-labelledby="project-editor-heading">
      <div class="admin-editor-header">
        <div>
          <p class="admin-gate-kicker">${draft.mode === 'create' ? 'NEW FEATURED PROJECT' : 'EDIT PROJECT'}</p>
          <h2 id="project-editor-heading">${draft.mode === 'create' ? 'Add Project' : escapeHtml(draft.title || 'Untitled Project')}</h2>
        </div>
        <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-proj-action="cancel-edit" ${busy ? 'disabled' : ''}>
          &larr; Back to Projects
        </button>
      </div>

      ${
        state.projectNotice
          ? `<p class="admin-notice ${state.projectNotice.kind === 'err' ? 'is-error' : 'is-ok'}" role="status">${escapeHtml(state.projectNotice.text)}</p>`
          : ''
      }

      <form id="admin-project-editor-form" class="admin-form-grid" novalidate>
        <div class="admin-form-field">
          <label class="admin-field-label" for="proj-title">Project Title *</label>
          <input id="proj-title" class="admin-text-input" data-project-field="title" type="text" maxlength="120" value="${escapeHtml(draft.title)}" placeholder="e.g. PixelOS Custom ROM Port" required />
        </div>

        <div class="admin-form-field">
          <label class="admin-field-label" for="proj-category">Category / Subtitle *</label>
          <input id="proj-category" class="admin-text-input" data-project-field="category" type="text" maxlength="120" value="${escapeHtml(draft.category)}" placeholder="e.g. Android 15 · Custom ROM Port" required />
        </div>

        <div class="admin-form-field is-full">
          <label class="admin-field-label" for="proj-summary">Short Summary *</label>
          <textarea id="proj-summary" class="admin-textarea" style="min-height:72px" data-project-field="summary" maxlength="600" placeholder="Concise 1–2 sentence overview shown at the top of the project panel." required>${escapeHtml(draft.summary)}</textarea>
        </div>

        <div class="admin-form-field is-full">
          <label class="admin-field-label" for="proj-details">Detailed Description</label>
          <textarea id="proj-details" class="admin-textarea" style="min-height:118px" data-project-field="details" maxlength="4000" placeholder="Full architecture notes, features, or build highlights. Separate paragraphs with a blank line.">${escapeHtml(draft.details)}</textarea>
        </div>

        <div class="admin-form-field">
          <label class="admin-field-label" for="proj-stack">Tech Stack</label>
          <input id="proj-stack" class="admin-text-input" data-project-field="stackInput" type="text" value="${escapeHtml(draft.stackInput)}" placeholder="TypeScript, Next.js, Docker, Android" />
          <span class="admin-form-hint">Comma-separated tags (up to 16).</span>
        </div>

        <div class="admin-form-field">
          <label class="admin-field-label" for="proj-outcome">Key Outcome / Highlight</label>
          <input id="proj-outcome" class="admin-text-input" data-project-field="outcome" type="text" maxlength="200" value="${escapeHtml(draft.outcome)}" placeholder="e.g. 40% faster load times or 10K+ downloads" />
        </div>

        <div class="admin-form-field">
          <label class="admin-field-label" for="proj-live">Live App URL</label>
          <input id="proj-live" class="admin-text-input" data-project-field="liveUrl" type="url" maxlength="500" value="${escapeHtml(draft.liveUrl)}" placeholder="https://your-project.vercel.app" />
        </div>

        <div class="admin-form-field">
          <label class="admin-field-label" for="proj-source">Source / GitHub URL</label>
          <input id="proj-source" class="admin-text-input" data-project-field="sourceUrl" type="url" maxlength="500" value="${escapeHtml(draft.sourceUrl)}" placeholder="https://github.com/prxshxnt-dev/..." />
        </div>

        <div class="admin-form-field is-full">
          <label class="admin-field-label" for="proj-demo">Demo / Video URL</label>
          <input id="proj-demo" class="admin-text-input" data-project-field="demoUrl" type="url" maxlength="500" value="${escapeHtml(draft.demoUrl)}" placeholder="https://www.loom.com/share/..." />
        </div>

        <div class="admin-form-field is-full">
          <div class="admin-media-grid">
            <!-- Thumbnail Upload -->
            <div class="admin-media-box">
              <h3>Project Thumbnail</h3>
              <div class="admin-thumb-preview-stage">
                ${
                  hasThumb
                    ? `<img src="${escapeHtml(draft.thumbnailUrl)}" alt="Project thumbnail preview" />`
                    : `<span class="admin-project-thumb-placeholder">No custom thumbnail<br/>Auto editorial preview used</span>`
                }
              </div>

              <label class="admin-dropzone ${busy ? 'is-busy' : ''}" data-proj-dropzone="thumb" for="proj-thumb-file">
                <input id="proj-thumb-file" type="file" accept="image/png,image/jpeg,image/webp" data-proj-upload="thumb" ${busy ? 'disabled' : ''} />
                <span class="admin-dropzone-icon" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                </span>
                <span class="admin-dropzone-copy">
                  <strong>${state.projectUploadBusy === 'thumb' ? 'Optimizing thumbnail…' : hasThumb ? 'Replace thumbnail image' : 'Upload project thumbnail'}</strong>
                  <span>PNG, JPG, or WebP &middot; auto-optimized</span>
                </span>
              </label>

              ${
                hasThumb
                  ? `<div class="admin-card-actions" style="min-height:auto">
                      <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-proj-action="remove-thumb" ${busy ? 'disabled' : ''}>
                        Remove Thumbnail
                      </button>
                    </div>`
                  : ''
              }
            </div>

            <!-- Project File Upload / External File Link -->
            <div class="admin-media-box">
              <h3>Project File Attachment</h3>
              <span class="admin-form-hint">Upload a downloadable file (PDF, ZIP, JSON, MD, TXT up to 250 KB) or paste an external HTTPS download URL.</span>

              ${
                hasUploadedFile
                  ? `
                    <div class="admin-file-pill">
                      <div class="admin-file-pill-meta">
                        <strong>${escapeHtml(draft.projectFileName || 'Attached file')}</strong>
                        <span>Uploaded file &middot; ${formatBytes(draft.projectFileSize)}</span>
                      </div>
                      <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-proj-action="remove-file" ${busy ? 'disabled' : ''}>
                        Delete File
                      </button>
                    </div>
                  `
                  : ''
              }

              <label class="admin-dropzone ${busy ? 'is-busy' : ''}" data-proj-dropzone="file" for="proj-attach-file">
                <input id="proj-attach-file" type="file" accept=".pdf,.zip,.json,.txt,.md,application/pdf,application/zip,application/json,text/plain,text/markdown" data-proj-upload="file" ${busy ? 'disabled' : ''} />
                <span class="admin-dropzone-icon" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" x2="12" y1="18" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>
                </span>
                <span class="admin-dropzone-copy">
                  <strong>${state.projectUploadBusy === 'file' ? 'Reading file…' : hasUploadedFile ? 'Replace project file' : 'Upload project file'}</strong>
                  <span>PDF, ZIP, JSON, MD, or TXT (&le; 250 KB)</span>
                </span>
              </label>

              ${
                !hasUploadedFile
                  ? `
                    <div class="admin-form-field">
                      <label class="admin-field-label" for="proj-file-url">Or External File / Release Link</label>
                      <input id="proj-file-url" class="admin-text-input" data-project-field="projectFileExternalUrl" type="url" maxlength="500" value="${escapeHtml(hasExternalFile ? draft.projectFileUrl : '')}" placeholder="https://github.com/.../releases/download/..." />
                    </div>
                  `
                  : ''
              }

              <div class="admin-form-field">
                <label class="admin-field-label" for="proj-file-name">Download Button Label</label>
                <input id="proj-file-name" class="admin-text-input" data-project-field="projectFileName" type="text" maxlength="160" value="${escapeHtml(draft.projectFileName)}" placeholder="e.g. Case-Study.pdf or ROM-Build.zip" />
              </div>

              ${
                hasExternalFile
                  ? `<div class="admin-card-actions" style="min-height:auto">
                      <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-proj-action="remove-file" ${busy ? 'disabled' : ''}>
                        Remove File Link
                      </button>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>

        <div class="admin-form-field is-full admin-editor-footer">
          <button type="button" class="admin-btn admin-btn-ghost" data-proj-action="cancel-edit" ${busy ? 'disabled' : ''}>
            Cancel
          </button>
          <button type="submit" class="admin-btn admin-btn-primary" ${busy ? 'disabled' : ''}>
            ${state.projectBusy ? 'Saving Project…' : draft.mode === 'create' ? 'Create Project' : 'Save Changes'}
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderProjectsWorkspace(): string {
  if (state.projectDraft) {
    return renderProjectEditor(state.projectDraft);
  }

  const busy = state.projectBusy;
  const rowsMarkup =
    state.projects.length === 0
      ? `
        <div class="admin-empty-projects">
          <p>No featured projects are currently visible on your portfolio.</p>
          <div class="admin-card-actions" style="justify-content:center">
            <button type="button" class="admin-btn admin-btn-primary" data-proj-action="new" ${busy ? 'disabled' : ''}>
              + Add New Project
            </button>
            <button type="button" class="admin-btn admin-btn-ghost" data-proj-action="restore-defaults" ${busy ? 'disabled' : ''}>
              Restore Default Projects
            </button>
          </div>
        </div>
      `
      : `
        <div class="admin-projects-list">
          ${state.projects
            .map((proj, index) => {
              const isConfirming = state.confirmDeleteProjectId === proj.id;
              const hasThumb = Boolean(proj.thumbnailUrl && isValidThumbnailUrl(proj.thumbnailUrl));
              return `
                <article class="admin-project-row" data-project-row="${escapeHtml(proj.id)}">
                  <div class="admin-project-thumb">
                    ${
                      hasThumb
                        ? `<img src="${escapeHtml(proj.thumbnailUrl)}" alt="${escapeHtml(proj.title)} thumbnail" />`
                        : `<span class="admin-project-thumb-placeholder">${escapeHtml(proj.id === 'jaks-case-study' ? 'Case Study' : 'No Thumbnail')}</span>`
                    }
                  </div>
                  <div class="admin-project-info">
                    <div class="admin-project-title-row">
                      <h3 class="admin-project-title">${escapeHtml(proj.title)}</h3>
                      <span class="admin-state-tag">${proj.isBuiltIn ? 'Built-in' : 'Custom'}</span>
                    </div>
                    <p class="admin-project-cat">${escapeHtml(proj.category)}</p>
                    <p class="admin-project-summary">${escapeHtml(proj.summary)}</p>
                    <div class="admin-project-tags">
                      ${proj.stack
                        .slice(0, 6)
                        .map((tag) => `<span class="admin-project-tag">${escapeHtml(tag)}</span>`)
                        .join('')}
                      ${
                        proj.projectFileUrl
                          ? `<span class="admin-project-tag is-file">File: ${escapeHtml(proj.projectFileName || 'Attached')}</span>`
                          : ''
                      }
                    </div>
                  </div>
                  <div class="admin-project-actions">
                    <button
                      type="button"
                      class="admin-icon-btn"
                      title="Move up"
                      aria-label="Move ${escapeHtml(proj.title)} up"
                      data-proj-action="move-up"
                      data-proj-id="${escapeHtml(proj.id)}"
                      ${busy || index === 0 ? 'disabled' : ''}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>
                    </button>
                    <button
                      type="button"
                      class="admin-icon-btn"
                      title="Move down"
                      aria-label="Move ${escapeHtml(proj.title)} down"
                      data-proj-action="move-down"
                      data-proj-id="${escapeHtml(proj.id)}"
                      ${busy || index === state.projects.length - 1 ? 'disabled' : ''}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                    <button
                      type="button"
                      class="admin-btn admin-btn-ghost admin-btn-sm"
                      data-proj-action="edit"
                      data-proj-id="${escapeHtml(proj.id)}"
                      ${busy ? 'disabled' : ''}
                    >
                      Edit
                    </button>
                    ${
                      isConfirming
                        ? `
                          <button type="button" class="admin-btn admin-btn-danger admin-btn-sm" data-proj-action="delete" data-proj-id="${escapeHtml(proj.id)}" ${busy ? 'disabled' : ''}>
                            Confirm Delete
                          </button>
                          <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-proj-action="cancel-delete" ${busy ? 'disabled' : ''}>
                            Cancel
                          </button>
                        `
                        : `
                          <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" data-proj-action="delete" data-proj-id="${escapeHtml(proj.id)}" ${busy ? 'disabled' : ''}>
                            Delete
                          </button>
                        `
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;

  return `
    <div class="admin-projects-bar">
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="admin-btn admin-btn-primary" data-proj-action="new" ${busy ? 'disabled' : ''}>
          + Add New Project
        </button>
        ${
          state.hasCustomProjectState
            ? state.confirmRestoreDefaults
              ? `
                <button type="button" class="admin-btn admin-btn-danger" data-proj-action="restore-defaults" ${busy ? 'disabled' : ''}>
                  Confirm Restore Default Projects
                </button>
                <button type="button" class="admin-btn admin-btn-ghost" data-proj-action="cancel-restore" ${busy ? 'disabled' : ''}>
                  Cancel
                </button>
              `
              : `
                <button type="button" class="admin-btn admin-btn-ghost" data-proj-action="restore-defaults" ${busy ? 'disabled' : ''}>
                  Restore Default Projects
                </button>
              `
            : ''
        }
      </div>
      <span class="admin-meta-line">${state.projects.length} of ${PROJECT_CONSTRAINTS.maxProjects} slots used</span>
    </div>

    ${
      state.projectNotice
        ? `<p class="admin-notice ${state.projectNotice.kind === 'err' ? 'is-error' : 'is-ok'}" style="margin-bottom:18px" role="status">${escapeHtml(state.projectNotice.text)}</p>`
        : ''
    }

    ${state.projectsLoading ? '<p class="admin-loading-line">Loading featured projects…</p>' : rowsMarkup}
  `;
}

function render(): void {
  const root = document.getElementById('admin-root');
  if (!root) return;

  const existingPreviewScene = document.getElementById('admin-crowd-preview-scene');
  if (existingPreviewScene && window.__PORTFOLIO_CROWD_API__) {
    window.__PORTFOLIO_CROWD_API__.destroyScene(existingPreviewScene);
  }

  const userBar = document.getElementById('admin-user-bar');
  if (userBar) {
    if (state.authStatus === 'authorized') {
      const label =
        state.authMethod === 'google' && state.user?.email
          ? state.user.email
          : 'Admin (Password)';
      userBar.innerHTML = `
        <span class="admin-user-email">${escapeHtml(label)}</span>
        <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" id="admin-signout-btn" ${state.authBusy ? 'disabled' : ''}>Sign out</button>
      `;
      document
        .getElementById('admin-signout-btn')
        ?.addEventListener('click', () => void handleSignOut());
    } else if (state.user) {
      userBar.innerHTML = `
        <span class="admin-user-email">${escapeHtml(state.user.email || '')}</span>
        <button type="button" class="admin-btn admin-btn-ghost admin-btn-sm" id="admin-signout-btn" ${state.authBusy ? 'disabled' : ''}>Sign out</button>
      `;
      document
        .getElementById('admin-signout-btn')
        ?.addEventListener('click', () => void handleSignOut());
    } else {
      userBar.innerHTML = '';
    }
  }

  if (state.authStatus === 'loading') {
    root.innerHTML = `
      <div class="admin-gate">
        <p class="admin-gate-kicker">AUTHENTICATION</p>
        <h1>Verifying session…</h1>
        <p class="admin-gate-copy">Checking admin credentials before loading settings.</p>
      </div>
    `;
    return;
  }

  if (state.authStatus === 'signed-out') {
    root.innerHTML = `
      <div class="admin-gate">
        <div class="admin-lock-mark" aria-hidden="true">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        </div>
        <p class="admin-gate-kicker">PROTECTED ROUTE</p>
        <h1>Admin Login</h1>
        <p class="admin-gate-copy">Sign in with an authorized Google account or use the admin password to manage visual identity and featured projects.</p>
        ${
          state.authError
            ? `<p class="admin-notice is-error" role="alert">${escapeHtml(state.authError)}</p>`
            : ''
        }
        <button type="button" class="admin-btn admin-btn-primary admin-google-btn" id="admin-signin-btn" ${state.authBusy ? 'disabled' : ''}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.86-3c-.98.66-2.23 1.06-3.42 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          </svg>
          <span>${state.authBusy ? 'Signing in…' : 'Sign in with Google'}</span>
        </button>

        <div class="admin-divider"><span>or</span></div>
        ${renderPasswordForm('signin')}
      </div>
    `;
    document
      .getElementById('admin-signin-btn')
      ?.addEventListener('click', () => void handleSignIn());
    bindPasswordForm('signin');
    return;
  }

  if (state.authStatus === 'unauthorized') {
    root.innerHTML = `
      <div class="admin-gate">
        <p class="admin-gate-kicker">ACCESS DENIED</p>
        <h1>Admin Access Restricted</h1>
        <p class="admin-gate-copy">
          Signed in as <strong>${escapeHtml(state.user?.email || 'unknown')}</strong>. This Google account is not authorized to access the admin panel.
        </p>
        ${
          state.authError
            ? `<p class="admin-notice is-error" role="alert">${escapeHtml(state.authError)}</p>`
            : ''
        }
        <div class="admin-gate-actions">
          <button type="button" class="admin-btn admin-btn-primary" id="admin-switch-btn" ${state.authBusy ? 'disabled' : ''}>
            ${state.authBusy ? 'Switching…' : 'Switch Google Account'}
          </button>
          <button type="button" class="admin-btn admin-btn-ghost" id="admin-denied-signout-btn" ${state.authBusy ? 'disabled' : ''}>
            Sign out
          </button>
        </div>

        <div class="admin-divider"><span>or unlock with password</span></div>
        ${renderPasswordForm('denied')}
      </div>
    `;
    document
      .getElementById('admin-switch-btn')
      ?.addEventListener('click', () => void handleSignIn());
    document
      .getElementById('admin-denied-signout-btn')
      ?.addEventListener('click', () => void handleSignOut());
    bindPasswordForm('denied');
    return;
  }

  const isIdentity = state.activeTab === 'identity';

  root.innerHTML = `
    <div class="admin-intro">
      <div>
        <p class="admin-gate-kicker">${isIdentity ? 'SITE ASSETS' : 'PORTFOLIO MANAGER'}</p>
        <h1>${isIdentity ? 'Visual Identity' : 'Featured Projects'}</h1>
      </div>
      <p class="admin-intro-copy">
        ${
          isIdentity
            ? 'Changes save persistently and propagate across all portfolio pages immediately on save.'
            : 'Add, edit, reorder, or remove project folders, upload custom thumbnails, and attach downloadable project files.'
        }
      </p>
    </div>

    <div class="admin-tabs" role="tablist" aria-label="Admin sections">
      <button
        type="button"
        role="tab"
        aria-selected="${isIdentity}"
        class="admin-tab ${isIdentity ? 'is-active' : ''}"
        data-admin-tab="identity"
      >
        Visual Identity
      </button>
      <button
        type="button"
        role="tab"
        aria-selected="${!isIdentity}"
        class="admin-tab ${!isIdentity ? 'is-active' : ''}"
        data-admin-tab="projects"
      >
        Projects
        <span class="admin-tab-count">${state.projects.length}</span>
      </button>
    </div>

    ${
      isIdentity
        ? state.assetsLoading
          ? '<p class="admin-loading-line">Loading saved assets…</p>'
          : `<div class="admin-grid">
              ${renderLandingScrollImagesCard()}
              ${renderAssetCard('profilePicture')}
              ${renderAssetCard('favicon')}
              ${renderAssetCard('footerStanding')}
              ${renderCrowdPositionCard()}
            </div>`
        : renderProjectsWorkspace()
    }
  `;

  bindWorkspaceEvents(root);
}

function bindWorkspaceEvents(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('button[data-admin-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const nextTab = tabBtn.dataset.adminTab as 'identity' | 'projects';
      if (nextTab && nextTab !== state.activeTab) {
        state.activeTab = nextTab;
        state.projectNotice = null;
        render();
      }
    });
  });

  // Site asset inputs
  root.querySelectorAll<HTMLInputElement>('input[data-file-input]').forEach((input) => {
    input.addEventListener('change', () => {
      const assetId = input.dataset.fileInput as SiteAssetId;
      const file = input.files?.[0] || null;
      void handleFileSelected(assetId, file);
    });
  });

  root.querySelectorAll<HTMLElement>('[data-dropzone]').forEach((zone) => {
    const assetId = zone.dataset.dropzone as SiteAssetId;
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', () => {
      zone.classList.remove('is-dragover');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      const file = e.dataTransfer?.files?.[0] || null;
      void handleFileSelected(assetId, file);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      const assetId = btn.dataset.asset as SiteAssetId;
      if (action === 'save') {
        void handleSaveAsset(assetId);
      } else if (action === 'discard') {
        state.staged[assetId] = null;
        state.notice[assetId] = null;
        render();
      } else if (action === 'reset') {
        void handleResetAsset(assetId);
      } else if (action === 'cancel-reset') {
        state.confirmReset[assetId] = false;
        render();
      }
    });
  });

  // Landing Page 3-Image Scroll live scrub preview & bulk save
  const landingScrub = root.querySelector<HTMLInputElement>('#admin-landing-scroll-scrub');
  const syncLandingPreviewInPlace = (nextPct: number) => {
    state.landingPreviewProgress = Math.max(0, Math.min(100, Math.round(nextPct)));
    const blends = computeLandingPreviewBlends(state.landingPreviewProgress);
    const layer2 = root.querySelector<HTMLImageElement>('#admin-landing-layer-2');
    const layer3 = root.querySelector<HTMLImageElement>('#admin-landing-layer-3');
    const readout = root.querySelector<HTMLElement>('#admin-landing-scrub-readout');
    if (layer2) layer2.style.opacity = blends.midOpacity.toFixed(4);
    if (layer3) layer3.style.opacity = blends.endOpacity.toFixed(4);
    if (readout) {
      readout.textContent = `${state.landingPreviewProgress}% · ${blends.phaseLabel}`;
    }
    root.querySelectorAll<HTMLElement>('[data-preview-dot]').forEach((dot) => {
      const idx = Number(dot.dataset.previewDot);
      dot.classList.toggle('is-active', idx === blends.activeIdx);
    });
  };

  landingScrub?.addEventListener('input', () => {
    syncLandingPreviewInPlace(Number(landingScrub.value));
  });

  root.querySelectorAll<HTMLButtonElement>('button[data-landing-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetPct = Number(btn.dataset.landingJump || 0);
      if (landingScrub) landingScrub.value = String(targetPct);
      syncLandingPreviewInPlace(targetPct);
    });
  });

  root
    .querySelector<HTMLButtonElement>('#admin-save-all-landing-btn')
    ?.addEventListener('click', () => {
      void handleSaveAllStagedLandingImages();
    });

  // Footer Crowd Position live preview & interactive controls
  const previewScene = root.querySelector<HTMLElement>('#admin-crowd-preview-scene');
  if (previewScene) {
    const mountPreview = () => {
      if (!previewScene.isConnected) return;
      if (window.__PORTFOLIO_CROWD_API__) {
        window.__PORTFOLIO_CROWD_API__.mountScene(previewScene, {
          manual: true,
          settings: getViewportSettings(state.crowdDraft, state.crowdViewport),
        });
      }
    };
    if (window.__PORTFOLIO_CROWD_API__) {
      mountPreview();
    } else {
      window.addEventListener('load', mountPreview, { once: true });
    }
  }

  const syncCrowdControlsUiInPlace = () => {
    const vp = state.crowdViewport;
    const active = getViewportSettings(state.crowdDraft, vp);
    const dirty = !crowdPositionsEqual(state.crowdDraft, state.crowdSaved);

    if (previewScene && window.__PORTFOLIO_CROWD_API__) {
      window.__PORTFOLIO_CROWD_API__.updateScene(previewScene, active);
    }

    const statusTag = root.querySelector<HTMLElement>('#crowd-status-tag');
    if (statusTag) {
      statusTag.textContent = dirty
        ? 'Preview — unsaved'
        : state.crowdHasCustom
          ? `Custom · ${state.crowdUpdatedLabel}`
          : 'Default layout';
      statusTag.classList.toggle('is-pending', dirty);
    }

    const saveBtn = root.querySelector<HTMLButtonElement>('#crowd-save-btn');
    const discardBtn = root.querySelector<HTMLButtonElement>('#crowd-discard-btn');
    const resetVpBtn = root.querySelector<HTMLButtonElement>('#crowd-reset-vp-btn');
    if (saveBtn) saveBtn.disabled = state.crowdBusy || !dirty;
    if (discardBtn) discardBtn.disabled = state.crowdBusy || !dirty;
    if (resetVpBtn) {
      const vpIsDefault =
        active.backY === 0 &&
        active.frontY === 0 &&
        active.scale === 100 &&
        active.portraitY === 0;
      resetVpBtn.disabled = state.crowdBusy || vpIsDefault;
    }

    const desktopSum = root.querySelector<HTMLElement>('#crowd-summary-desktop');
    const mobileSum = root.querySelector<HTMLElement>('#crowd-summary-mobile');
    if (desktopSum) desktopSum.textContent = formatViewportSummary(state.crowdDraft, 'desktop');
    if (mobileSum) mobileSum.textContent = formatViewportSummary(state.crowdDraft, 'mobile');
  };

  root.querySelectorAll<HTMLButtonElement>('button[data-crowd-viewport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextVp = btn.dataset.crowdViewport as 'desktop' | 'mobile';
      if (nextVp && nextVp !== state.crowdViewport) {
        state.crowdViewport = nextVp;
        state.crowdConfirmReset = false;
        render();
      }
    });
  });

  type CrowdFieldKey =
    | 'desktopBackY'
    | 'desktopFrontY'
    | 'desktopScale'
    | 'desktopPortraitY'
    | 'mobileBackY'
    | 'mobileFrontY'
    | 'mobileScale'
    | 'mobilePortraitY';

  root.querySelectorAll<HTMLInputElement>('input[data-crowd-field]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const field = slider.dataset.crowdField as CrowdFieldKey;
      const val = Math.round(Number(slider.value));
      if (!Number.isFinite(val)) return;
      state.crowdDraft[field] = val;
      state.crowdNotice = null;
      const readout = root.querySelector<HTMLElement>(`[data-crowd-readout="${field}"]`);
      if (readout) {
        const isScale = field === 'desktopScale' || field === 'mobileScale';
        readout.textContent = isScale ? `${val}%` : formatOffsetVal(val);
      }
      syncCrowdControlsUiInPlace();
    });
  });

  root.querySelectorAll<HTMLButtonElement>('button[data-crowd-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.crowdAction;
      if (action === 'save') {
        void handleSaveCrowdPosition();
      } else if (action === 'discard') {
        state.crowdDraft = { ...state.crowdSaved };
        state.crowdNotice = null;
        state.crowdConfirmReset = false;
        render();
      } else if (action === 'reset-viewport') {
        if (state.crowdViewport === 'mobile') {
          state.crowdDraft.mobileBackY = DEFAULT_CROWD_POSITION.mobileBackY;
          state.crowdDraft.mobileFrontY = DEFAULT_CROWD_POSITION.mobileFrontY;
          state.crowdDraft.mobileScale = DEFAULT_CROWD_POSITION.mobileScale;
          state.crowdDraft.mobilePortraitY = DEFAULT_CROWD_POSITION.mobilePortraitY;
        } else {
          state.crowdDraft.desktopBackY = DEFAULT_CROWD_POSITION.desktopBackY;
          state.crowdDraft.desktopFrontY = DEFAULT_CROWD_POSITION.desktopFrontY;
          state.crowdDraft.desktopScale = DEFAULT_CROWD_POSITION.desktopScale;
          state.crowdDraft.desktopPortraitY = DEFAULT_CROWD_POSITION.desktopPortraitY;
        }
        state.crowdNotice = null;
        state.crowdConfirmReset = false;
        render();
      } else if (action === 'reset-all') {
        void handleResetCrowdPosition();
      } else if (action === 'cancel-reset') {
        state.crowdConfirmReset = false;
        render();
      }
    });
  });

  // Project manager events
  root.querySelectorAll<HTMLButtonElement>('button[data-proj-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.projAction;
      const projId = btn.dataset.projId || '';
      if (action === 'new') {
        openNewProjectEditor();
      } else if (action === 'edit') {
        openEditProjectEditor(projId);
      } else if (action === 'cancel-edit') {
        state.projectDraft = null;
        state.projectNotice = null;
        render();
      } else if (action === 'delete') {
        void handleDeleteProject(projId);
      } else if (action === 'cancel-delete') {
        state.confirmDeleteProjectId = null;
        render();
      } else if (action === 'move-up') {
        void handleMoveProject(projId, -1);
      } else if (action === 'move-down') {
        void handleMoveProject(projId, 1);
      } else if (action === 'restore-defaults') {
        void handleRestoreDefaultProjects();
      } else if (action === 'cancel-restore') {
        state.confirmRestoreDefaults = false;
        render();
      } else if (action === 'remove-thumb' && state.projectDraft) {
        syncDraftFromFormInputs(root);
        state.projectDraft.thumbnailUrl = '';
        state.projectDraft.thumbnailFileName = '';
        render();
      } else if (action === 'remove-file' && state.projectDraft) {
        syncDraftFromFormInputs(root);
        state.projectDraft.projectFileUrl = '';
        state.projectDraft.projectFileName = '';
        state.projectDraft.projectFileSize = 0;
        render();
      }
    });
  });

  // Project editor file inputs & dropzones
  root.querySelectorAll<HTMLInputElement>('input[data-proj-upload]').forEach((input) => {
    input.addEventListener('change', () => {
      const kind = input.dataset.projUpload;
      const file = input.files?.[0] || null;
      if (kind === 'thumb') void handleProjectThumbnailSelected(file);
      else if (kind === 'file') void handleProjectFileSelected(file);
    });
  });

  root.querySelectorAll<HTMLElement>('[data-proj-dropzone]').forEach((zone) => {
    const kind = zone.dataset.projDropzone;
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', () => {
      zone.classList.remove('is-dragover');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      const file = e.dataTransfer?.files?.[0] || null;
      if (kind === 'thumb') void handleProjectThumbnailSelected(file);
      else if (kind === 'file') void handleProjectFileSelected(file);
    });
  });

  const editorForm = root.querySelector<HTMLFormElement>('#admin-project-editor-form');
  editorForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    void handleSaveProject(root);
  });
}

function initThemeToggle(): void {
  const btn = document.getElementById('admin-theme-toggle');
  if (!btn) return;

  const syncLabel = () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  };
  syncLabel();

  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('portfolio-theme', next);
    } catch {
      // Ignore storage error
    }
    syncLabel();
  });
}

async function restorePasswordSession(): Promise<void> {
  try {
    const res = await fetch('/api/admin/session', {
      credentials: 'same-origin',
      headers: getPasswordAuthHeaders(),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        token?: string;
      };
      if (data.authenticated) {
        state.passwordAuthed = true;
        if (typeof data.token === 'string') {
          state.passwordToken = data.token;
        }
        return;
      }
    }
    state.passwordAuthed = false;
    state.passwordToken = null;
  } catch {
    state.passwordAuthed = false;
  }
}

function bootAdmin(): void {
  initThemeToggle();
  void testConnection().catch(() => {});
  render();

  const pwCheckPromise = restorePasswordSession()
    .then(async () => {
      const wasAuthorized = state.authStatus === 'authorized';
      recomputeAuthState();
      render();
      if (!wasAuthorized && state.authStatus === 'authorized') {
        await loadAllAdminData().catch(() => {});
      }
    })
    .catch(() => {});

  // Safety timeout: never trap the admin panel on "Verifying session..." if Firebase Auth stalls
  const authReadyFallback = window.setTimeout(() => {
    if (!state.firebaseReady) {
      state.firebaseReady = true;
      recomputeAuthState();
      render();
    }
  }, 2500);

  try {
    const adminAuth = getAdminAuth();
    onAuthStateChanged(
      adminAuth,
      async (user) => {
        window.clearTimeout(authReadyFallback);
        state.user = user;
        state.firebaseReady = true;
        state.authError = null;
        await pwCheckPromise;

        const wasAuthorized = state.authStatus === 'authorized';
        recomputeAuthState();
        render();

        if (!wasAuthorized && state.authStatus === 'authorized') {
          await loadAllAdminData().catch(() => {});
        }
      },
      async () => {
        window.clearTimeout(authReadyFallback);
        state.firebaseReady = true;
        await pwCheckPromise;
        recomputeAuthState();
        render();
      }
    );
  } catch {
    window.clearTimeout(authReadyFallback);
    state.firebaseReady = true;
    void pwCheckPromise.then(() => {
      recomputeAuthState();
      render();
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootAdmin, { once: true });
} else {
  bootAdmin();
}
