import {
  db,
  doc,
  getDoc,
  handleFirestoreError,
  isValidAssetDataUrl,
  OperationType,
  testConnection,
  type SiteAssetId,
} from './firebase';

export const CACHE_KEYS: Record<SiteAssetId, string> = {
  profilePicture: 'portfolio-asset-profilePicture',
  favicon: 'portfolio-asset-favicon',
};

export const DEFAULT_PROFILE_SRC = 'bg.jpg';

const DEFAULT_FAVICON_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="#141414"/>' +
      '<text x="32" y="43" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-size="30" font-weight="700" fill="#f7f4f0">P.</text>' +
      '</svg>'
  );

interface CachedAsset {
  dataUrl: string;
  mimeType: string;
  fileName?: string;
  updatedAtMs?: number;
}

const PROFILE_IMG_SELECTOR =
  '.hero-portrait-link img, .bio-portrait img, .portrait-face-front img, .portrait-face-back img';

function readCache(assetId: SiteAssetId): CachedAsset | null {
  try {
    const raw = localStorage.getItem(CACHE_KEYS[assetId]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAsset;
    if (!parsed || typeof parsed.dataUrl !== 'string') return null;
    if (!isValidAssetDataUrl(assetId, parsed.dataUrl)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCache(assetId: SiteAssetId, value: CachedAsset | null): void {
  try {
    if (!value) {
      localStorage.removeItem(CACHE_KEYS[assetId]);
    } else {
      localStorage.setItem(CACHE_KEYS[assetId], JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function applyProfilePicture(dataUrl: string | null): void {
  const safeSrc =
    dataUrl && isValidAssetDataUrl('profilePicture', dataUrl)
      ? dataUrl
      : DEFAULT_PROFILE_SRC;

  const images = document.querySelectorAll<HTMLImageElement>(PROFILE_IMG_SELECTOR);
  images.forEach((img) => {
    if (img.getAttribute('src') !== safeSrc) {
      img.removeAttribute('srcset');
      img.src = safeSrc;
    }
  });
}

export function applyFavicon(dataUrl: string | null, mimeType = 'image/png'): void {
  const head = document.head;
  if (!head) return;

  const hasCustom = Boolean(dataUrl && isValidAssetDataUrl('favicon', dataUrl));
  const href = hasCustom ? (dataUrl as string) : DEFAULT_FAVICON_SVG;
  const type = hasCustom ? mimeType : 'image/svg+xml';

  // Remove stale static wget-encoded or previous dynamic icon tags
  head
    .querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
    .forEach((el) => el.remove());

  const iconLink = document.createElement('link');
  iconLink.rel = 'icon';
  iconLink.type = type;
  iconLink.href = href;
  iconLink.dataset.siteFavicon = 'true';
  head.appendChild(iconLink);

  const shortcutLink = document.createElement('link');
  shortcutLink.rel = 'shortcut icon';
  shortcutLink.type = type;
  shortcutLink.href = href;
  shortcutLink.dataset.siteFavicon = 'true';
  head.appendChild(shortcutLink);

  const appleLink = document.createElement('link');
  appleLink.rel = 'apple-touch-icon';
  appleLink.href = href;
  appleLink.dataset.siteFavicon = 'true';
  head.appendChild(appleLink);
}

async function fetchAndApplyAsset(assetId: SiteAssetId): Promise<void> {
  const path = `siteAssets/${assetId}`;
  try {
    const snap = await getDoc(doc(db, 'siteAssets', assetId));
    if (snap.exists()) {
      const data = snap.data();
      const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : '';
      const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'image/png';
      if (isValidAssetDataUrl(assetId, dataUrl)) {
        writeCache(assetId, {
          dataUrl,
          mimeType,
          fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
        });
        if (assetId === 'profilePicture') {
          applyProfilePicture(dataUrl);
        } else {
          applyFavicon(dataUrl, mimeType);
        }
        return;
      }
    }
    // Document absent (default state or reset by admin)
    writeCache(assetId, null);
    if (assetId === 'profilePicture') {
      applyProfilePicture(null);
    } else {
      applyFavicon(null);
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      // Non-fatal on public portfolio pages; cached or default assets remain active.
    }
  }
}

export async function syncFromFirestore(): Promise<void> {
  await Promise.all([
    fetchAndApplyAsset('profilePicture'),
    fetchAndApplyAsset('favicon'),
  ]);
}

function hydrateFromCache(): void {
  const cachedProfile = readCache('profilePicture');
  if (cachedProfile) {
    applyProfilePicture(cachedProfile.dataUrl);
  }

  const cachedFavicon = readCache('favicon');
  if (cachedFavicon) {
    applyFavicon(cachedFavicon.dataUrl, cachedFavicon.mimeType);
  } else {
    applyFavicon(null);
  }
}

function bootSiteAssets(): void {
  hydrateFromCache();
  void testConnection();
  void syncFromFirestore();

  window.addEventListener('storage', (event) => {
    if (event.key === CACHE_KEYS.profilePicture) {
      const next = readCache('profilePicture');
      applyProfilePicture(next ? next.dataUrl : null);
    } else if (event.key === CACHE_KEYS.favicon) {
      const next = readCache('favicon');
      applyFavicon(next ? next.dataUrl : null, next?.mimeType);
    }
  });
}

declare global {
  interface Window {
    __PORTFOLIO_ASSETS__?: {
      applyProfilePicture: (dataUrl: string | null) => void;
      applyFavicon: (dataUrl: string | null, mimeType?: string) => void;
      syncFromFirestore: () => Promise<void>;
      writeCache: (assetId: SiteAssetId, value: CachedAsset | null) => void;
    };
  }
}

window.__PORTFOLIO_ASSETS__ = {
  applyProfilePicture,
  applyFavicon,
  syncFromFirestore,
  writeCache,
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootSiteAssets, { once: true });
} else {
  bootSiteAssets();
}
