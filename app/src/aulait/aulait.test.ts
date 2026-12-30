import { cardPick } from '@/aulait/cardWords';
import { line as sungLine } from '@/lyrics/model';
import { spotifyAsks } from '@/extension/useSpotifyAuth';
import { cardLines, cardStep, fadeOf, verse } from './cardWords';
import { covering, filmLength } from './film';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Track } from '@/data/music/types';
import { line } from '@/lyrics/model';
import { readTables, texts, toTraditional, traditionalLines } from './chinese';
import { flowQuery, foreign, pair } from './flow';
import { Aura, EYE_H, EYE_W, LIGHT } from './aura';
import { Bars, LOOK_H, LOOK_W } from './bars';
import { inVideo, unTimed } from './mvTime';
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
  it('knows one artist in two languages', () => {
    const by = (t: Track, id: string) => ({ ...t, artists: t.artists.map((a) => ({ ...a, id })) });
    for (const [a, b, one] of [
      [song('Moves Like Jagger (Studio Recording from “The Voice” Performance) (合作演出：Christina Aguilera)', 'Maroon 5', 201), mv('Moves Like Jagger ft. Christina Aguilera (Official Music Video) (合作演出：Christina Aguilera)', 'Maroon 5'), true],
      [song('Give Me Everything (合作演出：Nayer)', '嘻哈鬥牛梗、Afrojack 和 尼歐', 252), mv('Give Me Everything (合作演出：Ne-Yo、Afrojack和Nayer)', 'Pitbull'), true],
      [by(song('Right Round (合作演出：凱莎)', '佛羅·里達'), 'UC1'), by(mv('Right Round (feat. Ke$ha) [Official Video]', 'Flo Rida'), 'UC1'), true],
      [song('This Is What You Came For', '凱文哈里斯 和 蕾哈娜', 222), song('This Is What You Came For', 'Calvin Harris', 223), true],
      [song("Tonight (I'm Lovin' You) (合作演出：Ludacris和DJ Frank E)", 'Enrique Iglesias'), mv("Enrique Iglesias - Tonight (I'm Lovin' You)", 'Enrique Iglesias'), true],
      [song('Right Round (合作演出：凱莎)', '佛羅·里達'), mv('Flo Rida x  Rune x Fisboh - Right Round Calabria', 'bees skull'), false],
      [song('Stay', '蕾哈娜', 240), song('Stay', 'Zedd', 210), false],
      [song('Hello', 'Adele'), song('Hello (合作演出：Drama)', 'Lionel Richie'), false],
    ] as [Track, Track, boolean][]) expect([a.title, b.title, sameTrack(a, b), sameTrack(b, a)]).toEqual([a.title, b.title, one, one]);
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

describe('music videos', () => {
  it('moves a song\'s lines to where its video sings them, and leaves out what it cuts', () => {
    const lines = [line(1000, '一'), line(20_000, '二', { words: [{ startMs: 20_000, endMs: 20_500, text: '二', syllables: [] }] }), line(60_000, '三'), line(90_000, '四')];
    const got = inVideo(lines, [{ fromStartMs: 0, toStartMs: 12_000, durationMs: 40_000 }, { fromStartMs: 85_000, toStartMs: 70_000, durationMs: 30_000 }]);
    expect(got.map((l) => [l.text, l.timeMs])).toEqual([['一', 13_000], ['二', 32_000], ['四', 75_000]]);
    expect(got[1]!.words[0]!.startMs).toBe(32_000);
  });
  it('keeps the words, without their times, where the video is too far from the song', () => {
    expect(unTimed([line(1000, '一'), line(9000, ''), line(20_000, '二', { words: [{ startMs: 20_000, endMs: 20_500, text: '二', syllables: [] }] })]).map((l) => [l.text, l.timeMs, l.words.length])).toEqual([['一', 0, 0], ['二', 0, 0]]);
  });
  it('lights each side of the page by that side of the picture, and nothing at its far edge', () => {
    const px = new Uint8ClampedArray(EYE_W * EYE_H * 4);
    for (let i = 0; i < EYE_W * EYE_H; i++) px.set(i % EYE_W < EYE_W / 2 ? [250, 20, 20, 255] : [20, 20, 250, 255], i * 4);
    const aura = new Aura(96, 54, LIGHT);
    aura.place({ x: 24, y: 10, w: 48, h: 27 });
    aura.look(px);
    aura.ease(0, 1);
    const out = new Uint8ClampedArray(96 * 54 * 4);
    aura.draw(out, 0);
    const at = (x: number, y: number) => [...out.subarray((y * 96 + x) * 4, (y * 96 + x) * 4 + 3)];
    const [l, r] = [at(20, 24), at(75, 24)];
    expect(l[0]!).toBeGreaterThan(l[2]! * 2);
    expect(r[2]!).toBeGreaterThan(r[0]! * 2);
    expect(Math.max(...at(0, 24), ...at(95, 24))).toBeLessThan(6);
  });
  it('finds colour inside black bars', () => {
    const px = new Uint8ClampedArray(EYE_W * EYE_H * 4);
    for (let y = 3; y < EYE_H - 3; y++) for (let x = 0; x < EYE_W; x++) px.set([40, 200, 60, 255], (y * EYE_W + x) * 4);
    const aura = new Aura(96, 54, LIGHT);
    aura.place({ x: 24, y: 14, w: 48, h: 27 });
    aura.look(px);
    aura.ease(0, 1);
    const out = new Uint8ClampedArray(96 * 54 * 4);
    aura.draw(out, 0);
    expect(out[(12 * 96 + 48) * 4 + 1]!).toBeGreaterThan(60);
  });
});

describe('black bars', () => {
  /** [top] and [foot] lines of black round a lit picture, which [spoil] may write on. */
  const frame = (top: number, foot: number, spoil?: (x: number, y: number) => number | undefined) => {
    const px = new Uint8ClampedArray(LOOK_W * LOOK_H * 4);
    for (let y = 0; y < LOOK_H; y++) for (let x = 0; x < LOOK_W; x++) {
      const v = spoil?.(x, y) ?? (y < top || y >= LOOK_H - foot ? 3 : 90 + ((x * 7 + y * 3) % 60));
      px.set([v, v, v, 255], (y * LOOK_W + x) * 4);
    }
    return px;
  };
  const after = (n: number, px: Uint8ClampedArray) => { const b = new Bars(); for (let i = 0; i < n; i++) b.see(px); return b; };
  it('are found once they have been looked at a while', () => {
    expect(after(3, frame(23, 23)).crop.y).toBe(0);
    const { x, y } = after(10, frame(23, 24)).crop;
    expect(x).toBe(0);
    expect(y).toBeGreaterThanOrEqual(24 / LOOK_H);
    expect(y).toBeLessThan(28 / LOOK_H);
  });
  it('are not a night sky, which has no straight edge and no match below', () => {
    expect(after(20, frame(30, 0)).crop.y).toBe(0);
    expect(after(20, frame(0, 0, (x, y) => { const e = 20 + Math.abs(x - 96) * 0.4; return y < e || y > LOOK_H - e ? 4 : 120; })).crop.y).toBe(0);
  });
  it('are given up the moment something shows in one', () => {
    const b = after(10, frame(23, 23));
    expect(b.crop.y).toBeGreaterThan(0);
    b.see(frame(23, 23, (x, y) => (y > LOOK_H - 12 && y < LOOK_H - 6 && x > 60 && x < 130 ? 220 : undefined)));
    expect(b.crop.y).toBe(0);
  });
  it('are left as they were by a fade to black', () => {
    const b = after(10, frame(23, 23));
    b.see(new Uint8ClampedArray(LOOK_W * LOOK_H * 4));
    expect(b.crop.y).toBeGreaterThan(0);
  });
});

describe('lyric card', () => {
  const song = [line(1000, 'one'), line(2000, 'two'), line(3000, ''), line(9000, 'three'), line(10_000, 'four')];
  it('takes lines in a row, stepping over the silences', () => {
    expect(cardLines(song, 1, 3).map((l) => l.text)).toEqual(['two', 'three', 'four']);
    expect([cardStep(song, 1, 1), cardStep(song, 3, -1), cardStep(song, 0, -1), cardStep(song, 4, 1)]).toEqual([3, 1, null, null]);
  });
  it('sets a verse whole and inside its room', () => {
    const width = (text: string, px: number) => [...text].reduce((n, ch) => n + (ch > '\u2e80' ? 1 : 0.5) * px, 0);
    const zh = verse(['海面慢慢沉下去', '我還在岸上數著光'], 340, 200, width);
    expect(zh.rows.map((r) => r.text)).toEqual(['海面慢慢沉下去', '我還在岸上數著光']);
    expect(zh.px).toBe(40);
    const long = verse(['We were walking down the long road home that night', 'and nobody said a word about it'], 340, 200, width);
    expect(long.tall).toBeLessThanOrEqual(200);
    expect(long.rows.every((r) => width(r.text, long.px) <= 340)).toBe(true);
    expect(long.rows.map((r) => r.text).join(' ')).toBe('We were walking down the long road home that night and nobody said a word about it');
  });
  it('lets the picture go before it ends', () => {
    for (const shape of ['phone', 'story', 'square'] as const) for (const upright of [true, false]) {
      const f = fadeOf(shape, shape === 'phone' ? 1440 / 3120 : shape === 'story' ? 9 / 16 : 1, upright);
      expect(f.from < f.gone && f.gone < f.picture && f.foot - f.top > 0.18).toBe(true);
    }
  });
  it('films whole turns of a short clip and part of a long one', () => {
    expect([filmLength(3), filmLength(8), filmLength(5), filmLength(28)]).toEqual([9, 8, 10, 15]);
    expect(covering(720, 1280, 1080, 1420).map(Math.round)).toEqual([0, 167, 720, 947]);
  });
});

describe('the Spotify sign-in on a card', () => {
  const auth = (a: object) => ({ state: 'ready' as const, auth: { browserSignedIn: true, connected: true, signedIn: false, user: null, problem: null, ...a } });
  it('is offered only where it would help', () => {
    expect(spotifyAsks(auth({ browserSignedIn: false }))).toBe('in');
    expect(spotifyAsks(auth({ problem: 'Your Spotify session has expired. Sign in again at open.spotify.com.' }))).toBe('again');
    expect(spotifyAsks(auth({ problem: 'Not signed in to Spotify in this browser' }))).toBe('again');
    expect(spotifyAsks(auth({ problem: 'Spotify would not mint a token' }))).toBe(null);
    expect(spotifyAsks(auth({ connected: false }))).toBe(null);
    expect(spotifyAsks(auth({ signedIn: true }))).toBe(null);
    expect(spotifyAsks({ state: 'unavailable' })).toBe(null);
  });
});

describe('choosing lines for a card', () => {
  const song = ['one', '', 'two', 'three', 'four', 'five', 'six', 'seven'].map((t, i) => sungLine(i * 1000, t));
  const pick = (at: number, count: number, on: number, fresh = false) => { const p = cardPick(song, at, count, on, fresh); return [p.at, p.count]; };
  it('takes one line, then all the way to the next one touched', () => {
    expect(pick(0, 1, 4, true)).toEqual([4, 1]);
    expect(pick(3, 1, 6)).toEqual([3, 4]);
    expect(pick(4, 1, 0)).toEqual([0, 4]);
    expect(pick(3, 1, 7)).toEqual([7, 1]);
  });
  it('grows by a neighbour, lets go of an end, and starts again elsewhere', () => {
    expect(pick(3, 2, 5)).toEqual([3, 3]);
    expect(pick(3, 2, 6)).toEqual([6, 1]);
    expect(pick(3, 4, 7)).toEqual([7, 1]);
    expect(pick(3, 3, 3)).toEqual([4, 2]);
    expect(pick(3, 3, 5)).toEqual([3, 2]);
    expect(pick(3, 3, 4)).toEqual([4, 1]);
    expect(pick(3, 1, 3)).toEqual([3, 1]);
    expect(pick(3, 1, 1)).toEqual([3, 1]);
  });
});
