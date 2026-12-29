import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

/** Long enough to read, short enough to be watched (the phone's LyricCardVideo.kt). */
const LEAST = 8;
const MOST = 15;
const FPS = 30;
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'];

/** How long a film of a clip [length] seconds long runs: whole turns of it, or as much of one as will do. */
export const filmLength = (length: number): number => (length > MOST ? MOST : Math.min(20, Math.ceil(LEAST / Math.max(length, 0.1))) * length);

/** What of a [sw]×[sh] picture fills [w]×[h], its middle kept: x, y, width, height. */
export function covering(sw: number, sh: number, w: number, h: number): [number, number, number, number] {
  const k = Math.max(w / sw, h / sh);
  return [(sw - w / k) / 2, (sh - h / k) / 2, w / k, h / k];
}

/**
 * Films [clip] as it goes round, with [over] laid on it, into an MP4 without
 * sound. It fills the top [picture] of the height; the rest is black.
 */
export async function film(clip: HTMLVideoElement, over: HTMLCanvasElement, w: number, h: number, picture: number, onProgress: (share: number) => void, stop: AbortSignal): Promise<Uint8Array> {
  let config: VideoEncoderConfig | null = null;
  for (const codec of CODECS) {
    const wanted: VideoEncoderConfig = { codec, width: w, height: h, bitrate: 10_000_000, framerate: FPS };
    if ((await VideoEncoder.isConfigSupported(wanted).catch(() => null))?.supported) { config = wanted; break; }
  }
  if (!config) throw new Error('no H.264 here');
  const page = document.createElement('canvas');
  page.width = w;
  page.height = h;
  const c = page.getContext('2d', { alpha: false })!;
  c.imageSmoothingQuality = 'high';
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: FPS }, fastStart: 'in-memory' });
  let broken: Error | null = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { broken = e; } });
  encoder.configure(config);
  try {
    const long = filmLength(clip.duration);
    const frames = Math.round(long * FPS);
    clip.loop = true;
    clip.currentTime = 0;
    await clip.play();
    const deep = Math.round(h * picture);
    const from = performance.now();
    for (let i = 0, last = -1; ;) {
      if (stop.aborted) throw new DOMException('stopped', 'AbortError');
      if (broken) throw broken;
      i = Math.floor(((performance.now() - from) / 1000) * FPS);
      if (i >= frames) break;
      // Behind? Then a frame is left out rather than everything put off.
      if (i > last && encoder.encodeQueueSize < 8 && clip.readyState >= 2) {
        c.fillStyle = '#000';
        c.fillRect(0, 0, w, h);
        c.drawImage(clip, ...covering(clip.videoWidth, clip.videoHeight, w, deep), 0, 0, w, deep);
        c.drawImage(over, 0, 0, w, h);
        // The first frame has to be the start, however late it came.
        const frame = new VideoFrame(page, { timestamp: Math.round(((last < 0 ? 0 : i) * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(frame, { keyFrame: last < 0 || Math.floor(i / FPS / 2) !== Math.floor(last / FPS / 2) });
        frame.close();
        last = i;
        onProgress(i / frames);
      }
      await new Promise((r) => setTimeout(r, 6));
    }
    await encoder.flush();
    if (broken) throw broken;
    muxer.finalize();
    return new Uint8Array(muxer.target.buffer);
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}
