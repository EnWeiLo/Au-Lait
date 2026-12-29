import { clamp, mix } from './shared';

/**
 * The music video: a cup seen from above, cream going round in it, the light of
 * a whole day crossing the table. Drawn here, frame by frame, 640 by 360.
 */
type Rgb = [number, number, number];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const css = (c: Rgb, a = 1) => `rgb(${c.map(Math.round).join(' ')} / ${a})`;
/** Table and light, from early to late. */
const DAY: { table: Rgb; dark: Rgb; sun: Rgb }[] = [
  { table: [222, 184, 122], dark: [150, 108, 62], sun: [255, 236, 186] },
  { table: [232, 160, 92], dark: [158, 82, 44], sun: [255, 214, 140] },
  { table: [206, 92, 62], dark: [104, 34, 44], sun: [255, 170, 104] },
  { table: [128, 62, 92], dark: [46, 26, 62], sun: [246, 152, 140] },
];

const LEAF = new Path2D('M0,0 C26,-20 66,-24 108,-4 C70,16 28,18 0,0 Z');

export function brew(c: CanvasRenderingContext2D, t: number, level: number): void {
  // There and back again, so that a song sung over has no seam in its light.
  const day = (0.5 - 0.5 * Math.cos((t / 21.6) * Math.PI * 2)) * (DAY.length - 1);
  const i = Math.min(DAY.length - 2, Math.floor(day));
  const at = (k: 'table' | 'dark' | 'sun') => blend(DAY[i]![k], DAY[i + 1]![k], day - i);
  const [table, dark, sun] = [at('table'), at('dark'), at('sun')];
  const [cx, cy] = [320, 182];

  const g = c.createLinearGradient(0, 0, 640, 360);
  g.addColorStop(0, css(table));
  g.addColorStop(1, css(dark));
  c.fillStyle = g;
  c.fillRect(0, 0, 640, 360);

  // The window on the table, going round with the sun, and a plant that stands in it.
  c.save();
  c.beginPath();
  const lean = mix(-0.55, 0.5, day / 3);
  for (let k = 0; k < 4; k++) {
    const x = 60 + k * 158 - lean * 90;
    c.moveTo(x, -10);
    c.lineTo(x + 128, -10);
    c.lineTo(x + 128 + lean * 380, 370);
    c.lineTo(x + lean * 380, 370);
    c.closePath();
  }
  c.fillStyle = css(sun, 0.34);
  c.fill();
  c.clip();
  c.fillStyle = css(dark, 0.42);
  for (let k = 0; k < 9; k++) {
    c.save();
    c.translate(70 + k * 9 + lean * 30, 392 - k * 6);
    c.rotate(-1.95 + k * 0.17 + Math.sin(t * 0.9 + k * 0.8) * 0.035);
    c.scale(2.3 - k * 0.08, 1.9);
    c.fill(LEAF);
    c.restore();
  }
  c.restore();

  // What things on the table do to the light.
  const [sx, sy] = [mix(-20, 34, day / 3), mix(16, 30, day / 3)];
  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
  const china = blend([250, 243, 228], sun, 0.22);
  disc(cx + sx, cy + sy, 160, css(dark, 0.42));
  disc(cx, cy, 158, css(china));
  disc(cx, cy, 122, css(blend(china, dark, 0.13)));
  disc(cx, cy, 119, css(blend(china, dark, 0.05)));
  // The ear of the cup.
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.62);
  c.beginPath();
  c.roundRect(92, -13, 56, 26, 13);
  c.shadowColor = css(dark, 0.55);
  c.shadowOffsetX = sx * 0.5;
  c.shadowOffsetY = sy * 0.5;
  c.fillStyle = css(blend(china, [255, 255, 255], 0.35));
  c.fill();
  c.restore();
  disc(cx + sx * 0.35, cy + sy * 0.35, 104, css(dark, 0.2));
  disc(cx, cy, 103, css(blend(china, [255, 255, 255], 0.35)));

  // As it is drunk the wall of the cup comes out, and what is left lies small at the foot.
  const full = clamp(level);
  const r = mix(20, 94, Math.sqrt(full));
  disc(cx, cy, 95, css(blend(china, dark, 0.24)));
  const wall = c.createRadialGradient(cx - sx * 0.6, cy - sy * 0.6, 20, cx, cy, 95);
  wall.addColorStop(0, css(blend(china, dark, 0.32)));
  wall.addColorStop(1, css(blend(china, dark, 0.08)));
  disc(cx, cy, 95, wall);
  if (full < 0.98) {
    // The rings it left on its way.
    c.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) {
      const ring = mix(20, 94, Math.sqrt(1 - k * 0.2));
      if (ring <= r + 3) continue;
      c.beginPath();
      c.arc(cx, cy, ring, 0.3 + k, 5.4 + k);
      c.strokeStyle = 'rgb(122 74 42 / 0.32)';
      c.stroke();
    }
  }
  const coffee = c.createRadialGradient(cx, cy, 0, cx, cy, r);
  coffee.addColorStop(0, css(blend([172, 112, 66], sun, 0.1)));
  coffee.addColorStop(0.78, css(blend([128, 76, 42], sun, 0.05)));
  coffee.addColorStop(1, '#54301c');
  disc(cx, cy, r, coffee);

  // Cream: two arms, drawn out as it goes round.
  c.save();
  c.beginPath();
  c.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  c.clip();
  c.translate(cx, cy);
  c.rotate(t * 0.42);
  c.scale(r / 94, r / 94);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const wound = 3.1 + 0.5 * Math.sin(t * 0.23);
  for (const arm of [0, Math.PI]) {
    for (const [width, alpha] of [[17, 0.22], [10, 0.5], [4.6, 0.95]] as const) {
      c.beginPath();
      for (let s = 0; s <= 70; s++) {
        const u = s / 70;
        const a = arm + u * wound * Math.PI + Math.sin(u * 9 + t * 0.8) * 0.07;
        const d = 5 + u * 80;
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      c.strokeStyle = `rgb(244 226 196 / ${alpha})`;
      c.lineWidth = width * 0.86;
      c.stroke();
    }
  }
  c.restore();
  // One light on the surface.
  c.beginPath();
  c.arc(cx, cy, r * 0.86, Math.PI * mix(1.05, 1.4, day / 3), Math.PI * mix(1.32, 1.68, day / 3));
  c.strokeStyle = css(sun, 0.55);
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.stroke();

  // Two lumps, waiting their turn.
  for (const [x, y, a] of [[500, 268, 0.3], [530, 238, -0.35]] as const) {
    c.save();
    c.translate(x, y);
    c.fillStyle = css(dark, 0.4);
    c.save();
    c.translate(sx * 0.4, sy * 0.4);
    c.rotate(a);
    c.fillRect(-13, -13, 26, 26);
    c.restore();
    c.rotate(a);
    c.beginPath();
    c.roundRect(-13, -13, 26, 26, 3);
    c.fillStyle = css(blend([255, 253, 246], sun, 0.2));
    c.fill();
    c.restore();
  }
}
