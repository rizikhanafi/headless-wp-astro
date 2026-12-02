/**
 * Site-level settings that are not content: navigation, social links, hero
 * slides and the contact address. Edit freely — these are plain constants.
 *
 * Post/page/portfolio content, categories and media all come from WordPress
 * via the REST API (see src/lib/wordpress.ts).
 */

const env = import.meta.env;

interface NavItem {
  label: string;
  url: string;
  target?: string | null;
}

export const config = {
  email: 'rizikhanafi@gmail.com',

  nav: [
    { label: 'Home', url: '/' },
    { label: 'Portfolio', url: '/portfolio' },
    { label: 'Journal', url: '/posts' },
    { label: 'About', url: '/about' },
  ] as NavItem[],

  social: [
    { label: 'GH', url: 'https://github.com/rizikhanafi' },
    { label: 'Threads', url: 'https://www.threads.net/@onlycode__' },
  ],

  heroSlides: [
    { src: '/assets/images/cakery.png', label: 'UI/UX Design', slug: 'ui-ux-design' },
    { src: '/assets/images/svelted.png', label: 'Web Development', slug: 'web-development' },
  ],

  postsPerPage: Number(env.WP_POSTS_PER_PAGE) || 7,

  /** REST API resource name of the portfolio custom post type. */
  portfolioType: env.WP_PORTFOLIO_TYPE || 'portfolio',
  /** REST API field/taxonomy name used on portfolio items. */
  projectTypeTaxonomy: env.WP_PROJECT_TYPE_TAXONOMY || 'project_type',
};

export type NavLink = (typeof config.nav)[number];
