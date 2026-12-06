const crypto = require('crypto');
const esbuild = require('esbuild');
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;
const PUBLIC_GEN_DIR = path.join(ROOT_DIR, 'public-gen');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const ASSETS_STORE_PATH = path.join(DATA_DIR, 'site-assets.json');
const PROJECTS_STORE_PATH = path.join(DATA_DIR, 'projects.json');
const CROWD_POSITION_STORE_PATH = path.join(DATA_DIR, 'crowd-position.json');

function getLatestMtimeMs(filePaths) {
  let latest = 0;
  for (const fp of filePaths) {
    try {
      const stat = fs.statSync(fp);
      if (stat.mtimeMs > latest) latest = stat.mtimeMs;
    } catch {
      // Ignore missing optional source
    }
  }
  return latest;
}

function ensureClientBundles(force = false) {
  const adminOut = path.join(PUBLIC_GEN_DIR, 'admin-app.js');
  const assetsOut = path.join(PUBLIC_GEN_DIR, 'site-assets.js');

  let needsBuild = force || !fs.existsSync(adminOut) || !fs.existsSync(assetsOut);
  if (!needsBuild) {
    try {
      const outMtime = Math.min(fs.statSync(adminOut).mtimeMs, fs.statSync(assetsOut).mtimeMs);
      const srcDir = path.join(ROOT_DIR, 'src');
      const srcFiles = fs.existsSync(srcDir)
        ? fs.readdirSync(srcDir).map((f) => path.join(srcDir, f))
        : [];
      srcFiles.push(path.join(ROOT_DIR, 'firebase-applet-config.json'));
      if (getLatestMtimeMs(srcFiles) > outMtime) {
        needsBuild = true;
      }
    } catch {
      needsBuild = true;
    }
  }

  if (!needsBuild) return;

  fs.mkdirSync(PUBLIC_GEN_DIR, { recursive: true });
  esbuild.buildSync({
    entryPoints: [
      path.join(ROOT_DIR, 'src/site-assets.ts'),
      path.join(ROOT_DIR, 'src/admin-app.ts'),
    ],
    outdir: PUBLIC_GEN_DIR,
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    sourcemap: false,
    logLevel: 'silent',
  });
  console.log('Client bundles built to public-gen/.');
}

// Admin password authentication config (never exposed to frontend)
const ADMIN_PASSWORD_VALUE = process.env.ADMIN_PASSWORD || 'meinkxun5022';
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(`${ROOT_DIR}:${ADMIN_PASSWORD_VALUE}:portfolio-admin-session-v1`)
    .digest('hex');
const SESSION_COOKIE_NAME = 'portfolio_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const BUILT_IN_PROJECT_IDS = ['jaks-case-study', 'smartops', 'resumelens', 'cris'];
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const SERVER_ASSET_RULES = {
  profilePicture: {
    maxDataLen: 520000,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  favicon: {
    maxDataLen: 150000,
    allowedMimes: new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/x-icon',
      'image/vnd.microsoft.icon',
    ]),
    dataUrlPattern:
      /^data:image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/,
  },
  footerStanding: {
    maxDataLen: 520000,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  landingImage1: {
    maxDataLen: 520000,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  landingImage2: {
    maxDataLen: 520000,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
  landingImage3: {
    maxDataLen: 520000,
    allowedMimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    dataUrlPattern: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
  },
};

const PROJECT_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const THUMBNAIL_RE =
  /^(\/assets\/previews\/[a-zA-Z0-9._-]+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/;
const PROJECT_FILE_RE =
  /^(https?:\/\/.+|data:(application\/pdf|application\/zip|application\/x-zip-compressed|application\/json|text\/plain|text\/markdown|application\/octet-stream);base64,[A-Za-z0-9+/=]+)$/;

const loginAttempts = new Map();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILS = 10;

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function verifyAdminPassword(candidate) {
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 256) {
    return false;
  }
  return crypto.timingSafeEqual(sha256Buffer(candidate), sha256Buffer(ADMIN_PASSWORD_VALUE));
}

function signSessionToken() {
  const payloadObj = {
    role: 'admin',
    method: 'password',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (
      parsed &&
      parsed.role === 'admin' &&
      parsed.method === 'password' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    ) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function parseCookies(cookieHeader) {
  const out = Object.create(null);
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key && !FORBIDDEN_KEYS.has(key)) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractSessionAuth(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  return { token: cookies[SESSION_COOKIE_NAME] || null, viaCookie: true };
}

function verifySameOriginOrHeader(req) {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  if (!origin) return true;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  try {
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}

function requirePasswordAdmin(req, res, next) {
  const { token, viaCookie } = extractSessionAuth(req);
  if (viaCookie && req.method !== 'GET' && !verifySameOriginOrHeader(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' });
  }
  const session = verifySessionToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized admin session.' });
  }
  req.adminSession = session;
  return next();
}

function readJsonStore(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStore(filePath, store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readAssetsStore() {
  return readJsonStore(ASSETS_STORE_PATH, {});
}

function writeAssetsStore(store) {
  writeJsonStore(ASSETS_STORE_PATH, store);
}

function readProjectsStore() {
  const raw = readJsonStore(PROJECTS_STORE_PATH, null);
  if (!raw || typeof raw !== 'object') {
    return { index: null, projects: {} };
  }
  return {
    index: raw.index && typeof raw.index === 'object' ? raw.index : null,
    projects: raw.projects && typeof raw.projects === 'object' ? raw.projects : {},
  };
}

function writeProjectsStore(store) {
  writeJsonStore(PROJECTS_STORE_PATH, store);
}

function readCrowdPositionStore() {
  return readJsonStore(CROWD_POSITION_STORE_PATH, null);
}

function writeCrowdPositionStore(record) {
  writeJsonStore(CROWD_POSITION_STORE_PATH, record);
}

function validateAndSanitizeCrowdPosition(body) {
  const src = body && typeof body === 'object' ? body : {};
  const parseField = (key, min, max) => {
    const val = Number(src[key]);
    if (!Number.isFinite(val)) return null;
    const rounded = Math.round(val);
    if (rounded < min || rounded > max) return null;
    return rounded;
  };

  const desktopBackY = parseField('desktopBackY', -35, 35);
  const desktopFrontY = parseField('desktopFrontY', -35, 35);
  const desktopScale = parseField('desktopScale', 55, 145);
  const desktopPortraitY = parseField('desktopPortraitY', -25, 25);
  const mobileBackY = parseField('mobileBackY', -35, 35);
  const mobileFrontY = parseField('mobileFrontY', -35, 35);
  const mobileScale = parseField('mobileScale', 55, 145);
  const mobilePortraitY = parseField('mobilePortraitY', -25, 25);

  if (
    desktopBackY === null ||
    desktopFrontY === null ||
    desktopScale === null ||
    desktopPortraitY === null ||
    mobileBackY === null ||
    mobileFrontY === null ||
    mobileScale === null ||
    mobilePortraitY === null
  ) {
    return { error: 'Crowd position values are out of allowed bounds.' };
  }

  return {
    record: {
      configType: 'crowdPosition',
      desktopBackY,
      desktopFrontY,
      desktopScale,
      desktopPortraitY,
      mobileBackY,
      mobileFrontY,
      mobileScale,
      mobilePortraitY,
      updatedAtMs: Date.now(),
    },
  };
}

function isValidProjectId(id) {
  return typeof id === 'string' && !FORBIDDEN_KEYS.has(id) && PROJECT_ID_RE.test(id);
}

function isValidOptionalHttpUrl(val) {
  if (typeof val !== 'string' || val.length > 500) return false;
  if (val === '') return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateAndSanitizeProject(projectId, body) {
  if (!isValidProjectId(projectId)) {
    return { error: 'Invalid project ID.' };
  }
  const src = body && typeof body === 'object' ? body : {};
  const title = typeof src.title === 'string' ? src.title.trim() : '';
  const category = typeof src.category === 'string' ? src.category.trim() : '';
  const summary = typeof src.summary === 'string' ? src.summary.trim() : '';
  const details = typeof src.details === 'string' ? src.details : '';
  const outcome = typeof src.outcome === 'string' ? src.outcome.trim() : '';
  const liveUrl = typeof src.liveUrl === 'string' ? src.liveUrl.trim() : '';
  const sourceUrl = typeof src.sourceUrl === 'string' ? src.sourceUrl.trim() : '';
  const demoUrl = typeof src.demoUrl === 'string' ? src.demoUrl.trim() : '';
  const thumbnailUrl = typeof src.thumbnailUrl === 'string' ? src.thumbnailUrl.trim() : '';
  const thumbnailFileName =
    typeof src.thumbnailFileName === 'string' ? src.thumbnailFileName.trim() : '';
  const projectFileUrl =
    typeof src.projectFileUrl === 'string' ? src.projectFileUrl.trim() : '';
  const projectFileName =
    typeof src.projectFileName === 'string' ? src.projectFileName.trim() : '';
  const projectFileSize =
    typeof src.projectFileSize === 'number' && Number.isInteger(src.projectFileSize)
      ? src.projectFileSize
      : projectFileUrl
        ? projectFileUrl.length
        : 0;
  const stack = Array.isArray(src.stack)
    ? src.stack.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
    : [];

  if (!title || title.length > 120) {
    return { error: 'Project title is required (max 120 characters).' };
  }
  if (!category || category.length > 120) {
    return { error: 'Category / subtitle is required (max 120 characters).' };
  }
  if (!summary || summary.length > 600) {
    return { error: 'Short summary is required (max 600 characters).' };
  }
  if (details.length > 4000) {
    return { error: 'Detailed description exceeds 4000 characters.' };
  }
  if (stack.length > 16 || stack.some((s) => s.length > 60)) {
    return { error: 'Tech stack allows up to 16 tags (max 60 chars each).' };
  }
  if (outcome.length > 200) {
    return { error: 'Outcome exceeds 200 characters.' };
  }
  if (!isValidOptionalHttpUrl(liveUrl)) {
    return { error: 'Live App URL must start with https:// or http://.' };
  }
  if (!isValidOptionalHttpUrl(sourceUrl)) {
    return { error: 'Source URL must start with https:// or http://.' };
  }
  if (!isValidOptionalHttpUrl(demoUrl)) {
    return { error: 'Demo URL must start with https:// or http://.' };
  }
  if (
    thumbnailUrl.length > 360000 ||
    (thumbnailUrl !== '' && !THUMBNAIL_RE.test(thumbnailUrl))
  ) {
    return { error: 'Thumbnail image is invalid or exceeds 350 KB.' };
  }
  if (thumbnailFileName.length > 160) {
    return { error: 'Thumbnail file name is too long.' };
  }
  if (
    projectFileUrl.length > 360000 ||
    (projectFileUrl !== '' &&
      !(
        (projectFileUrl.startsWith('http://') || projectFileUrl.startsWith('https://'))
          ? isValidOptionalHttpUrl(projectFileUrl)
          : PROJECT_FILE_RE.test(projectFileUrl)
      ))
  ) {
    return { error: 'Project file must be a valid HTTPS link or supported file under 350 KB.' };
  }
  if (projectFileName.length > 160) {
    return { error: 'Project file name is too long.' };
  }
  if (projectFileSize < 0 || projectFileSize > 360000) {
    return { error: 'Project file size is out of bounds.' };
  }

  return {
    record: {
      id: projectId,
      title,
      category,
      summary,
      details,
      stack,
      outcome,
      liveUrl,
      sourceUrl,
      demoUrl,
      thumbnailUrl,
      thumbnailFileName,
      projectFileUrl,
      projectFileName,
      projectFileSize,
      isBuiltIn: BUILT_IN_PROJECT_IDS.includes(projectId),
      updatedAtMs: Date.now(),
    },
  };
}

app.use('/api', express.json({ limit: '1.5mb' }));

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (entry && entry.resetAt > now && entry.count >= RATE_LIMIT_MAX_FAILS) {
    return res.status(429).json({
      error: 'Too many failed password attempts. Please wait a few minutes and try again.',
    });
  }

  const password = req.body && typeof req.body.password === 'string' ? req.body.password : '';
  if (!verifyAdminPassword(password)) {
    const nextCount = entry && entry.resetAt > now ? entry.count + 1 : 1;
    loginAttempts.set(ip, {
      count: nextCount,
      resetAt: entry && entry.resetAt > now ? entry.resetAt : now + RATE_LIMIT_WINDOW_MS,
    });
    return res.status(401).json({ error: 'Incorrect admin password.' });
  }

  loginAttempts.delete(ip);
  const token = signSessionToken();
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieAttrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    isSecure ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
  return res.json({ ok: true, method: 'password', token });
});

app.get('/api/admin/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { token } = extractSessionAuth(req);
  const session = verifySessionToken(token);
  if (!session) {
    return res.status(401).json({ authenticated: false });
  }
  return res.json({ authenticated: true, method: session.method, exp: session.exp, token });
});

app.post('/api/admin/logout', (req, res) => {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieAttrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isSecure ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
  return res.json({ ok: true });
});

app.get('/api/site-assets', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const store = readAssetsStore();
  return res.json({
    profilePicture: store.profilePicture || null,
    favicon: store.favicon || null,
    footerStanding: store.footerStanding || null,
    landingImage1: store.landingImage1 || null,
    landingImage2: store.landingImage2 || null,
    landingImage3: store.landingImage3 || null,
  });
});

app.post('/api/admin/site-assets/:assetId', requirePasswordAdmin, (req, res) => {
  const { assetId } = req.params;
  const rules = SERVER_ASSET_RULES[assetId];
  if (!rules) {
    return res.status(400).json({ error: 'Unsupported asset slot.' });
  }

  const body = req.body || {};
  const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';

  if (!rules.allowedMimes.has(mimeType)) {
    return res.status(400).json({ error: `Unsupported image format (${mimeType}).` });
  }
  if (dataUrl.length < 20 || dataUrl.length > rules.maxDataLen || !rules.dataUrlPattern.test(dataUrl)) {
    return res.status(400).json({ error: 'Encoded image is invalid or exceeds size limit.' });
  }
  if (!fileName || fileName.length > 160) {
    return res.status(400).json({ error: 'Invalid file name.' });
  }

  const record = {
    assetType: assetId,
    dataUrl,
    mimeType,
    fileName,
    byteSize: dataUrl.length,
    updatedAtMs: Date.now(),
  };

  try {
    const store = readAssetsStore();
    store[assetId] = record;
    writeAssetsStore(store);
    return res.json({ ok: true, asset: record });
  } catch (err) {
    console.error('Failed to persist site asset:', err);
    return res.status(500).json({ error: 'Could not save site asset on server.' });
  }
});

app.delete('/api/admin/site-assets/:assetId', requirePasswordAdmin, (req, res) => {
  const { assetId } = req.params;
  if (!SERVER_ASSET_RULES[assetId]) {
    return res.status(400).json({ error: 'Unsupported asset slot.' });
  }
  try {
    const store = readAssetsStore();
    store[assetId] = { resetAtMs: Date.now() };
    writeAssetsStore(store);
    return res.json({ ok: true, resetAtMs: store[assetId].resetAtMs });
  } catch (err) {
    console.error('Failed to reset site asset:', err);
    return res.status(500).json({ error: 'Could not reset site asset on server.' });
  }
});

// ---- Footer Crowd Position API (Public read + Password-admin write/reset) ----

app.get('/api/crowd-position', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const record = readCrowdPositionStore();
  return res.json({ crowdPosition: record || null });
});

app.put('/api/admin/crowd-position', requirePasswordAdmin, (req, res) => {
  const checked = validateAndSanitizeCrowdPosition(req.body);
  if (checked.error) {
    return res.status(400).json({ error: checked.error });
  }
  try {
    writeCrowdPositionStore(checked.record);
    return res.json({ ok: true, crowdPosition: checked.record });
  } catch (err) {
    console.error('Failed to persist crowd position:', err);
    return res.status(500).json({ error: 'Could not save crowd position on server.' });
  }
});

app.delete('/api/admin/crowd-position', requirePasswordAdmin, (req, res) => {
  try {
    const resetRecord = { resetAtMs: Date.now() };
    writeCrowdPositionStore(resetRecord);
    return res.json({ ok: true, resetAtMs: resetRecord.resetAtMs });
  } catch (err) {
    console.error('Failed to reset crowd position:', err);
    return res.status(500).json({ error: 'Could not reset crowd position on server.' });
  }
});

// ---- Featured Projects API (Public read + Password-admin CRUD) ----

app.get('/api/projects', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const store = readProjectsStore();
  return res.json(store);
});

app.put('/api/admin/projects/:projectId', requirePasswordAdmin, (req, res) => {
  const { projectId } = req.params;
  const checked = validateAndSanitizeProject(projectId, req.body);
  if (checked.error) {
    return res.status(400).json({ error: checked.error });
  }

  try {
    const store = readProjectsStore();
    const currentIndex = store.index || {
      projectIds: [...BUILT_IN_PROJECT_IDS],
      deletedDefaultIds: [],
      updatedAtMs: 0,
    };

    const nextIds = Array.isArray(currentIndex.projectIds)
      ? currentIndex.projectIds.filter((id) => isValidProjectId(id))
      : [...BUILT_IN_PROJECT_IDS];

    if (!nextIds.includes(projectId)) {
      if (nextIds.length >= 20) {
        return res.status(400).json({ error: 'Maximum of 20 featured projects reached.' });
      }
      nextIds.push(projectId);
    }

    const nextDeleted = Array.isArray(currentIndex.deletedDefaultIds)
      ? currentIndex.deletedDefaultIds.filter((id) => id !== projectId && BUILT_IN_PROJECT_IDS.includes(id))
      : [];

    const nowMs = Date.now();
    checked.record.updatedAtMs = nowMs;
    store.projects[projectId] = checked.record;
    store.index = {
      projectIds: nextIds,
      deletedDefaultIds: nextDeleted,
      updatedAtMs: nowMs,
    };

    writeProjectsStore(store);
    return res.json({ ok: true, project: checked.record, index: store.index });
  } catch (err) {
    console.error('Failed to save project:', err);
    return res.status(500).json({ error: 'Could not save project on server.' });
  }
});

app.delete('/api/admin/projects/:projectId', requirePasswordAdmin, (req, res) => {
  const { projectId } = req.params;
  if (!isValidProjectId(projectId)) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  try {
    const store = readProjectsStore();
    const currentIndex = store.index || {
      projectIds: [...BUILT_IN_PROJECT_IDS],
      deletedDefaultIds: [],
      updatedAtMs: 0,
    };

    const nextIds = (Array.isArray(currentIndex.projectIds)
      ? currentIndex.projectIds
      : [...BUILT_IN_PROJECT_IDS]
    ).filter((id) => id !== projectId && isValidProjectId(id));

    const nextDeleted = Array.isArray(currentIndex.deletedDefaultIds)
      ? currentIndex.deletedDefaultIds.filter((id) => BUILT_IN_PROJECT_IDS.includes(id))
      : [];

    if (BUILT_IN_PROJECT_IDS.includes(projectId) && !nextDeleted.includes(projectId)) {
      nextDeleted.push(projectId);
    }

    const nowMs = Date.now();
    store.projects[projectId] = { deletedAtMs: nowMs };
    store.index = {
      projectIds: nextIds,
      deletedDefaultIds: nextDeleted,
      updatedAtMs: nowMs,
    };

    writeProjectsStore(store);
    return res.json({ ok: true, index: store.index });
  } catch (err) {
    console.error('Failed to delete project:', err);
    return res.status(500).json({ error: 'Could not delete project on server.' });
  }
});

app.put('/api/admin/projects-order', requirePasswordAdmin, (req, res) => {
  const incomingIds = req.body && Array.isArray(req.body.projectIds) ? req.body.projectIds : null;
  if (!incomingIds || incomingIds.length > 20 || incomingIds.some((id) => !isValidProjectId(id))) {
    return res.status(400).json({ error: 'Invalid project order list.' });
  }
  const deduped = Array.from(new Set(incomingIds));
  const incomingDeleted =
    req.body && Array.isArray(req.body.deletedDefaultIds)
      ? req.body.deletedDefaultIds.filter((id) => BUILT_IN_PROJECT_IDS.includes(id))
      : null;

  try {
    const store = readProjectsStore();
    const prevDeleted =
      store.index && Array.isArray(store.index.deletedDefaultIds)
        ? store.index.deletedDefaultIds.filter((id) => BUILT_IN_PROJECT_IDS.includes(id))
        : [];

    store.index = {
      projectIds: deduped,
      deletedDefaultIds: incomingDeleted ?? prevDeleted,
      updatedAtMs: Date.now(),
    };
    writeProjectsStore(store);
    return res.json({ ok: true, index: store.index });
  } catch (err) {
    console.error('Failed to reorder projects:', err);
    return res.status(500).json({ error: 'Could not update project order.' });
  }
});

app.post('/api/admin/projects/restore-defaults', requirePasswordAdmin, (req, res) => {
  try {
    const store = readProjectsStore();
    const prevIds =
      store.index && Array.isArray(store.index.projectIds)
        ? store.index.projectIds.filter((id) => isValidProjectId(id))
        : [];
    const customIds = prevIds.filter((id) => !BUILT_IN_PROJECT_IDS.includes(id));

    for (const defId of BUILT_IN_PROJECT_IDS) {
      delete store.projects[defId];
    }

    const nextIds = [...BUILT_IN_PROJECT_IDS, ...customIds].slice(0, 20);
    store.index = {
      projectIds: nextIds,
      deletedDefaultIds: [],
      updatedAtMs: Date.now(),
    };
    writeProjectsStore(store);
    return res.json({ ok: true, index: store.index });
  } catch (err) {
    console.error('Failed to restore default projects:', err);
    return res.status(500).json({ error: 'Could not restore default projects.' });
  }
});

// Serve local GSAP + ScrollTrigger bundle directly from node_modules (zero CDN dependency)
app.use('/vendor/gsap', express.static(path.join(ROOT_DIR, 'node_modules/gsap/dist')));

// Lightweight editorial SVG previews ONLY for missing static snapshot screenshots so folders/cards never show broken images
const PREVIEW_SVGS = {
  'smartops-screenshot.png': {
    title: 'SmartOps',
    subtitle: 'Dual-Engine AI Workspace · LangGraph · Pandas · Qdrant',
    bg: '#16171a',
    card: '#202227',
    accent: '#e5e3dc',
    tag: 'CSV + PDF ROUTER',
  },
  'resumelens-screenshot.png': {
    title: 'ResumeLens',
    subtitle: 'Semantic Recruitment · Django · ChromaDB · Gemini',
    bg: '#1b1824',
    card: '#262133',
    accent: '#dcd6f2',
    tag: 'RAG MATCHING',
  },
  'cris-screenshot.png': {
    title: 'CRIS',
    subtitle: 'Customer Retention Intelligence · Random Forest · SMOTE',
    bg: '#151c17',
    card: '#1e2921',
    accent: '#d4e6d8',
    tag: '94% ACCURACY',
  },
  'elite-academia-screenshot.png': {
    title: 'Elite Academia',
    subtitle: 'Education & Study Abroad · Custom Web Design & Build',
    bg: '#efe4d1',
    card: '#faf6ee',
    accent: '#181816',
    tag: 'LIVE CLIENT SITE',
    light: true,
  },
  'dealership.svg': {
    title: 'Car Dealership',
    subtitle: 'Put your inventory in the spotlight.',
    bg: '#141414',
    card: '#1f1f1d',
    accent: '#f5f4f0',
    tag: '01 / AUTOMOTIVE',
  },
  'gym.svg': {
    title: 'Gym & Fitness',
    subtitle: 'Turn first visits into new members.',
    bg: '#181917',
    card: '#252722',
    accent: '#d8ff3e',
    tag: '02 / FITNESS',
  },
  'clothing.svg': {
    title: 'Clothing & Ecommerce',
    subtitle: 'A storefront with your own sense of style.',
    bg: '#edeae3',
    card: '#f8f6f1',
    accent: '#141414',
    tag: '03 / LOOKBOOK',
    light: true,
  },
  'restaurant.svg': {
    title: 'Restaurant',
    subtitle: 'A website with the flavour of your kitchen.',
    bg: '#1d1714',
    card: '#2a211c',
    accent: '#f2dec4',
    tag: '04 / HOSPITALITY',
  },
  'cafe.svg': {
    title: 'Cafe',
    subtitle: 'A little taste of your favourite corner.',
    bg: '#e9e2d6',
    card: '#f6f2eb',
    accent: '#231d18',
    tag: '05 / COFFEE',
    light: true,
  },
};

function renderPreviewSvg(spec) {
  const ink = spec.light ? '#141414' : '#f5f4f0';
  const soft = spec.light ? '#5b5a57' : '#a8a7a1';
  const line = spec.light ? 'rgba(20,20,20,0.12)' : 'rgba(245,244,240,0.14)';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" width="1200" height="720">
  <rect width="1200" height="720" fill="${spec.bg}"/>
  <rect x="44" y="44" width="1112" height="632" rx="18" fill="${spec.card}" stroke="${line}" stroke-width="2"/>
  <circle cx="84" cy="84" r="6" fill="${soft}" opacity="0.5"/>
  <circle cx="106" cy="84" r="6" fill="${soft}" opacity="0.5"/>
  <circle cx="128" cy="84" r="6" fill="${soft}" opacity="0.5"/>
  <line x1="44" y1="118" x2="1156" y2="118" stroke="${line}" stroke-width="1.5"/>
  <rect x="86" y="168" width="190" height="32" rx="6" fill="${spec.accent}" opacity="0.14"/>
  <text x="104" y="189" font-family="Space Grotesk, system-ui, sans-serif" font-size="13" font-weight="600" letter-spacing="1.4" fill="${spec.accent}">${spec.tag}</text>
  <text x="86" y="294" font-family="Space Grotesk, system-ui, sans-serif" font-size="78" font-weight="700" letter-spacing="-2.5" fill="${ink}">${spec.title}</text>
  <text x="86" y="346" font-family="Space Grotesk, system-ui, sans-serif" font-size="24" fill="${soft}">${spec.subtitle}</text>
  <rect x="86" y="408" width="320" height="196" rx="12" fill="${spec.bg}" stroke="${line}" stroke-width="1.5"/>
  <rect x="430" y="408" width="320" height="196" rx="12" fill="${spec.bg}" stroke="${line}" stroke-width="1.5"/>
  <rect x="774" y="408" width="340" height="196" rx="12" fill="${spec.bg}" stroke="${line}" stroke-width="1.5"/>
  <rect x="114" y="442" width="120" height="12" rx="6" fill="${spec.accent}" opacity="0.65"/>
  <rect x="114" y="472" width="240" height="10" rx="5" fill="${soft}" opacity="0.35"/>
  <rect x="114" y="496" width="200" height="10" rx="5" fill="${soft}" opacity="0.25"/>
  <rect x="458" y="442" width="140" height="12" rx="6" fill="${spec.accent}" opacity="0.65"/>
  <rect x="458" y="472" width="240" height="10" rx="5" fill="${soft}" opacity="0.35"/>
  <rect x="458" y="496" width="180" height="10" rx="5" fill="${soft}" opacity="0.25"/>
  <rect x="802" y="442" width="160" height="12" rx="6" fill="${spec.accent}" opacity="0.65"/>
  <rect x="802" y="472" width="260" height="10" rx="5" fill="${soft}" opacity="0.35"/>
  <rect x="802" y="496" width="210" height="10" rx="5" fill="${soft}" opacity="0.25"/>
</svg>`;
}

// Serve clean fallback SVG for missing Next.js /_next/image routes or missing /assets/previews/* or /freelance/*.svg
app.get('/assets/previews/:name', (req, res, next) => {
  const key = req.params.name;
  const localPath = path.join(ROOT_DIR, 'assets', 'previews', key);
  if (fs.existsSync(localPath)) return next();
  const normalizedKey = key.endsWith('.svg') ? key.replace(/\.svg$/, '.png') : key;
  const spec = PREVIEW_SVGS[key] || PREVIEW_SVGS[normalizedKey];
  if (!spec) return next();
  res.type('image/svg+xml').send(renderPreviewSvg(spec));
});

app.get('/freelance/:name', (req, res, next) => {
  const localPath = path.join(ROOT_DIR, 'freelance', req.params.name);
  if (fs.existsSync(localPath)) return next();
  const spec = PREVIEW_SVGS[req.params.name];
  if (!spec) return next();
  res.type('image/svg+xml').send(renderPreviewSvg(spec));
});

app.get('/_next/image', (req, res, next) => {
  const rawUrl = String(req.query.url || '');
  const base = path.basename(rawUrl);
  const localPath = path.join(ROOT_DIR, base);
  if (base && fs.existsSync(localPath)) {
    return res.sendFile(localPath);
  }
  const spec = PREVIEW_SVGS[base];
  if (spec) {
    return res.type('image/svg+xml').send(renderPreviewSvg(spec));
  }
  return next();
});

// Serve compiled client bundles for global site assets and /admin (auto-build if missing)
app.use('/public-gen', (req, res, next) => {
  try {
    ensureClientBundles();
  } catch (err) {
    console.error('Failed to build client bundles:', err);
  }
  next();
});
app.use(
  '/public-gen',
  express.static(PUBLIC_GEN_DIR, {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
    },
  })
);

// Protected /admin panel shell (authentication enforced via Firebase Auth + Firestore rules + server password session)
app.get(['/admin', '/admin/'], (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(ROOT_DIR, 'admin.html'));
});

app.get(['/freelance', '/freelance/'], (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'freelance.html'));
});

app.get(['/world', '/world/'], (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'world.html'));
});

// Serve static site assets and clean HTML routes (/freelance, /world, etc.)
app.use(
  express.static(ROOT_DIR, {
    extensions: ['html'],
    index: 'index.html',
  })
);

// Fallback for root
app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

try {
  ensureClientBundles();
} catch (err) {
  console.error('Initial client bundle build failed:', err);
}

app.listen(PORT, HOST, () => {
  console.log(`Portfolio server listening on http://${HOST}:${PORT}`);
});
