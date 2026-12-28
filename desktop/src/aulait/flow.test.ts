import { describe, expect, it, vi } from 'vitest';
vi.mock('electron', () => ({ ipcMain: { handle: () => {} } }));
import { deflateSync } from 'node:zlib';
import { decryptKrc, parseLrc, parseTtml, parseYrc, wordByWord } from './formats';
import { decryptBlocks } from './qrc';
import { normalize, score } from './flow';

describe('流詞 on the desktop', () => {
  it('decrypts as the phone does', () => {
    const input = Buffer.from(Array.from({ length: 40 }, (_, i) => (i * 37 + 11) & 255));
    expect(decryptBlocks(input).toString('hex')).toBe('92d7d5855ebf05e200ccdceec22e985dab633156b00b4788c6a15d8c8144aaa01c16d2d86533a329');
    const key = [0x40, 0x47, 0x61, 0x77, 0x5e, 0x32, 0x74, 0x47, 0x51, 0x36, 0x31, 0x2d, 0xce, 0xd2, 0x6e, 0x69];
    const body = deflateSync(Buffer.from('[0,500]<0,200,0>你<200,300,0>好')).map((b, i) => b ^ key[i % 16]!);
    expect(decryptKrc(Buffer.concat([Buffer.from('krc1'), body]).toString('base64'))).toBe('[0,500]<0,200,0>你<200,300,0>好');
  });
  it('reads the formats', () => {
    expect(parseLrc('[ti:x]\n[00:01.50][00:05]啦\n[00:03.123]b').lines.map((l) => [l.startMs, l.text])).toEqual([[1500, '啦'], [3123, 'b'], [5000, '啦']]);
    const yrc = parseYrc('{"t":0,"c":[{"tx":"作詞: "},{"tx":"某"}]}\n[1000,900](1000,300,0)Hel(1300,300,0)lo (1600,300,0)(you)');
    expect(yrc.lines[1]).toMatchObject({ startMs: 1000, text: 'Hello (you)' });
    expect(wordByWord({ ...yrc, lines: yrc.lines.slice(1) })).toBe(true);
    const ttml = parseTtml('<tt><p begin="1.0" end="3"><span begin="1.0" end="2.0">夜に</span> <span begin="2.0" end="3">駆</span><span ttm:role="x-translation">向夜</span></p></tt>');
    expect(ttml.lines[0]!.text).toBe('夜に 駆');
    expect(ttml.translation).toEqual([{ startMs: 1000, text: '向夜' }]);
  });
  it('knows the song from another', () => {
    const query = { title: '後來', artist: '劉若英', album: '', durationMs: 340_000 };
    expect(normalize('後來')).toBe(normalize('后来'));
    expect(score(query, '后来', ['刘若英'], 341_000)!.accepted).toBe(true);
    expect(score(query, '后来 (Live)', ['刘若英'], 341_000)!.score).toBeLessThan(score(query, '后来', ['刘若英'], 341_000)!.score);
    expect(score(query, '后来', ['刘若英'], 400_000)).toBeNull();
  });
});
