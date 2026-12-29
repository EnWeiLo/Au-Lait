import { create } from 'zustand';

/**
 * What Au Lait adds to the player, and which of it is on. The app is warm ink
 * on unlit black all through; the playing page can be that too, or the inside
 * of the record's sleeve.
 */
interface Saved {
  /** The playing page on paper of the cover's own colour, rather than black. */
  sleeve: boolean;
  opening: boolean;
  /** Written translations under foreign lyrics. */
  notes: boolean;
  traditional: boolean;
  /** Never the same song twice over in a shuffle or on the radio. */
  repeats: boolean;
  /** What nobody is touching is turned down after a while. A sleep timer dims all the same. */
  dims: boolean;
}
interface LookState extends Saved {
  /** What BitChord's own parts ask for how to be drawn; there is no other way any more. */
  oled: true;
  set: (change: Partial<Saved>) => void;
}

const KEY = 'aulait:look';
const DEFAULTS: Saved = { sleeve: false, opening: true, notes: true, traditional: true, repeats: true, dims: true };

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    // Before 1.13 there was a plain look, whose playing page was the sleeve.
    const out = { ...DEFAULTS, sleeve: saved.oled === false };
    for (const key of Object.keys(DEFAULTS) as (keyof Saved)[]) if (typeof saved[key] === 'boolean') out[key] = saved[key] as boolean;
    return out;
  } catch {
    return DEFAULTS;
  }
}

export const useLook = create<LookState>()((set, get) => ({
  oled: true,
  ...load(),
  set: (change) => {
    set(change);
    const { sleeve, opening, notes, traditional, repeats, dims } = get();
    localStorage.setItem(KEY, JSON.stringify({ sleeve, opening, notes, traditional, repeats, dims }));
    marked(dims);
  },
}));

/** The bars that stand in one place all day are let down too, by the style sheet. */
function marked(dims: boolean) {
  if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-lit', !dims);
}
if (typeof document !== 'undefined') document.documentElement.dataset.oled = '';
marked(useLook.getState().dims);
