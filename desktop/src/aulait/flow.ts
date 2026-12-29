import { ipcMain } from 'electron';
import { asCandidate, asQuery, fetchDoc, findBest, searchAll } from './flowCore';

export * from './flowCore';

export function serveFlow(fromPage: (event: Electron.IpcMainInvokeEvent) => boolean): void {
  ipcMain.handle('aulait-lyrics:find', (event, query: unknown) => (fromPage(event) ? findBest(asQuery(query)) : null));
  ipcMain.handle('aulait-lyrics:search', (event, query: unknown) => (fromPage(event) ? searchAll(asQuery(query)) : []));
  ipcMain.handle('aulait-lyrics:fetch', (event, c: unknown) => {
    const candidate = asCandidate(c);
    return fromPage(event) && candidate ? fetchDoc(candidate) : null;
  });
}
