import { Glyph, type GlyphName } from './Glyph';

export function Btn({ glyph, label, on, onClick, disabled, size = 22, filled }: { glyph: GlyphName; label: string; on?: boolean; onClick: () => void; disabled?: boolean; size?: number; filled?: boolean }) {
  return (
    <button type="button" className="au-btn au-tip" aria-label={label} aria-pressed={on} disabled={disabled} onClick={onClick}>
      <Glyph name={glyph} size={size} filled={filled} />
    </button>
  );
}
