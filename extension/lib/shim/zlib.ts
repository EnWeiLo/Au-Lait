// Node's inflateSync, as the lyric sources use it: what came before a cut-off end still counts.
import { Buffer } from 'buffer/';
import { Unzlib } from 'fflate';

export const constants = { Z_SYNC_FLUSH: 2 };
export function inflateSync(data: Uint8Array): Buffer {
  const parts: Uint8Array[] = [];
  const open = new Unzlib((chunk) => parts.push(chunk));
  open.push(new Uint8Array(data), false);
  return Buffer.concat(parts);
}
