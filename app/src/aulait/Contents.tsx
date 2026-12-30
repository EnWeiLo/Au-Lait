import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ensureAddonsLoaded, useAddons } from '@/addons/store';
import { PrefetchLink } from '@/components/PrefetchLink';
import { useConnect } from '@/connect/session';
import { desktop } from '@/desktop';
import { useParty } from '@/party/useParty';
import { Toggle } from '@/pages/IntegrationSettings';
import { settingsUi } from '@/pages/settingsStyles';
import { openUpdateDialog, useSoftwareUpdate } from '@/shell/softwareUpdate';
import { VersionNotesDialog } from '@/shell/VersionNotesDialog';
import { usePlayer } from '@/state/player';

/** Settings as a table of contents (the phone's SettingsSheet.kt): what each page is called, what is on it, and what else it answers to. */
const PAGES = [
  { to: '/settings/account', name: '帳號', hint: desktop ? 'YouTube Music、Spotify、Discord' : 'YouTube Music、Spotify', find: 'account google 登入 premium' },
  { to: '/settings/playback', name: '播放', hint: '自動播放、Automix、只播歌曲版', find: 'playback crossfade automix 淡入淡出 mv' },
  { to: '/settings/appearance', name: '畫面與歌詞', hint: '唱片內頁、翻譯、歌詞來源', find: 'appearance lyrics 動畫 簽名 繁體' },
  { to: '/settings/listen-together', name: '一起聽', hint: '和朋友同步聽', find: 'listen together party 派對' },
  { to: '/settings/downloads', name: '下載', hint: '音質、歌詞、動態封面', find: 'downloads' },
  { to: '/settings/advanced', name: '進階', hint: desktop ? '附加元件、連接手機、系統匣' : '擴充功能、音訊資訊', find: 'advanced addons connect phone tray desktop 外掛 位元 資訊' },
  { to: '/settings/about', name: '關於', hint: '檢查更新、原作者', find: 'about update version 版本 授權' },
] as const;
const UNDER: Record<string, string> = { '/extension': '/settings/advanced', '/settings/discord': '/settings/account', '/settings/addons': '/settings/advanced', '/settings/connect': '/settings/advanced' };

/** The front page: one line to a page. */
export function SettingsContents({ query }: { query: string }) {
  const party = useParty();
  const q = query.trim().toLowerCase();
  const found = PAGES.filter((p) => !q || `${p.name} ${p.hint} ${p.find}`.toLowerCase().includes(q));
  if (!found.length) return <p className="py-10 opacity-60">沒有和「{query.trim()}」有關的設定</p>;
  return (
    <nav className="au-contents" aria-label="設定目錄">
      {found.map((p) => (
        <PrefetchLink key={p.to} to={p.to}>
          <span>{p.name}</span>
          <small>{p.to.endsWith('together') && party.code ? `派對中 · ${party.code}` : p.hint}</small>
        </PrefetchLink>
      ))}
    </nav>
  );
}

/** The head of a settings page: its name, and the contents down the side to go on from. */
export function SettingsHead({ title }: { title: string }) {
  const { pathname } = useLocation();
  const here = UNDER[pathname] ?? pathname;
  return (
    <>
      <nav className="au-set-side" aria-label="設定目錄">
        <PrefetchLink to="/settings">設定</PrefetchLink>
        {PAGES.map((p) => <PrefetchLink key={p.to} to={p.to} aria-current={p.to === here ? 'page' : undefined}>{p.name}</PrefetchLink>)}
      </nav>
      <h1 className="au-set-title">{title}</h1>
    </>
  );
}

function Line({ to, title, detail, value, onClick }: { to?: string; title: string; detail?: string; value?: string | null; onClick?: () => void }) {
  const inside = (
    <>
      <span className={settingsUi.rowText}><span>{title}</span>{detail && <span className={settingsUi.rowDetail}>{detail}</span>}</span>
      <span className={settingsUi.value}>{value}<i className="au-more" aria-hidden="true" /></span>
    </>
  );
  return to ? <PrefetchLink to={to} className={settingsUi.controlRow}>{inside}</PrefetchLink>
    : <button type="button" className={`${settingsUi.controlRow} w-full text-start`} onClick={onClick}>{inside}</button>;
}
const Group = ({ name, children }: { name?: string; children: ReactNode }) => <>{name && <h2 className={settingsUi.sectionHeader}>{name}</h2>}<section className={settingsUi.group}>{children}</section></>;

export function AdvancedSettings({ children }: { children?: ReactNode }) {
  const sources = useAddons((s) => s.sources);
  const loaded = useAddons((s) => s.loaded);
  useEffect(() => void ensureAddonsLoaded(), []);
  const on = sources.filter((s) => s.enabled).length;
  const connect = useConnect((s) => s.snapshot);
  const phones = connect?.devices.filter((d) => d.connected) ?? [];
  const stats = usePlayer((s) => s.showNerdStats);
  return (
    <div className={settingsUi.centered}>
      <SettingsHead title="進階" />
      <div className={settingsUi.body}>
        <Group>
          {desktop && <Line to="/settings/addons" title="附加元件" detail="外掛的音樂來源" value={!loaded ? null : on ? `開啟 ${on} 個` : '沒有'} />}
          {desktop && <Line to="/settings/connect" title="連接手機" detail="用同一個網路的手機播放" value={!connect?.enabled ? '關閉' : phones.length ? phones.map((d) => d.name).join('、') : '開啟'} />}
          {children}
          {!desktop && <Line to="/extension" title="瀏覽器擴充功能" detail="安裝教學和更新" />}
          <Toggle label="顯示音訊資訊" detail="在播放頁顯示格式、位元率和取樣率" checked={stats} onChange={usePlayer.getState().setShowNerdStats} />
        </Group>
      </div>
    </div>
  );
}

const open = (href: string) => () => void (desktop?.openExternal ? desktop.openExternal(href) : window.open(href, '_blank', 'noopener'));
export default function AboutSettings() {
  const update = useSoftwareUpdate();
  const [notes, setNotes] = useState(false);
  const version = update?.currentVersion ?? null;
  return (
    <div className={settingsUi.centered}>
      <SettingsHead title="關於" />
      <div className={settingsUi.body}>
        <Group>
          {desktop ? <Line title="目前版本" detail="點一下看這版改了什麼" value={version} onClick={() => version && setNotes(true)} />
            : <Line title="網頁版" detail="重新整理就是最新的" value={__AULAIT_VERSION__} onClick={() => location.reload()} />}
          {update?.available && <Line title={`有新版 ${update.available.version}`} detail="點一下更新" onClick={openUpdateDialog} />}
          <Line title="原始碼" detail="Au Lait 的 GitHub，以 GPL-3.0 授權公開" onClick={open('https://github.com/EnWeiLo/BitChord')} />
        </Group>
        <Group name="站在他們的肩膀上">
          <Line title="BitChord" detail="原作 Kushagra Singh 與貢獻者，GPL-3.0。一起聽也用他們的伺服器" onClick={open('https://github.com/TeamBitChord/BitChord-PC')} />
          <Line title="Flowrics" detail="歌詞來源，AGPL-3.0" onClick={open('https://github.com/EnWeiLo/folia-controller')} />
          <Line title="AutoMix" detail="David Finnegan 的混音方法，AGPL-3.0" onClick={open('https://github.com/TeamBitChord/BitChord-PC')} />
          <Line title="OpenCC" detail="簡體轉繁體，Apache-2.0" onClick={open('https://github.com/BYVoid/OpenCC')} />
          <Line title="思源宋體、思源黑體" detail="Noto CJK、Source Serif、Source Sans，SIL OFL" onClick={open('https://fonts.google.com/noto')} />
        </Group>
      </div>
      {notes && version && <VersionNotesDialog version={version} onClose={() => setNotes(false)} />}
    </div>
  );
}
