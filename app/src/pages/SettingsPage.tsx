import { useState, type ComponentType, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { SettingsContents } from '@/aulait/Contents';
import { PrefetchLink } from '@/components/PrefetchLink';
import { settingsUi } from './settingsStyles';

export function Glyph({ Icon, color, ink }: { Icon: ComponentType<{ size?: number }>; color: string; ink?: string }) {
  return (
    <span className={settingsUi.integrationIcon} style={{ backgroundColor: color, ...(ink && { color: ink }) }}>
      <Icon size={15} />
    </span>
  );
}

export function LinkRow({ to, icon, title, value }: { to: string; icon?: ReactNode; title: string; value?: string | null }) {
  return (
    <PrefetchLink to={to} className={`${icon ? settingsUi.integration : settingsUi.integrationPlain} ${settingsUi.linkRow}`}>
      {icon}
      <span className={settingsUi.integrationName}>{title}</span>
      <span className={settingsUi.value}>
        {value}
        <ChevronRight size={16} />
      </span>
    </PrefetchLink>
  );
}

/** Main settings page: a table of contents (aulait/Contents.tsx). */
export default function SettingsPage() {
  const [query, setQuery] = useState('');
  return (
    <div className={settingsUi.front}>
      <h1 className="au-set-title">Settings</h1>
      <form className="au-find" role="search" onSubmit={(e) => e.preventDefault()}>
        <input type="search" value={query} placeholder="Search settings" aria-label="Search settings" autoComplete="off" spellCheck={false} onChange={(e) => setQuery(e.currentTarget.value)} />
      </form>
      <SettingsContents query={query} />
    </div>
  );
}
