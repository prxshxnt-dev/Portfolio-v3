export interface PortfolioProject {
  id: string;
  title: string;
  category: string;
  summary: string;
  details: string;
  stack: string[];
  outcome: string;
  liveUrl: string;
  sourceUrl: string;
  demoUrl: string;
  thumbnailUrl: string;
  thumbnailFileName: string;
  projectFileUrl: string;
  projectFileName: string;
  projectFileSize: number;
  isBuiltIn: boolean;
  updatedAtMs?: number;
}

export interface ProjectsIndexState {
  projectIds: string[];
  deletedDefaultIds: string[];
  updatedAtMs: number;
}

export const BUILT_IN_PROJECT_IDS = [
  'swarr',
  'skyhub',
] as const;

export const PROJECT_CONSTRAINTS = {
  maxProjects: 20,
  maxDeletedDefaults: 10,
  maxIdLen: 64,
  maxTitleLen: 120,
  maxCategoryLen: 120,
  maxSummaryLen: 600,
  maxDetailsLen: 4000,
  maxStackItems: 16,
  maxStackItemLen: 60,
  maxOutcomeLen: 200,
  maxUrlLen: 500,
  maxThumbnailLen: 360000,
  maxFileLen: 360000,
  maxFileNameLen: 160,
  idPattern: /^[a-zA-Z0-9_-]{1,64}$/,
  httpUrlPattern: /^https?:\/\/.+/,
  thumbnailPattern:
    /^(\/assets\/previews\/[a-zA-Z0-9._-]+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/,
  projectFilePattern:
    /^(https?:\/\/.+|data:(application\/pdf|application\/zip|application\/x-zip-compressed|application\/json|text\/plain|text\/markdown|application\/octet-stream);base64,[A-Za-z0-9+/=]+)$/,
} as const;

const FORBIDDEN_IDS = new Set(['__proto__', 'constructor', 'prototype']);

export const DEFAULT_PROJECTS: readonly PortfolioProject[] = [
  {
    id: 'swarr',
    title: 'Swarr',
    category: 'Android music client',
    summary:
      'Swarr is an independently branded Android music client built on an upstream open-source codebase.',
    details:
      'Swarr is an independently branded Android music client built on an upstream open-source codebase. This repository contains the complete Android project: application code, shared modules, playback and lyrics components, provider integrations, build configuration, and project documentation.',
    stack: ['Kotlin'],
    outcome: '',
    liveUrl: 'https://swarr-website.sachit1751.workers.dev',
    sourceUrl: 'https://github.com/prxshxnt-dev/Swarr',
    demoUrl: '',
    thumbnailUrl: '/assets/previews/swarr-preview.jpg',
    thumbnailFileName: 'swarr-preview.jpg',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
    isBuiltIn: true,
    updatedAtMs: 0,
  },
  {
    id: 'skyhub',
    title: 'SkyHub',
    category: 'Android customization platform',
    summary:
      'Erroxx is a modern and feature-rich platform created for Android enthusiasts, developers, and customization lovers who want everything organized in one place.',
    details:
      'Erroxx is a modern and feature-rich platform created for Android enthusiasts, developers, and customization lovers who want everything organized in one place. Designed with a clean and visually appealing interface, the website focuses on providing a smooth and fast browsing experience while maintaining a premium aesthetic. Whether you are looking for custom ROMs, rooting resources, modules, guides, tweaks, or useful Android-related content, Erroxx aims to simplify access to everything through an easy-to-navigate layout.\n\nThe platform is built to support users who enjoy exploring the full potential of their devices. From performance optimization and personalization to software modifications and advanced Android tools, Erroxx delivers content in a structured and user-friendly manner. Every section is carefully designed to make discovering resources effortless while ensuring that users can quickly find the files, guides, or information they need without unnecessary clutter.\n\nErroxx also focuses heavily on modern web design and responsiveness, ensuring the site works smoothly across desktops, tablets, and mobile devices. The combination of minimalistic UI elements, smooth transitions, and optimized performance creates an immersive experience that feels both professional and futuristic. The platform continuously evolves with new updates, resources, and improvements to provide users with the best possible experience.\n\nMore than just a website, Erroxx represents a growing community-driven hub where technology, creativity, and customization come together. It is a destination for users who enjoy pushing boundaries, experimenting with Android modifications, and staying updated with the latest developments in the custom Android ecosystem.',
    stack: [],
    outcome: '',
    liveUrl: 'https://erroxx.netlify.app/',
    sourceUrl: '',
    demoUrl: '',
    thumbnailUrl: '/assets/previews/skyhub-preview.jpg',
    thumbnailFileName: 'skyhub-preview.jpg',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
    isBuiltIn: true,
    updatedAtMs: 0,
  },
];

export function getDefaultProject(id: string): PortfolioProject | null {
  const found = DEFAULT_PROJECTS.find((p) => p.id === id);
  return found ? { ...found, stack: [...found.stack] } : null;
}

export function isBuiltInProjectId(id: string): boolean {
  return (BUILT_IN_PROJECT_IDS as readonly string[]).includes(id);
}

export function isValidProjectId(id: string): boolean {
  return (
    typeof id === 'string' &&
    !FORBIDDEN_IDS.has(id) &&
    PROJECT_CONSTRAINTS.idPattern.test(id)
  );
}

export function slugifyProjectId(title: string, existingIds: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44) || 'project';
  let candidate = base;
  if (FORBIDDEN_IDS.has(candidate)) candidate = `proj-${candidate}`;
  let suffix = 2;
  while (existingIds.has(candidate) || FORBIDDEN_IDS.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export function isValidOptionalHttpUrl(val: string): boolean {
  if (typeof val !== 'string' || val.length > PROJECT_CONSTRAINTS.maxUrlLen) return false;
  if (val === '') return true;
  if (!PROJECT_CONSTRAINTS.httpUrlPattern.test(val)) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidThumbnailUrl(val: string): boolean {
  if (typeof val !== 'string' || val.length > PROJECT_CONSTRAINTS.maxThumbnailLen) {
    return false;
  }
  return val === '' || PROJECT_CONSTRAINTS.thumbnailPattern.test(val);
}

export function isValidProjectFileUrl(val: string): boolean {
  if (typeof val !== 'string' || val.length > PROJECT_CONSTRAINTS.maxFileLen) {
    return false;
  }
  if (val === '') return true;
  if (val.startsWith('http://') || val.startsWith('https://')) {
    return isValidOptionalHttpUrl(val);
  }
  return PROJECT_CONSTRAINTS.projectFilePattern.test(val);
}

export function validateProjectPayload(project: PortfolioProject): string | null {
  if (!isValidProjectId(project.id)) {
    return 'Invalid project ID.';
  }
  if (!project.title.trim() || project.title.length > PROJECT_CONSTRAINTS.maxTitleLen) {
    return `Project title is required (max ${PROJECT_CONSTRAINTS.maxTitleLen} characters).`;
  }
  if (
    !project.category.trim() ||
    project.category.length > PROJECT_CONSTRAINTS.maxCategoryLen
  ) {
    return `Category / subtitle is required (max ${PROJECT_CONSTRAINTS.maxCategoryLen} characters).`;
  }
  if (
    !project.summary.trim() ||
    project.summary.length > PROJECT_CONSTRAINTS.maxSummaryLen
  ) {
    return `Short summary is required (max ${PROJECT_CONSTRAINTS.maxSummaryLen} characters).`;
  }
  if (project.details.length > PROJECT_CONSTRAINTS.maxDetailsLen) {
    return `Detailed description exceeds ${PROJECT_CONSTRAINTS.maxDetailsLen} characters.`;
  }
  if (
    !Array.isArray(project.stack) ||
    project.stack.length > PROJECT_CONSTRAINTS.maxStackItems ||
    project.stack.some(
      (item) => typeof item !== 'string' || item.length === 0 || item.length > PROJECT_CONSTRAINTS.maxStackItemLen
    )
  ) {
    return `Tech stack allows up to ${PROJECT_CONSTRAINTS.maxStackItems} tags (max ${PROJECT_CONSTRAINTS.maxStackItemLen} chars each).`;
  }
  if (project.outcome.length > PROJECT_CONSTRAINTS.maxOutcomeLen) {
    return `Outcome text exceeds ${PROJECT_CONSTRAINTS.maxOutcomeLen} characters.`;
  }
  if (!isValidOptionalHttpUrl(project.liveUrl)) {
    return 'Live App URL must start with https:// or http://.';
  }
  if (!isValidOptionalHttpUrl(project.sourceUrl)) {
    return 'Source / GitHub URL must start with https:// or http://.';
  }
  if (!isValidOptionalHttpUrl(project.demoUrl)) {
    return 'Demo URL must start with https:// or http://.';
  }
  if (!isValidThumbnailUrl(project.thumbnailUrl)) {
    return 'Project thumbnail is invalid or exceeds the 350 KB optimized limit.';
  }
  if (project.thumbnailFileName.length > PROJECT_CONSTRAINTS.maxFileNameLen) {
    return 'Thumbnail file name is too long.';
  }
  if (!isValidProjectFileUrl(project.projectFileUrl)) {
    return 'Project file must be a valid HTTPS link or supported file (PDF, ZIP, JSON, TXT, MD) under 350 KB.';
  }
  if (project.projectFileName.length > PROJECT_CONSTRAINTS.maxFileNameLen) {
    return 'Project file name is too long.';
  }
  if (
    !Number.isInteger(project.projectFileSize) ||
    project.projectFileSize < 0 ||
    project.projectFileSize > PROJECT_CONSTRAINTS.maxFileLen
  ) {
    return 'Project file size is out of bounds.';
  }
  return null;
}

export interface RawProjectRecord extends Partial<PortfolioProject> {
  deletedAtMs?: number;
}

export function normalizeRawProject(
  id: string,
  raw: RawProjectRecord | null | undefined
): PortfolioProject | null {
  if (!raw || typeof raw !== 'object' || typeof raw.title !== 'string') return null;
  const normalized: PortfolioProject = {
    id,
    title: String(raw.title || '').trim(),
    category: String(raw.category || '').trim(),
    summary: String(raw.summary || '').trim(),
    details: String(raw.details || ''),
    stack: Array.isArray(raw.stack)
      ? raw.stack
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(0, PROJECT_CONSTRAINTS.maxStackItems)
      : [],
    outcome: String(raw.outcome || '').trim(),
    liveUrl: String(raw.liveUrl || '').trim(),
    sourceUrl: String(raw.sourceUrl || '').trim(),
    demoUrl: String(raw.demoUrl || '').trim(),
    thumbnailUrl: String(raw.thumbnailUrl || '').trim(),
    thumbnailFileName: String(raw.thumbnailFileName || '').trim(),
    projectFileUrl: String(raw.projectFileUrl || '').trim(),
    projectFileName: String(raw.projectFileName || '').trim(),
    projectFileSize:
      typeof raw.projectFileSize === 'number' && Number.isFinite(raw.projectFileSize)
        ? Math.max(0, Math.round(raw.projectFileSize))
        : 0,
    isBuiltIn: Boolean(raw.isBuiltIn ?? isBuiltInProjectId(id)),
    updatedAtMs: typeof raw.updatedAtMs === 'number' ? raw.updatedAtMs : 1,
  };
  return validateProjectPayload(normalized) === null ? normalized : null;
}

export function resolveMergedProjects(params: {
  fsIndex: ProjectsIndexState | null;
  srvIndex: ProjectsIndexState | null;
  fsProjects: Record<string, PortfolioProject | null>;
  srvProjects: Record<string, RawProjectRecord | null>;
}): { projects: PortfolioProject[]; deletedDefaultIds: string[]; hasCustomState: boolean } {
  const { fsIndex, srvIndex, fsProjects, srvProjects } = params;

  // Choose freshest index between Firestore and Server
  let chosenIndex: ProjectsIndexState | null = null;
  if (fsIndex && srvIndex) {
    chosenIndex = srvIndex.updatedAtMs >= fsIndex.updatedAtMs ? srvIndex : fsIndex;
  } else {
    chosenIndex = srvIndex || fsIndex || null;
  }

  const deletedDefaultIds = chosenIndex
    ? chosenIndex.deletedDefaultIds.filter((id) => isBuiltInProjectId(id))
    : [];

  let activeIds: string[];
  if (chosenIndex) {
    const baseIds = chosenIndex.projectIds.filter((id) => isValidProjectId(id));
    const missingNewBuiltIns = BUILT_IN_PROJECT_IDS.filter(
      (id) => !baseIds.includes(id) && !deletedDefaultIds.includes(id)
    );
    activeIds = [...missingNewBuiltIns, ...baseIds];
  } else {
    activeIds = [...BUILT_IN_PROJECT_IDS];
  }

  const resolved: PortfolioProject[] = [];
  let hasCustomOverrides = Boolean(chosenIndex);

  for (const id of activeIds) {
    const fsRec = fsProjects[id] || null;
    const srvRaw = srvProjects[id] || null;
    const srvDel = srvRaw?.deletedAtMs || 0;
    const srvTime = srvRaw?.updatedAtMs || 0;
    const fsTime = fsRec?.updatedAtMs || 0;

    if (srvDel > 0 && srvDel >= fsTime && srvDel >= srvTime) {
      hasCustomOverrides = true;
      continue;
    }

    const srvRec = normalizeRawProject(id, srvRaw);
    let chosen: PortfolioProject | null = null;

    if (srvRec && fsRec) {
      chosen = (srvRec.updatedAtMs || 0) >= (fsRec.updatedAtMs || 0) ? srvRec : fsRec;
      hasCustomOverrides = true;
    } else if (srvRec) {
      chosen = srvRec;
      hasCustomOverrides = true;
    } else if (fsRec) {
      chosen = fsRec;
      hasCustomOverrides = true;
    } else {
      chosen = getDefaultProject(id);
    }

    if (chosen) {
      resolved.push(chosen);
    }
  }

  return {
    projects: resolved,
    deletedDefaultIds,
    hasCustomState: hasCustomOverrides,
  };
}
