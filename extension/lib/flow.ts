import './shim/buffer';
import { asCandidate, asQuery, fetchDoc, findBest, searchAll } from '../../desktop/src/aulait/flowCore';
import { FLOW_HOSTS } from './lyricHosts';

/**
 * Au Lait's own lyric sources, as the desktop app runs them. The headers those
 * hosts look at are ones a browser keeps to itself, so rules put them on; only
 * on the extension's own requests (tabId -1), never on a page's.
 */
const RULE = 500;
let ready: Promise<void> | null = null;
const rules = () => (ready ??= browser.declarativeNetRequest.updateSessionRules({
  removeRuleIds: Object.keys(FLOW_HOSTS).map((_, i) => RULE + i),
  addRules: Object.entries(FLOW_HOSTS).map(([host, headers], i) => ({
    id: RULE + i,
    priority: 1,
    condition: { urlFilter: `||${host}/`, tabIds: [-1], resourceTypes: ['xmlhttprequest'] },
    action: {
      type: 'modifyHeaders',
      requestHeaders: [{ header: 'Origin', operation: 'remove' }, ...Object.entries(headers).map(([header, value]) => ({ header, operation: 'set', value }))],
    },
  })) as Browser.declarativeNetRequest.Rule[],
}).catch((error: unknown) => { ready = null; throw error; }));

export async function flow(ask: string, about: unknown): Promise<unknown> {
  await rules();
  if (ask === 'find') return findBest(asQuery(about));
  if (ask === 'search') return searchAll(asQuery(about));
  const candidate = ask === 'fetch' ? asCandidate(about) : null;
  return candidate ? fetchDoc(candidate) : null;
}
