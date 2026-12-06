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
  'jaks-case-study',
  'smartops',
  'resumelens',
  'cris',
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
    id: 'jaks-case-study',
    title: 'Workflow Automation',
    category: 'JAKS & Associates · Professional case study',
    summary:
      'From a recurring manual task to a deployed web application. I handled the project end to end, from gathering requirements and finding a solution to implementation and deployment.',
    details:
      'A recurring internal workflow required hours of repetitive manual work each month. I gathered requirements, designed and built a reliable Python & Django web application backed by MySQL, and deployed it on a Hostinger VPS.\n\nThe team moved from ~60 hours/month of manual processing to a workflow completed in ~10 minutes.',
    stack: ['Python', 'Django', 'MySQL', 'Hostinger VPS'],
    outcome: 'Reduced monthly effort from ~60 hours to ~10 minutes',
    liveUrl: '',
    sourceUrl: '',
    demoUrl: '',
    thumbnailUrl: '',
    thumbnailFileName: '',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
    isBuiltIn: true,
    updatedAtMs: 0,
  },
  {
    id: 'smartops',
    title: 'SmartOps',
    category: 'Dual-engine AI workspace',
    summary:
      'A multi-workspace AI platform using LangGraph state routing for deterministic CSV analysis and semantic PDF retrieval.',
    details:
      'A unified, session-isolated workspace that intelligently orchestrates queries between a Pandas-driven calculation sandbox and an unstructured PDF semantic search pipeline. Features stateful multi-session memory to prevent data leakage, automatic token-safe summarization, and a containerized FastAPI backend deployed via Docker and Render, alongside a Next.js 14 frontend.\n\nSession isolation: parallel isolated document workspaces without data leakage.\n\nDeployment: Vercel frontend, Docker and Render backend, Qdrant Cloud.',
    stack: [
      'FastAPI',
      'Next.js 14',
      'TypeScript',
      'LangGraph',
      'Qdrant',
      'Pandas',
      'Gemini API',
      'Docker',
    ],
    outcome: '',
    liveUrl: 'https://smart-ops-eight.vercel.app/',
    sourceUrl: 'https://github.com/prxshxnt-dev/SmartOps',
    demoUrl: '',
    thumbnailUrl: '/assets/previews/smartops-screenshot.svg',
    thumbnailFileName: 'smartops-screenshot.svg',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
    isBuiltIn: true,
    updatedAtMs: 0,
  },
  {
    id: 'resumelens',
    title: 'ResumeLens',
    category: 'Semantic recruitment',
    summary:
      'An AI-powered placement platform for automated resume coaching and smart candidate matching',
    details:
      "ResumeLens is an AI-powered recruitment platform that revolutionizes university placements using semantic vector matching and generative AI coaching. Built with Django, ChromaDB, and Google Gemini, it provides students with actionable resume feedback while equipping recruiters with a powerful 'Chat with Resume' RAG interface to instantly discover top talent.\n\nScreening time reduced from hours to under 30 seconds.",
    stack: [
      'Python',
      'Django',
      'Gemini API',
      'RAG',
      'Sentence Transformers',
      'ChromaDB',
    ],
    outcome: '40% reduction in token usage',
    liveUrl: '',
    sourceUrl: 'https://github.com/prxshxnt-dev/ResumeLens',
    demoUrl: 'https://www.loom.com/share/edaf4624a1364f6f98a20c7f1ce7cb69',
    thumbnailUrl: '/assets/previews/resumelens-screenshot.svg',
    thumbnailFileName: 'resumelens-screenshot.svg',
    projectFileUrl: '',
    projectFileName: '',
    projectFileSize: 0,
    isBuiltIn: true,
    updatedAtMs: 0,
  },
  {
    id: 'cris',
    title: 'CRIS',
    category: 'Predictive analytics',
    summary: 'Customer Retention Intelligence System for predicting churn.',
    details:
      'An end-to-end predictive analytics engine that identifies at-risk customers using Random Forest classification. By implementing SMOTE to handle class imbalance and fine-tuning decision thresholds, the system delivers a 94% accuracy rate, allowing businesses to execute proactive retention strategies before churn occurs.\n\nSupports proactive customer retention strategies.',
    stack: ['Python', 'Pandas', 'Scikit-learn', 'Random Forest', 'SMOTE', 'Streamlit'],
    outcome: '79% recall for high-risk customer detection',
    liveUrl: '',
    sourceUrl:
      'https://github.com/prxshxnt-dev/Customer-Retention-Intelligence-System',
    demoUrl: '',
    thumbnailUrl: '/assets/previews/cris-screenshot.svg',
    thumbnailFileName: 'cris-screenshot.svg',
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

  const activeIds = chosenIndex
    ? chosenIndex.projectIds.filter((id) => isValidProjectId(id))
    : [...BUILT_IN_PROJECT_IDS];

  const deletedDefaultIds = chosenIndex
    ? chosenIndex.deletedDefaultIds.filter((id) => isBuiltInProjectId(id))
    : [];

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
