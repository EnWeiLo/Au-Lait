// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockOpenExternal, mockDesktop } = vi.hoisted(() => {
  const openExternal = vi.fn();
  const desktop = {
    platform: 'win32',
    openExternal: (...args: unknown[]) => openExternal(...args),
  };
  return { mockOpenExternal: openExternal, mockDesktop: desktop };
});

vi.mock('@/desktop', () => ({
  desktop: mockDesktop,
}));

vi.mock('@/shell/softwareUpdate', () => ({
  useSoftwareUpdate: () => ({ currentVersion: '1.11.0', available: null }),
  openUpdateDialog: () => {},
}));

vi.mock('@/addons/store', () => ({
  ensureAddonsLoaded: vi.fn().mockResolvedValue(undefined),
  useAddons: (selector: (s: { sources: unknown[]; loaded: boolean }) => unknown) =>
    selector({ sources: [], loaded: true }),
}));

vi.mock('@/party/useParty', () => ({
  useParty: () => ({ code: null }),
}));

import AboutSettings from '@/aulait/Contents';
import SettingsPage from './SettingsPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  mockOpenExternal.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('SettingsPage', () => {
  const draw = (at: string, page: React.ReactNode) => act(() => {
    root.render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[at]}>{page}</MemoryRouter></QueryClientProvider>);
  });
  it('is a table of contents that narrows to what is typed', () => {
    draw('/settings', <SettingsPage />);
    const names = () => Array.from(host.querySelectorAll('.au-contents a')).map((a) => a.getAttribute('href'));
    expect(names()).toHaveLength(7);
    const input = host.querySelector('input[aria-label="Search settings"]') as HTMLInputElement;
    const type = (text: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    type('automix');
    expect(names()).toEqual(['/settings/playback']);
    type('zzz');
    expect(host.textContent).toContain('沒有和「zzz」有關的設定');
  });
  it('credits the original, and leads to it', () => {
    draw('/settings/about', <AboutSettings />);
    expect(host.textContent).toContain('1.11.0');
    const original = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.startsWith('BitChord'))!;
    act(() => original.click());
    expect(mockOpenExternal).toHaveBeenCalledWith('https://github.com/TeamBitChord/BitChord-PC');
    expect(host.querySelector('[aria-current="page"]')?.textContent).toBe('關於');
  });
});
