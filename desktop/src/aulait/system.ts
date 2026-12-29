import { app, clipboard, ClipboardItem, ipcMain, powerSaveBlocker } from 'electron';
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

/** What Au Lait's page asks of the computer: keeping a card, hanging it as wallpaper, and going to sleep. */
const run = promisify(execFile);
const png = (bytes: unknown): Buffer | null => {
  if (!(bytes instanceof Uint8Array) || bytes.length > 60_000_000) return null;
  const b = Buffer.from(bytes);
  return b.subarray(0, 4).toString('hex') === '89504e47' ? b : null;
};

const mp4 = (bytes: unknown): Buffer | null => {
  if (!(bytes instanceof Uint8Array) || bytes.length > 200_000_000) return null;
  const b = Buffer.from(bytes);
  return b.subarray(4, 8).toString('latin1') === 'ftyp' ? b : null;
};

/** Writes [bytes] into [dir] under [name], never over what is there; where it went. */
async function keep(dir: string, name: unknown, ext: string, bytes: Buffer): Promise<string | null> {
  await mkdir(dir, { recursive: true });
  const safe = String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Au Lait';
  for (let i = 1; i < 1000; i++) {
    const path = join(dir, `${safe}${i > 1 ? ` (${i})` : ''}.${ext}`);
    try {
      await writeFile(path, bytes, { flag: 'wx' });
      return path;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  return null;
}

/** PowerShell with its script as data, so no name or path is ever read as code. */
const powershell = (script: string, env: Record<string, string> = {}) =>
  run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
    windowsHide: true, env: { ...process.env, ...env }, timeout: 20_000,
  });

const WALLPAPER = `
Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public class W { [DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)] public static extern int SystemParametersInfo(int a, int b, string c, int d); }'
Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' WallpaperStyle 10
Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' TileWallpaper 0
if ([W]::SystemParametersInfo(20, 0, $env:AULAIT_PICTURE, 3) -eq 0) { exit 1 }`;
const SUSPEND = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) | Out-Null`;

export function serveSystem(fromPage: (event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent) => boolean): void {
  ipcMain.handle('aulait:save-picture', async (event, name: unknown, bytes: unknown) => {
    const picture = fromPage(event) ? png(bytes) : null;
    return picture && keep(join(app.getPath('pictures'), 'Au Lait'), name, 'png', picture);
  });
  ipcMain.handle('aulait:save-video', async (event, name: unknown, bytes: unknown) => {
    const film = fromPage(event) ? mp4(bytes) : null;
    return film && keep(join(app.getPath('videos'), 'Au Lait'), name, 'mp4', film);
  });
  ipcMain.handle('aulait:copy-picture', async (event, bytes: unknown) => {
    const picture = fromPage(event) ? png(bytes) : null;
    if (!picture) return false;
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(picture)], { type: 'image/png' }) })]);
    return true;
  });
  ipcMain.handle('aulait:set-wallpaper', async (event, bytes: unknown) => {
    const picture = fromPage(event) ? png(bytes) : null;
    if (!picture || process.platform !== 'win32') return false;
    // A new name each time: Windows doesn't look again at a file it already shows.
    const path = join(app.getPath('userData'), `wallpaper-${Date.now()}.png`);
    await writeFile(path, picture);
    await powershell(WALLPAPER, { AULAIT_PICTURE: path });
    return true;
  });
  ipcMain.handle('aulait:suspend', async (event) => {
    if (fromPage(event) && process.platform === 'win32') await powershell(SUSPEND);
  });
  let blocker: number | null = null;
  ipcMain.on('aulait:keep-awake', (event, on: unknown) => {
    if (!fromPage(event)) return;
    if (on === true) blocker ??= powerSaveBlocker.start('prevent-display-sleep');
    else if (blocker !== null) { powerSaveBlocker.stop(blocker); blocker = null; }
  });
}
