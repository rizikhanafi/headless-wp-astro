/** Normalised shapes used by components (independent of WordPress' raw JSON). */

export interface Term {
  id: number;
  name: string;
  slug: string;
  description: string;
  count: number;
}

export interface ImageField {
  url: string;
  alt: string;
  width?: number;
  height?: number;
  srcset?: string;
}

export interface ContentItem {
  id: number;
  slug: string;
  title: string;
  /** Raw HTML from WordPress `content.rendered` — render with `set:html`. */
  content: string;
  /** Plain-text excerpt. */
  excerpt: string;
  /** WordPress `date` (ISO 8601, no timezone). */
  date: string;
  image: ImageField | null;
  terms: Term[];
  /** Local route to this item on the Astro site. */
  url: string;
}

export interface Paged<T> {
  items: T[];
  totalPages: number;
  total: number;
}

export interface SiteInfo {
  name: string;
  description: string;
  url: string;
}

/** Minimal subset of a WP REST API attachment object. */
export interface WPMedia {
  id: number;
  source_url: string;
  alt_text?: string;
  caption?: { rendered?: string };
  media_details?: {
    width?: number;
    height?: number;
    sizes?: Record<string, { source_url?: string; width?: number; height?: number }>;
  };
}

/** Minimal subset of a WP REST API post/page/custom-post-type object. */
export interface WPItem {
  id: number;
  date: string;
  modified?: string;
  slug: string;
  link?: string;
  status?: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
  excerpt?: { rendered?: string };
  featured_media?: number;
  categories?: number[];
  tags?: number[];
  [key: string]: unknown;
  _embedded?: {
    'wp:featuredmedia'?: WPMedia[];
    'wp:term'?: Array<Array<WPTermRaw>>;
  };
}

export interface WPTermRaw {
  id: number;
  name: string;
  slug: string;
  description?: string;
  count?: number;
  taxonomy?: string;
}

export interface TermMaps {
  categories: Map<number, WPTermRaw>;
  tags: Map<number, WPTermRaw>;
  projectTypes: Map<number, WPTermRaw>;
}
