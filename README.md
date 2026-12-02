# Headless WordPress + Astro

A clean, static Astro starter that pulls content from WordPress through the built-in **WP REST API**. It keeps the portfolio design (hero slider, scroll reveals, animated archive filters, contact section) but has no CMS-specific runtime, no database, no React and no server adapter.

## What's where

| Path | Purpose |
|---|---|
| `src/lib/wordpress.ts` | All WordPress REST API calls + normalisation to simple view models |
| `src/lib/types.ts` | Normalised `ContentItem` / `Term` / `ImageField` shapes |
| `src/config.ts` | Navigation, social links, hero slides, contact email, post type names |
| `src/pages/` | Routes (see below) |
| `src/styles/` | Site CSS (unchanged design) + `content.css` for WP editor HTML |
| `src/scripts/` | GSAP / Lenis / scroll-reveal and archive-filter interactions |
| `public/assets/` | Fonts, images and the reel video |

## Routes

- `/` — home (hero, reel, statement, latest work)
- `/portfolio` and `/portfolio/:slug` — portfolio archive and single project
- `/posts`, `/posts/page/:page` and `/posts/:slug` — journal with static pagination
- `/category/:slug` — category archive
- `/about` — WordPress page with slug `about`
- `/contact` — contact section (prototype form)
- `404` — fallback

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and set your WordPress URL:

   ```env
   WP_URL=https://your-wordpress-site.com
   SITE_URL=https://your-frontend-domain.com
   ```

   If your local WordPress site uses a self-signed certificate that Node rejects, add `WP_INSECURE_TLS=true` for local development only. The preferred production fix is `NODE_EXTRA_CA_CERTS` pointing at your certificate.

3. Build and preview:

   ```bash
   npm run build
   npm run preview
   ```

`WP_URL` is required. There is no demo fallback — a missing URL or a failed WordPress request fails the build with a clear error instead of showing other content.

## WordPress side

The REST API is built in — **no plugin is required** for posts, pages, categories, tags and media.

- **Posts** → `/wp-json/wp/v2/posts`
- **Pages** → `/wp-json/wp/v2/pages` (create a page with slug `about`)
- **Categories** → `/wp-json/wp/v2/categories`
- **Featured images** → fetched via `_embed` from `/wp-json/wp/v2/media`

### Portfolio projects

Portfolio items are expected as a custom post type named `portfolio` at `/wp-json/wp/v2/portfolio`, with a taxonomy named `project_type` for the archive filters.

You can register these with a small plugin or a tool such as Custom Post Type UI. Make sure both are set to `show_in_rest => true` and `public => true`. If your names differ, override them in `.env`:

```env
WP_PORTFOLIO_TYPE=work
WP_PROJECT_TYPE_TAXONOMY=discipline
```

If the portfolio post type is not available, those sections simply render empty — the rest of the site still builds.

## Content editing notes

- Titles, excerpts and category names are HTML-decoded before display.
- Post/project body content is rendered as HTML from WordPress (`content.rendered`). WordPress is treated as trusted editorial content; sanitise on the server if you ever accept untrusted HTML.
- Featured images use the media item's `srcset` sizes when available.
- Dates are formatted in UTC so builds are deterministic.

## Static builds & updates

This is an SSG site: content is fetched at **build time**. After editing in WordPress, trigger a rebuild (for example a deploy hook from your host, or a WordPress webhook). There is no runtime WordPress dependency, so the built site can be hosted on any static host.

## Customising

- Navigation, socials, hero slides and the contact address live in `src/config.ts`.
- Site name and description come from the WordPress root endpoint (`/wp-json`) — edit them in WordPress under Settings → General.
- The optional `portfolio` post type / `project_type` taxonomy can be renamed via `WP_PORTFOLIO_TYPE` and `WP_PROJECT_TYPE_TAXONOMY` in `.env`. A 404 on those optional endpoints is skipped with a warning; all other WordPress errors stop the build.
- The contact form is a front-end prototype (see `src/components/ContactSection.astro`). Wire it to your own handler or a WordPress form plugin when ready.

## Scripts

- `npm run dev` — dev server
- `npm run build` — static build
- `npm run preview` — preview the build
- `npm run check` — Astro/TypeScript diagnostics
