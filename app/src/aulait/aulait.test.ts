import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Track } from '@/data/music/types';
import { line } from '@/lyrics/model';
import { readTables, texts, toTraditional, traditionalLines } from './chinese';
import { flowQuery, foreign, pair } from './flow';
import { keyWord } from './setter';
import { repeats, sameTrack } from './repeats';

beforeAll(() => readTables(readFileSync('public/aulait/st.txt', 'utf8')));
let n = 0;
const song = (title: string, artist: string, durationSec: number | null = null, video = false): Track => ({
  videoId: `s${n++}`, title, artists: [{ name: artist, id: null }], album: null, durationSec, explicit: false, thumbnail: null, index: null, plays: null, video,
} as Track);
const mv = (title: string, artist: string) => song(title, artist, null, true);

describe('songs and their videos', () => {
  it('knows one song by its label titles', () => {
    const s = song('晴天', '周杰倫', 270);
    for (const [a, b] of [
      [s, mv('周杰倫 Jay Chou【晴天 Sunny Day】Official MV', '周杰倫 Jay Chou')], [s, mv('周杰倫【晴天】官方 MV', '杰威爾音樂 JVR Music')],
      [s, mv('周杰倫 - 晴天 (動態歌詞版)', '某某頻道')], [s, mv('晴天-周杰倫', '周杰倫')],
      [song('傾雨', '荷爾蒙少年 Hormone Boys'), mv('荷爾蒙少年 Hormone Boys - 傾雨 Official Music Video', '荷爾蒙少年')],
      [song('如果可以', '韋禮安'), mv('韋禮安 WeiBird《如果可以 Red Scarf》MV - 電影「月老」主題曲', '韋禮安 WeiBird')],
      [song('夜に駆ける', 'YOASOBI'), mv('YOASOBI「夜に駆ける」 Official Music Video', 'YOASOBI')],
      [song('Stay (feat. Justin Bieber)', 'The Kid LAROI'), mv('The Kid LAROI, Justin Bieber - STAY (Official Video)', 'The Kid LAROI')],
    ] as [Track, Track][]) expect([a.title, b.title, sameTrack(a, b), sameTrack(b, a)]).toEqual([a.title, b.title, true, true]);
  });
  it('keeps another performance apart', () => {
    const s = song('晴天', '周杰倫');
    for (const b of [mv('周杰倫【晴天】Live 演唱會', '周杰倫'), song('晴天 (伴奏)', '周杰倫'), song('晴天 (Remix)', '周杰倫'), song('陰天', '周杰倫'), song('晴天', '孫燕姿')])
      expect([b.title, sameTrack(s, b) || sameTrack(b, s)]).toEqual([b.title, false]);
    expect(sameTrack(song('愛 Story', '甲'), song('愛 Forever', '甲'))).toBe(false);
    expect(sameTrack(song('Intro', 'Band', 40), song('Intro', 'Band', 130))).toBe(false);
  });
  it('keeps the track over the video, and the picked row over both', () => {
    const all = [mv('周杰倫【晴天】MV', '周杰倫'), song('晴天', '周杰倫'), song('夜曲', '周杰倫')];
    expect([...repeats(all, 2)]).toEqual([0]);
    expect([...repeats(all, 0)]).toEqual([1]);
  });
});

describe('lyrics', () => {
  it('sets a word with some weight to it large', () => {
    const key = (t: string) => t.slice(...keyWord(t));
    for (const t of ['フェンス越しに重なっていた', '夜に駆ける', '沈むように溶けてゆくように']) expect(key(t)).toMatch(/[\u3400-\u9fff\u30a0-\u30ff]/);
    expect(key('ありがとう')).toBe('ありがとう');
  });
  it('writes Simplified lines in Traditional, words and all', () => {
    expect(toTraditional('头发剪了，后来的皇后')).toBe('頭髮剪了，後來的皇后');
    const words = ['头', '发'].map((text, i) => ({ text, startMs: i * 100, endMs: i * 100 + 90, syllables: [] }));
    expect(traditionalLines([line(0, '头发', { words })])[0]!.words.map((w) => w.text)).toEqual(['頭', '髮']);
    expect(texts(['後來我總算學會了'])).toEqual(['後來我總算學會了']);
    expect(texts(['国の夢を見ていた'])).toEqual(['国の夢を見ていた']);
  });
  it('knows what to look for', () => {
    expect(flowQuery('YOASOBI「夜に駆ける」 Official Music Video', 'Ayase / YOASOBI', 1, null).title).toBe('夜に駆ける');
    expect(flowQuery('Coldplay - Yellow (Official Video)', 'Coldplay', 1, null).title).toBe('Yellow');
    expect(flowQuery("IU 'Love wins all' MV", '1theK', 1, null)).toMatchObject({ title: 'Love wins all', artist: 'IU' });
  });
  it('puts a translation under the words it is of', () => {
    const mine = ['The night is still young', 'Take the slow way home', 'Leave the light on'];
    expect(pair(mine, [{ text: 'The night is still young, take the slow way home', meaning: '夜還很長' }, { text: 'leave the light on', meaning: '留一盞燈' }])).toEqual(['夜還很長', '夜還很長', '留一盞燈']);
    expect(pair(mine, [{ text: 'something else entirely, no?', meaning: 'x' }])).toBeNull();
    expect(foreign(mine.map((t, i) => line(i, t)))).toBe(true);
    expect(foreign([line(0, '後來我總算學會了如何去愛 baby')])).toBe(false);
  });
});
