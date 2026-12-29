import { useEffect, useState } from 'react';
import { getVideoElement } from '@/state/video';
import { Bars, LOOK_H, LOOK_W, NO_CROP, type Crop } from './bars';

/** What has been made out of each film, so that one played again is right from its first frame. */
const known = new Map<string, Bars>();

export function useBars(film: boolean, videoId: string): Crop {
  const [found, setFound] = useState<{ id: string; crop: Crop } | null>(null);
  useEffect(() => {
    if (!film || !videoId) return;
    const bars = known.get(videoId) ?? new Bars();
    known.delete(videoId);
    known.set(videoId, bars);
    if (known.size > 40) known.delete(known.keys().next().value!);
    const canvas = document.createElement('canvas');
    canvas.width = LOOK_W;
    canvas.height = LOOK_H;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    let last = -1;
    const tell = () => {
      const crop = bars.crop;
      setFound((was) => (was?.id === videoId && was.crop.x === crop.x && was.crop.y === crop.y ? was : { id: videoId, crop }));
    };
    tell();
    const timer = setInterval(() => {
      const v = getVideoElement();
      if (v.readyState < 2 || !v.videoWidth || v.currentTime === last) return;
      last = v.currentTime;
      try {
        g.drawImage(v, 0, 0, LOOK_W, LOOK_H);
        bars.see(g.getImageData(0, 0, LOOK_W, LOOK_H).data);
      } catch { return; }
      tell();
    }, 450);
    return () => clearInterval(timer);
  }, [film, videoId]);
  return film && found?.id === videoId ? found.crop : NO_CROP;
}
