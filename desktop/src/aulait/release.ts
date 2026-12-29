import { isNewer, type AvailableUpdate, type InstallKind } from '../updateRelease';

/**
 * Au Lait's own updates: a branch of its repository that holds one release,
 * described by update.json. A file on GitHub can't be larger than 100 MB, so the
 * installer is kept in pieces that are put together again here, and the whole
 * is checked against its SHA-256 before it is run.
 */
const from = (repo: string) => `https://raw.githubusercontent.com/EnWeiLo/${repo}/olei-pc-update/`;
export const UPDATE_BASE = from('BitChord');
/** The repository's name, and the one it had: whichever answers is where the update is. */
export const UPDATE_BASES = [from('Au-Lait'), UPDATE_BASE];
export const PAGE = 'https://github.com/EnWeiLo/BitChord/tree/olei-pc-update';

export interface OwnRelease { version: string; notes: string | null; name: string; size: number; sha256: string; parts: string[]; /** Where it was read from. */ base?: string }

export function readOwn(value: unknown): OwnRelease | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const plain = (n: unknown): n is string => typeof n === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(n);
  if (typeof v.version !== 'string' || !/^\d+(\.\d+)*$/.test(v.version)) return null;
  if (!plain(v.name) || !v.name.endsWith('.exe') || !Array.isArray(v.parts) || !v.parts.length || !v.parts.every(plain)) return null;
  if (typeof v.size !== 'number' || v.size <= 0 || typeof v.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(v.sha256)) return null;
  return { version: v.version, notes: typeof v.notes === 'string' ? v.notes : null, name: v.name, size: v.size, sha256: v.sha256, parts: v.parts };
}

export function offered(release: OwnRelease | null, current: string, kind: InstallKind): AvailableUpdate | null {
  if (!release || !isNewer(release.version, current)) return null;
  const { version, notes, name, size, sha256, parts } = release;
  return { version, notes, releaseUrl: PAGE, asset: kind === 'nsis' ? { name, size, sha256, url: release.base ?? UPDATE_BASE, parts: parts.map((p) => (release.base ?? UPDATE_BASE) + p) } : null };
}
