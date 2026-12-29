/** The folder the app is served from: the site's build leaves it open, and is always opened at its foot (404.html sees to that). */
const site = import.meta.env.BASE_URL === './';
export const ROOT = site ? new URL('.', location.href).pathname : import.meta.env.BASE_URL;
if (site) {
  document.querySelector<HTMLLinkElement>('link[rel=icon]')?.setAttribute('href', `${ROOT}favicon.svg`);
  // Asked for by a page's own address, which came by way of 404.html: back to it, before the router looks.
  const to = new URLSearchParams(location.search).get('to');
  if (to) history.replaceState(null, '', ROOT + to.replace(/^[/\\]+/, ''));
}

/** Build-time configuration, from Vite's `VITE_*` environment variables. */
export const config = {
  /** Pinned in development by the manifest `key` (extension/wxt.config.ts). */
  chromiumExtensionId: import.meta.env.VITE_EXTENSION_ID_CHROMIUM || DEV_EXTENSION_ID,
  /** The extension packages (extension: `pnpm package` copies them into public/downloads). */
  extensionChromeUrl: import.meta.env.VITE_EXTENSION_CHROME_URL || `${ROOT}downloads/Au-Lait-Extension-Chrome.zip`,
  extensionFirefoxUrl: import.meta.env.VITE_EXTENSION_FIREFOX_URL || `${ROOT}downloads/Au-Lait-Extension-Firefox.zip`,
  /** The version the zips above hold, for the "update available" notice. */
  extensionManifestUrl: import.meta.env.VITE_EXTENSION_MANIFEST_URL || `${ROOT}downloads/extension.json`,
  androidAppUrl: import.meta.env.VITE_ANDROID_APP_URL || `${ROOT}../#get`,
  /** BitChord's Listen Together server. vite.config.ts refuses a production build without it. */
  partyServerUrl: import.meta.env.VITE_PARTY_SERVER_URL ?? '',
  /**
   * Running in the desktop app (desktop), whose preload sets this flag.
   * The app is its own bridge there, so nothing asks for the extension.
   */
  desktop: typeof window !== 'undefined' && !!(window as { bitchordDesktop?: unknown }).bitchordDesktop,
} as const;
