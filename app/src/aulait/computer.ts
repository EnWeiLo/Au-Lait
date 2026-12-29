import { desktop } from '@/desktop';

/** What a card or the playing page asks of the computer: the desktop app does it itself, a browser in its own way. */
type Own = NonNullable<NonNullable<typeof desktop>['aulait']>;
export type Computer = Pick<Own, 'savePicture' | 'copyPicture' | 'keepAwake'> & Partial<Pick<Own, 'saveVideo' | 'setWallpaper' | 'suspend'>>;

function hand(name: string, bytes: Uint8Array, type: string): string {
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return name;
}

let lock: Promise<WakeLockSentinel | null> | null = null;
/** The browser lets go of the screen when the tab is left; coming back takes hold of it again. */
let wanted = false;
const hold = () => { if (wanted && !document.hidden) lock ??= (navigator.wakeLock?.request('screen') ?? Promise.reject()).then((l) => { l.addEventListener('release', () => { lock = null; }); return l; }).catch(() => { lock = null; return null; }); };
if (!desktop && typeof document !== 'undefined') document.addEventListener('visibilitychange', hold);

const browser: Computer = {
  savePicture: async (name, png) => hand(`${name}.png`, png, 'image/png'),
  saveVideo: async (name, mp4) => hand(`${name}.mp4`, mp4, 'video/mp4'),
  copyPicture: async (png) => {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([png as Uint8Array<ArrayBuffer>], { type: 'image/png' }) })]);
    return true;
  },
  keepAwake: (on) => {
    wanted = on;
    if (on) hold();
    else if (lock) { void lock.then((l) => l?.release()); lock = null; }
  },
};

export const computer: Computer = desktop?.aulait ?? browser;
/** Where a saved picture or film went, as the note says it. */
export const PLACE = desktop ? { picture: '已存到「圖片」裡的 Au Lait 資料夾', film: '已存到「影片」裡的 Au Lait 資料夾' } : { picture: '已存到下載資料夾', film: '已存到下載資料夾' };
