import { calm } from './shared';

/**
 * How the page is scrolled. A mouse's wheel is given weight; a finger and a
 * touchpad have their own already and are left alone. Whichever it was, a page
 * that comes to rest between two pictures goes on to a whole one.
 */

/** Where in the page the pictures stand whole: anywhere in `from`–`to`, best at `at`. In order. */
export interface Stop { from: number; at: number; to: number }

/** Where a page resting at [y], last moved [way] (1 down, -1 up), should go; null where it is well as it is. */
export function rest(stops: readonly Stop[], y: number, way: number): number | null {
  const next = stops.findIndex((s) => s.to >= y);
  // Past the last of them is for reading, and is left as it is.
  if (next < 0 || y >= stops[next]!.from) return null;
  const [a, b] = [stops[next - 1], stops[next]!];
  if (!a) return b.at;
  // Always on, never back against the hand: a picture stands for long enough to forgive a small move.
  return way < 0 ? a.at : b.at;
}

/** A wheel that turns in notches, and not two fingers on a pad, which send small and uneven steps. */
const notched = (e: WheelEvent): boolean => {
  if (e.deltaMode !== 0) return true;
  const turn = Math.abs((e as unknown as { wheelDeltaY?: number }).wheelDeltaY ?? 0);
  return turn >= 120 && turn % 120 === 0;
};

const TREMBLE = 12;
const QUIET = 140;
const WEIGHT = 170;

export function glide(stopsOf: () => Stop[]): void {
  if (calm) return;
  let run = 0;
  let mine = -1;
  let y = scrollY;
  let way = 1;
  let idle = 0;
  let touching = false;
  let dragging = false;
  /** Where the wheel has the page going; null when it is not the wheel's. */
  let goal: number | null = null;

  const end = () => document.documentElement.scrollHeight - innerHeight;
  const put = (to: number) => { mine = to; scrollTo({ top: to, behavior: 'instant' }); };
  const stop = () => { cancelAnimationFrame(run); run = 0; goal = null; mine = -1; };

  const settle = () => {
    if (run || touching || dragging) return;
    const to = rest(stopsOf(), scrollY, way);
    if (to === null || Math.abs(to - scrollY) < 2) return;
    const from = scrollY;
    const long = Math.min(1000, 460 + Math.abs(to - from) * 0.9);
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / long);
      put(from + (to - from) * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2));
      if (t < 1) run = requestAnimationFrame(step); else stop();
    };
    run = requestAnimationFrame(step);
  };
  const wait = () => { clearTimeout(idle); idle = window.setTimeout(settle, QUIET); };

  addEventListener('scroll', () => {
    const now = scrollY;
    // The furthest it has been this way; a finger's tremble as it lifts is not a turning back.
    if ((now - y) * way > 0) y = now;
    else if (Math.abs(now - y) > TREMBLE) { way = -way; y = now; }
    // Moved by something else, such as a link or a key: that has it.
    if (run && Math.abs(now - mine) > 3) stop();
    if (!run) wait();
  }, { passive: true });

  addEventListener('wheel', (e) => {
    dragging = false;
    if (e.ctrlKey || e.shiftKey || !e.deltaY || !notched(e)) { stop(); return; }
    e.preventDefault();
    clearTimeout(idle);
    const by = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
    // Turned back: what is left of the other way is let go.
    const left = goal !== null && Math.sign(goal - scrollY) === Math.sign(by) ? goal : scrollY;
    if (goal === null) stop();
    goal = Math.min(end(), Math.max(0, left + by));
    let turned = performance.now();
    let last = 0;
    let at = scrollY;
    let set = false;
    cancelAnimationFrame(run);
    const step = (now: number) => {
      const dt = last ? Math.min(50, now - last) : 16;
      last = now;
      // The wheel is still: the way there is already the way to a whole picture, in one movement.
      if (!set && now - turned > QUIET) { set = true; goal = rest(stopsOf(), goal!, Math.sign(by)) ?? goal; }
      at += (goal! - at) * (1 - Math.exp(-dt / (set ? WEIGHT * 1.25 : WEIGHT)));
      if (set && Math.abs(goal! - at) < 0.6) { put(goal!); stop(); return; }
      put(at);
      run = requestAnimationFrame(step);
    };
    run = requestAnimationFrame(step);
  }, { passive: false });

  addEventListener('touchstart', () => { touching = true; stop(); clearTimeout(idle); }, { passive: true });
  const lift = (e: TouchEvent) => { touching = e.touches.length > 0; if (!touching) wait(); };
  addEventListener('touchend', lift, { passive: true });
  addEventListener('touchcancel', lift, { passive: true });
  addEventListener('keydown', () => { dragging = false; stop(); });
  addEventListener('mousedown', (e) => {
    stop();
    // The page's own scroll bar: whoever drags it says where to stop.
    dragging = e.clientX >= document.documentElement.clientWidth;
  });
  addEventListener('mousemove', (e) => { if (dragging && !e.buttons) { dragging = false; wait(); } }, { passive: true });
}
