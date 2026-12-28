/**
 * Colour let out of the edges of a picture over the page round it: a screen in
 * a dark room, or a cover that goes on past its own border (the phone's Aura.kt).
 *
 * Worked out on a small grid laid over the page. Every square outside the
 * picture is a mixture of the whole rim of it, the nearest most of all, so the
 * left of the page takes after the left of the picture. How far it has come to
 * the edge of the page says how much of the [ground] is mixed in.
 */
export interface Spot { x: number; y: number; w: number; h: number }
export type Rgb = [number, number, number];

/** The rim is read off a picture this size: so many along the top and foot, so many down each side. */
export const EYE_W = 32;
export const EYE_H = 18;
const RIM = (EYE_W + EYE_H) * 2;

export interface AuraManner {
  /** What the colour runs out into. */
  ground: Rgb;
  /** 1 joins on to the picture; less stands back from it, as light does. */
  strength: number;
  /** How much richer than the picture. */
  rich: number;
  /** How far into the picture to look for colour, 0 for the very rim: a film with black bars has none at its edge. */
  depth: number;
  /** Larger runs out sooner. */
  fall: number;
}
export const LIGHT: AuraManner = { ground: [0, 0, 0], strength: 0.72, rich: 1.15, depth: 0.34, fall: 1.9 };
export const PAPER_ON = (ground: Rgb): AuraManner => ({ ground, strength: 1, rich: 1, depth: 0, fall: 1.15 });

export class Aura {
  /** The rim as it is lit now, on its way to what the picture says. */
  private readonly lit = new Float32Array(RIM * 3);
  private readonly told = new Float32Array(RIM * 3);
  private fresh = true;
  private spot: Spot | null = null;
  /** Squares outside the picture: which, how far out, which way, and their share of each piece of the rim. */
  private cells = new Int32Array(0);
  private far = new Float32Array(0);
  private way = new Float32Array(0);
  private share = new Float32Array(0);
  private count = 0;

  constructor(readonly cols: number, readonly rows: number, public manner: AuraManner) {}

  /** The picture's place on the page, in squares. */
  place(spot: Spot): void {
    const was = this.spot;
    if (was && Math.abs(was.x - spot.x) + Math.abs(was.y - spot.y) + Math.abs(was.w - spot.w) + Math.abs(was.h - spot.h) < 0.05) return;
    this.spot = { ...spot };
    const { cols, rows } = this;
    const n = cols * rows;
    if (this.cells.length !== n) {
      this.cells = new Int32Array(n);
      this.far = new Float32Array(n);
      this.way = new Float32Array(n);
      this.share = new Float32Array(n * RIM);
    }
    const { x, y, w, h } = spot;
    const px = new Float32Array(RIM);
    const py = new Float32Array(RIM);
    for (let i = 0; i < EYE_W; i++) {
      px[i] = px[EYE_W + i] = x + ((i + 0.5) / EYE_W) * w;
      py[i] = y;
      py[EYE_W + i] = y + h;
    }
    for (let i = 0; i < EYE_H; i++) {
      py[EYE_W * 2 + i] = py[EYE_W * 2 + EYE_H + i] = y + ((i + 0.5) / EYE_H) * h;
      px[EYE_W * 2 + i] = x;
      px[EYE_W * 2 + EYE_H + i] = x + w;
    }
    // Where there is next to no room the page's edge cuts the colour off, rather than choke it.
    const least = Math.max(cols, rows) * 0.13;
    const room = [Math.max(x, least), Math.max(cols - x - w, least), Math.max(y, least), Math.max(rows - y - h, least)] as const;
    let k = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const cx = c + 0.5;
        const cy = r + 0.5;
        const dx = cx < x ? (x - cx) / room[0] : cx > x + w ? (cx - x - w) / room[1] : 0;
        const dy = cy < y ? (y - cy) / room[2] : cy > y + h ? (cy - y - h) / room[3] : 0;
        const t = Math.hypot(dx, dy);
        this.cells[k] = r * cols + c;
        this.far[k] = Math.min(1, t);
        this.way[k] = Math.atan2(cy - y - h / 2, cx - x - w / 2);
        let total = 0;
        const at = k * RIM;
        for (let s = 0; s < RIM; s++) {
          const d = (px[s]! - cx) ** 2 + (py[s]! - cy) ** 2 + 0.6;
          total += this.share[at + s] = 1 / (d * Math.sqrt(d));
        }
        for (let s = 0; s < RIM; s++) this.share[at + s]! /= total;
        k++;
      }
    this.count = k;
  }

  /** Reads the rim off a picture of [EYE_W] by [EYE_H]. */
  look(px: Uint8ClampedArray | number[]): void {
    const { depth, rich } = this.manner;
    const read = (slot: number, x: number, y: number, sx: number, sy: number, of: number) => {
      const deep = Math.max(1, Math.round(of * depth));
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      for (let i = 0; i < deep; i++) {
        const at = ((y + sy * i) * EYE_W + x + sx * i) * 4;
        const [pr, pg, pb] = [px[at]!, px[at + 1]!, px[at + 2]!];
        const w = deep === 1 ? 1 : (0.02 + (0.3 * pr + 0.59 * pg + 0.11 * pb) / 255) * (1 - (i / deep) * 0.75);
        r += pr * w;
        g += pg * w;
        b += pb * w;
        total += w;
      }
      const grey = (0.3 * r + 0.59 * g + 0.11 * b) / total;
      this.told[slot * 3] = Math.min(255, Math.max(0, grey + (r / total - grey) * rich));
      this.told[slot * 3 + 1] = Math.min(255, Math.max(0, grey + (g / total - grey) * rich));
      this.told[slot * 3 + 2] = Math.min(255, Math.max(0, grey + (b / total - grey) * rich));
    };
    for (let i = 0; i < EYE_W; i++) {
      read(i, i, 0, 0, 1, EYE_H);
      read(EYE_W + i, i, EYE_H - 1, 0, -1, EYE_H);
    }
    for (let i = 0; i < EYE_H; i++) {
      read(EYE_W * 2 + i, 0, i, 1, 0, EYE_W);
      read(EYE_W * 2 + EYE_H + i, EYE_W - 1, i, -1, 0, EYE_W);
    }
  }

  /** [dt] seconds nearer to what was last read, [level] of it; [slow] seconds take it two thirds of the way. */
  ease(dt: number, slow: number, level = 1): void {
    const k = this.fresh ? 1 : 1 - Math.exp(-dt / slow);
    this.fresh = false;
    for (let i = 0; i < this.lit.length; i++) this.lit[i]! += (this.told[i]! * level - this.lit[i]!) * k;
  }
  /** The next picture is another picture: no crossing over from this one. */
  forget(): void { this.fresh = true; }

  /** Fills [out], RGBA, a square to each four; [at] seconds move it about a little. */
  draw(out: Uint8ClampedArray, at: number): void {
    const { ground, strength, fall } = this.manner;
    const { lit, share } = this;
    for (let k = 0; k < this.count; k++) {
      const t = this.far[k]!;
      const a = this.way[k]!;
      const stir = 1 + 0.13 * Math.sin(a * 2 + at * 0.31) + 0.09 * Math.sin(a * 3 - at * 0.23 + 1.7);
      const near = (1 - Math.min(1, t * stir)) ** fall * strength;
      const o = this.cells[k]! * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      if (near > 0.002) {
        const base = k * RIM;
        for (let s = 0; s < RIM; s++) {
          const w = share[base + s]!;
          r += lit[s * 3]! * w;
          g += lit[s * 3 + 1]! * w;
          b += lit[s * 3 + 2]! * w;
        }
      }
      // Fades to the page's edge whatever the strength: the ground takes what the colour leaves.
      out[o] = r * near + ground[0] * (1 - near);
      out[o + 1] = g * near + ground[1] * (1 - near);
      out[o + 2] = b * near + ground[2] * (1 - near);
      out[o + 3] = 255;
    }
  }
}
