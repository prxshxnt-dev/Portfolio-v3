import {
  ASSET_CONSTRAINTS,
  auth,
  db,
  deleteDoc,
  doc,
  FILE_NAME_MAX_LENGTH,
  getDoc,
  GoogleAuthProvider,
  handleFirestoreError,
  isAuthorizedAdmin,
  isValidAssetDataUrl,
  onAuthStateChanged,
  OperationType,
  OWNER_ADMIN_EMAIL,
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

const DEFAULT_PROFILE_SRC = '/bg.jpg';

const DEFAULT_FAVICON_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="#141414"/>' +
      '<text x="32" y="43" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-size="30" font-weight="700" fill="#f7f4f0">P.</text>' +
      '</svg>'
  );

const CACHE_KEYS: Record<SiteAssetId, string> = {
  profilePicture: 'portfolio-asset-profilePicture',
  favicon: 'portfolio-asset-favicon',
};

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

interface AdminState {
  authStatus: 'loading' | 'signed-out' | 'unauthorized' | 'authorized';
  user: User | null;
  authError: string | null;
  authBusy: boolean;
  assetsLoading: boolean;
  saved: Record<SiteAssetId, SavedAssetState | null>;
  staged: Record<SiteAssetId, StagedImage | null>;
  busy: Record<SiteAssetId, boolean>;
  confirmReset: Record<SiteAssetId, boolean>;
  notice: Record<SiteAssetId, { kind: 'ok' | 'err'; text: string } | null>;
}

const state: AdminState = {
  authStatus: 'loading',
  user: null,
  authError: null,
  authBusy: false,
  assetsLoading: false,
  saved: { profilePicture: null, favicon: null },
  staged: { profilePicture: null, favicon: null },
  busy: { profilePicture: false, favicon: false },
  confirmReset: { profilePicture: false, favicon: false },
  notice: { profilePicture: null, favicon: null },
};

function sanitizeFileName(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/[\r\n\t]+/g, ' ');
  if (!cleaned) return fallback;
  return cleaned.slice(0, FILE_NAME_MAX_LENGTH);
}

function formatBytes(len: number): string {
  if (len < 1024) return `${len} B`;
  return `${(len / 1024).toFixed(1)} KB`;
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
  value: { dataUrl: string; mimeType: string; fileName?: string } | null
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
    } else {
      bridge.applyProfilePicture(value ? value.dataUrl : null);
    }
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read selected file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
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

  // Rasterize all uploaded favicons (including SVG) into crisp square PNG icons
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
    // Fallback for multi-frame .ico files that a browser may not draw to canvas
    if (isIco) {
      const normalized = rawUrl.replace(
        /^data:[^;]*;base64,/,
        'data:image/x-icon;base64,'
      );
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

async function loadSavedAssets(): Promise<void> {
  state.assetsLoading = true;
  render();
  const slots: SiteAssetId[] = ['profilePicture', 'favicon'];

  await Promise.all(
    slots.map(async (assetId) => {
      const path = `siteAssets/${assetId}`;
      try {
        const snap = await getDoc(doc(db, 'siteAssets', assetId));
        if (snap.exists()) {
          const data = snap.data();
          const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : '';
          const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'image/png';
          if (isValidAssetDataUrl(assetId, dataUrl)) {
            state.saved[assetId] = {
              dataUrl,
              mimeType,
              fileName:
                typeof data.fileName === 'string' ? data.fileName : `${assetId}.png`,
              byteSize: typeof data.byteSize === 'number' ? data.byteSize : dataUrl.length,
              updatedAtLabel: formatTimestamp(data.updatedAt as Timestamp | null),
            };
            syncCacheAndLiveDom(assetId, {
              dataUrl,
              mimeType,
              fileName: state.saved[assetId]?.fileName,
            });
            return;
          }
        }
        state.saved[assetId] = null;
        syncCacheAndLiveDom(assetId, null);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          state.notice[assetId] = {
            kind: 'err',
            text: 'Could not load current asset from database.',
          };
        }
      }
    })
  );

  state.assetsLoading = false;
  render();
}

async function handleSignIn(): Promise<void> {
  if (state.authBusy) return;
  state.authBusy = true;
  state.authError = null;
  render();
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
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

async function handleSignOut(): Promise<void> {
  state.authBusy = true;
  render();
  try {
    await signOut(auth);
    state.staged = { profilePicture: null, favicon: null };
    state.confirmReset = { profilePicture: false, favicon: false };
    state.notice = { profilePicture: null, favicon: null };
  } finally {
    state.authBusy = false;
    render();
  }
}

async function handleFileSelected(assetId: SiteAssetId, file: File | null): Promise<void> {
  if (!file) return;
  state.notice[assetId] = null;
  state.confirmReset[assetId] = false;
  state.busy[assetId] = true;
  render();

  try {
    const processed =
      assetId === 'profilePicture'
        ? await processProfileImage(file)
        : await processFaviconImage(file);
    state.staged[assetId] = processed;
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
  const user = state.user;
  if (!staged || !user || state.busy[assetId]) return;

  const payload = {
    assetType: assetId,
    dataUrl: staged.dataUrl,
    mimeType: staged.mimeType,
    fileName: staged.fileName,
    byteSize: staged.byteSize,
    updatedBy: user.uid,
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
    await setDoc(doc(db, 'siteAssets', assetId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });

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
    });
    state.notice[assetId] = {
      kind: 'ok',
      text:
        assetId === 'profilePicture'
          ? 'Profile picture saved and updated across the portfolio.'
          : 'Site favicon saved and updated across all pages.',
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      state.notice[assetId] = {
        kind: 'err',
        text: 'Permission denied or network error while saving. Please verify admin access.',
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

  const path = `siteAssets/${assetId}`;
  try {
    await deleteDoc(doc(db, 'siteAssets', assetId));
    state.saved[assetId] = null;
    state.staged[assetId] = null;
    syncCacheAndLiveDom(assetId, null);
    state.notice[assetId] = {
      kind: 'ok',
      text:
        assetId === 'profilePicture'
          ? 'Profile picture restored to default.'
          : 'Site favicon restored to default.',
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.DELETE, path);
    } catch {
      state.notice[assetId] = {
        kind: 'err',
        text: 'Could not reset this asset. Please try again.',
      };
    }
  } finally {
    state.busy[assetId] = false;
    render();
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAssetCard(assetId: SiteAssetId): string {
  const isProfile = assetId === 'profilePicture';
  const title = isProfile ? 'Profile Picture' : 'Site Favicon';
  const subtitle = isProfile
    ? 'Updates the portrait across the hero and biography sections.'
    : 'Updates the browser tab icon globally across all pages.';
  const accept = isProfile
    ? 'image/png,image/jpeg,image/webp'
    : 'image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico';
  const formatHint = isProfile ? 'PNG, JPG, or WebP' : 'PNG, ICO, SVG, JPG, or WebP';

  const saved = state.saved[assetId];
  const staged = state.staged[assetId];
  const busy = state.busy[assetId];
  const confirmingReset = state.confirmReset[assetId];
  const notice = state.notice[assetId];

  const liveSrc = saved
    ? saved.dataUrl
    : isProfile
      ? DEFAULT_PROFILE_SRC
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
        : 'Currently using the default P. monogram icon.';

  return `
    <section class="admin-card" data-asset-card="${assetId}" aria-labelledby="heading-${assetId}">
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

function render(): void {
  const root = document.getElementById('admin-root');
  if (!root) return;

  const userBar = document.getElementById('admin-user-bar');
  if (userBar) {
    if (state.user) {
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
        <p class="admin-gate-copy">Sign in with Google using the authorized owner account (<strong>${escapeHtml(OWNER_ADMIN_EMAIL)}</strong>) to manage your profile picture and site favicon.</p>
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
      </div>
    `;
    document
      .getElementById('admin-signin-btn')
      ?.addEventListener('click', () => void handleSignIn());
    return;
  }

  if (state.authStatus === 'unauthorized') {
    root.innerHTML = `
      <div class="admin-gate">
        <p class="admin-gate-kicker">ACCESS DENIED</p>
        <h1>Admin Access Restricted</h1>
        <p class="admin-gate-copy">
          Signed in as <strong>${escapeHtml(state.user?.email || 'unknown')}</strong>. Only <strong>${escapeHtml(OWNER_ADMIN_EMAIL)}</strong> is authorized to access this admin panel.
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
          <a href="/" class="admin-btn admin-btn-ghost">Back to portfolio</a>
        </div>
      </div>
    `;
    document
      .getElementById('admin-switch-btn')
      ?.addEventListener('click', () => void handleSignIn());
    document
      .getElementById('admin-denied-signout-btn')
      ?.addEventListener('click', () => void handleSignOut());
    return;
  }

  root.innerHTML = `
    <div class="admin-intro">
      <div>
        <p class="admin-gate-kicker">SITE ASSETS</p>
        <h1>Visual Identity</h1>
      </div>
      <p class="admin-intro-copy">Changes persist in Firestore and propagate across all portfolio pages immediately on save.</p>
    </div>
    ${
      state.assetsLoading
        ? '<p class="admin-loading-line">Loading saved assets…</p>'
        : `<div class="admin-grid">
            ${renderAssetCard('profilePicture')}
            ${renderAssetCard('favicon')}
          </div>`
    }
  `;

  bindWorkspaceEvents(root);
}

function bindWorkspaceEvents(root: HTMLElement): void {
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

function bootAdmin(): void {
  initThemeToggle();
  void testConnection();
  render();

  onAuthStateChanged(auth, async (user) => {
    state.user = user;
    state.authError = null;
    if (!user) {
      state.authStatus = 'signed-out';
      render();
      return;
    }

    if (!isAuthorizedAdmin(user)) {
      state.authStatus = 'unauthorized';
      render();
      return;
    }

    state.authStatus = 'authorized';
    render();
    await loadSavedAssets();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootAdmin, { once: true });
} else {
  bootAdmin();
}
