/** The web player's production origin. */
export const PRODUCTION_ORIGIN = 'https://enweilo.github.io';

/** Its folder there, by either name its repository has gone by, in lower case. The origin is shared with everything else its owner hosts, which is not answered. */
export const SITE_PATHS = ['/au-lait/', '/bitchord/'];

/** The Vite dev server (app/vite.config.ts pins the port). */
const DEV_ORIGIN = 'http://localhost:5173';

/**
 * The web app origins this extension serves. Every message is checked against
 * this list, and it becomes externally_connectable (Chromium), the relay's
 * content-script matches (Firefox) and the DNR rules' initiatorDomains.
 *
 * The site always, and the dev server only when asked for (AULAIT_DEV=1), so
 * a published extension never answers a page on localhost. BITCHORD_SITE_ORIGINS (comma-separated) replaces the list. The
 * first origin is the one the popup and homepage_url link to.
 */
export const SITE_ORIGINS: string[] = (
  process.env.BITCHORD_SITE_ORIGINS ??
  [PRODUCTION_ORIGIN, ...(process.env.AULAIT_DEV === '1' ? [DEV_ORIGIN] : [])].join(',')
)
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

/**
 * Match patterns can't carry a port, so `http://localhost:5173` becomes
 * `http://localhost/*`. The exact origin, port included, is still enforced at
 * runtime against SITE_ORIGINS.
 */
export function matchPatternsFor(origins: string[]): string[] {
  return [...new Set(origins.map((o) => {
    const url = new URL(o);
    return `${url.protocol}//${url.hostname}/*`;
  }))];
}
