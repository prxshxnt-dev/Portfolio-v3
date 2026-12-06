import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public-gen');
const vendorGsapDir = path.join(rootDir, 'vendor', 'gsap');
const distDir = path.join(rootDir, 'dist');

const PREVIEW_SVGS = {
  'assets/previews/smartops-screenshot.svg': {
    title: 'SmartOps',
    subtitle: 'Dual-Engine AI Workspace · LangGraph · Pandas · Qdrant',
    bg: '#16171a',
    card: '#202227',
    accent: '#e5e3dc',
    tag: 'CSV + PDF ROUTER',
  },
  'assets/previews/resumelens-screenshot.svg': {
    title: 'ResumeLens',
    subtitle: 'Semantic Recruitment · Django · ChromaDB · Gemini',
    bg: '#1b1824',
    card: '#262133',
    accent: '#dcd6f2',
    tag: 'RAG MATCHING',
  },
  'assets/previews/cris-screenshot.svg': {
    title: 'CRIS',
    subtitle: 'Customer Retention Intelligence · Random Forest · SMOTE',
    bg: '#151c17',
    card: '#1e2921',
    accent: '#d4e6d8',
    tag: '94% ACCURACY',
  },
  'assets/previews/elite-academia-screenshot.svg': {
    title: 'Elite Academia',
    subtitle: 'Education & Study Abroad · Custom Web Design & Build',
    bg: '#efe4d1',
    card: '#faf6ee',
    accent: '#181816',
    tag: 'LIVE CLIENT SITE',
    light: true,
  },
  'assets/demos/dealership.svg': {
    title: 'Car Dealership',
    subtitle: 'Put your inventory in the spotlight.',
    bg: '#141414',
    card: '#1f1f1d',
    accent: '#f5f4f0',
    tag: '01 / AUTOMOTIVE',
  },
  'assets/demos/gym.svg': {
    title: 'Gym & Fitness',
    subtitle: 'Turn first visits into new members.',
    bg: '#181917',
    card: '#252722',
    accent: '#d8ff3e',
    tag: '02 / FITNESS',
  },
  'assets/demos/clothing.svg': {
    title: 'Clothing & Ecommerce',
    subtitle: 'A storefront with your own sense of style.',
    bg: '#edeae3',
    card: '#f8f6f1',
    accent: '#141414',
    tag: '03 / LOOKBOOK',
    light: true,
  },
  'assets/demos/restaurant.svg': {
    title: 'Restaurant',
    subtitle: 'A website with the flavour of your kitchen.',
    bg: '#1d1714',
    card: '#2a211c',
    accent: '#f2dec4',
    tag: '04 / HOSPITALITY',
  },
  'assets/demos/cafe.svg': {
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

const DEFAULT_FAVICON_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="14" fill="#171716"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Space Grotesk, system-ui, -apple-system, sans-serif" font-size="34" font-weight="700" fill="#f7f4f0">P</text>
</svg>
`;

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 1. Build client TypeScript bundles into public-gen/
fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [
    path.join(rootDir, 'src/site-assets.ts'),
    path.join(rootDir, 'src/admin-app.ts'),
  ],
  outdir: outDir,
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  sourcemap: false,
  logLevel: 'info',
});

// 2. Copy GSAP + ScrollTrigger from node_modules into static vendor/gsap/
const gsapNodeDir = path.join(rootDir, 'node_modules', 'gsap', 'dist');
const gsapFiles = ['gsap.min.js', 'ScrollTrigger.min.js'];
fs.mkdirSync(vendorGsapDir, { recursive: true });
for (const file of gsapFiles) {
  const srcFile = path.join(gsapNodeDir, file);
  const dstFile = path.join(vendorGsapDir, file);
  if (fs.existsSync(srcFile)) {
    fs.copyFileSync(srcFile, dstFile);
  } else if (!fs.existsSync(dstFile)) {
    throw new Error(`Missing GSAP file: ${srcFile}`);
  }
}

// 3. Generate static SVG preview assets and clean default favicon on disk
for (const [relPath, spec] of Object.entries(PREVIEW_SVGS)) {
  const fullPath = path.join(rootDir, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, renderPreviewSvg(spec), 'utf8');
}

const iconPath = path.join(rootDir, 'icon.svg');
if (!fs.existsSync(iconPath)) {
  fs.writeFileSync(iconPath, DEFAULT_FAVICON_SVG, 'utf8');
}

// 4. Assemble clean static production output in dist/ (for Vercel & Netlify)
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const staticFiles = [
  'index.html',
  'freelance.html',
  'world.html',
  'admin.html',
  'animations.js',
  'footer-crowd.js',
  'footer-crowd.css',
  'landing-scroll.css',
  'bg.jpg',
  'grain.png',
  'icon.svg',
  'robots.txt',
];

for (const file of staticFiles) {
  const srcFile = path.join(rootDir, file);
  if (fs.existsSync(srcFile)) {
    fs.copyFileSync(srcFile, path.join(distDir, file));
  }
}

const staticDirs = [
  '_next',
  'scrollcraft',
  'footer',
  'vendor',
  'public-gen',
  'assets',
];

for (const dir of staticDirs) {
  copyDirRecursive(path.join(rootDir, dir), path.join(distDir, dir));
}

// Netlify clean URL redirects (scoped explicitly so /api/* and static assets never return HTML)
const netlifyRedirects = [
  '/admin /admin.html 200',
  '/admin/ /admin.html 200',
  '/freelance /freelance.html 200',
  '/freelance/ /freelance.html 200',
  '/world /world.html 200',
  '/world/ /world.html 200',
  '',
].join('\n');
fs.writeFileSync(path.join(distDir, '_redirects'), netlifyRedirects, 'utf8');

// Netlify headers
const netlifyHeaders = `/admin
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

/admin.html
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

/public-gen/*
  Cache-Control: no-cache, must-revalidate

/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
`;
fs.writeFileSync(path.join(distDir, '_headers'), netlifyHeaders, 'utf8');

console.log('Client bundles built to public-gen/, vendor/gsap/ synced, and static site assembled in dist/.');
