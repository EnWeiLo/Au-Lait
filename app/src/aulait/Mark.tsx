import { useId } from 'react';
import { RING } from './Opening';

/** The app's mark: a play button poured full of au lait. The glass follows the text, the drink keeps its colour. */
export function AuLaitMark({ size = 24, className }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="25 25 58 58" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`${id}b`}><path d="M71.60,47.76 A7.2,7.2 0 0 1 71.60,60.24 L43.85,76.26 A7.2,7.2 0 0 1 33.05,70.02 L33.05,37.98 A7.2,7.2 0 0 1 43.85,31.74 Z" /></clipPath>
        <linearGradient id={`${id}c`} x1="0" y1="50" x2="0" y2="84" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ebcfa9" /><stop offset=".45" stopColor="#c99a6b" /><stop offset="1" stopColor="#8f5b38" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}b)`}>
        <path d="M28 50 C36 44.5 42 45.5 50 51 S66 57.5 82 50 V92 H28 Z" fill="#f1e6d2" />
        <path d="M28 55 C36 49.5 42 50.5 50 56 S66 62 82 54.5 V92 H28 Z" fill={`url(#${id}c)`} />
      </g>
      <path d={RING} fill="none" stroke="currentColor" strokeWidth="2.9" strokeLinejoin="round" />
    </svg>
  );
}
