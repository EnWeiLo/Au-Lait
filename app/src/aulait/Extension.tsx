import { useState, type ReactNode } from 'react';
import { PrefetchLink } from '@/components/PrefetchLink';
import { config } from '@/config';
import { useExtension } from '@/extension/useExtension';
import { downloadUrl, useExtensionUpdate, usePublishedExtension } from '@/extension/useExtensionUpdate';
import { settingsUi } from '@/pages/settingsStyles';
import { toast } from '@/state/toast';
import { SettingsHead } from './Contents';

/** How the extension is put in, a step at a time, for the computer and browser it is read on. */
type System = 'windows' | 'mac';
type Browser = 'chrome' | 'edge' | 'brave' | 'firefox';
const SYSTEMS: [System, string][] = [['windows', 'Windows'], ['mac', 'Mac']];
const BROWSERS: [Browser, string][] = [['chrome', 'Chrome'], ['edge', 'Edge'], ['brave', 'Brave'], ['firefox', 'Firefox']];
const agent = navigator.userAgent;
const hereSystem: System = /mac/i.test(agent) ? 'mac' : 'windows';
const hereBrowser: Browser = /firefox/i.test(agent) ? 'firefox' : /edg\//i.test(agent) ? 'edge' : 'brave' in navigator ? 'brave' : 'chrome';
const isSafari = /safari/i.test(agent) && !/chrom|android/i.test(agent);
const isPhone = /android|iphone|ipad|mobile/i.test(agent) || (/mac/i.test(agent) && navigator.maxTouchPoints > 1);

const FOLDER = 'Au Lait Extension';
const ADDRESS: Record<Browser, string> = { chrome: 'chrome://extensions', edge: 'edge://extensions', brave: 'brave://extensions', firefox: 'about:debugging#/runtime/this-firefox' };

// ---- Pictures: a few lines each, of what is to be looked for ----
const Picture = ({ children }: { children: ReactNode }) => (
  <svg className="au-pic" viewBox="0 0 220 110" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const label = { fill: 'currentColor', stroke: 'none', fontSize: 11 } as const;
const Hand = ({ x, y }: { x: number; y: number }) => <path d={`M${x},${y} l0,15 l4,-4 l3,7 l3,-1.3 l-3,-6.8 l5.6,-.4 Z`} fill="#000" strokeWidth="1.2" />;
const Folder = ({ x, y }: { x: number; y: number }) => <path d={`M${x},${y + 6} q0,-4 4,-4 h14 l5,6 h25 q4,0 4,4 v24 q0,4 -4,4 h-44 q-4,0 -4,-4 Z`} />;
const Window = () => <><rect x="10" y="10" width="200" height="90" rx="7" /><path d="M10,32 H210" opacity="0.5" /></>;

const PICTURES = {
  unzip: <Picture><rect x="26" y="30" width="42" height="50" rx="4" /><path d="M47,30 v5 m0,4 v5 m0,4 v5" /><rect x="43" y="56" width="8" height="10" rx="2" /><path d="M88,55 h30 m-7,-6 l7,6 l-7,6" /><Folder x={138} y={36} /></Picture>,
  address: (at: string) => <Picture><Window /><rect x="44" y="15" width="156" height="12" rx="6" opacity="0.6" /><path d="M20,21 h8 M20,21 l3,-3 M20,21 l3,3" /><text x="52" y="24.6" {...label} fontSize="8.4">{at}</text><path d="M22,48 h70 M22,62 h110 M22,76 h90" opacity="0.25" /></Picture>,
  developer: (name: string, left: boolean) => <Picture><Window /><g transform={left ? 'translate(18 46)' : 'translate(112 46)'}><text x="0" y="8" {...label}>{name}</text><rect x="68" y="-2" width="24" height="13" rx="6.5" fill="currentColor" stroke="none" /><circle cx="85.5" cy="4.5" r="4.6" fill="#000" stroke="none" /><Hand x={84} y={9} /></g></Picture>,
  load: (name: string) => <Picture><Window /><rect x="20" y="44" width="100" height="22" rx="11" /><text x="70" y="59" textAnchor="middle" {...label}>{name}</text><Hand x={104} y={60} /></Picture>,
  pick: <Picture><rect x="30" y="12" width="160" height="86" rx="6" /><Folder x={46} y={28} /><text x="108" y="52" {...label} fontSize="10">Au Lait</text><text x="108" y="65" {...label} fontSize="10">Extension</text><path d="M42,80 h136" opacity="0.3" /><rect x="134" y="84" width="46" height="9" rx="4.5" /><Hand x={164} y={88} /></Picture>,
  manifest: <Picture><rect x="30" y="12" width="160" height="86" rx="6" /><path d="M48,30 h12 l6,6 v18 h-18 Z M60,30 v6 h6" /><text x="76" y="47" {...label}>manifest.json</text><path d="M42,80 h136" opacity="0.3" /><rect x="134" y="84" width="46" height="9" rx="4.5" /><Hand x={150} y={44} /></Picture>,
};

interface Step { say: ReactNode; more?: ReactNode; picture: ReactNode; copy?: string }

function stepsFor(system: System, browser: Browser, download: ReactNode): Step[] {
  const home = system === 'mac' ? '「文件」' : '「文件」資料夾';
  const steps: Step[] = [
    {
      say: <>{download}，再解壓縮</>,
      more: system === 'mac'
        ? <>到「下載項目」點兩下 zip 檔，會多出一個「{FOLDER}」資料夾。把它拖到{home}放好，之後不要刪掉或搬走。</>
        : <>到「下載」對 zip 檔按右鍵，選「解壓縮全部」。把裡面的「{FOLDER}」資料夾放到{home}，之後不要刪掉或搬走。</>,
      picture: PICTURES.unzip,
    },
    {
      say: '打開瀏覽器的擴充功能頁',
      more: <>開一個新分頁，把這串貼到網址列，按 {system === 'mac' ? 'Return' : 'Enter'}。</>,
      copy: ADDRESS[browser],
      picture: PICTURES.address(browser === 'firefox' ? 'about:debugging#/runtime/…' : ADDRESS[browser]),
    },
  ];
  if (browser === 'firefox') {
    return [...steps,
      { say: '按「載入暫用附加元件」', more: '英文版是 Load Temporary Add-on。', picture: PICTURES.load('載入暫用附加元件') },
      { say: '選 manifest.json', more: <>打開剛剛的「{FOLDER}」資料夾，選裡面的 manifest.json。</>, picture: PICTURES.manifest },
    ];
  }
  const load = browser === 'edge' ? '載入解壓縮' : '載入未封裝項目';
  return [...steps,
    { say: '打開「開發人員模式」', more: browser === 'edge' ? '開關在頁面左邊。視窗太窄看不到的話，先按左上角的選單。' : '開關在頁面右上角。', picture: PICTURES.developer('開發人員模式', browser === 'edge') },
    { say: <>按「{load}」</>, more: '打開開發人員模式後才會出現。英文版是 Load unpacked。', picture: PICTURES.load(load) },
    { say: <>選「{FOLDER}」資料夾</>, more: <>選資料夾本身就好，不用點進去。{system === 'mac' ? '按「選取」。' : '按「選擇資料夾」。'}</>, picture: PICTURES.pick },
  ];
}

function Tabs<T extends string>({ name, of, picked, onPick }: { name: string; of: [T, string][]; picked: T; onPick: (value: T) => void }) {
  return (
    <div className="flex flex-wrap" role="radiogroup" aria-label={name}>
      {of.map(([value, text]) => (
        <button key={value} type="button" role="radio" aria-checked={value === picked} className="au-tab" onClick={() => onPick(value)}>{text}</button>
      ))}
    </div>
  );
}

function Copy({ text }: { text: string }) {
  return (
    <button type="button" className="au-copy" onClick={() => void navigator.clipboard.writeText(text).then(() => toast('已複製'), () => toast('沒有複製成功，請自己選取'))}>
      <code>{text}</code><span>複製</span>
    </button>
  );
}

export default function ExtensionGuide() {
  const status = useExtension();
  const published = usePublishedExtension();
  const update = useExtensionUpdate();
  const [system, setSystem] = useState<System>(hereSystem);
  const [browser, setBrowser] = useState<Browser>(hereBrowser);
  const kind = browser === 'firefox' ? 'firefox' : 'chrome';
  const href = published ? downloadUrl(published.files[kind]) : kind === 'firefox' ? config.extensionFirefoxUrl : config.extensionChromeUrl;
  const download = <a className="au-link" href={href} download>下載擴充功能</a>;
  const present = status.state === 'present';
  const steps = stepsFor(system, browser, download);
  return (
    <div className={settingsUi.centered}>
      <SettingsHead title="安裝擴充功能" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group} aria-live="polite">
          <div className={settingsUi.row}>
            <span>{status.state === 'checking' ? '正在檢查…' : present ? '已經裝好了' : '這個瀏覽器還沒裝'}</span>
            <span className={settingsUi.value}>
              {present ? <><span className={settingsUi.dot} aria-hidden="true" />{status.extension.info.version}</> : null}
            </span>
          </div>
          {present && update.state !== 'available' && <PrefetchLink to="/home" className={settingsUi.controlRow}><span>開始聽歌</span><i className="au-more" aria-hidden="true" /></PrefetchLink>}
        </section>
        {!present && (
          <p className="au-say">
            網頁自己不能跟 YouTube Music 要音樂，要靠這個擴充功能。它只在 Au Lait 的網頁上動作，登入資料留在你的瀏覽器裡。只要裝一次。
          </p>
        )}
        {isPhone && <p className="au-say">手機和平板的瀏覽器裝不了擴充功能，請用 Au Lait 的 App，或到電腦上打開這一頁。</p>}
        {isSafari && !isPhone && <p className="au-say">Safari 不能用這個擴充功能。在 Mac 上請改用 Chrome、Edge、Brave 或 Firefox 打開這一頁。</p>}

        {update.state === 'available' && (
          <>
            <h2 className={settingsUi.sectionHeader}>有新版 {update.latest.version}</h2>
            <ol className="au-steps">
              <li><div><p>{download}，再解壓縮</p><small>用新的「{FOLDER}」資料夾蓋掉原本那個，位置要一樣。</small></div></li>
              {browser === 'firefox'
                ? <li><div><p>到擴充功能頁重新載入</p><Copy text={ADDRESS.firefox} /><small>在 Au Lait 那一格按「重新載入」。</small></div></li>
                : <li><div><p>到擴充功能頁，按 Au Lait 那一格的重新整理圖示</p><Copy text={ADDRESS[browser]} /></div></li>}
            </ol>
          </>
        )}

        <h2 className={settingsUi.sectionHeader}>安裝步驟</h2>
        <div className="au-tabs">
          <Tabs name="電腦" of={SYSTEMS} picked={system} onPick={setSystem} />
          <Tabs name="瀏覽器" of={BROWSERS} picked={browser} onPick={setBrowser} />
        </div>
        {browser === 'firefox' && <p className="au-say">Firefox 關掉後會自己移除這種擴充功能，下次要再載入一次。想裝一次就好，用 Chrome、Edge 或 Brave。</p>}
        <ol className="au-steps">
          {steps.map((step, i) => (
            <li key={`${browser}${i}`}>
              <div>
                <p>{step.say}</p>
                {step.more && <small>{step.more}</small>}
                {step.copy && <Copy text={step.copy} />}
              </div>
              {step.picture}
            </li>
          ))}
          <li><div><p>回到這一頁</p><small>上面會變成「已經裝好了」。還沒變的話，重新整理一次。</small></div></li>
        </ol>

        <h2 className={settingsUi.sectionHeader}>裝好之後</h2>
        <section className={settingsUi.group}>
          <div className={settingsUi.row}><span className={settingsUi.rowText}><span>用自己的帳號聽</span><span className={settingsUi.rowDetail}>同一個瀏覽器登入 music.youtube.com，這裡就會出現你的歌單</span></span></div>
          <div className={settingsUi.row}><span className={settingsUi.rowText}><span>瀏覽器提醒「停用開發人員模式擴充功能」</span><span className={settingsUi.rowDetail}>因為它不是從商店裝的。按「保留」或關掉提醒就好</span></span></div>
          <div className={settingsUi.row}><span className={settingsUi.rowText}><span>不想用了</span><span className={settingsUi.rowDetail}>在擴充功能頁按「移除」，再刪掉資料夾</span></span></div>
        </section>
      </div>
    </div>
  );
}
