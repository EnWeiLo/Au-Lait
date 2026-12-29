/**
 * The black bars a film brings inside its own picture, cinema shapes and old
 * square ones, so that they can be left off (the phone's Bars.kt).
 *
 * A night sky is dark along the top too. What tells a bar is that nothing is
 * ever seen in it, that it is matched on the other side, and that the picture
 * starts at it in a straight line. One bright spot in it, however late, and it
 * was no bar.
 */
export const LOOK_W = 192;
export const LOOK_H = 180;
/** What to leave off each side, as a share of the whole. */
export interface Crop { x: number; y: number }
export const NO_CROP: Crop = { x: 0, y: 0 };

const DARK = 20;
const LIT = 34;
const LOOKS = 8;
const EDGES = 3;

class Pair {
  private a: number;
  private b: number;
  private edgeA = 0;
  private edgeB = 0;
  private looks = 0;
  constructor(private readonly n: number) { this.a = this.b = n; }
  /** [most] is the brightest thing in each line, [lit] how much of the line has something on it. */
  see(most: ArrayLike<number>, lit: ArrayLike<number>): void {
    const { n } = this;
    let a = 0;
    while (a < n && most[a]! <= DARK) a++;
    if (a === n) return;
    let b = 0;
    while (b < n && most[n - 1 - b]! <= DARK) b++;
    this.looks++;
    if (a < this.a) { this.a = a; this.edgeA = 0; }
    if (b < this.b) { this.b = b; this.edgeB = 0; }
    // A line or so in, past what the edge itself blurs.
    if (a === this.a && lit[Math.min(n - 1, a + 1)]! > 0.4) this.edgeA++;
    if (b === this.b && lit[Math.max(0, n - 2 - b)]! > 0.4) this.edgeB++;
  }
  get share(): number {
    const { a, b, n } = this;
    if (this.looks < LOOKS || this.edgeA < EDGES || this.edgeB < EDGES || Math.abs(a - b) > 2) return 0;
    const cut = Math.max(a, b);
    // A line and a half more than was dark: what is left of one would show as a hairline.
    return cut < n * 0.025 || cut > n * 0.32 ? 0 : (cut + 1.6) / n;
  }
}

export class Bars {
  private readonly rows = new Pair(LOOK_H);
  private readonly cols = new Pair(LOOK_W);
  /** A frame of [LOOK_W] by [LOOK_H], RGBA. */
  see(px: Uint8ClampedArray): void {
    const rowMost = new Uint8Array(LOOK_H);
    const colMost = new Uint8Array(LOOK_W);
    const rowLit = new Float32Array(LOOK_H);
    const colLit = new Float32Array(LOOK_W);
    let most = 0;
    for (let y = 0, i = 0; y < LOOK_H; y++)
      for (let x = 0; x < LOOK_W; x++, i += 4) {
        const l = (px[i]! * 77 + px[i + 1]! * 150 + px[i + 2]! * 29) >> 8;
        if (l > rowMost[y]!) rowMost[y] = l;
        if (l > colMost[x]!) colMost[x] = l;
        if (l > LIT) { rowLit[y]! += 1 / LOOK_W; colLit[x]! += 1 / LOOK_H; }
        if (l > most) most = l;
      }
    // Faded out, it says nothing.
    if (most < 48) return;
    this.rows.see(rowMost, rowLit);
    this.cols.see(colMost, colLit);
  }
  get crop(): Crop { return { x: this.cols.share, y: this.rows.share }; }
}
