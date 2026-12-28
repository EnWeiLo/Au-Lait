import { expect, it } from 'vitest';
import { offered, readOwn, UPDATE_BASE } from './release';

const good = { version: '1.12.5', notes: 'x', name: 'AuLait-1.12.5-win-x64.exe', size: 3, sha256: 'a'.repeat(64), parts: ['a.001', 'a.002'] };
it('offers what is newer, in pieces', () => {
  expect(offered(readOwn(good), '1.12.4', 'nsis')!.asset!.parts).toEqual([`${UPDATE_BASE}a.001`, `${UPDATE_BASE}a.002`]);
  expect(offered(readOwn(good), '1.12.5', 'nsis')).toBeNull();
});
it('takes nothing that points elsewhere or can not be checked', () => {
  for (const bad of [{ parts: ['../x'] }, { parts: ['https://evil/x'] }, { parts: [] }, { sha256: 'no' }, { name: '..\\x.exe' }, { name: 'x.bat' }, { version: '1.12-beta' }]) expect(readOwn({ ...good, ...bad })).toBeNull();
});
