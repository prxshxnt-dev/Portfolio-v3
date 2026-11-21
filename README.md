# Prashant Kumar — Developer Portfolio

Personal portfolio website for **Prashant Kumar** — Web Developer & Custom ROM Porter.

Built with a focus on clean editorial typography, smooth scroll animations, an interactive hand-drawn animated crowd footer, and a built-in admin panel for managing portfolio projects and media assets.

---

## Features

- **Portfolio & Freelance Pages** — Dedicated home (`index.html`), freelance (`freelance.html`), and world (`world.html`) pages with smooth GSAP-powered motion and responsive layouts across mobile, tablet, and desktop.
- **Animated Cartoon Crowd Footer** — Hand-inked black-and-white SVG crowd walking smoothly in opposing lanes with a 3-plane depth composition (half the crowd passing behind the centered standing portrait and half in front), subtle idle animations (blinking, head tilts, hand/prop motion), click-to-pause/resume, and full `prefers-reduced-motion` support.
- **Admin Dashboard (`/admin`)** — Protected admin panel supporting Google Sign-In and password access to:
  - Create, edit, and delete portfolio projects
  - Upload and update project thumbnails and files
  - Upload and swap the standing portrait displayed in the footer
- **Firebase & Express Backend** — Real-time asset and project persistence backed by Firebase Firestore and an Express server.

---

## Tech Stack

- **Frontend:** HTML5, CSS3, TypeScript, Vanilla JS, GSAP
- **Backend:** Node.js, Express
- **Database & Auth:** Firebase Authentication & Cloud Firestore
- **Bundler & Tooling:** esbuild, ESLint

---

## Project Structure

```text
├── index.html          # Main portfolio page
├── freelance.html      # Freelance services page
├── admin.html          # Admin dashboard for managing projects & media
├── server.js           # Express server & API routes
├── animations.js       # Page interactions & motion scripts
├── footer-crowd.js     # Animated SVG crowd engine
├── footer-crowd.css    # Crowd layout, depth layering & idle animations
├── src/                # TypeScript client modules (Firebase, admin, site assets)
├── scripts/            # Client build scripts (esbuild)
├── firestore.rules     # Firestore security rules
└── public/             # Static media & uploaded assets
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)

### Installation & Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Build client bundles
npm run build

# 3. Start the server (runs on http://localhost:3000)
npm run dev
```

### Linting

```bash
npm run lint
```

---

## Author

**Prashant Kumar**

- Email: `meinkxun@gmail.com`

---

© Prashant Kumar. All rights reserved.