import { AdvancedSettings } from '@/aulait/Contents';
import { desktop, useDesktopSettings, useSetDesktopSettings } from '@/desktop';
import { Toggle } from './IntegrationSettings';

/** What most people never need, kept in one place: addons, the phone, the tray. */
export default function AdvancedSettingsPage() {
  const settings = useDesktopSettings();
  const set = useSetDesktopSettings();
  const mac = desktop?.platform === 'darwin';
  return (
    <AdvancedSettings>
      {desktop && (
        <Toggle
          label={mac ? 'Keep in Menu Bar When Closed' : 'Keep in System Tray When Closed'}
          detail={mac ? 'Closing the window keeps the music playing. Quit from the menu bar icon or with ⌘Q.' : 'Closing the window keeps the music playing. Quit from the tray icon.'}
          checked={settings.data?.closeToTray ?? true}
          onChange={(on) => set.mutate({ closeToTray: on })}
        />
      )}
    </AdvancedSettings>
  );
}
