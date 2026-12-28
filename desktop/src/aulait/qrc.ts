// From 流詞 Flowrics (AGPL-3.0). QQ Music's own 3DES (its bit order, and two altered S-box entries), decrypting only.
type Key = number[][];
const KEY = Buffer.from('!@#)(*$%123ZXC!@!@#)(NHL', 'latin1');
const SBOX = [
  [14, 4, 13, 1, 2, 15, 11, 8, 3, 10, 6, 12, 5, 9, 0, 7, 0, 15, 7, 4, 14, 2, 13, 1, 10, 6, 12, 11, 9, 5, 3, 8, 4, 1, 14, 8, 13, 6, 2, 11, 15, 12, 9, 7, 3, 10, 5, 0, 15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13],
  [15, 1, 8, 14, 6, 11, 3, 4, 9, 7, 2, 13, 12, 0, 5, 10, 3, 13, 4, 7, 15, 2, 8, 15, 12, 0, 1, 10, 6, 9, 11, 5, 0, 14, 7, 11, 10, 4, 13, 1, 5, 8, 12, 6, 9, 3, 2, 15, 13, 8, 10, 1, 3, 15, 4, 2, 11, 6, 7, 12, 0, 5, 14, 9],
  [10, 0, 9, 14, 6, 3, 15, 5, 1, 13, 12, 7, 11, 4, 2, 8, 13, 7, 0, 9, 3, 4, 6, 10, 2, 8, 5, 14, 12, 11, 15, 1, 13, 6, 4, 9, 8, 15, 3, 0, 11, 1, 2, 12, 5, 10, 14, 7, 1, 10, 13, 0, 6, 9, 8, 7, 4, 15, 14, 3, 11, 5, 2, 12],
  [7, 13, 14, 3, 0, 6, 9, 10, 1, 2, 8, 5, 11, 12, 4, 15, 13, 8, 11, 5, 6, 15, 0, 3, 4, 7, 2, 12, 1, 10, 14, 9, 10, 6, 9, 0, 12, 11, 7, 13, 15, 1, 3, 14, 5, 2, 8, 4, 3, 15, 0, 6, 10, 10, 13, 8, 9, 4, 5, 11, 12, 7, 2, 14],
  [2, 12, 4, 1, 7, 10, 11, 6, 8, 5, 3, 15, 13, 0, 14, 9, 14, 11, 2, 12, 4, 7, 13, 1, 5, 0, 15, 10, 3, 9, 8, 6, 4, 2, 1, 11, 10, 13, 7, 8, 15, 9, 12, 5, 6, 3, 0, 14, 11, 8, 12, 7, 1, 14, 2, 13, 6, 15, 0, 9, 10, 4, 5, 3],
  [12, 1, 10, 15, 9, 2, 6, 8, 0, 13, 3, 4, 14, 7, 5, 11, 10, 15, 4, 2, 7, 12, 9, 5, 6, 1, 13, 14, 0, 11, 3, 8, 9, 14, 15, 5, 2, 8, 12, 3, 7, 0, 4, 10, 1, 13, 11, 6, 4, 3, 2, 12, 9, 5, 15, 10, 11, 14, 1, 7, 6, 0, 8, 13],
  [4, 11, 2, 14, 15, 0, 8, 13, 3, 12, 9, 7, 5, 10, 6, 1, 13, 0, 11, 7, 4, 9, 1, 10, 14, 3, 5, 12, 2, 15, 8, 6, 1, 4, 11, 13, 12, 3, 7, 14, 10, 15, 6, 8, 0, 5, 9, 2, 6, 11, 13, 8, 1, 4, 10, 7, 9, 5, 0, 15, 14, 2, 3, 12],
  [13, 2, 8, 4, 6, 15, 11, 1, 10, 9, 3, 14, 5, 0, 12, 7, 1, 15, 13, 8, 10, 3, 7, 4, 12, 5, 6, 11, 0, 14, 9, 2, 7, 11, 4, 1, 9, 12, 14, 2, 0, 6, 10, 13, 15, 3, 5, 8, 2, 1, 14, 7, 4, 10, 8, 13, 15, 12, 9, 0, 3, 5, 6, 11],
];
const IP0 = [57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3, 61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7];
const IP1 = [56, 48, 40, 32, 24, 16, 8, 0, 58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4, 62, 54, 46, 38, 30, 22, 14, 6];
const PERM = [15, 6, 19, 20, 28, 11, 27, 16, 0, 14, 22, 25, 4, 17, 30, 9, 1, 7, 23, 13, 31, 26, 2, 8, 18, 12, 29, 5, 21, 10, 3, 24];
const KEY_SHIFT = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
const KEY_PERM_C = [56, 48, 40, 32, 24, 16, 8, 0, 57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35];
const KEY_PERM_D = [62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 60, 52, 44, 36, 28, 20, 12, 4, 27, 19, 11, 3];
const KEY_COMPRESSION = [13, 16, 10, 23, 0, 4, 2, 27, 14, 5, 20, 9, 22, 18, 11, 3, 25, 7, 15, 6, 26, 19, 12, 1, 40, 51, 30, 36, 46, 54, 29, 39, 50, 44, 32, 47, 43, 48, 38, 55, 33, 52, 45, 41, 49, 35, 28, 31];

const bitnum = (a: Uint8Array, at: number, b: number, c: number) => ((a[at + Math.floor(b / 32) * 4 + 3 - Math.floor((b % 32) / 8)]! >>> (7 - (b % 8))) & 1) << c;
const intr = (a: number, b: number, c: number) => ((a >>> (31 - b)) & 1) << c;
const intl = (a: number, b: number, c: number) => ((a << b) & 0x80000000) >>> c;
const sboxBit = (a: number) => (a & 32) | ((a & 31) >>> 1) | ((a & 1) << 4);

function f(s: number, key: number[]): number {
  const t1 =
    intl(s, 31, 0) | ((s & 0xf0000000) >>> 1) | intl(s, 4, 5) | intl(s, 3, 6) | ((s & 0x0f000000) >>> 3) | intl(s, 8, 11) |
    intl(s, 7, 12) | ((s & 0x00f00000) >>> 5) | intl(s, 12, 17) | intl(s, 11, 18) | ((s & 0x000f0000) >>> 7) | intl(s, 16, 23);
  const t2 =
    intl(s, 15, 0) | ((s & 0x0000f000) << 15) | intl(s, 20, 5) | intl(s, 19, 6) | ((s & 0x00000f00) << 13) | intl(s, 24, 11) |
    intl(s, 23, 12) | ((s & 0x000000f0) << 11) | intl(s, 28, 17) | intl(s, 27, 18) | ((s & 0x0000000f) << 9) | intl(s, 0, 23);
  const l = [(t1 >>> 24) & 255, (t1 >>> 16) & 255, (t1 >>> 8) & 255, (t2 >>> 24) & 255, (t2 >>> 16) & 255, (t2 >>> 8) & 255].map((v, i) => v ^ key[i]!);
  const [a, b, c, d, e, g] = l as [number, number, number, number, number, number];
  const at = [a >>> 2, ((a & 3) << 4) | (b >>> 4), ((b & 15) << 2) | (c >>> 6), c & 63, d >>> 2, ((d & 3) << 4) | (e >>> 4), ((e & 15) << 2) | (g >>> 6), g & 63];
  let v = 0;
  at.forEach((x, i) => (v |= SBOX[i]![sboxBit(x)]! << (28 - i * 4)));
  let out = 0;
  for (let i = 0; i < 32; i++) out |= intl(v, PERM[i]!, i);
  return out;
}

function schedule(at: number, decrypt: boolean): Key {
  const out: Key = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0, 0]);
  let c = 0;
  let d = 0;
  for (let i = 0; i < 28; i++) {
    c |= bitnum(KEY, at, KEY_PERM_C[i]!, 31 - i);
    d |= bitnum(KEY, at, KEY_PERM_D[i]!, 31 - i);
  }
  for (let i = 0; i < 16; i++) {
    const n = KEY_SHIFT[i]!;
    c = ((c << n) | (c >>> (28 - n))) & 0xfffffff0;
    d = ((d << n) | (d >>> (28 - n))) & 0xfffffff0;
    const to = out[decrypt ? 15 - i : i]!;
    for (let j = 0; j < 24; j++) to[j >> 3]! |= intr(c, KEY_COMPRESSION[j]!, 7 - (j % 8));
    for (let j = 24; j < 48; j++) to[j >> 3]! |= intr(d, KEY_COMPRESSION[j]! - 27, 7 - (j % 8));
  }
  return out;
}

// Decrypting is: key 3 backwards, key 2 forwards, key 1 backwards.
const KEYS = [schedule(16, true), schedule(8, false), schedule(0, true)];

function crypt(input: Uint8Array, key: Key): Uint8Array {
  let s0 = 0;
  let s1 = 0;
  for (let i = 0; i < 32; i++) {
    s0 |= bitnum(input, 0, IP0[i]!, 31 - i);
    s1 |= bitnum(input, 0, IP1[i]!, 31 - i);
  }
  for (let r = 0; r < 15; r++) {
    const previous = s1;
    s1 = f(s1, key[r]!) ^ s0;
    s0 = previous;
  }
  s0 = f(s1, key[15]!) ^ s0;
  const out = new Uint8Array(8);
  for (let b = 0; b < 8; b++)
    out[(b + 4) % 8] =
      intr(s1, b, 7) | intr(s0, b, 6) | intr(s1, b + 8, 5) | intr(s0, b + 8, 4) | intr(s1, b + 16, 3) | intr(s0, b + 16, 2) | intr(s1, b + 24, 1) | intr(s0, b + 24, 0);
  return out;
}

export function decryptBlocks(data: Buffer): Buffer {
  const out = Buffer.alloc(data.length - (data.length % 8));
  for (let i = 0; i + 8 <= data.length; i += 8) {
    let block: Uint8Array = data.subarray(i, i + 8);
    for (const key of KEYS) block = crypt(block, key);
    out.set(block, i);
  }
  return out;
}
