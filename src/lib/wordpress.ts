/**
 * WordPress REST API (v2) data layer.
 *
 * Everything runs at build time in static (SSG) mode. Content comes only from
 * WordPress — there is no demo fallback. A missing WP_URL or a failed request
 * fails the build with a clear error instead of silently showing other data.
 */
import { config } from '../config';
import type {
  ContentItem,
  ImageField,
  Paged,
  SiteInfo,
  Term,
  TermMaps,
  WPTermRaw,
  WPItem,
} from './types';

// Local WordPress installs often use a self-signed certificate that Node does
// not trust. Opt in with WP_INSECURE_TLS=true for local development only.
if (String(import.meta.env.WP_INSECURE_TLS || '').toLowerCase() === 'true') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  console.warn('[wp] WP_INSECURE_TLS=true — TLS certificate verification is disabled for this build.');
}

const WP_URL = String(import.meta.env.WP_URL || '').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;

function wpUrl(): string {
  if (!WP_URL) {
    throw new Error('[wp] WP_URL is not set. Add it to .env, e.g. WP_URL=https://your-site.com');
  }
  return WP_URL;
}

/* -------------------------------------------------------------------------- */
/* Small text helpers                                                         */
/* -------------------------------------------------------------------------- */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  bull: '•',
  copy: '©',
  reg: '®',
  trade: '™',
};

function fromCodePoint(code: number): string {
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

/** Decode the HTML entities WordPress commonly emits in titles and excerpts. */
export function decodeHtml(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .replace(/&#(\d+);/g, (_match, code: string) => fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) => fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

/** Remove HTML tags and collapse whitespace. */
export function stripHtml(input: string | undefined | null): string {
  if (!input) return '';
  return decodeHtml(input.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanExcerpt(input: string | undefined | null): string {
  return stripHtml(input)
    .replace(/\s*(\[…\]|\.\.\.|Read more|Continue reading)\s*$/i, '')
    .trim();
}

/** Format a WP date for display in UTC so builds stay deterministic. */
export function formatDate(date: string | undefined | null): string | null {
  if (!date) return null;
  // WP sends dates like "2026-05-20T10:00:00" with no zone. Treat them as UTC
  // so the displayed day does not depend on the machine building the site.
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(date) ? `${date}Z` : date;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

const byDateDesc = (a: ContentItem, b: ContentItem) => b.date.localeCompare(a.date);

/* -------------------------------------------------------------------------- */
/* Low-level request                                                          */
/* -------------------------------------------------------------------------- */

interface CollectionResult<T> {
  items: T[];
  totalPages: number;
  total: number;
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: { code?: string } }).cause;
    return cause?.code ? `${error.message} (${cause.code})` : error.message;
  }
  return String(error);
}

async function getCollection<T>(
  resource: string,
  params: Record<string, string | number> = {},
  options: { optional?: boolean } = {},
): Promise<CollectionResult<T>> {
  const base = wpUrl();
  const url = new URL(`${base}/wp-json/wp/v2/${resource}`);
  url.searchParams.set('_embed', '1');
  url.searchParams.set('per_page', '100');
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(
      `[wp] Cannot reach WordPress at ${base}: ${describeError(error)}. ` +
        `Check WP_URL and that ${base}/wp-json responds.`,
    );
  }

  if (!response.ok) {
    // Optional custom resources (e.g. a portfolio post type not registered yet)
    // may legitimately return 404. Everything else is a real build error.
    if (options.optional && response.status === 404) {
      console.warn(`[wp] Optional resource "${resource}" not found (404) — skipping.`);
      return { items: [], totalPages: 1, total: 0 };
    }
    throw new Error(`[wp] GET ${resource} → ${response.status} ${response.statusText} (${url})`);
  }

  try {
    const items = (await response.json()) as T[];
    return {
      items,
      totalPages: Math.max(1, Number(response.headers.get('X-WP-TotalPages') || 1)),
      total: Number(response.headers.get('X-WP-Total') || items.length),
    };
  } catch (error) {
    throw new Error(`[wp] Could not parse response from ${resource}: ${describeError(error)}`);
  }
}

/* -------------------------------------------------------------------------- */
/* Taxonomy maps                                                              */
/* -------------------------------------------------------------------------- */

let termMapsCache: Promise<TermMaps> | null = null;

export function getTermMaps(): Promise<TermMaps> {
  // During development, re-fetch on every render so newly registered
  // taxonomies/terms appear without restarting the dev server. Static builds
  // cache once, since the process fetches each page just once.
  if (import.meta.env.DEV) return loadTermMaps();
  if (!termMapsCache) termMapsCache = loadTermMaps();
  return termMapsCache;
}

async function loadTermMaps(): Promise<TermMaps> {
  const [categories, tags, types] = await Promise.all([
    getCollection<WPTermRaw>('categories', { per_page: 100 }),
    getCollection<WPTermRaw>('tags', { per_page: 100 }, { optional: true }),
    getCollection<WPTermRaw>(config.projectTypeTaxonomy, { per_page: 100 }, { optional: true }),
  ]);

  const toMap = (terms: WPTermRaw[]) => new Map(terms.map((term) => [term.id, term]));
  return {
    categories: toMap(categories.items),
    tags: toMap(tags.items),
    projectTypes: toMap(types.items),
  };
}

function toTerm(raw: WPTermRaw): Term {
  return {
    id: raw.id,
    name: decodeHtml(raw.name),
    slug: raw.slug,
    description: stripHtml(raw.description ?? ''),
    count: raw.count ?? 0,
  };
}

function resolveTerms(ids: number[] | undefined, map: Map<number, WPTermRaw>): Term[] {
  if (!ids?.length) return [];
  return ids
    .map((id) => map.get(id))
    .filter((raw): raw is WPTermRaw => Boolean(raw))
    .map(toTerm);
}

/* -------------------------------------------------------------------------- */
/* Normalisation                                                              */
/* -------------------------------------------------------------------------- */

type Kind = 'posts' | 'portfolio' | 'pages';

function extractImage(raw: WPItem): ImageField | null {
  const media = raw._embedded?.['wp:featuredmedia']?.[0];
  if (!media?.source_url) return null;

  const sizes = Object.values(media.media_details?.sizes ?? {}).filter(
    (size) => size.source_url,
  );
  const srcset = sizes.length
    ? sizes.map((size) => `${size.source_url} ${size.width ?? 0}w`).join(', ')
    : undefined;

  return {
    url: media.source_url,
    alt: decodeHtml(media.alt_text || ''),
    width: media.media_details?.width,
    height: media.media_details?.height,
    srcset,
  };
}

function normalize(raw: WPItem, kind: Kind, maps: TermMaps): ContentItem {
  const route =
    kind === 'posts'
      ? `/posts/${raw.slug}`
      : kind === 'portfolio'
        ? `/portfolio/${raw.slug}`
        : `/${raw.slug}`;

  let terms: Term[] = [];
  if (kind === 'posts') terms = resolveTerms(raw.categories, maps.categories);
  if (kind === 'portfolio') {
    terms = resolveTerms(raw[config.projectTypeTaxonomy] as number[] | undefined, maps.projectTypes);
  }

  return {
    id: raw.id,
    slug: raw.slug,
    title: decodeHtml(stripHtml(raw.title?.rendered ?? '')),
    content: raw.content?.rendered ?? '',
    excerpt: cleanExcerpt(raw.excerpt?.rendered ?? ''),
    date: raw.date ?? '',
    image: extractImage(raw),
    terms,
    url: route,
  };
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export async function getSiteInfo(): Promise<SiteInfo> {
  const base = wpUrl();
  let response: Response;
  try {
    response = await fetch(`${base}/wp-json`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(
      `[wp] Cannot reach WordPress at ${base}: ${describeError(error)}. Check WP_URL.`,
    );
  }
  if (!response.ok) {
    throw new Error(`[wp] Site info → ${response.status} ${response.statusText} (${base}/wp-json)`);
  }

  const data = (await response.json()) as {
    name?: string;
    description?: string;
    url?: string;
  };
  return {
    name: decodeHtml(data.name) || 'Site',
    description: stripHtml(data.description) || '',
    url: data.url || base,
  };
}

export async function getPosts(
  options: { perPage?: number; page?: number; categorySlug?: string; search?: string } = {},
): Promise<Paged<ContentItem>> {
  const perPage = options.perPage ?? config.postsPerPage;
  const page = options.page ?? 1;

  const params: Record<string, string | number> = {
    per_page: perPage,
    page,
    orderby: 'date',
    order: 'desc',
  };
  if (options.categorySlug) {
    const maps = await getTermMaps();
    const category = [...maps.categories.values()].find(
      (term) => term.slug === options.categorySlug,
    );
    if (!category) return { items: [], totalPages: 1, total: 0 };
    params.categories = category.id;
  }
  if (options.search) params.search = options.search;

  const result = await getCollection<WPItem>('posts', params);
  const maps = await getTermMaps();
  return {
    items: result.items.map((item) => normalize(item, 'posts', maps)),
    totalPages: result.totalPages,
    total: result.total,
  };
}

/** Fetch every post (used for prev/next navigation). */
export async function getAllPosts(limit = 100): Promise<ContentItem[]> {
  const all: WPItem[] = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages && page <= 10) {
    const result = await getCollection<WPItem>('posts', { per_page: 100, page });
    all.push(...result.items);
    totalPages = result.totalPages;
    page += 1;
  }
  const maps = await getTermMaps();
  const items = all.map((item) => normalize(item, 'posts', maps)).sort(byDateDesc);
  return items.slice(0, limit);
}

export async function getPostBySlug(slug: string): Promise<ContentItem | null> {
  const result = await getCollection<WPItem>('posts', { slug, per_page: 1 });
  const raw = result.items[0];
  if (!raw) return null;
  const maps = await getTermMaps();
  return normalize(raw, 'posts', maps);
}

export async function getCategories(): Promise<Term[]> {
  const result = await getCollection<WPTermRaw>('categories', { per_page: 100 });
  return result.items.map(toTerm);
}

export async function getCategoryBySlug(slug: string): Promise<Term | null> {
  const terms = await getCategories();
  return terms.find((term) => term.slug === slug) ?? null;
}

export async function getPostsByCategory(slug: string): Promise<{ term: Term | null; posts: ContentItem[] }> {
  const term = await getCategoryBySlug(slug);
  if (!term) return { term: null, posts: [] };
  const { items } = await getPosts({ perPage: 100, categorySlug: slug });
  return { term, posts: items };
}

export async function getPages(): Promise<ContentItem[]> {
  const result = await getCollection<WPItem>('pages', { per_page: 100 });
  const maps = await getTermMaps();
  return result.items.map((item) => normalize(item, 'pages', maps));
}

export async function getPageBySlug(slug: string): Promise<ContentItem | null> {
  const result = await getCollection<WPItem>('pages', { slug, per_page: 1 });
  const raw = result.items[0];
  if (!raw) return null;
  const maps = await getTermMaps();
  return normalize(raw, 'pages', maps);
}

export async function getPortfolio(limit = 50): Promise<ContentItem[]> {
  const result = await getCollection<WPItem>(
    config.portfolioType,
    { per_page: limit },
    { optional: true },
  );
  const maps = await getTermMaps();
  return result.items.map((item) => normalize(item, 'portfolio', maps)).sort(byDateDesc);
}

export async function getAllPortfolio(limit = 100): Promise<ContentItem[]> {
  return getPortfolio(limit);
}

export async function getPortfolioBySlug(slug: string): Promise<ContentItem | null> {
  const result = await getCollection<WPItem>(
    config.portfolioType,
    { slug, per_page: 1 },
    { optional: true },
  );
  const raw = result.items[0];
  if (!raw) return null;
  const maps = await getTermMaps();
  return normalize(raw, 'portfolio', maps);
}

export async function getProjectTypes(): Promise<Term[]> {
  const result = await getCollection<WPTermRaw>(
    config.projectTypeTaxonomy,
    { per_page: 100 },
    { optional: true },
  );
  return result.items.map(toTerm);
}
