import type { SVGProps } from 'react';

/** Every glyph as one thin line in a 24-unit box (the phone's InkGlyphs.kt). */
export const LINES = {
  play: 'M8 5.2 L18.6 12 L8 18.8 Z',
  pause: 'M8.6 5.4 V18.6 M15.4 5.4 V18.6',
  next: 'M5.8 6.2 L15 12 L5.8 17.8 Z M18.2 6.2 V17.8',
  previous: 'M18.2 6.2 L9 12 L18.2 17.8 Z M5.8 6.2 V17.8',
  close: 'M6.6 6.6 L17.4 17.4 M17.4 6.6 L6.6 17.4',
  check: 'M5.4 12.4 L10 17 L18.6 7.4',
  more: 'M5.1 12 a0.9 0.9 0 1 0 1.8 0 a0.9 0.9 0 1 0 -1.8 0 M11.1 12 a0.9 0.9 0 1 0 1.8 0 a0.9 0.9 0 1 0 -1.8 0 M17.1 12 a0.9 0.9 0 1 0 1.8 0 a0.9 0.9 0 1 0 -1.8 0',
  search: 'M4.7 10.6 a5.9 5.9 0 1 0 11.8 0 a5.9 5.9 0 1 0 -11.8 0 M15 15 L19.4 19.4',
  person: 'M8.5 8.2 a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0 M4.8 19.4 C5 15.6 8 14.4 12 14.4 C16 14.4 19 15.6 19.2 19.4',
  download: 'M12 4.8 V15.4 M7.6 11 L12 15.4 L16.4 11 M5.6 19 H18.4',
  volume: 'M4.5 9.7 V14.3 H7.3 L11.3 17.8 V6.2 L7.3 9.7 Z M14.4 9.2 Q16.4 12 14.4 14.8 M17 6.9 Q20.6 12 17 17.1',
  volumeLow: 'M4.5 9.7 V14.3 H7.3 L11.3 17.8 V6.2 L7.3 9.7 Z M14.4 9.2 Q16.4 12 14.4 14.8',
  mute: 'M4.5 9.7 V14.3 H7.3 L11.3 17.8 V6.2 L7.3 9.7 Z M14.8 9.6 L19.6 14.4 M19.6 9.6 L14.8 14.4',
  down: 'M6.6 9.8 L12 15.2 L17.4 9.8',
  star: 'M12 4.4 L14.3 9.3 L19.6 10 L15.7 13.6 L16.7 18.9 L12 16.3 L7.3 18.9 L8.3 13.6 L4.4 10 L9.7 9.3 Z',
  note: 'M9.8 17 V6.6 L18 5 V15.4 M5.2 17 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 M13.4 15.4 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0',
  share: 'M12 14.4 V4.4 M8.4 8 L12 4.4 L15.6 8 M8.2 11 H6 V19.4 H18 V11 H15.8',
  shuffle: 'M4.6 7.4 H7.4 C12 7.4 12 16.6 16.6 16.6 H19.2 M4.6 16.6 H7.4 C12 16.6 12 7.4 16.6 7.4 H19.2 M17 5.2 L19.4 7.4 L17 9.6 M17 14.4 L19.4 16.6 L17 18.8',
  repeat: 'M7 7 H16 A3 3 0 0 1 19 10 V12 M17 17 H8 A3 3 0 0 1 5 14 V12 M9.2 4.8 L7 7 L9.2 9.2 M14.8 14.8 L17 17 L14.8 19.2',
  repeatOne: 'M7 7 H16 A3 3 0 0 1 19 10 V12 M17 17 H8 A3 3 0 0 1 5 14 V12 M9.2 4.8 L7 7 L9.2 9.2 M14.8 14.8 L17 17 L14.8 19.2 M11.2 11 L12.2 10.2 V13.8',
  queue: 'M5 7 H19 M5 12 H19 M5 17 H13',
  lyrics: 'M4.6 5 H19.4 V16.4 H10.4 L6.8 19.6 V16.4 H4.6 Z M9 9 V11.6 M13 9 V11.6',
  swap: 'M4.5 6.5 H15 M4.5 11.5 H11 M4.5 16.5 H9 M12.6 15.4 H19.6 L17.2 13 M19.6 18.6 H12.6 L15 21',
  moon: 'M19.2 14.4 A7.8 7.8 0 1 1 9.8 4.6 A6.4 6.4 0 0 0 19.2 14.4 Z',
  home: 'M4.4 11.2 L12 4.8 L19.6 11.2 M6.4 9.6 V19.2 H17.6 V9.6',
  explore: 'M4.4 12 a7.6 7.6 0 1 0 15.2 0 a7.6 7.6 0 1 0 -15.2 0 M15.2 8.8 L13.2 13.2 L8.8 15.2 L10.8 10.8 Z',
  library: 'M5.6 5 V19 M9.6 5 V19 M13.6 5.6 L18.6 18.6',
  radio: 'M10.4 12 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0 M8.4 8.4 A5.1 5.1 0 0 0 8.4 15.6 M15.6 8.4 A5.1 5.1 0 0 1 15.6 15.6 M5.6 5.6 A9 9 0 0 0 5.6 18.4 M18.4 5.6 A9 9 0 0 1 18.4 18.4',
  folder: 'M4.4 6.6 H9.8 L11.6 8.8 H19.6 V18 H4.4 Z',
  playlist: 'M4.6 7 H16 M4.6 11.4 H13 M4.6 15.8 H10 M14.6 12.6 L20 16 L14.6 19.4 Z',
  expand: 'M4.6 8.6 V4.6 H8.6 M15.4 4.6 H19.4 V8.6 M19.4 15.4 V19.4 H15.4 M8.6 19.4 H4.6 V15.4',
  shrink: 'M8.6 4.6 V8.6 H4.6 M19.4 8.6 H15.4 V4.6 M15.4 19.4 V15.4 H19.4 M4.6 15.4 H8.6 V19.4',
  type: 'M5 7 V5.2 H14 V7 M9.5 5.2 V18.8 M7.6 18.8 H11.4 M16 12 H20 M16 15.4 H20 M16 18.8 H18.6',
  clock: 'M4.4 12 a7.6 7.6 0 1 0 15.2 0 a7.6 7.6 0 1 0 -15.2 0 M12 7.6 V12.2 H8.6',
  sleeve: 'M4.6 5 H15 V19 H4.6 Z M15 7.4 A7 7 0 0 1 15 16.6',
  video: 'M4.6 6.6 H19.4 V17.4 H4.6 Z M10.4 9.4 L14.8 12 L10.4 14.6 Z',
  grid: 'M5 5 H10.4 V10.4 H5 Z M13.6 5 H19 V10.4 H13.6 Z M5 13.6 H10.4 V19 H5 Z M13.6 13.6 H19 V19 H13.6 Z',
  disc: 'M4.4 12 a7.6 7.6 0 1 0 15.2 0 a7.6 7.6 0 1 0 -15.2 0 M10.2 12 a1.8 1.8 0 1 0 3.6 0 a1.8 1.8 0 1 0 -3.6 0',
  save: 'M12 4.8 V15.4 M7.6 11 L12 15.4 L16.4 11 M5.6 19 H18.4',
  card: 'M6.4 4.6 H17.6 V19.4 H6.4 Z M9 8.4 H15 M9 11.2 H13',
} as const;
export type GlyphName = keyof typeof LINES;

export function Glyph({ name, size = 24, filled = false, ...props }: Omit<SVGProps<SVGSVGElement>, 'name'> & { name: GlyphName; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d={LINES[name]} />
    </svg>
  );
}
