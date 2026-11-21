export const CROWD_POSITION_CACHE_KEY = 'portfolio-crowd-position-v1';

export interface CrowdViewportSettings {
  backY: number;
  frontY: number;
  scale: number;
  portraitY: number;
}

export interface CrowdPositionConfig {
  desktopBackY: number;
  desktopFrontY: number;
  desktopScale: number;
  desktopPortraitY: number;
  mobileBackY: number;
  mobileFrontY: number;
  mobileScale: number;
  mobilePortraitY: number;
  updatedAtMs?: number;
  resetAtMs?: number;
}

export const CROWD_POSITION_BOUNDS = {
  backY: { min: -35, max: 35 },
  frontY: { min: -35, max: 35 },
  scale: { min: 55, max: 145 },
  portraitY: { min: -25, max: 25 },
} as const;

export const DEFAULT_CROWD_POSITION: CrowdPositionConfig = {
  desktopBackY: 0,
  desktopFrontY: 0,
  desktopScale: 100,
  desktopPortraitY: 0,
  mobileBackY: 0,
  mobileFrontY: 0,
  mobileScale: 100,
  mobilePortraitY: 0,
};

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeCrowdPosition(raw: unknown): CrowdPositionConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    desktopBackY: clampInt(
      src.desktopBackY,
      CROWD_POSITION_BOUNDS.backY.min,
      CROWD_POSITION_BOUNDS.backY.max,
      DEFAULT_CROWD_POSITION.desktopBackY
    ),
    desktopFrontY: clampInt(
      src.desktopFrontY,
      CROWD_POSITION_BOUNDS.frontY.min,
      CROWD_POSITION_BOUNDS.frontY.max,
      DEFAULT_CROWD_POSITION.desktopFrontY
    ),
    desktopScale: clampInt(
      src.desktopScale,
      CROWD_POSITION_BOUNDS.scale.min,
      CROWD_POSITION_BOUNDS.scale.max,
      DEFAULT_CROWD_POSITION.desktopScale
    ),
    desktopPortraitY: clampInt(
      src.desktopPortraitY,
      CROWD_POSITION_BOUNDS.portraitY.min,
      CROWD_POSITION_BOUNDS.portraitY.max,
      DEFAULT_CROWD_POSITION.desktopPortraitY
    ),
    mobileBackY: clampInt(
      src.mobileBackY,
      CROWD_POSITION_BOUNDS.backY.min,
      CROWD_POSITION_BOUNDS.backY.max,
      DEFAULT_CROWD_POSITION.mobileBackY
    ),
    mobileFrontY: clampInt(
      src.mobileFrontY,
      CROWD_POSITION_BOUNDS.frontY.min,
      CROWD_POSITION_BOUNDS.frontY.max,
      DEFAULT_CROWD_POSITION.mobileFrontY
    ),
    mobileScale: clampInt(
      src.mobileScale,
      CROWD_POSITION_BOUNDS.scale.min,
      CROWD_POSITION_BOUNDS.scale.max,
      DEFAULT_CROWD_POSITION.mobileScale
    ),
    mobilePortraitY: clampInt(
      src.mobilePortraitY,
      CROWD_POSITION_BOUNDS.portraitY.min,
      CROWD_POSITION_BOUNDS.portraitY.max,
      DEFAULT_CROWD_POSITION.mobilePortraitY
    ),
    updatedAtMs:
      typeof src.updatedAtMs === 'number' && Number.isFinite(src.updatedAtMs)
        ? src.updatedAtMs
        : undefined,
    resetAtMs:
      typeof src.resetAtMs === 'number' && Number.isFinite(src.resetAtMs)
        ? src.resetAtMs
        : undefined,
  };
}

export function validateCrowdPosition(cfg: CrowdPositionConfig): string | null {
  const check = (label: string, val: number, min: number, max: number): string | null => {
    if (!Number.isInteger(val) || val < min || val > max) {
      return `${label} must be an integer between ${min} and ${max}.`;
    }
    return null;
  };
  return (
    check('Desktop back crowd position', cfg.desktopBackY, CROWD_POSITION_BOUNDS.backY.min, CROWD_POSITION_BOUNDS.backY.max) ||
    check('Desktop front crowd position', cfg.desktopFrontY, CROWD_POSITION_BOUNDS.frontY.min, CROWD_POSITION_BOUNDS.frontY.max) ||
    check('Desktop crowd size', cfg.desktopScale, CROWD_POSITION_BOUNDS.scale.min, CROWD_POSITION_BOUNDS.scale.max) ||
    check('Desktop standing portrait position', cfg.desktopPortraitY, CROWD_POSITION_BOUNDS.portraitY.min, CROWD_POSITION_BOUNDS.portraitY.max) ||
    check('Mobile back crowd position', cfg.mobileBackY, CROWD_POSITION_BOUNDS.backY.min, CROWD_POSITION_BOUNDS.backY.max) ||
    check('Mobile front crowd position', cfg.mobileFrontY, CROWD_POSITION_BOUNDS.frontY.min, CROWD_POSITION_BOUNDS.frontY.max) ||
    check('Mobile crowd size', cfg.mobileScale, CROWD_POSITION_BOUNDS.scale.min, CROWD_POSITION_BOUNDS.scale.max) ||
    check('Mobile standing portrait position', cfg.mobilePortraitY, CROWD_POSITION_BOUNDS.portraitY.min, CROWD_POSITION_BOUNDS.portraitY.max)
  );
}

export function isDefaultCrowdPosition(cfg: CrowdPositionConfig): boolean {
  return (
    cfg.desktopBackY === DEFAULT_CROWD_POSITION.desktopBackY &&
    cfg.desktopFrontY === DEFAULT_CROWD_POSITION.desktopFrontY &&
    cfg.desktopScale === DEFAULT_CROWD_POSITION.desktopScale &&
    cfg.desktopPortraitY === DEFAULT_CROWD_POSITION.desktopPortraitY &&
    cfg.mobileBackY === DEFAULT_CROWD_POSITION.mobileBackY &&
    cfg.mobileFrontY === DEFAULT_CROWD_POSITION.mobileFrontY &&
    cfg.mobileScale === DEFAULT_CROWD_POSITION.mobileScale &&
    cfg.mobilePortraitY === DEFAULT_CROWD_POSITION.mobilePortraitY
  );
}

export function crowdPositionsEqual(a: CrowdPositionConfig, b: CrowdPositionConfig): boolean {
  return (
    a.desktopBackY === b.desktopBackY &&
    a.desktopFrontY === b.desktopFrontY &&
    a.desktopScale === b.desktopScale &&
    a.desktopPortraitY === b.desktopPortraitY &&
    a.mobileBackY === b.mobileBackY &&
    a.mobileFrontY === b.mobileFrontY &&
    a.mobileScale === b.mobileScale &&
    a.mobilePortraitY === b.mobilePortraitY
  );
}

export function readCrowdPositionCache(): CrowdPositionConfig | null {
  try {
    const raw = localStorage.getItem(CROWD_POSITION_CACHE_KEY);
    if (!raw) return null;
    return normalizeCrowdPosition(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeCrowdPositionCache(cfg: CrowdPositionConfig | null): void {
  try {
    if (!cfg || isDefaultCrowdPosition(cfg)) {
      localStorage.removeItem(CROWD_POSITION_CACHE_KEY);
    } else {
      localStorage.setItem(
        CROWD_POSITION_CACHE_KEY,
        JSON.stringify({
          desktopBackY: cfg.desktopBackY,
          desktopFrontY: cfg.desktopFrontY,
          desktopScale: cfg.desktopScale,
          desktopPortraitY: cfg.desktopPortraitY,
          mobileBackY: cfg.mobileBackY,
          mobileFrontY: cfg.mobileFrontY,
          mobileScale: cfg.mobileScale,
          mobilePortraitY: cfg.mobilePortraitY,
          updatedAtMs: cfg.updatedAtMs || Date.now(),
        })
      );
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function applyCrowdPositionToDom(cfg: CrowdPositionConfig | null): void {
  const resolved = cfg ? normalizeCrowdPosition(cfg) : { ...DEFAULT_CROWD_POSITION };
  const root = document.documentElement;
  if (root) {
    root.style.setProperty('--fc-desktop-portrait-y', `${resolved.desktopPortraitY}%`);
    root.style.setProperty('--fc-mobile-portrait-y', `${resolved.mobilePortraitY}%`);
  }
  (window as unknown as { __PORTFOLIO_CROWD_POSITION__?: CrowdPositionConfig }).__PORTFOLIO_CROWD_POSITION__ =
    resolved;
  window.dispatchEvent(
    new CustomEvent('portfolio:crowd-position-changed', {
      detail: resolved,
    })
  );
}
