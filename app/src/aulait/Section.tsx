import { CaseSensitive, Clapperboard, Languages, MoonStar, Repeat2, Subtitles } from 'lucide-react';
import { queryClient } from '@/lib/queryClient';
import { forgetLyrics } from '@/lyrics/repository';
import { Toggle } from '@/pages/IntegrationSettings';
import { settingsUi } from '@/pages/settingsStyles';
import { useLook } from './look';

/** Au Lait's own settings, first on the Appearance page. */
export function AuLaitSettings() {
  const look = useLook();
  return (
    <section className={settingsUi.group}>
      <Toggle label="OLED 模式" detail="整個 App 改成純黑底、暖白線條。在播放頁的封面上按右鍵也能切換。" icon={<MoonStar size={18} />} checked={look.oled} onChange={(oled) => look.set({ oled })} />
      <Toggle label="雜誌歌詞" detail="播放頁用 Au Lait 的排版；關掉就是原版的播放頁。" icon={<CaseSensitive size={18} />} checked={look.magazine} onChange={(magazine) => look.set({ magazine })} />
      <Toggle label="歌詞翻譯" detail="外文歌下面加一行中文，只用有人寫好的翻譯。" icon={<Subtitles size={18} />} checked={look.notes} onChange={(notes) => look.set({ notes })} />
      <Toggle label="簡體歌詞轉繁體" detail="照詞轉換，不是一個字一個字換。" icon={<Languages size={18} />} checked={look.traditional} onChange={(traditional) => { look.set({ traditional }); forgetLyrics(); void queryClient.resetQueries({ queryKey: ['lyrics'] }); }} />
      <Toggle label="不重複播同一首" detail="隨機播放和自動播放時，歌曲和它的 MV 只會播其中一個。" icon={<Repeat2 size={18} />} checked={look.repeats} onChange={(repeats) => look.set({ repeats })} />
      <Toggle label="開啟動畫" detail="打開 App 時播放，點一下可以跳過。" icon={<Clapperboard size={18} />} checked={look.opening} onChange={(opening) => look.set({ opening })} />
    </section>
  );
}
