import { create } from 'zustand';

/**
 * What Au Lait adds to the player, and which of it is on. Two looks: the plain
 * one keeps the app as it came and opens the playing page like a record sleeve;
 * the OLED one is warm ink on unlit black all through.
 */
interface Saved {
  oled: boolean;
  /** The playing page as Au Lait sets it; off is the page the app came with. */
  magazine: boolean;
  opening: boolean;
  /** Written translations under foreign lyrics. */
  notes: boolean;
  traditional: boolean;
  /** Never the same song twice over in a shuffle or on the radio. */
  repeats: boolean;
}
interface LookState extends Saved {
  set: (change: Partial<Saved>) => void;
}

const KEY = 'aulait:look';
const DEFAULTS: Saved = { oled: false, magazine: true, opening: true, notes: true, traditional: true, repeats: true };

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    const out = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS) as (keyof Saved)[]) if (typeof saved[key] === 'boolean') out[key] = saved[key] as boolean;
    return out;
  } catch {
    return DEFAULTS;
  }
}

const wear = (oled: boolean) => {
  if (typeof document === 'undefined') return;
  if (oled) document.documentElement.dataset.oled = '';
  else delete document.documentElement.dataset.oled;
};

export const useLook = create<LookState>()((set, get) => ({
  ...load(),
  set: (change) => {
    set(change);
    const { oled, magazine, opening, notes, traditional, repeats } = get();
    localStorage.setItem(KEY, JSON.stringify({ oled, magazine, opening, notes, traditional, repeats }));
    wear(oled);
  },
}));

wear(useLook.getState().oled);
