import { create } from 'zustand';
import { desktop } from '@/desktop';
import { onSlept } from '@/playback/sleepTimer';

/** Whether the computer goes to sleep too once the sleep timer has put the music out. */
const KEY = 'aulait:suspend';
export const useSleepAfter = create<{ suspend: boolean; setSuspend: (on: boolean) => void }>()((set) => ({
  suspend: localStorage.getItem(KEY) === '1',
  setSuspend: (suspend) => {
    localStorage.setItem(KEY, suspend ? '1' : '0');
    set({ suspend });
  },
}));

export const startSleepAfter = () =>
  onSlept(() => {
    // The fade has to have finished being heard.
    if (useSleepAfter.getState().suspend) setTimeout(() => void desktop?.aulait?.suspend(), 3000);
  });
