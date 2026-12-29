// The lyric sources were written for Node: its Buffer, before any of them is read.
import { Buffer } from 'buffer/';
(globalThis as { Buffer?: unknown }).Buffer ??= Buffer;
