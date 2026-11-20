const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;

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
  const spec = PREVIEW_SVGS[key];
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

// Serve compiled client bundles for global site assets and /admin
app.use(
  '/public-gen',
  express.static(path.join(ROOT_DIR, 'public-gen'), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-cache');
    },
  })
);

// Protected /admin panel shell (authentication enforced via Firebase Auth + Firestore rules)
app.get(['/admin', '/admin/'], (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(ROOT_DIR, 'admin.html'));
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

app.listen(PORT, HOST, () => {
  console.log(`Portfolio server listening on http://${HOST}:${PORT}`);
});
