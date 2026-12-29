import { useEffect, useState } from 'react';
import { queryClient } from '@/lib/queryClient';
import { forgetLyrics } from '@/lyrics/repository';
import { useLyrics } from '@/lyrics/useLyrics';
import { cancelSleepTimer, sleepAfterThisSong, startSleepTimer, useSleepTimer } from '@/playback/sleepTimer';
import { usePlayer } from '@/state/player';
import { computer } from './computer';
import { candidateLines, choiceOf, choose, flowCandidates, sourceName, type FlowCandidate, type FlowQuery } from './flow';
import { Glyph } from './Glyph';
import { useSleepAfter } from './sleepAfter';

/** How long to stay up: a short list on black. */
export function SleepSheet({ onClose }: { onClose: () => void }) {
  const running = useSleepTimer((s) => s.endsAt !== null || s.afterTrack);
  const { suspend, setSuspend } = useSleepAfter();
  const pick = (go: () => void) => () => { go(); onClose(); };
  const row = 'au-row h-14 px-1 text-[20px]';
  return (
    <div className="au-over" onClick={onClose} role="dialog" aria-label="睡前模式">
      <div className="w-[360px]" onClick={(e) => e.stopPropagation()}>
        <div className="au-serif flex items-center gap-3 text-[25px] font-semibold"><Glyph name="moon" size={26} />睡前模式</div>
        <p className="mt-2 mb-5 type-[400_13px/20px] opacity-60">畫面會慢慢暗下來，音樂在最後淡出。</p>
        <button type="button" className={row} onClick={pick(sleepAfterThisSong)}>播完這首</button>
        {[15, 30, 45, 60].map((m) => <button key={m} type="button" className={row} onClick={pick(() => startSleepTimer(m))}>{m} 分鐘</button>)}
        {computer.suspend && <button type="button" role="switch" aria-checked={suspend} className={`${row} justify-between text-[16px]!`} onClick={() => setSuspend(!suspend)}>
          時間到，電腦也睡眠<span className="opacity-60">{suspend ? '開' : '關'}</span>
        </button>}
        {running && <button type="button" className={row} onClick={pick(cancelSleepTimer)}>取消計時</button>}
      </div>
    </div>
  );
}

interface Looked { wordByWord: boolean; translated: boolean }

/** Every set of words that could be this song's, to pick from by hand. */
export function LyricChooser({ videoId, query, onClose }: { videoId: string; query: FlowQuery; onClose: () => void }) {
  const [asked, setAsked] = useState(query);
  const [text, setText] = useState(`${query.title} ${query.artist}`.trim());
  const [found, setFound] = useState<FlowCandidate[] | null>(null);
  const [looked, setLooked] = useState<Record<string, Looked | null>>({});
  const { data: now } = useLyrics();
  const chosen = choiceOf(videoId);
  const key = (c: FlowCandidate) => `${c.source}:${c.id}`;
  useEffect(() => {
    let live = true;
    setFound(null);
    setLooked({});
    void flowCandidates(asked).then((all) => {
      if (!live) return;
      setFound(all);
      for (const c of all) void candidateLines(c).then((r) => { if (live) setLooked((was) => ({ ...was, [key(c)]: r && { wordByWord: r.wordByWord, translated: r.translated } })); });
    });
    return () => { live = false; };
  }, [asked]);
  const pick = (choice: FlowCandidate | 'none' | null) => {
    choose(videoId, choice);
    forgetLyrics();
    void queryClient.invalidateQueries({ queryKey: ['lyrics'] });
    // A lookup already answered is asked again even where nothing it was asked with has changed.
    void queryClient.resetQueries({ queryKey: ['lyrics', usePlayer.getState().nowPlaying?.videoId] });
    onClose();
  };
  const shown = found?.filter((c) => looked[key(c)] !== null) ?? null;
  const row = 'au-row min-h-13 px-1 py-2 text-[17px]';
  return (
    <div className="au-over" onClick={onClose} role="dialog" aria-label="挑選歌詞">
      <div className="flex max-h-[84vh] w-[min(620px,88vw)] flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="au-serif text-[25px] font-semibold">挑選歌詞</div>
        <p className="mt-1 mb-4 type-[400_13px/20px] opacity-60">現在用的是 {chosen === 'none' ? '不顯示' : (now?.label ?? '沒有歌詞')}{chosen ? '（你選的）' : ''}</p>
        <form className="mb-4 flex items-center gap-2 border-b border-(--au-paper)/30" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setAsked({ ...query, title: text.trim(), artist: '' }); }}>
          <Glyph name="search" size={20} />
          <input className="flex-1 border-0 bg-transparent py-2 type-[400_15px/20px] outline-none" value={text} aria-label="搜尋歌詞" onChange={(e) => setText(e.target.value)} />
        </form>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <button type="button" className={row} onClick={() => pick(null)}>自動選擇{!chosen && <Glyph name="check" size={18} className="ml-auto" />}</button>
          {shown === null && <p className="px-1 py-4 opacity-60">正在各家找歌詞…</p>}
          {shown?.length === 0 && <p className="px-1 py-4 opacity-60">沒有找到，換個歌名搜尋看看。</p>}
          {shown?.map((c) => {
            const l = looked[key(c)];
            const on = chosen && chosen !== 'none' && key(chosen) === key(c);
            return (
              <button key={key(c)} type="button" className={`${row} gap-4`} onClick={() => pick(c)}>
                <span className="min-w-0 flex-1"><span className="block truncate">{c.title}</span><span className="block truncate text-[13px] opacity-60">{c.artist}</span></span>
                <span className="flex-none text-end type-[400_12px/18px] opacity-60">{sourceName(c.source)}{l && <><br />{[l.wordByWord ? '逐字' : '逐句', l.translated && '有翻譯'].filter(Boolean).join('・')}</>}</span>
                {on && <Glyph name="check" size={18} className="flex-none" />}
              </button>
            );
          })}
          <button type="button" className={row} onClick={() => pick('none')}>這首不顯示歌詞{chosen === 'none' && <Glyph name="check" size={18} className="ml-auto" />}</button>
        </div>
      </div>
    </div>
  );
}
