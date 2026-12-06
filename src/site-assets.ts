import {
  db,
  doc,
  getDoc,
  handleFirestoreError,
  isValidAssetDataUrl,
  OperationType,
  testConnection,
  type SiteAssetId,
} from './firebase-core';
import {
  BUILT_IN_PROJECT_IDS,
  isValidOptionalHttpUrl,
  isValidProjectFileUrl,
  isValidProjectId,
  isValidThumbnailUrl,
  normalizeRawProject,
  resolveMergedProjects,
  type PortfolioProject,
  type ProjectsIndexState,
  type RawProjectRecord,
} from './projects-data';
import {
  CROWD_POSITION_CACHE_KEY,
  applyCrowdPositionToDom,
  isDefaultCrowdPosition,
  normalizeCrowdPosition,
  readCrowdPositionCache,
  writeCrowdPositionCache,
  type CrowdPositionConfig,
} from './crowd-position';

export const CACHE_KEYS: Record<SiteAssetId, string> = {
  profilePicture: 'portfolio-asset-profilePicture',
  favicon: 'portfolio-asset-favicon',
  footerStanding: 'portfolio-asset-footerStanding',
  landingImage1: 'portfolio-asset-landingImage1',
  landingImage2: 'portfolio-asset-landingImage2',
  landingImage3: 'portfolio-asset-landingImage3',
};

export type LandingImageSlotId = 'landingImage1' | 'landingImage2' | 'landingImage3';
export const LANDING_IMAGE_SLOTS: readonly LandingImageSlotId[] = [
  'landingImage1',
  'landingImage2',
  'landingImage3',
];

export const PROJECTS_CACHE_KEY = 'portfolio-projects-v1';

export const DEFAULT_PROFILE_SRC = '/bg.jpg';
export const DEFAULT_FOOTER_STANDING_SRC = '/footer/bengaluru/prashant-standing.webp';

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

const FOOTER_STANDING_IMG_SELECTOR = 'img.footer-crowd-portrait:not([data-admin-preview="true"])';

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

let currentProfileSrc = DEFAULT_PROFILE_SRC;
const currentLandingSlots: Record<LandingImageSlotId, string | null> = {
  landingImage1: null,
  landingImage2: null,
  landingImage3: null,
};

function setImgSrcSafe(img: HTMLImageElement | null, src: string): void {
  if (!img) return;
  if (img.getAttribute('src') !== src) {
    img.removeAttribute('srcset');
    img.src = src;
  }
}

function ensureScrollIndicator(container: HTMLElement, activeDotIndex: number): void {
  let ind = container.querySelector<HTMLElement>(':scope > .landing-scroll-indicator');
  if (!ind) {
    ind = document.createElement('span');
    ind.className = 'landing-scroll-indicator';
    ind.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'landing-scroll-dot';
      ind.appendChild(dot);
    }
    container.appendChild(ind);
  }
  const dots = ind.querySelectorAll('.landing-scroll-dot');
  dots.forEach((dot, idx) => {
    dot.classList.toggle('is-active', idx === activeDotIndex);
  });
}

function removeScrollIndicator(container: HTMLElement | null): void {
  container?.querySelector(':scope > .landing-scroll-indicator')?.remove();
}

function ensureOverlayLayer(
  face: HTMLElement,
  className: string,
  frameNum: string,
  src: string
): void {
  let layer = face.querySelector<HTMLImageElement>(`img.${className}`);
  if (!layer) {
    layer = document.createElement('img');
    layer.className = `landing-scroll-layer ${className}`;
    layer.alt = '';
    layer.decoding = 'async';
    layer.dataset.scrollFrame = frameNum;
    face.appendChild(layer);
  }
  setImgSrcSafe(layer, src);
}

export function syncLandingPortraitStage(): void {
  const hasCustomLanding = Boolean(
    currentLandingSlots.landingImage1 ||
      currentLandingSlots.landingImage2 ||
      currentLandingSlots.landingImage3
  );

  const img1 = currentLandingSlots.landingImage1 || currentProfileSrc;
  const img2 =
    currentLandingSlots.landingImage2 || currentLandingSlots.landingImage1 || currentProfileSrc;
  const img3 =
    currentLandingSlots.landingImage3 ||
    currentLandingSlots.landingImage2 ||
    currentLandingSlots.landingImage1 ||
    currentProfileSrc;

  const aboutSection = document.querySelector<HTMLElement>('#about.about-section');
  if (aboutSection) {
    aboutSection.dataset.landingScrollActive = hasCustomLanding ? 'true' : 'false';
  }

  const heroLink = document.querySelector<HTMLElement>('.hero-portrait-link');
  const heroImg = heroLink?.querySelector<HTMLImageElement>('img:not(.landing-scroll-layer)') || null;
  setImgSrcSafe(heroImg, img1);

  const bioImg = document.querySelector<HTMLImageElement>(
    '.bio-portrait img:not(.landing-scroll-layer)'
  );
  setImgSrcSafe(bioImg, img3);

  const frontFace = document.querySelector<HTMLElement>('.portrait-face-front');
  const backFace = document.querySelector<HTMLElement>('.portrait-face-back');

  if (frontFace) {
    const frontPrimary = frontFace.querySelector<HTMLImageElement>('img:not(.landing-scroll-layer)');
    setImgSrcSafe(frontPrimary, img1);
    if (hasCustomLanding) {
      ensureOverlayLayer(frontFace, 'landing-scroll-layer-mid', '2', img2);
      ensureScrollIndicator(frontFace, 0);
    } else {
      frontFace.querySelectorAll('img.landing-scroll-layer').forEach((el) => el.remove());
      removeScrollIndicator(frontFace);
    }
  }

  if (backFace) {
    const backPrimary = backFace.querySelector<HTMLImageElement>('img:not(.landing-scroll-layer)');
    setImgSrcSafe(backPrimary, hasCustomLanding ? img2 : currentProfileSrc);
    if (hasCustomLanding) {
      ensureOverlayLayer(backFace, 'landing-scroll-layer-end', '3', img3);
      ensureScrollIndicator(backFace, 2);
    } else {
      backFace.querySelectorAll('img.landing-scroll-layer').forEach((el) => el.remove());
      removeScrollIndicator(backFace);
    }
  }

  if (heroLink) {
    if (hasCustomLanding) {
      ensureScrollIndicator(heroLink, 0);
    } else {
      removeScrollIndicator(heroLink);
    }
  }

  // Fallback for any other pages matching PROFILE_IMG_SELECTOR without #about stage
  if (!aboutSection) {
    const images = document.querySelectorAll<HTMLImageElement>(PROFILE_IMG_SELECTOR);
    images.forEach((img) => setImgSrcSafe(img, currentProfileSrc));
  }

  window.__PORTFOLIO_LANDING_IMAGES__ = {
    active: hasCustomLanding,
    images: [img1, img2, img3],
  };
  window.dispatchEvent(new Event('portfolio:landing-images-changed'));
}

export function applyProfilePicture(dataUrl: string | null): void {
  currentProfileSrc =
    dataUrl && isValidAssetDataUrl('profilePicture', dataUrl) ? dataUrl : DEFAULT_PROFILE_SRC;
  syncLandingPortraitStage();
}

export function applyLandingScrollImage(
  assetId: LandingImageSlotId,
  dataUrl: string | null
): void {
  currentLandingSlots[assetId] =
    dataUrl && isValidAssetDataUrl(assetId, dataUrl) ? dataUrl : null;
  syncLandingPortraitStage();
}

export function applyFooterStandingImage(dataUrl: string | null): void {
  const safeSrc =
    dataUrl && isValidAssetDataUrl('footerStanding', dataUrl)
      ? dataUrl
      : DEFAULT_FOOTER_STANDING_SRC;

  const images = document.querySelectorAll<HTMLImageElement>(FOOTER_STANDING_IMG_SELECTOR);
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

interface ServerAssetSlot {
  dataUrl?: string;
  mimeType?: string;
  fileName?: string;
  updatedAtMs?: number;
  resetAtMs?: number;
}

interface ServerAssetsResponse {
  profilePicture?: ServerAssetSlot | null;
  favicon?: ServerAssetSlot | null;
  footerStanding?: ServerAssetSlot | null;
  landingImage1?: ServerAssetSlot | null;
  landingImage2?: ServerAssetSlot | null;
  landingImage3?: ServerAssetSlot | null;
}

async function fetchServerAssets(): Promise<ServerAssetsResponse> {
  try {
    const res = await fetch('/api/site-assets', { cache: 'no-store' });
    if (!res.ok) return {};
    return (await res.json()) as ServerAssetsResponse;
  } catch {
    return {};
  }
}

async function fetchFirestoreSlot(assetId: SiteAssetId): Promise<ServerAssetSlot | null> {
  const path = `siteAssets/${assetId}`;
  try {
    const snap = await getDoc(doc(db, 'siteAssets', assetId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : '';
    const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'image/png';
    if (!isValidAssetDataUrl(assetId, dataUrl)) return null;
    const ts = data.updatedAt as { toMillis?: () => number } | null | undefined;
    const updatedAtMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1;
    return {
      dataUrl,
      mimeType,
      fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
      updatedAtMs,
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      // Non-fatal on public portfolio pages
    }
    return null;
  }
}

function resolveAssetSlot(
  assetId: SiteAssetId,
  firestoreSlot: ServerAssetSlot | null,
  serverSlot: ServerAssetSlot | null | undefined
): CachedAsset | null {
  const fsTime = firestoreSlot?.updatedAtMs || 0;
  const srvReset = serverSlot?.resetAtMs || 0;
  const srvTime = serverSlot?.updatedAtMs || 0;

  if (srvReset > 0 && srvReset >= fsTime && srvReset >= srvTime) {
    return null;
  }

  const validServer =
    serverSlot &&
    typeof serverSlot.dataUrl === 'string' &&
    isValidAssetDataUrl(assetId, serverSlot.dataUrl)
      ? {
          dataUrl: serverSlot.dataUrl,
          mimeType: serverSlot.mimeType || 'image/png',
          fileName: serverSlot.fileName,
          updatedAtMs: srvTime,
        }
      : null;

  const validFs =
    firestoreSlot &&
    typeof firestoreSlot.dataUrl === 'string' &&
    isValidAssetDataUrl(assetId, firestoreSlot.dataUrl)
      ? {
          dataUrl: firestoreSlot.dataUrl,
          mimeType: firestoreSlot.mimeType || 'image/png',
          fileName: firestoreSlot.fileName,
          updatedAtMs: fsTime,
        }
      : null;

  if (validServer && validFs) {
    return (validServer.updatedAtMs || 0) >= (validFs.updatedAtMs || 0)
      ? validServer
      : validFs;
  }
  return validServer || validFs || null;
}

/* ============================================================================
   Dynamic Featured Projects Sync & Safe DOM Rendering
   ============================================================================ */

interface ServerProjectsResponse {
  index?: ProjectsIndexState | null;
  projects?: Record<string, RawProjectRecord | null>;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function makeSvg(
  width: number,
  height: number,
  paths: Array<{ tag: 'path' | 'circle'; attrs: Record<string, string> }>
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const item of paths) {
    const node = document.createElementNS(SVG_NS, item.tag);
    Object.entries(item.attrs).forEach(([k, v]) => node.setAttribute(k, v));
    svg.appendChild(node);
  }
  return svg;
}

function makeArrowUpRight(size: number): SVGSVGElement {
  return makeSvg(size, size, [
    { tag: 'path', attrs: { d: 'M7 7h10v10' } },
    { tag: 'path', attrs: { d: 'M7 17 17 7' } },
  ]);
}

function makeFileIcon(size: number): SVGSVGElement {
  return makeSvg(size, size, [
    {
      tag: 'path',
      attrs: {
        d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
      },
    },
    { tag: 'path', attrs: { d: 'M14 2v5a1 1 0 0 0 1 1h5' } },
    { tag: 'path', attrs: { d: 'M10 9H8' } },
    { tag: 'path', attrs: { d: 'M16 13H8' } },
    { tag: 'path', attrs: { d: 'M16 17H8' } },
  ]);
}

function makeDownloadIcon(size: number): SVGSVGElement {
  return makeSvg(size, size, [
    { tag: 'path', attrs: { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' } },
    { tag: 'path', attrs: { d: 'M7 10l5 5 5-5' } },
    { tag: 'path', attrs: { d: 'M12 15V3' } },
  ]);
}

function makeGitBranchIcon(size: number): SVGSVGElement {
  return makeSvg(size, size, [
    { tag: 'path', attrs: { d: 'M15 6a9 9 0 0 0-9 9V3' } },
    { tag: 'circle', attrs: { cx: '18', cy: '6', r: '3' } },
    { tag: 'circle', attrs: { cx: '6', cy: '18', r: '3' } },
  ]);
}

function makePlayIcon(size: number): SVGSVGElement {
  return makeSvg(size, size, [
    {
      tag: 'path',
      attrs: {
        d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z',
      },
    },
  ]);
}

function makeChevronDownIcon(size: number): SVGSVGElement {
  return makeSvg(size, size, [{ tag: 'path', attrs: { d: 'm6 9 6 6 6-6' } }]);
}

function makeWaveText(label: string): HTMLSpanElement {
  const outer = document.createElement('span');
  outer.className = 'wave-text';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = label;
  const wordsWrap = document.createElement('span');
  wordsWrap.className = 'wave-words';
  wordsWrap.setAttribute('aria-hidden', 'true');

  const parts = label.split(/\s+/).filter(Boolean);
  parts.forEach((word, idx) => {
    if (idx > 0) wordsWrap.appendChild(document.createTextNode(' '));
    const win = document.createElement('span');
    win.className = 'wave-window';
    const glyph = document.createElement('span');
    glyph.className = 'wave-glyph';
    glyph.setAttribute('data-char', word);
    glyph.textContent = word;
    win.appendChild(glyph);
    wordsWrap.appendChild(win);
  });

  outer.appendChild(sr);
  outer.appendChild(wordsWrap);
  return outer;
}

function buildFallbackSvgDataUrl(title: string, category: string): string {
  const safeTitle = title.replace(/[<>&"']/g, '').slice(0, 28) || 'Project';
  const safeCat = category.replace(/[<>&"']/g, '').slice(0, 44) || 'Featured Work';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" width="1200" height="720">` +
    `<rect width="1200" height="720" fill="#16171a"/>` +
    `<rect x="44" y="44" width="1112" height="632" rx="18" fill="#202227" stroke="rgba(245,244,240,0.14)" stroke-width="2"/>` +
    `<circle cx="84" cy="84" r="6" fill="#a8a7a1" opacity="0.5"/>` +
    `<circle cx="106" cy="84" r="6" fill="#a8a7a1" opacity="0.5"/>` +
    `<circle cx="128" cy="84" r="6" fill="#a8a7a1" opacity="0.5"/>` +
    `<line x1="44" y1="118" x2="1156" y2="118" stroke="rgba(245,244,240,0.14)" stroke-width="1.5"/>` +
    `<text x="86" y="294" font-family="Space Grotesk, system-ui, sans-serif" font-size="74" font-weight="700" fill="#f5f4f0">${safeTitle}</text>` +
    `<text x="86" y="352" font-family="Space Grotesk, system-ui, sans-serif" font-size="24" fill="#a8a7a1">${safeCat}</text>` +
    `</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

function getSafeThumbnailSrc(project: PortfolioProject): string {
  if (project.thumbnailUrl && isValidThumbnailUrl(project.thumbnailUrl)) {
    return project.thumbnailUrl;
  }
  return buildFallbackSvgDataUrl(project.title, project.category);
}

function buildProjectLinksContainer(project: PortfolioProject): HTMLDivElement {
  const linksDiv = document.createElement('div');
  linksDiv.className = 'project-links';

  if (project.liveUrl && isValidOptionalHttpUrl(project.liveUrl)) {
    const a = document.createElement('a');
    a.className = 'text-link wave-target';
    a.href = project.liveUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.appendChild(makeWaveText('Live app'));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeArrowUpRight(16));
    linksDiv.appendChild(a);
  }

  if (project.sourceUrl && isValidOptionalHttpUrl(project.sourceUrl)) {
    const a = document.createElement('a');
    a.className = 'text-link wave-target';
    a.href = project.sourceUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.appendChild(makeGitBranchIcon(15));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeWaveText('Source'));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeArrowUpRight(15));
    linksDiv.appendChild(a);
  }

  if (project.demoUrl && isValidOptionalHttpUrl(project.demoUrl)) {
    const a = document.createElement('a');
    a.className = 'text-link wave-target';
    a.href = project.demoUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.appendChild(makePlayIcon(15));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeWaveText('Watch demo'));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeArrowUpRight(15));
    linksDiv.appendChild(a);
  }

  if (project.projectFileUrl && isValidProjectFileUrl(project.projectFileUrl)) {
    const a = document.createElement('a');
    a.className = 'text-link wave-target';
    a.href = project.projectFileUrl;
    const isExternal =
      project.projectFileUrl.startsWith('http://') ||
      project.projectFileUrl.startsWith('https://');
    if (isExternal) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    } else {
      a.setAttribute('download', project.projectFileName || `${project.id}-file`);
    }
    a.appendChild(makeDownloadIcon(15));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeWaveText(project.projectFileName || 'Project file'));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(makeArrowUpRight(15));
    linksDiv.appendChild(a);
  }

  return linksDiv;
}

function buildFolderButton(project: PortfolioProject): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'project-folder';
  btn.dataset.folderId = project.id;
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'project-details-panel');

  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = project.title;
  btn.appendChild(sr);

  const scene = document.createElement('span');
  scene.className = 'folder-scene';
  scene.setAttribute('aria-hidden', 'true');

  const back = document.createElement('span');
  back.className = 'folder-back';
  scene.appendChild(back);

  const paperBack = document.createElement('span');
  paperBack.className = 'folder-paper folder-paper-back';
  paperBack.appendChild(makeFileIcon(18));
  const pbLabel = document.createElement('span');
  pbLabel.textContent = 'Project overview';
  paperBack.appendChild(pbLabel);
  const pbLines = document.createElement('span');
  pbLines.className = 'folder-paper-lines';
  paperBack.appendChild(pbLines);
  scene.appendChild(paperBack);

  const paperPreview = document.createElement('span');
  paperPreview.className = 'folder-paper folder-paper-preview';
  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  img.width = 600;
  img.height = 360;
  img.decoding = 'async';
  img.src = getSafeThumbnailSrc(project);
  paperPreview.appendChild(img);
  const previewCaption = document.createElement('span');
  previewCaption.textContent = project.title;
  paperPreview.appendChild(previewCaption);
  scene.appendChild(paperPreview);

  const paperFront = document.createElement('span');
  paperFront.className = 'folder-paper folder-paper-front';
  paperFront.appendChild(makeFileIcon(18));
  const pfLabel = document.createElement('span');
  pfLabel.textContent = project.projectFileUrl ? 'Details & files' : 'Details & source';
  paperFront.appendChild(pfLabel);
  const pfLines = document.createElement('span');
  pfLines.className = 'folder-paper-lines';
  paperFront.appendChild(pfLines);
  scene.appendChild(paperFront);

  const front = document.createElement('span');
  front.className = 'folder-front';
  const frontTitle = document.createElement('span');
  frontTitle.className = 'folder-front-title';
  frontTitle.textContent = project.title;
  front.appendChild(frontTitle);
  const openIcon = document.createElement('span');
  openIcon.className = 'folder-open-icon';
  openIcon.appendChild(makeArrowUpRight(20));
  front.appendChild(openIcon);
  scene.appendChild(front);

  btn.appendChild(scene);

  const caption = document.createElement('span');
  caption.className = 'folder-caption';
  const catSpan = document.createElement('span');
  catSpan.textContent = project.category;
  caption.appendChild(catSpan);
  const actionSpan = document.createElement('span');
  actionSpan.className = 'folder-caption-action';
  actionSpan.appendChild(document.createTextNode('View project '));
  actionSpan.appendChild(makeArrowUpRight(15));
  caption.appendChild(actionSpan);
  btn.appendChild(caption);

  return btn;
}

function buildStudyArticle(project: PortfolioProject): HTMLElement {
  const article = document.createElement('article');
  article.hidden = true;
  article.className = 'project-study study-custom';
  article.dataset.studyId = project.id;
  article.setAttribute('aria-labelledby', `${project.id}-title`);

  const primaryHref =
    (project.liveUrl && isValidOptionalHttpUrl(project.liveUrl) ? project.liveUrl : '') ||
    (project.sourceUrl && isValidOptionalHttpUrl(project.sourceUrl) ? project.sourceUrl : '') ||
    (project.demoUrl && isValidOptionalHttpUrl(project.demoUrl) ? project.demoUrl : '');

  const figure = document.createElement('figure');
  figure.className = 'project-image';
  const img = document.createElement('img');
  img.alt = `${project.title} preview`;
  img.loading = 'lazy';
  img.width = 1440;
  img.height = 900;
  img.decoding = 'async';
  img.src = getSafeThumbnailSrc(project);
  figure.appendChild(img);

  if (primaryHref) {
    const imgLink = document.createElement('a');
    imgLink.className = 'project-image-link';
    imgLink.href = primaryHref;
    imgLink.target = '_blank';
    imgLink.rel = 'noopener noreferrer';
    imgLink.setAttribute('aria-label', `Open ${project.title}`);
    const actionIcon = document.createElement('span');
    actionIcon.className = 'image-action';
    actionIcon.setAttribute('aria-hidden', 'true');
    actionIcon.appendChild(makeArrowUpRight(24));
    figure.appendChild(actionIcon);
    imgLink.appendChild(figure);
    article.appendChild(imgLink);
  } else {
    article.appendChild(figure);
  }

  const content = document.createElement('div');
  content.className = 'study-content';

  const h3 = document.createElement('h3');
  h3.id = `${project.id}-title`;
  h3.textContent = project.title;
  content.appendChild(h3);

  const cat = document.createElement('p');
  cat.className = 'project-category';
  cat.textContent = project.category;
  content.appendChild(cat);

  const detailsEl = document.createElement('details');
  detailsEl.open = true;
  detailsEl.className = 'project-details';

  const summaryEl = document.createElement('summary');
  summaryEl.className = 'wave-target';
  summaryEl.appendChild(makeWaveText('Project details'));
  summaryEl.appendChild(document.createTextNode(' '));
  summaryEl.appendChild(makeChevronDownIcon(17));
  detailsEl.appendChild(summaryEl);

  const desc = document.createElement('p');
  desc.className = 'study-description';
  desc.textContent = project.summary;
  detailsEl.appendChild(desc);

  if (project.stack.length > 0) {
    const stackDiv = document.createElement('div');
    stackDiv.className = 'stack-list';
    project.stack.forEach((tag) => {
      const sp = document.createElement('span');
      sp.textContent = tag;
      stackDiv.appendChild(sp);
    });
    detailsEl.appendChild(stackDiv);
  }

  if (project.outcome) {
    const outP = document.createElement('p');
    outP.className = 'study-outcome';
    outP.textContent = project.outcome;
    detailsEl.appendChild(outP);
  }

  const linksDiv = buildProjectLinksContainer(project);
  if (linksDiv.childNodes.length > 0) {
    detailsEl.appendChild(linksDiv);
  }

  const paragraphs = project.details
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length > 0) {
    const detailBody = document.createElement('div');
    detailBody.className = 'detail-body';
    paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      detailBody.appendChild(p);
    });
    detailsEl.appendChild(detailBody);
  }

  content.appendChild(detailsEl);
  article.appendChild(content);
  return article;
}

function patchExistingFolder(btn: HTMLButtonElement, project: PortfolioProject): void {
  const sr = btn.querySelector('.sr-only');
  if (sr) sr.textContent = project.title;

  const frontTitle = btn.querySelector('.folder-front-title');
  if (frontTitle) frontTitle.textContent = project.title;

  const captionFirst = btn.querySelector('.folder-caption > span:first-child');
  if (captionFirst) captionFirst.textContent = project.category;

  const previewPaper = btn.querySelector<HTMLElement>('.folder-paper-preview');
  if (previewPaper) {
    const existingImg = previewPaper.querySelector<HTMLImageElement>('img');
    const customThumb =
      project.thumbnailUrl && isValidThumbnailUrl(project.thumbnailUrl)
        ? project.thumbnailUrl
        : '';

    if (customThumb) {
      if (existingImg) {
        existingImg.src = customThumb;
      } else {
        // Case study folder upgraded with a custom thumbnail
        const caseCard = previewPaper.querySelector('.folder-case-preview');
        if (caseCard) caseCard.remove();
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.width = 600;
        img.height = 360;
        img.decoding = 'async';
        img.src = customThumb;
        previewPaper.insertBefore(img, previewPaper.firstChild);
      }
    }
    const labelSpan = previewPaper.querySelector(':scope > span:last-child');
    if (labelSpan && !labelSpan.classList.contains('folder-case-preview')) {
      labelSpan.textContent = project.title;
    }
  }
}

function patchExistingStudy(article: HTMLElement, project: PortfolioProject): void {
  article.dataset.studyId = project.id;
  const h3 = article.querySelector('h3');
  if (h3) h3.textContent = project.title;

  const cat = article.querySelector('.project-category');
  if (cat) cat.textContent = project.category;

  // Update study hero image if thumbnail provided
  if (project.thumbnailUrl && isValidThumbnailUrl(project.thumbnailUrl)) {
    const studyImg = article.querySelector<HTMLImageElement>('.project-image img');
    if (studyImg) {
      studyImg.removeAttribute('srcset');
      studyImg.src = project.thumbnailUrl;
      studyImg.alt = `${project.title} preview`;
    } else if (project.id === 'jaks-case-study') {
      let customFig = article.querySelector<HTMLElement>('.case-study-custom-thumb');
      if (!customFig) {
        customFig = document.createElement('figure');
        customFig.className = 'project-image case-study-custom-thumb';
        customFig.style.marginBottom = '24px';
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.decoding = 'async';
        customFig.appendChild(img);
        const overview = article.querySelector('.case-study-overview');
        if (overview) overview.insertBefore(customFig, overview.firstChild);
      }
      const img = customFig.querySelector('img');
      if (img) {
        img.src = project.thumbnailUrl;
        img.alt = `${project.title} preview`;
      }
    }
  }

  const primaryHref =
    (project.liveUrl && isValidOptionalHttpUrl(project.liveUrl) ? project.liveUrl : '') ||
    (project.sourceUrl && isValidOptionalHttpUrl(project.sourceUrl) ? project.sourceUrl : '') ||
    (project.demoUrl && isValidOptionalHttpUrl(project.demoUrl) ? project.demoUrl : '');
  const imgLink = article.querySelector<HTMLAnchorElement>('.project-image-link');
  if (imgLink && primaryHref) {
    imgLink.href = primaryHref;
  }

  const summaryEl = article.querySelector('.study-description, .case-study-summary');
  if (summaryEl) summaryEl.textContent = project.summary;

  const stackList = article.querySelector('.stack-list');
  if (stackList) {
    stackList.textContent = '';
    project.stack.forEach((tag) => {
      const sp = document.createElement('span');
      sp.textContent = tag;
      stackList.appendChild(sp);
    });
  }

  let outcomeEl = article.querySelector<HTMLParagraphElement>('.study-outcome');
  if (project.outcome) {
    if (!outcomeEl && stackList && stackList.parentElement) {
      outcomeEl = document.createElement('p');
      outcomeEl.className = 'study-outcome';
      stackList.insertAdjacentElement('afterend', outcomeEl);
    }
    if (outcomeEl) outcomeEl.textContent = project.outcome;
  } else if (outcomeEl) {
    outcomeEl.remove();
  }

  // Update links (Live, Source, Demo, Project File download)
  const existingLinks = article.querySelector('.project-links');
  const rebuiltLinks = buildProjectLinksContainer(project);
  if (existingLinks) {
    if (rebuiltLinks.childNodes.length > 0) {
      existingLinks.replaceWith(rebuiltLinks);
    } else {
      existingLinks.remove();
    }
  } else if (rebuiltLinks.childNodes.length > 0) {
    const anchorTarget =
      article.querySelector('.case-study-privacy') ||
      article.querySelector('.study-outcome') ||
      article.querySelector('.stack-list') ||
      article.querySelector('.study-content');
    if (anchorTarget && anchorTarget.parentElement) {
      anchorTarget.insertAdjacentElement('afterend', rebuiltLinks);
    }
  }

  // Update detail body paragraphs (preserve SmartOps architecture exhibit!)
  const detailBody = article.querySelector('.detail-body');
  if (detailBody) {
    const paragraphs = project.details
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    detailBody.textContent = '';
    paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      detailBody.appendChild(p);
    });
  }
}

export function applyProjectsToDom(projects: PortfolioProject[]): void {
  const section = document.getElementById('projects');
  if (!section) return;
  const grid = section.querySelector<HTMLElement>('.project-folder-grid');
  const studiesHost = section.querySelector<HTMLElement>('.project-studies');
  if (!grid || !studiesHost) return;

  // Ensure built-in articles have data-study-id tagged
  const legacySelectors: Record<string, string> = {
    'jaks-case-study': '.jaks-case-study',
    smartops: '.smartops-act',
    resumelens: '.study-resumelens',
    cris: '.study-cris',
  };
  Object.entries(legacySelectors).forEach(([id, sel]) => {
    const el = studiesHost.querySelector<HTMLElement>(sel);
    if (el && !el.dataset.studyId) el.dataset.studyId = id;
  });

  const existingFolders = new Map<string, HTMLButtonElement>();
  grid.querySelectorAll<HTMLButtonElement>('.project-folder').forEach((btn) => {
    const id = btn.dataset.folderId;
    if (id) existingFolders.set(id, btn);
  });

  const existingStudies = new Map<string, HTMLElement>();
  studiesHost.querySelectorAll<HTMLElement>('.project-study').forEach((art) => {
    const id = art.dataset.studyId;
    if (id) existingStudies.set(id, art);
  });

  const activeSet = new Set(projects.map((p) => p.id));

  // Remove folders/studies that are no longer active (deleted)
  existingFolders.forEach((btn, id) => {
    if (!activeSet.has(id)) {
      btn.remove();
      existingFolders.delete(id);
    }
  });
  existingStudies.forEach((art, id) => {
    if (!activeSet.has(id)) {
      art.remove();
      existingStudies.delete(id);
    }
  });

  // Update or create and enforce exact order
  for (const project of projects) {
    let folderBtn = existingFolders.get(project.id);
    if (folderBtn) {
      if ((project.updatedAtMs || 0) > 0) {
        patchExistingFolder(folderBtn, project);
      }
    } else {
      folderBtn = buildFolderButton(project);
      existingFolders.set(project.id, folderBtn);
    }
    grid.appendChild(folderBtn);

    let studyArt = existingStudies.get(project.id);
    if (studyArt) {
      if ((project.updatedAtMs || 0) > 0) {
        patchExistingStudy(studyArt, project);
      }
    } else {
      studyArt = buildStudyArticle(project);
      existingStudies.set(project.id, studyArt);
      studiesHost.appendChild(studyArt);
    }
  }

  if (typeof window.__PORTFOLIO_REFRESH_PROJECTS__ === 'function') {
    window.__PORTFOLIO_REFRESH_PROJECTS__();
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

async function fetchFirestoreProjectsIndex(): Promise<ProjectsIndexState | null> {
  try {
    const snap = await getDoc(doc(db, 'portfolioConfig', 'projectsIndex'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const projectIds = Array.isArray(data.projectIds)
      ? data.projectIds.filter((id): id is string => typeof id === 'string' && isValidProjectId(id))
      : [];
    const deletedDefaultIds = Array.isArray(data.deletedDefaultIds)
      ? data.deletedDefaultIds.filter(
          (id): id is string => typeof id === 'string' && isValidProjectId(id)
        )
      : [];
    const ts = data.updatedAt as { toMillis?: () => number } | null | undefined;
    const updatedAtMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1;
    return { projectIds, deletedDefaultIds, updatedAtMs };
  } catch {
    return null;
  }
}

async function fetchFirestoreProject(id: string): Promise<PortfolioProject | null> {
  if (!isValidProjectId(id)) return null;
  try {
    const snap = await getDoc(doc(db, 'projects', id));
    if (!snap.exists()) return null;
    const data = snap.data();
    const ts = data.updatedAt as { toMillis?: () => number } | null | undefined;
    const updatedAtMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1;
    return normalizeRawProject(id, {
      ...(data as RawProjectRecord),
      updatedAtMs,
    });
  } catch {
    return null;
  }
}

export async function syncProjects(): Promise<void> {
  if (!document.getElementById('projects')) return;

  const [srvData, fsIndex] = await Promise.all([
    fetchServerProjects(),
    fetchFirestoreProjectsIndex(),
  ]);

  const srvIndex = srvData.index || null;
  const srvProjects = srvData.projects || {};

  // Gather candidate IDs to fetch from Firestore
  const candidateIds = new Set<string>(BUILT_IN_PROJECT_IDS);
  fsIndex?.projectIds.forEach((id) => candidateIds.add(id));
  srvIndex?.projectIds.forEach((id) => candidateIds.add(id));

  const fsProjects: Record<string, PortfolioProject | null> = {};
  await Promise.all(
    Array.from(candidateIds).map(async (id) => {
      fsProjects[id] = await fetchFirestoreProject(id);
    })
  );

  const merged = resolveMergedProjects({
    fsIndex,
    srvIndex,
    fsProjects,
    srvProjects,
  });

  if (merged.hasCustomState) {
    try {
      localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify(merged.projects));
    } catch {
      // Ignore storage quota restrictions
    }
    applyProjectsToDom(merged.projects);
  } else {
    try {
      localStorage.removeItem(PROJECTS_CACHE_KEY);
    } catch {
      // Ignore
    }
  }
}

interface ServerCrowdPositionResponse {
  crowdPosition?: CrowdPositionConfig | null;
}

async function fetchServerCrowdPosition(): Promise<CrowdPositionConfig | null> {
  try {
    const res = await fetch('/api/crowd-position', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as ServerCrowdPositionResponse;
    if (!data.crowdPosition || typeof data.crowdPosition !== 'object') return null;
    return normalizeCrowdPosition(data.crowdPosition);
  } catch {
    return null;
  }
}

async function fetchFirestoreCrowdPosition(): Promise<CrowdPositionConfig | null> {
  const path = 'portfolioConfig/crowdPosition';
  try {
    const snap = await getDoc(doc(db, 'portfolioConfig', 'crowdPosition'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const ts = data.updatedAt as { toMillis?: () => number } | null | undefined;
    const updatedAtMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 1;
    return normalizeCrowdPosition({
      ...data,
      updatedAtMs,
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      // Non-fatal on public portfolio pages
    }
    return null;
  }
}

function resolveCrowdPosition(
  fsCfg: CrowdPositionConfig | null,
  srvCfg: CrowdPositionConfig | null
): CrowdPositionConfig | null {
  const fsTime = fsCfg?.updatedAtMs || 0;
  const srvReset = srvCfg?.resetAtMs || 0;
  const srvTime = srvCfg?.updatedAtMs || 0;

  if (srvReset > 0 && srvReset >= fsTime && srvReset >= srvTime) {
    return null;
  }

  const validSrv = srvCfg && srvTime > 0 ? srvCfg : null;
  const validFs = fsCfg && fsTime > 0 ? fsCfg : null;

  let chosen: CrowdPositionConfig | null = null;
  if (validSrv && validFs) {
    chosen = srvTime >= fsTime ? validSrv : validFs;
  } else {
    chosen = validSrv || validFs || null;
  }

  if (!chosen || isDefaultCrowdPosition(chosen)) return null;
  return chosen;
}

export async function syncCrowdPosition(): Promise<void> {
  const [srvCfg, fsCfg] = await Promise.all([
    fetchServerCrowdPosition(),
    fetchFirestoreCrowdPosition(),
  ]);
  const resolved = resolveCrowdPosition(fsCfg, srvCfg);
  writeCrowdPositionCache(resolved);
  applyCrowdPositionToDom(resolved);
}

export async function syncFromFirestore(): Promise<void> {
  const [
    serverAssets,
    fsProfile,
    fsFavicon,
    fsFooterStanding,
    fsLanding1,
    fsLanding2,
    fsLanding3,
  ] = await Promise.all([
    fetchServerAssets(),
    fetchFirestoreSlot('profilePicture'),
    fetchFirestoreSlot('favicon'),
    fetchFirestoreSlot('footerStanding'),
    fetchFirestoreSlot('landingImage1'),
    fetchFirestoreSlot('landingImage2'),
    fetchFirestoreSlot('landingImage3'),
  ]);

  const resolvedProfile = resolveAssetSlot(
    'profilePicture',
    fsProfile,
    serverAssets.profilePicture
  );
  writeCache('profilePicture', resolvedProfile);
  currentProfileSrc =
    resolvedProfile && isValidAssetDataUrl('profilePicture', resolvedProfile.dataUrl)
      ? resolvedProfile.dataUrl
      : DEFAULT_PROFILE_SRC;

  const landingPairs: Array<[LandingImageSlotId, ServerAssetSlot | null]> = [
    ['landingImage1', fsLanding1],
    ['landingImage2', fsLanding2],
    ['landingImage3', fsLanding3],
  ];
  for (const [slotId, fsSlot] of landingPairs) {
    const resolved = resolveAssetSlot(slotId, fsSlot, serverAssets[slotId]);
    writeCache(slotId, resolved);
    currentLandingSlots[slotId] = resolved ? resolved.dataUrl : null;
  }
  syncLandingPortraitStage();

  const resolvedFavicon = resolveAssetSlot('favicon', fsFavicon, serverAssets.favicon);
  writeCache('favicon', resolvedFavicon);
  applyFavicon(
    resolvedFavicon ? resolvedFavicon.dataUrl : null,
    resolvedFavicon?.mimeType
  );

  const resolvedFooterStanding = resolveAssetSlot(
    'footerStanding',
    fsFooterStanding,
    serverAssets.footerStanding
  );
  writeCache('footerStanding', resolvedFooterStanding);
  applyFooterStandingImage(resolvedFooterStanding ? resolvedFooterStanding.dataUrl : null);

  await Promise.all([syncCrowdPosition(), syncProjects()]);
}

function hydrateProjectsFromCache(): void {
  if (!document.getElementById('projects')) return;
  try {
    const raw = localStorage.getItem(PROJECTS_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    const valid = parsed
      .map((item) =>
        item && typeof item === 'object' && typeof (item as PortfolioProject).id === 'string'
          ? normalizeRawProject((item as PortfolioProject).id, item as RawProjectRecord)
          : null
      )
      .filter((p): p is PortfolioProject => p !== null);
    if (valid.length > 0 || parsed.length === 0) {
      applyProjectsToDom(valid);
    }
  } catch {
    // Ignore invalid cache
  }
}

function hydrateFromCache(): void {
  const cachedProfile = readCache('profilePicture');
  if (cachedProfile) {
    currentProfileSrc = cachedProfile.dataUrl;
  }

  let hasCachedLanding = false;
  for (const slotId of LANDING_IMAGE_SLOTS) {
    const cached = readCache(slotId);
    if (cached) {
      currentLandingSlots[slotId] = cached.dataUrl;
      hasCachedLanding = true;
    }
  }
  if (cachedProfile || hasCachedLanding) {
    syncLandingPortraitStage();
  }

  const cachedFavicon = readCache('favicon');
  if (cachedFavicon) {
    applyFavicon(cachedFavicon.dataUrl, cachedFavicon.mimeType);
  } else {
    applyFavicon(null);
  }

  const cachedFooterStanding = readCache('footerStanding');
  if (cachedFooterStanding) {
    applyFooterStandingImage(cachedFooterStanding.dataUrl);
  }

  const cachedCrowd = readCrowdPositionCache();
  if (cachedCrowd) {
    applyCrowdPositionToDom(cachedCrowd);
  }

  hydrateProjectsFromCache();
}

function bootSiteAssets(): void {
  try {
    hydrateFromCache();
  } catch {
    // Ignore non-fatal cache hydration issues
  }
  void testConnection().catch(() => {});
  void syncFromFirestore().catch(() => {});

  window.addEventListener('storage', (event) => {
    if (event.key === CACHE_KEYS.profilePicture) {
      const next = readCache('profilePicture');
      applyProfilePicture(next ? next.dataUrl : null);
    } else if (
      event.key === CACHE_KEYS.landingImage1 ||
      event.key === CACHE_KEYS.landingImage2 ||
      event.key === CACHE_KEYS.landingImage3
    ) {
      const slotId = LANDING_IMAGE_SLOTS.find((id) => CACHE_KEYS[id] === event.key);
      if (slotId) {
        const next = readCache(slotId);
        applyLandingScrollImage(slotId, next ? next.dataUrl : null);
      }
    } else if (event.key === CACHE_KEYS.favicon) {
      const next = readCache('favicon');
      applyFavicon(next ? next.dataUrl : null, next?.mimeType);
    } else if (event.key === CACHE_KEYS.footerStanding) {
      const next = readCache('footerStanding');
      applyFooterStandingImage(next ? next.dataUrl : null);
    } else if (event.key === CROWD_POSITION_CACHE_KEY) {
      const next = readCrowdPositionCache();
      applyCrowdPositionToDom(next);
    } else if (event.key === PROJECTS_CACHE_KEY) {
      hydrateProjectsFromCache();
    }
  });
}

declare global {
  interface Window {
    __PORTFOLIO_REFRESH_PROJECTS__?: () => void;
    __PORTFOLIO_LANDING_IMAGES__?: {
      active: boolean;
      images: [string, string, string];
    };
    __PORTFOLIO_ASSETS__?: {
      applyProfilePicture: (dataUrl: string | null) => void;
      applyLandingScrollImage: (assetId: LandingImageSlotId, dataUrl: string | null) => void;
      applyFavicon: (dataUrl: string | null, mimeType?: string) => void;
      applyFooterStandingImage: (dataUrl: string | null) => void;
      applyCrowdPositionToDom: (cfg: CrowdPositionConfig | null) => void;
      syncFromFirestore: () => Promise<void>;
      writeCache: (assetId: SiteAssetId, value: CachedAsset | null) => void;
    };
  }
}

window.__PORTFOLIO_ASSETS__ = {
  applyProfilePicture,
  applyLandingScrollImage,
  applyFavicon,
  applyFooterStandingImage,
  applyCrowdPositionToDom,
  syncFromFirestore,
  writeCache,
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootSiteAssets, { once: true });
} else {
  bootSiteAssets();
}
