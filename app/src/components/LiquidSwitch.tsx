interface LiquidSwitchProps {
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}

/** Off is an empty ring; on is the same ring filled, across from it (the phone's IosSwitch.kt). */
export function LiquidSwitch({ checked, onChange, disabled = false }: LiquidSwitchProps) {
  return <input type="checkbox" role="switch" className="au-switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />;
}
