// Client-side Demo Mode Audio Synthesis, Speech Playback, WAV Export & Translation Utilities

import { Mp3Encoder } from '@breezystack/lamejs';
import JSZip from 'jszip';
import type {
  AcousticEnvironmentConfig,
  AcousticEnvironmentId,
  AudioExportFormat,
  AudioMetadata,
  GenerationHistoryItem,
  PitchFormantConfig,
  TimelinePresetId,
} from '../types';

export interface WavSynthOptions {
  durationSec?: number;
  baseFreq?: number;
  speed?: number;
  pitch?: number;
  volume?: number;
  seedText?: string;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Generates a real playable RIFF/PCM 16-bit mono WAV Blob so downloads and <audio> players
 * always produce genuine playable audio in Demo Mode.
 */
export function createSynthesizedWavBlob(options: WavSynthOptions = {}): Blob {
  const sampleRate = 22050;
  const durationSec = Math.max(1.5, Math.min(18, options.durationSec ?? 4));
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const pitchFactor = Math.pow(2, (options.pitch ?? 0) / 12);
  const baseFreq = (options.baseFreq ?? 185) * pitchFactor;
  const syllableRate = 3.2 * (options.speed ?? 1.0);
  const gain = Math.max(0.15, Math.min(1.0, options.volume ?? 0.7));

  let hash = 0;
  const seed = options.seedText || 'VoiceAIStudio';
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 0.08);
    const fadeOut = Math.min(1, (durationSec - t) / 0.12);
    // Natural phrase pauses every ~2.6s on multi-second clips so silence detection can catch quiet pauses
    const cyclePos = durationSec >= 3.5 ? t % 2.6 : 0;
    const inPhrasePause = durationSec >= 3.5 && cyclePos >= 2.12 && t < durationSec - 0.35;
    // Cadence envelope mimicking speech syllables
    const syllableEnv = inPhrasePause
      ? 0.015
      : 0.45 + 0.55 * Math.max(0, Math.sin(2 * Math.PI * syllableRate * t + (hash % 7)));
    const pitchGlide = 1 + 0.08 * Math.sin(2 * Math.PI * 1.1 * t + hash * 0.1);
    const f = baseFreq * pitchGlide;

    const sample =
      (0.55 * Math.sin(2 * Math.PI * f * t) +
        0.28 * Math.sin(2 * Math.PI * f * 2 * t) +
        0.12 * Math.sin(2 * Math.PI * f * 3 * t)) *
      fadeIn *
      fadeOut *
      syllableEnv *
      gain *
      0.45;

    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, Math.floor(clamped * 32767), true);
  }

  return new Blob([view], { type: 'audio/wav' });
}

/**
 * Encodes a sliced [startSec, endSec] range of an AudioBuffer into a playable 16-bit PCM WAV Blob.
 */
export function audioBufferToWavBlob(
  audioBuffer: AudioBuffer,
  startSec = 0,
  endSec = audioBuffer.duration
): Blob {
  const sampleRate = audioBuffer.sampleRate;
  const numChannels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const clampedStart = Math.max(0, Math.min(startSec, Math.max(0, audioBuffer.duration - 0.1)));
  const clampedEnd = Math.max(clampedStart + 0.1, Math.min(endSec, audioBuffer.duration));

  const startSample = Math.floor(clampedStart * sampleRate);
  const endSample = Math.min(audioBuffer.length, Math.ceil(clampedEnd * sampleRate));
  const frameCount = Math.max(1, endSample - startSample);

  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    const sampleIndex = startSample + i;
    for (let ch = 0; ch < numChannels; ch++) {
      const raw = channels[ch][sampleIndex] ?? 0;
      const clamped = Math.max(-1, Math.min(1, raw));
      view.setInt16(
        offset,
        clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767),
        true
      );
      offset += 2;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}

export async function decodeAudioSource(source: Blob | string): Promise<AudioBuffer> {
  const arrayBuffer =
    typeof source === 'string'
      ? await (await fetch(source)).arrayBuffer()
      : await source.arrayBuffer();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function cropAudioSourceToWav(
  source: Blob | string,
  startSec: number,
  endSec: number
): Promise<{ blob: Blob; durationSec: number }> {
  const audioBuffer = await decodeAudioSource(source);
  const clampedStart = Math.max(0, Math.min(startSec, Math.max(0, audioBuffer.duration - 0.1)));
  const clampedEnd = Math.max(clampedStart + 0.1, Math.min(endSec, audioBuffer.duration));
  const blob = audioBufferToWavBlob(audioBuffer, clampedStart, clampedEnd);
  return {
    blob,
    durationSec: Number((clampedEnd - clampedStart).toFixed(2)),
  };
}

export function extractWaveformPeaks(audioBuffer: AudioBuffer, barCount = 64): number[] {
  const data = audioBuffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(data.length / barCount));
  const peaks: number[] = [];

  let maxPeak = 0.001;
  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(data.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(data[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}

function isPureAscii(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 0x7f) return false;
  }
  return true;
}

function encodeAsciiBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 0x7f;
  }
  return bytes;
}

function encodeUtf16LeWithBom(text: string): Uint8Array {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[2 + i * 2] = code & 0xff;
    out[2 + i * 2 + 1] = (code >> 8) & 0xff;
  }
  return out;
}

function buildId3TextFrame(frameId: string, value: string): Uint8Array {
  const ascii = isPureAscii(value);
  const encoded = ascii ? encodeAsciiBytes(value) : encodeUtf16LeWithBom(value);
  const payloadLen = 1 + encoded.length;
  const frame = new Uint8Array(10 + payloadLen);
  for (let i = 0; i < 4; i++) {
    frame[i] = frameId.charCodeAt(i);
  }
  const view = new DataView(frame.buffer);
  view.setUint32(4, payloadLen, false); // ID3v2.3 frame size is big-endian uint32
  view.setUint16(8, 0, false); // flags
  frame[10] = ascii ? 0x00 : 0x01; // 0x00 ISO-8859-1, 0x01 UTF-16 w/ BOM
  frame.set(encoded, 11);
  return frame;
}

function buildId3CommFrame(comment: string): Uint8Array {
  const ascii = isPureAscii(comment);
  const descEncoded = ascii ? new Uint8Array(0) : new Uint8Array([0xff, 0xfe]);
  const textEncoded = ascii ? encodeAsciiBytes(comment) : encodeUtf16LeWithBom(comment);
  const nullTerm = ascii ? new Uint8Array([0x00]) : new Uint8Array([0x00, 0x00]);
  const payloadLen = 1 + 3 + descEncoded.length + nullTerm.length + textEncoded.length;
  const frame = new Uint8Array(10 + payloadLen);
  frame[0] = 0x43; // C
  frame[1] = 0x4f; // O
  frame[2] = 0x4d; // M
  frame[3] = 0x4d; // M
  const view = new DataView(frame.buffer);
  view.setUint32(4, payloadLen, false);
  view.setUint16(8, 0, false);
  let pos = 10;
  frame[pos++] = ascii ? 0x00 : 0x01;
  frame[pos++] = 0x65; // 'e'
  frame[pos++] = 0x6e; // 'n'
  frame[pos++] = 0x67; // 'g'
  frame.set(descEncoded, pos);
  pos += descEncoded.length;
  frame.set(nullTerm, pos);
  pos += nullTerm.length;
  frame.set(textEncoded, pos);
  return frame;
}

function buildId3TxxxFrame(key: string, value: string): Uint8Array {
  const ascii = isPureAscii(key) && isPureAscii(value);
  const keyEncoded = ascii ? encodeAsciiBytes(key) : encodeUtf16LeWithBom(key);
  const valEncoded = ascii ? encodeAsciiBytes(value) : encodeUtf16LeWithBom(value);
  const nullTerm = ascii ? new Uint8Array([0x00]) : new Uint8Array([0x00, 0x00]);
  const payloadLen = 1 + keyEncoded.length + nullTerm.length + valEncoded.length;
  const frame = new Uint8Array(10 + payloadLen);
  frame[0] = 0x54; // T
  frame[1] = 0x58; // X
  frame[2] = 0x58; // X
  frame[3] = 0x58; // X
  const view = new DataView(frame.buffer);
  view.setUint32(4, payloadLen, false);
  view.setUint16(8, 0, false);
  let pos = 10;
  frame[pos++] = ascii ? 0x00 : 0x01;
  frame.set(keyEncoded, pos);
  pos += keyEncoded.length;
  frame.set(nullTerm, pos);
  pos += nullTerm.length;
  frame.set(valEncoded, pos);
  return frame;
}

export interface Id3FrameSummary {
  id: string;
  label: string;
  size: number;
  value: string;
}

/**
 * Builds an ID3v2.3 binary tag block and returns both the encoded bytes and frame breakdown.
 */
export function buildId3v23TagBytes(meta: AudioMetadata): {
  bytes: Uint8Array;
  frames: Id3FrameSummary[];
} {
  const frameEntries: Array<{ id: string; label: string; value: string; raw: Uint8Array }> = [];

  const pushText = (id: string, label: string, val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    frameEntries.push({
      id,
      label,
      value: trimmed,
      raw: buildId3TextFrame(id, trimmed),
    });
  };

  pushText('TIT2', 'Title', meta.title);
  pushText('TPE1', 'Artist', meta.artist);
  pushText('TALB', 'Album', meta.album);
  pushText('TCON', 'Genre', meta.genre);
  pushText('TYER', 'Year', meta.year);
  pushText('TRCK', 'Track', meta.trackNumber);

  if (meta.comment.trim()) {
    const val = meta.comment.trim();
    frameEntries.push({
      id: 'COMM',
      label: 'Comment',
      value: val,
      raw: buildId3CommFrame(val),
    });
  }

  for (const custom of meta.customTags ?? []) {
    const k = custom.key.trim();
    const v = custom.value.trim();
    if (!k || !v) continue;
    frameEntries.push({
      id: 'TXXX',
      label: `Custom (${k})`,
      value: `${k}=${v}`,
      raw: buildId3TxxxFrame(k, v),
    });
  }

  const framesTotal = frameEntries.reduce((sum, f) => sum + f.raw.length, 0);
  const tagBytes = new Uint8Array(10 + framesTotal);

  // ID3v2.3 header
  tagBytes[0] = 0x49; // 'I'
  tagBytes[1] = 0x44; // 'D'
  tagBytes[2] = 0x33; // '3'
  tagBytes[3] = 0x03; // v2.3
  tagBytes[4] = 0x00; // rev 0
  tagBytes[5] = 0x00; // flags
  // Syncsafe 28-bit size
  tagBytes[6] = (framesTotal >> 21) & 0x7f;
  tagBytes[7] = (framesTotal >> 14) & 0x7f;
  tagBytes[8] = (framesTotal >> 7) & 0x7f;
  tagBytes[9] = framesTotal & 0x7f;

  let offset = 10;
  for (const f of frameEntries) {
    tagBytes.set(f.raw, offset);
    offset += f.raw.length;
  }

  return {
    bytes: tagBytes,
    frames: frameEntries.map(({ id, label, value, raw }) => ({
      id,
      label,
      size: raw.length,
      value,
    })),
  };
}

function buildRiffInfoChunkBytes(meta: AudioMetadata): Uint8Array {
  const encoder = new TextEncoder();
  const pairs: Array<[string, string]> = [
    ['INAM', meta.title],
    ['IART', meta.artist],
    ['IPRD', meta.album],
    ['IGNR', meta.genre],
    ['ICRD', meta.year],
    ['ITRK', meta.trackNumber],
    ['ICMT', meta.comment],
    ['ISFT', 'Voice AI Studio'],
  ];

  const subChunks: Uint8Array[] = [];
  for (const [id, rawVal] of pairs) {
    const val = rawVal.trim();
    if (!val) continue;
    const strBytes = encoder.encode(val);
    const dataLen = strBytes.length + 1; // null-terminated
    const paddedLen = dataLen % 2 === 1 ? dataLen + 1 : dataLen;
    const chunk = new Uint8Array(8 + paddedLen);
    for (let i = 0; i < 4; i++) chunk[i] = id.charCodeAt(i);
    const dv = new DataView(chunk.buffer);
    dv.setUint32(4, dataLen, true);
    chunk.set(strBytes, 8);
    subChunks.push(chunk);
  }

  const bodyLen = 4 + subChunks.reduce((sum, c) => sum + c.length, 0);
  const totalLen = 8 + (bodyLen % 2 === 1 ? bodyLen + 1 : bodyLen);
  const out = new Uint8Array(totalLen);
  out[0] = 0x4c; // L
  out[1] = 0x49; // I
  out[2] = 0x53; // S
  out[3] = 0x54; // T
  new DataView(out.buffer).setUint32(4, bodyLen, true);
  out[8] = 0x49; // I
  out[9] = 0x4e; // N
  out[10] = 0x46; // F
  out[11] = 0x4f; // O
  let pos = 12;
  for (const c of subChunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function makeRiffSubChunk(fourCC: string, payload: Uint8Array): Uint8Array {
  const paddedLen = payload.length % 2 === 1 ? payload.length + 1 : payload.length;
  const chunk = new Uint8Array(8 + paddedLen);
  for (let i = 0; i < 4; i++) {
    chunk[i] = fourCC.charCodeAt(i);
  }
  new DataView(chunk.buffer).setUint32(4, payload.length, true);
  chunk.set(payload, 8);
  return chunk;
}

/**
 * Strips any prior LIST/id3 chunks from a RIFF WAVE buffer and appends fresh RIFF LIST/INFO
 * and RIFF 'id3 ' (ID3v2.3) chunks so the resulting .wav stays 100% playable and inspectable.
 */
export async function embedWavMetadata(
  source: Blob | string | WavSynthOptions,
  meta: AudioMetadata
): Promise<{
  blob: Blob;
  id3SizeBytes: number;
  infoSizeBytes: number;
  frameCount: number;
}> {
  let wavBlob: Blob;
  if (source instanceof Blob) {
    const headerSlice = await source.slice(0, 12).arrayBuffer();
    const dv = new DataView(headerSlice);
    const isRiffWave =
      dv.byteLength >= 12 &&
      String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) === 'RIFF' &&
      String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11)) === 'WAVE';
    if (isRiffWave) {
      wavBlob = source;
    } else {
      const decoded = await decodeAudioSource(source);
      wavBlob = audioBufferToWavBlob(decoded, 0, decoded.duration);
    }
  } else if (typeof source === 'string') {
    const decoded = await decodeAudioSource(source);
    wavBlob = audioBufferToWavBlob(decoded, 0, decoded.duration);
  } else {
    wavBlob = createSynthesizedWavBlob(source);
  }

  const rawBuf = await wavBlob.arrayBuffer();
  const rawBytes = new Uint8Array(rawBuf);
  const view = new DataView(rawBuf);

  const keptChunks: Uint8Array[] = [];
  let cursor = 12;
  while (cursor + 8 <= rawBytes.length) {
    const id = String.fromCharCode(
      rawBytes[cursor],
      rawBytes[cursor + 1],
      rawBytes[cursor + 2],
      rawBytes[cursor + 3]
    );
    const size = view.getUint32(cursor + 4, true);
    const paddedSize = size + (size % 2);
    const nextCursor = Math.min(rawBytes.length, cursor + 8 + paddedSize);
    if (id !== 'LIST' && id !== 'id3 ' && id !== 'ID3 ') {
      keptChunks.push(rawBytes.slice(cursor, nextCursor));
    }
    if (nextCursor <= cursor) break;
    cursor = nextCursor;
  }

  const infoChunk = buildRiffInfoChunkBytes(meta);
  const { bytes: id3Bytes, frames } = buildId3v23TagBytes(meta);
  const id3Chunk = makeRiffSubChunk('id3 ', id3Bytes);

  const allChunks = [...keptChunks, infoChunk, id3Chunk];
  const bodySize = allChunks.reduce((acc, c) => acc + c.length, 0);
  const finalBytes = new Uint8Array(12 + bodySize);

  finalBytes[0] = 0x52; // R
  finalBytes[1] = 0x49; // I
  finalBytes[2] = 0x46; // F
  finalBytes[3] = 0x46; // F
  new DataView(finalBytes.buffer).setUint32(4, 4 + bodySize, true);
  finalBytes[8] = 0x57; // W
  finalBytes[9] = 0x41; // A
  finalBytes[10] = 0x56; // V
  finalBytes[11] = 0x45; // E

  let writePos = 12;
  for (const chunk of allChunks) {
    finalBytes.set(chunk, writePos);
    writePos += chunk.length;
  }

  return {
    blob: new Blob([finalBytes], { type: 'audio/wav' }),
    id3SizeBytes: id3Bytes.length,
    infoSizeBytes: infoChunk.length,
    frameCount: frames.length,
  };
}

const VALID_MP3_SAMPLE_RATES = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];

function float32ToInt16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    out[i] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
  }
  return out;
}

async function resampleAudioBuffer(
  audioBuffer: AudioBuffer,
  targetSampleRate: number
): Promise<AudioBuffer> {
  if (audioBuffer.sampleRate === targetSampleRate) return audioBuffer;
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;
  if (!OfflineCtx) return audioBuffer;
  const channels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const length = Math.max(1, Math.ceil(audioBuffer.duration * targetSampleRate));
  const ctx = new OfflineCtx(channels, length, targetSampleRate);
  const src = ctx.createBufferSource();
  src.buffer = audioBuffer;
  src.connect(ctx.destination);
  src.start(0);
  return await ctx.startRendering();
}

export async function encodeAudioBufferToMp3(
  audioBuffer: AudioBuffer,
  kbps = 192
): Promise<Blob> {
  const targetRate = VALID_MP3_SAMPLE_RATES.includes(audioBuffer.sampleRate)
    ? audioBuffer.sampleRate
    : 44100;
  const readyBuffer = await resampleAudioBuffer(audioBuffer, targetRate);
  const channels = Math.min(2, Math.max(1, readyBuffer.numberOfChannels));
  const encoder = new Mp3Encoder(channels, readyBuffer.sampleRate, kbps);
  const blockSize = 1152;
  const chunks: Uint8Array<ArrayBuffer>[] = [];

  const left = float32ToInt16(readyBuffer.getChannelData(0));
  const right = channels > 1 ? float32ToInt16(readyBuffer.getChannelData(1)) : undefined;

  for (let i = 0; i < left.length; i += blockSize) {
    const lChunk = left.subarray(i, i + blockSize);
    const encoded = right
      ? encoder.encodeBuffer(lChunk, right.subarray(i, i + blockSize))
      : encoder.encodeBuffer(lChunk);
    if (encoded.length > 0) {
      chunks.push(new Uint8Array(encoded));
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    chunks.push(new Uint8Array(flushed));
  }

  return new Blob(chunks, { type: 'audio/mpeg' });
}

function buildAdtsHeader(
  aacFrameLength: number,
  channels: number,
  sampleRateIndex = 4 // 4 = 44100 Hz
): Uint8Array {
  const frameLength = aacFrameLength + 7;
  const header = new Uint8Array(7);
  const profile = 1; // AAC-LC (2 - 1)
  header[0] = 0xff;
  header[1] = 0xf1;
  header[2] = ((profile & 0x03) << 6) | ((sampleRateIndex & 0x0f) << 2) | ((channels >> 2) & 0x01);
  header[3] = ((channels & 0x03) << 6) | ((frameLength >> 11) & 0x03);
  header[4] = (frameLength >> 3) & 0xff;
  header[5] = ((frameLength & 0x07) << 5) | 0x1f;
  header[6] = 0xfc;
  return header;
}

export async function encodeAudioBufferToAac(
  audioBuffer: AudioBuffer,
  bitrate = 128000
): Promise<{ blob: Blob; usedNativeAac: boolean }> {
  const readyBuffer = await resampleAudioBuffer(audioBuffer, 44100);
  const channels = Math.min(2, Math.max(1, readyBuffer.numberOfChannels));

  // Try WebCodecs AudioEncoder with AAC-LC ('mp4a.40.2') wrapped in ADTS frames
  if (typeof window !== 'undefined' && 'AudioEncoder' in window && 'AudioData' in window) {
    try {
      const config = {
        codec: 'mp4a.40.2',
        numberOfChannels: channels,
        sampleRate: 44100,
        bitrate,
      };
      const support = await AudioEncoder.isConfigSupported(config);
      if (support.supported) {
        const adtsFrames: Uint8Array<ArrayBuffer>[] = [];
        let encodeErr: Error | null = null;

        const encoder = new AudioEncoder({
          output: (chunk) => {
            const payload = new Uint8Array(chunk.byteLength);
            chunk.copyTo(payload);
            const adts = buildAdtsHeader(payload.length, channels, 4);
            const combined = new Uint8Array(adts.length + payload.length);
            combined.set(adts, 0);
            combined.set(payload, adts.length);
            adtsFrames.push(combined);
          },
          error: (err) => {
            encodeErr = err instanceof Error ? err : new Error(String(err));
          },
        });

        encoder.configure(config);

        const totalFrames = readyBuffer.length;
        const planar = new Float32Array(totalFrames * channels);
        for (let ch = 0; ch < channels; ch++) {
          planar.set(readyBuffer.getChannelData(ch), ch * totalFrames);
        }

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: 44100,
          numberOfFrames: totalFrames,
          numberOfChannels: channels,
          timestamp: 0,
          data: planar,
        });

        encoder.encode(audioData);
        audioData.close();
        await encoder.flush();
        encoder.close();

        if (!encodeErr && adtsFrames.length > 0) {
          return {
            blob: new Blob(adtsFrames, { type: 'audio/aac' }),
            usedNativeAac: true,
          };
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  // Fallback for browsers without native AAC AudioEncoder (e.g., open-source Chromium builds):
  // encode compressed MPEG audio stream so export still produces clean playable audio.
  const fallbackMp3 = await encodeAudioBufferToMp3(readyBuffer, 192);
  return {
    blob: fallbackMp3,
    usedNativeAac: false,
  };
}

function flacCrc8(data: Uint8Array, length: number): number {
  let crc = 0;
  for (let i = 0; i < length; i++) {
    crc ^= data[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

function flacCrc16(data: Uint8Array, length: number): number {
  let crc = 0;
  for (let i = 0; i < length; i++) {
    crc ^= data[i] << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x8005) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function encodeFlacUtf8Number(val: number): Uint8Array {
  if (val < 0x80) return new Uint8Array([val]);
  if (val < 0x800) {
    return new Uint8Array([0xc0 | (val >> 6), 0x80 | (val & 0x3f)]);
  }
  if (val < 0x10000) {
    return new Uint8Array([
      0xe0 | (val >> 12),
      0x80 | ((val >> 6) & 0x3f),
      0x80 | (val & 0x3f),
    ]);
  }
  return new Uint8Array([
    0xf0 | (val >> 18),
    0x80 | ((val >> 12) & 0x3f),
    0x80 | ((val >> 6) & 0x3f),
    0x80 | (val & 0x3f),
  ]);
}

/**
 * Encodes an AudioBuffer into a spec-compliant lossless 16-bit FLAC stream
 * using VERBATIM subframes with valid STREAMINFO, CRC-8 frame headers, and CRC-16 footers.
 */
export function encodeAudioBufferToFlac(audioBuffer: AudioBuffer): Blob {
  const sampleRate = Math.max(8000, Math.min(655350, Math.round(audioBuffer.sampleRate)));
  const channels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const totalSamples = audioBuffer.length;
  const maxBlockSize = 4096;
  const bps = 16;

  const channelPcm: Int16Array[] = [];
  for (let ch = 0; ch < channels; ch++) {
    channelPcm.push(float32ToInt16(audioBuffer.getChannelData(ch)));
  }

  const chunks: Uint8Array<ArrayBuffer>[] = [];

  // 'fLaC' magic + STREAMINFO metadata block (4 + 4 + 34 = 42 bytes)
  const headerBlock = new Uint8Array(42);
  headerBlock[0] = 0x66; // f
  headerBlock[1] = 0x4c; // L
  headerBlock[2] = 0x61; // a
  headerBlock[3] = 0x43; // C
  headerBlock[4] = 0x80; // is-last=1, type=0 (STREAMINFO)
  headerBlock[5] = 0x00;
  headerBlock[6] = 0x00;
  headerBlock[7] = 0x22; // 34 bytes

  const minBlock = Math.min(maxBlockSize, Math.max(16, totalSamples));
  headerBlock[8] = (minBlock >> 8) & 0xff;
  headerBlock[9] = minBlock & 0xff;
  headerBlock[10] = (maxBlockSize >> 8) & 0xff;
  headerBlock[11] = maxBlockSize & 0xff;
  // bytes 12..17 min/max frame size = 0 (unknown)
  // bytes 18..25: 20-bit sampleRate | 3-bit (channels-1) | 5-bit (bps-1) | 36-bit totalSamples
  headerBlock[18] = (sampleRate >> 12) & 0xff;
  headerBlock[19] = (sampleRate >> 4) & 0xff;
  headerBlock[20] = ((sampleRate & 0x0f) << 4) | (((channels - 1) & 0x07) << 1) | (((bps - 1) >> 4) & 0x01);
  headerBlock[21] = (((bps - 1) & 0x0f) << 4) | Math.floor(totalSamples / 0x100000000);
  headerBlock[22] = (totalSamples >>> 24) & 0xff;
  headerBlock[23] = (totalSamples >>> 16) & 0xff;
  headerBlock[24] = (totalSamples >>> 8) & 0xff;
  headerBlock[25] = totalSamples & 0xff;
  // bytes 26..41 MD5 signature left zeroed per FLAC spec when unset
  chunks.push(headerBlock);

  const channelAssignment = channels === 1 ? 0 : 1; // 0=mono, 1=left/right stereo
  const sampleSizeCode = 4; // 16 bits per sample

  let frameIndex = 0;
  for (let offset = 0; offset < totalSamples; offset += maxBlockSize) {
    const blockSize = Math.min(maxBlockSize, totalSamples - offset);
    const frameIdxBytes = encodeFlacUtf8Number(frameIndex++);
    // Frame header: 4 fixed bytes + UTF-8 frame number + 2 bytes (blockSize - 1) + 1 byte CRC-8
    const frameHeaderLen = 4 + frameIdxBytes.length + 2 + 1;
    const subframesLen = channels * (1 + blockSize * 2);
    const frameBytes = new Uint8Array(frameHeaderLen + subframesLen + 2);

    frameBytes[0] = 0xff;
    frameBytes[1] = 0xf8; // sync + fixed blocksize
    frameBytes[2] = 0x70; // blockSizeCode=0b0111 (16-bit at end), sampleRateCode=0b0000 (from STREAMINFO)
    frameBytes[3] = (channelAssignment << 4) | (sampleSizeCode << 1);
    frameBytes.set(frameIdxBytes, 4);

    const bsMinus1 = blockSize - 1;
    const bsPos = 4 + frameIdxBytes.length;
    frameBytes[bsPos] = (bsMinus1 >> 8) & 0xff;
    frameBytes[bsPos + 1] = bsMinus1 & 0xff;
    frameBytes[bsPos + 2] = flacCrc8(frameBytes, bsPos + 2);

    let pos = frameHeaderLen;
    for (let ch = 0; ch < channels; ch++) {
      frameBytes[pos++] = 0x02; // SUBFRAME_VERBATIM (type=1, wasted=0)
      const pcm = channelPcm[ch];
      for (let i = 0; i < blockSize; i++) {
        const s = pcm[offset + i];
        frameBytes[pos++] = (s >> 8) & 0xff;
        frameBytes[pos++] = s & 0xff;
      }
    }

    const crc16 = flacCrc16(frameBytes, pos);
    frameBytes[pos++] = (crc16 >> 8) & 0xff;
    frameBytes[pos++] = crc16 & 0xff;
    chunks.push(frameBytes);
  }

  return new Blob(chunks, { type: 'audio/flac' });
}

const OGG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) {
      r = (r & 0x80000000) !== 0 ? ((r << 1) ^ 0x04c11db7) >>> 0 : (r << 1) >>> 0;
    }
    table[i] = r >>> 0;
  }
  return table;
})();

function oggCrc32(bytes: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
  }
  return crc >>> 0;
}

function buildOggPage(options: {
  headerType: number;
  granulePos: number;
  serial: number;
  pageSeq: number;
  packets: Uint8Array[];
}): Uint8Array<ArrayBuffer> {
  const { headerType, granulePos, serial, pageSeq, packets } = options;
  const lacingTable: number[] = [];
  let bodyLen = 0;
  for (const pkt of packets) {
    bodyLen += pkt.length;
    let rem = pkt.length;
    while (rem >= 255) {
      lacingTable.push(255);
      rem -= 255;
    }
    lacingTable.push(rem);
  }

  const page = new Uint8Array(27 + lacingTable.length + bodyLen);
  const dv = new DataView(page.buffer);
  page[0] = 0x4f; // O
  page[1] = 0x67; // g
  page[2] = 0x67; // g
  page[3] = 0x53; // S
  page[4] = 0x00; // version
  page[5] = headerType & 0xff;
  // 64-bit little-endian granule position
  const low = granulePos >>> 0;
  const high = Math.floor(granulePos / 0x100000000) >>> 0;
  dv.setUint32(6, low, true);
  dv.setUint32(10, high, true);
  dv.setUint32(14, serial >>> 0, true);
  dv.setUint32(18, pageSeq >>> 0, true);
  dv.setUint32(22, 0, true); // CRC placeholder
  page[26] = lacingTable.length;
  for (let i = 0; i < lacingTable.length; i++) {
    page[27 + i] = lacingTable[i];
  }
  let pos = 27 + lacingTable.length;
  for (const pkt of packets) {
    page.set(pkt, pos);
    pos += pkt.length;
  }
  dv.setUint32(22, oggCrc32(page), true);
  return page;
}

/**
 * Encodes an AudioBuffer into an Ogg Opus (.ogg) stream using WebCodecs Opus
 * wrapped in spec-compliant OggS pages (OpusHead + OpusTags + audio packets).
 * Falls back cleanly to MP3 if browser lacks WebCodecs Opus support.
 */
export async function encodeAudioBufferToOgg(
  audioBuffer: AudioBuffer,
  bitrate = 128000
): Promise<{ blob: Blob; usedNativeOgg: boolean }> {
  const readyBuffer = await resampleAudioBuffer(audioBuffer, 48000);
  const channels = Math.min(2, Math.max(1, readyBuffer.numberOfChannels));

  if (typeof window !== 'undefined' && 'AudioEncoder' in window && 'AudioData' in window) {
    try {
      const config = {
        codec: 'opus',
        numberOfChannels: channels,
        sampleRate: 48000,
        bitrate,
      };
      const support = await AudioEncoder.isConfigSupported(config);
      if (support.supported) {
        const opusPackets: Array<{ data: Uint8Array; durationSamples: number }> = [];
        let encodeErr: Error | null = null;

        const encoder = new AudioEncoder({
          output: (chunk) => {
            const payload = new Uint8Array(chunk.byteLength);
            chunk.copyTo(payload);
            const durSamples = Math.max(
              960,
              Math.round(((chunk.duration ?? 20000) / 1_000_000) * 48000)
            );
            opusPackets.push({ data: payload, durationSamples: durSamples });
          },
          error: (err) => {
            encodeErr = err instanceof Error ? err : new Error(String(err));
          },
        });

        encoder.configure(config);
        const totalFrames = readyBuffer.length;
        const planar = new Float32Array(totalFrames * channels);
        for (let ch = 0; ch < channels; ch++) {
          planar.set(readyBuffer.getChannelData(ch), ch * totalFrames);
        }

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: 48000,
          numberOfFrames: totalFrames,
          numberOfChannels: channels,
          timestamp: 0,
          data: planar,
        });

        encoder.encode(audioData);
        audioData.close();
        await encoder.flush();
        encoder.close();

        if (!encodeErr && opusPackets.length > 0) {
          const serial = 0x56414953; // 'VAIS'
          const pages: Uint8Array<ArrayBuffer>[] = [];

          // Page 0: OpusHead (BOS)
          const opusHead = new Uint8Array(19);
          const headStr = 'OpusHead';
          for (let i = 0; i < 8; i++) opusHead[i] = headStr.charCodeAt(i);
          opusHead[8] = 1; // version
          opusHead[9] = channels;
          const headDv = new DataView(opusHead.buffer);
          headDv.setUint16(10, 312, true); // pre-skip
          headDv.setUint32(12, Math.round(audioBuffer.sampleRate), true);
          headDv.setInt16(16, 0, true); // output gain
          opusHead[18] = 0; // mapping family 0
          pages.push(
            buildOggPage({
              headerType: 0x02,
              granulePos: 0,
              serial,
              pageSeq: 0,
              packets: [opusHead],
            })
          );

          // Page 1: OpusTags
          const vendor = new TextEncoder().encode('Voice AI Studio');
          const opusTags = new Uint8Array(8 + 4 + vendor.length + 4);
          const tagStr = 'OpusTags';
          for (let i = 0; i < 8; i++) opusTags[i] = tagStr.charCodeAt(i);
          const tagDv = new DataView(opusTags.buffer);
          tagDv.setUint32(8, vendor.length, true);
          opusTags.set(vendor, 12);
          tagDv.setUint32(12 + vendor.length, 0, true);
          pages.push(
            buildOggPage({
              headerType: 0x00,
              granulePos: 0,
              serial,
              pageSeq: 1,
              packets: [opusTags],
            })
          );

          // Audio pages (chunk 25 packets per page)
          let granule = 312;
          let seq = 2;
          const pageBatch = 25;
          for (let i = 0; i < opusPackets.length; i += pageBatch) {
            const slice = opusPackets.slice(i, i + pageBatch);
            for (const p of slice) granule += p.durationSamples;
            const isLast = i + pageBatch >= opusPackets.length;
            pages.push(
              buildOggPage({
                headerType: isLast ? 0x04 : 0x00,
                granulePos: granule,
                serial,
                pageSeq: seq++,
                packets: slice.map((s) => s.data),
              })
            );
          }

          return {
            blob: new Blob(pages, { type: 'audio/ogg' }),
            usedNativeOgg: true,
          };
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  const fallbackMp3 = await encodeAudioBufferToMp3(readyBuffer, 192);
  return {
    blob: fallbackMp3,
    usedNativeOgg: false,
  };
}

export interface ExportAudioFormatResult {
  blob: Blob;
  ext: string;
  mime: string;
  usedFallback?: boolean;
}

export async function exportAudioBufferAsFormat(
  audioBuffer: AudioBuffer,
  format: AudioExportFormat,
  startSec = 0,
  endSec = audioBuffer.duration
): Promise<ExportAudioFormatResult> {
  const slicedWav = audioBufferToWavBlob(audioBuffer, startSec, endSec);
  if (format === 'wav') {
    return { blob: slicedWav, ext: 'wav', mime: 'audio/wav' };
  }

  const slicedBuffer =
    startSec <= 0.01 && endSec >= audioBuffer.duration - 0.01
      ? audioBuffer
      : await decodeAudioSource(slicedWav);

  if (format === 'mp3') {
    const mp3Blob = await encodeAudioBufferToMp3(slicedBuffer, 192);
    return { blob: mp3Blob, ext: 'mp3', mime: 'audio/mpeg' };
  }

  if (format === 'flac') {
    const flacBlob = encodeAudioBufferToFlac(slicedBuffer);
    return { blob: flacBlob, ext: 'flac', mime: 'audio/flac' };
  }

  if (format === 'ogg') {
    const oggRes = await encodeAudioBufferToOgg(slicedBuffer, 128000);
    if (oggRes.usedNativeOgg) {
      return { blob: oggRes.blob, ext: 'ogg', mime: 'audio/ogg' };
    }
    return {
      blob: oggRes.blob,
      ext: 'mp3',
      mime: 'audio/mpeg',
      usedFallback: true,
    };
  }

  const aacRes = await encodeAudioBufferToAac(slicedBuffer, 128000);
  if (aacRes.usedNativeAac) {
    return { blob: aacRes.blob, ext: 'aac', mime: 'audio/aac' };
  }
  return {
    blob: aacRes.blob,
    ext: 'mp3',
    mime: 'audio/mpeg',
    usedFallback: true,
  };
}

export async function exportAudioSourceInFormat(
  source: Blob | string | WavSynthOptions,
  format: AudioExportFormat
): Promise<ExportAudioFormatResult> {
  if (format === 'wav') {
    if (source instanceof Blob) {
      return { blob: source, ext: 'wav', mime: 'audio/wav' };
    }
    if (typeof source === 'string') {
      const res = await fetch(source);
      const blob = await res.blob();
      return { blob, ext: 'wav', mime: 'audio/wav' };
    }
    return {
      blob: createSynthesizedWavBlob(source),
      ext: 'wav',
      mime: 'audio/wav',
    };
  }

  const wavSource: Blob | string =
    source instanceof Blob || typeof source === 'string'
      ? source
      : createSynthesizedWavBlob(source);

  const decoded = await decodeAudioSource(wavSource);
  return exportAudioBufferAsFormat(decoded, format, 0, decoded.duration);
}

export async function downloadAudioInPreferredFormat(options: {
  source: Blob | string | WavSynthOptions;
  baseFilename: string;
  format: AudioExportFormat;
  metadata?: AudioMetadata;
}): Promise<ExportAudioFormatResult & { filename: string }> {
  const { source, baseFilename, format, metadata } = options;
  const cleanBase = baseFilename.replace(/\.(wav|mp3|flac|ogg|aac)$/i, '');

  if (format === 'wav' && metadata) {
    const res = await embedWavMetadata(source, metadata);
    const filename = `${cleanBase}.wav`;
    triggerBlobDownload(res.blob, filename);
    return { blob: res.blob, ext: 'wav', mime: 'audio/wav', filename };
  }

  const exported = await exportAudioSourceInFormat(source, format);
  let finalBlob = exported.blob;

  if (exported.ext === 'mp3' && metadata) {
    const { bytes: id3Bytes } = buildId3v23TagBytes(metadata);
    const audioBytes = new Uint8Array(await exported.blob.arrayBuffer());
    finalBlob = new Blob([new Uint8Array(id3Bytes), audioBytes], { type: 'audio/mpeg' });
  }

  const filename = `${cleanBase}.${exported.ext}`;
  triggerBlobDownload(finalBlob, filename);
  return {
    ...exported,
    blob: finalBlob,
    filename,
  };
}

export function exportHistoryAsJson(history: GenerationHistoryItem[]): string {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `voice-ai-history-${stamp}.json`;
  downloadJsonFile(filename, {
    exportedAt: new Date().toISOString(),
    generator: 'Voice AI Studio',
    totalItems: history.length,
    history: history.map((item) => ({
      id: item.id,
      title: item.title || `${item.voiceName} (${item.language})`,
      category: item.category || 'TTS',
      customCategory: item.customCategory || null,
      projectFolderId: item.projectFolderId || null,
      projectFolderName: item.projectFolderName || null,
      voiceName: item.voiceName,
      language: item.language,
      emotion: item.emotion,
      speed: item.speed,
      pitch: item.pitch,
      duration: item.duration,
      durationSec: item.durationSec ?? null,
      favorite: item.favorite,
      createdAt: item.createdAt,
      badge: item.badge || null,
      text: item.text,
      metadata: item.metadata || null,
    })),
  });
  return filename;
}

export function exportHistoryAsCsv(history: GenerationHistoryItem[]): string {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `voice-ai-history-${stamp}.csv`;
  const headers = [
    'ID',
    'Title',
    'Category',
    'Custom Category',
    'Project Folder',
    'Voice',
    'Language',
    'Emotion',
    'Speed',
    'Pitch',
    'Duration',
    'Favorite',
    'Created At',
    'Text',
  ];
  const rows = [
    headers.join(','),
    ...history.map((item) =>
      [
        escapeCsvCell(item.id),
        escapeCsvCell(item.title || `${item.voiceName} (${item.language})`),
        escapeCsvCell(item.category || 'TTS'),
        escapeCsvCell(item.customCategory || ''),
        escapeCsvCell(item.projectFolderName || ''),
        escapeCsvCell(item.voiceName),
        escapeCsvCell(item.language),
        escapeCsvCell(item.emotion),
        String(item.speed),
        String(item.pitch),
        escapeCsvCell(item.duration),
        item.favorite ? 'Yes' : 'No',
        escapeCsvCell(item.createdAt),
        escapeCsvCell(item.text),
      ].join(',')
    ),
  ];
  // UTF-8 BOM ensures multilingual scripts (Amharic, Arabic, Japanese, etc.) render cleanly in Excel
  const blob = new Blob([`\uFEFF${rows.join('\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}

const historyWaveformCache = new Map<string, number[]>();

export function computeSyntheticWaveformPeaks(
  options: WavSynthOptions,
  barCount = 48
): number[] {
  const durationSec = Math.max(1.5, Math.min(18, options.durationSec ?? 6));
  const syllableRate = 3.2 * (options.speed ?? 1.0);
  const seed = options.seedText || 'VoiceAIStudio';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }

  const peaks: number[] = [];
  let maxPeak = 0.01;
  for (let b = 0; b < barCount; b++) {
    const tStart = (b / barCount) * durationSec;
    const tEnd = ((b + 1) / barCount) * durationSec;
    let peak = 0;
    const subSamples = 6;
    for (let s = 0; s < subSamples; s++) {
      const t = tStart + ((s + 0.5) / subSamples) * (tEnd - tStart);
      const fadeIn = Math.min(1, t / 0.08);
      const fadeOut = Math.min(1, (durationSec - t) / 0.12);
      const cyclePos = durationSec >= 3.5 ? t % 2.6 : 0;
      const inPhrasePause = durationSec >= 3.5 && cyclePos >= 2.12 && t < durationSec - 0.35;
      const syllableEnv = inPhrasePause
        ? 0.04
        : 0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * syllableRate * t + (hash % 7)));
      const microMod = 0.78 + 0.22 * Math.abs(Math.cos(t * 9.5 + (hash % 11)));
      const amp = fadeIn * fadeOut * syllableEnv * microMod;
      if (amp > peak) peak = amp;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  return peaks.map((p) => Math.max(0.1, Math.min(1, p / maxPeak)));
}

export async function getWaveformProfileForHistoryItem(
  item: GenerationHistoryItem,
  barCount = 48
): Promise<number[]> {
  const cacheKey = `${item.id}:${item.audioUrl || 'synth'}:${item.durationSec || 6}:${item.speed}:${item.pitch}:${barCount}`;
  const cached = historyWaveformCache.get(cacheKey);
  if (cached) return cached;

  if (item.audioUrl) {
    try {
      const decoded = await decodeAudioSource(item.audioUrl);
      const peaks = extractWaveformPeaks(decoded, barCount);
      historyWaveformCache.set(cacheKey, peaks);
      return peaks;
    } catch {
      // Fallback to synthetic waveform profile below
    }
  }

  const synthPeaks = computeSyntheticWaveformPeaks(
    {
      durationSec: item.durationSec || 6,
      speed: item.speed || 1,
      pitch: item.pitch || 0,
      seedText: item.text,
    },
    barCount
  );
  historyWaveformCache.set(cacheKey, synthPeaks);
  return synthPeaks;
}

export function resolveMetadataForHistoryItem(
  item: GenerationHistoryItem,
  trackIndex = 1
): AudioMetadata {
  const existing = item.metadata;
  return {
    title: existing?.title || item.title || `${item.voiceName} (${item.language})`,
    artist: existing?.artist || item.voiceName || 'Voice AI Studio',
    album: existing?.album || `Voice AI Studio · ${item.category || 'TTS'}`,
    genre: existing?.genre || item.category || 'Spoken Word',
    year: existing?.year || String(new Date().getFullYear()),
    trackNumber: existing?.trackNumber || String(trackIndex),
    comment:
      existing?.comment ||
      `${item.language} • ${item.emotion} • Speed ${item.speed}x • Pitch ${item.pitch >= 0 ? `+${item.pitch}` : item.pitch}`,
    id3Version: 'ID3v2.3',
    customTags: existing?.customTags ?? [
      { key: 'LANGUAGE', value: item.language },
      { key: 'EMOTION', value: item.emotion },
    ],
    updatedAt: existing?.updatedAt || item.createdAt,
  };
}

function escapeCsvCell(value: string): string {
  const s = value.replace(/"/g, '""');
  return `"${s}"`;
}

export async function exportHistoryBatchAsZip(options: {
  items: GenerationHistoryItem[];
  format: AudioExportFormat;
  normalize?: boolean;
  targetPeakDb?: number;
}): Promise<{
  blob: Blob;
  count: number;
  usedFallbackCount: number;
  archiveFilename: string;
}> {
  const { items, format, normalize = false, targetPeakDb = -1.0 } = options;
  const zip = new JSZip();
  const audioFolder = zip.folder('audio');
  const metaFolder = zip.folder('metadata');

  const manifestRecords: Array<Record<string, unknown>> = [];
  const csvRows: string[] = [
    [
      'Filename',
      'Title',
      'Artist',
      'Album',
      'Genre',
      'Year',
      'Track',
      'Language',
      'Emotion',
      'Category',
      'Duration',
      'Speed',
      'Pitch',
      'Comment',
      'Text',
    ].join(','),
  ];

  const usedFilenames = new Set<string>();
  let usedFallbackCount = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const meta = resolveMetadataForHistoryItem(item, idx + 1);
    let source: Blob | string | WavSynthOptions = item.audioUrl
      ? item.audioUrl
      : {
          durationSec: item.durationSec || 6,
          speed: item.speed || 1,
          pitch: item.pitch || 0,
          seedText: item.text,
        };

    if (normalize) {
      try {
        const normRes = await normalizeAudioSourceToWav(source, targetPeakDb);
        source = normRes.blob;
      } catch {
        // continue with original source
      }
    }

    let finalBlob: Blob;
    let ext: string = format;
    let id3Applied = false;

    if (format === 'wav') {
      const wavMetaRes = await embedWavMetadata(source, meta);
      finalBlob = wavMetaRes.blob;
      ext = 'wav';
      id3Applied = true;
    } else {
      const exported = await exportAudioSourceInFormat(source, format);
      ext = exported.ext;
      if (exported.usedFallback) usedFallbackCount += 1;
      if (ext === 'mp3') {
        const { bytes: id3Bytes } = buildId3v23TagBytes(meta);
        const audioBytes = new Uint8Array(await exported.blob.arrayBuffer());
        finalBlob = new Blob([new Uint8Array(id3Bytes), audioBytes], { type: 'audio/mpeg' });
        id3Applied = true;
      } else {
        finalBlob = exported.blob;
      }
    }

    const baseSlug = (meta.title || item.voiceName || 'clip')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'clip';
    const prefix = String(idx + 1).padStart(2, '0');
    let filename = `${prefix}-${baseSlug}.${ext}`;
    let dedupe = 2;
    while (usedFilenames.has(filename)) {
      filename = `${prefix}-${baseSlug}-${dedupe++}.${ext}`;
    }
    usedFilenames.add(filename);

    const fileBytes = new Uint8Array(await finalBlob.arrayBuffer());
    audioFolder?.file(filename, fileBytes);

    manifestRecords.push({
      filename: `audio/${filename}`,
      format: ext.toUpperCase(),
      embeddedTags: id3Applied ? (ext === 'wav' ? ['RIFF LIST/INFO', 'ID3v2.3'] : ['ID3v2.3']) : [],
      metadata: meta,
      studioInfo: {
        id: item.id,
        category: item.category || 'TTS',
        language: item.language,
        emotion: item.emotion,
        voiceName: item.voiceName,
        duration: item.duration,
        durationSec: item.durationSec ?? null,
        speed: item.speed,
        pitch: item.pitch,
        createdAt: item.createdAt,
        text: item.text,
      },
    });

    csvRows.push(
      [
        escapeCsvCell(`audio/${filename}`),
        escapeCsvCell(meta.title),
        escapeCsvCell(meta.artist),
        escapeCsvCell(meta.album),
        escapeCsvCell(meta.genre),
        escapeCsvCell(meta.year),
        escapeCsvCell(meta.trackNumber),
        escapeCsvCell(item.language),
        escapeCsvCell(item.emotion),
        escapeCsvCell(item.category || 'TTS'),
        escapeCsvCell(item.duration),
        String(item.speed),
        String(item.pitch),
        escapeCsvCell(meta.comment),
        escapeCsvCell(item.text),
      ].join(',')
    );
  }

  metaFolder?.file(
    'manifest.json',
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        generator: 'Voice AI Studio',
        clipCount: items.length,
        format: format.toUpperCase(),
        normalized: normalize,
        clips: manifestRecords,
      },
      null,
      2
    )
  );
  metaFolder?.file('metadata.csv', csvRows.join('\n'));

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return {
    blob: zipBlob,
    count: items.length,
    usedFallbackCount,
    archiveFilename: `voice-ai-studio-batch-${stamp}-${items.length}clips.zip`,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function downloadWavFile(filename: string, options: WavSynthOptions = {}): void {
  const blob = createSynthesizedWavBlob(options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.wav') ? filename : `${filename}.wav`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface NoiseReductionConfig {
  enabled: boolean;
  strength: number; // 0 to 100
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

export interface AcousticEnvironmentPresetSpec {
  id: AcousticEnvironmentId;
  name: string;
  shortDesc: string;
  decaySec: number;
  preDelayMs: number;
  dampingHz: number;
  defaultWetPercent: number;
  earlyGain: number;
}

export const ACOUSTIC_ENVIRONMENT_PRESETS: AcousticEnvironmentPresetSpec[] = [
  {
    id: 'dry',
    name: 'Dry (Direct)',
    shortDesc: 'Unprocessed close-mic signal with zero room tail',
    decaySec: 0,
    preDelayMs: 0,
    dampingHz: 20000,
    defaultWetPercent: 0,
    earlyGain: 0,
  },
  {
    id: 'studio-booth',
    name: 'Studio Booth',
    shortDesc: 'Tight damped vocal booth with crisp early clarity',
    decaySec: 0.34,
    preDelayMs: 6,
    dampingHz: 6600,
    defaultWetPercent: 18,
    earlyGain: 0.45,
  },
  {
    id: 'small-room',
    name: 'Podcast Room',
    shortDesc: 'Warm acoustic-treated room ideal for narration',
    decaySec: 0.65,
    preDelayMs: 14,
    dampingHz: 5400,
    defaultWetPercent: 26,
    earlyGain: 0.4,
  },
  {
    id: 'concert-hall',
    name: 'Large Hall',
    shortDesc: 'Wide concert hall with smooth stereo diffusion',
    decaySec: 2.15,
    preDelayMs: 28,
    dampingHz: 4200,
    defaultWetPercent: 38,
    earlyGain: 0.35,
  },
  {
    id: 'church',
    name: 'Church',
    shortDesc: 'High stone cathedral nave with rich long tail',
    decaySec: 3.75,
    preDelayMs: 44,
    dampingHz: 3400,
    defaultWetPercent: 48,
    earlyGain: 0.3,
  },
  {
    id: 'stadium',
    name: 'Arena',
    shortDesc: 'Expansive stadium reflections with subtle slapback',
    decaySec: 2.85,
    preDelayMs: 68,
    dampingHz: 3000,
    defaultWetPercent: 42,
    earlyGain: 0.42,
  },
];

export function getAcousticPresetSpec(id: AcousticEnvironmentId): AcousticEnvironmentPresetSpec {
  return (
    ACOUSTIC_ENVIRONMENT_PRESETS.find((p) => p.id === id) ?? ACOUSTIC_ENVIRONMENT_PRESETS[0]
  );
}

let sharedVizCtx: AudioContext | null = null;
let sharedVizAnalyser: AnalyserNode | null = null;
let sharedHighPass: BiquadFilterNode | null = null;
let sharedPresence: BiquadFilterNode | null = null;
let sharedLowPass: BiquadFilterNode | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let sharedFormantF1: BiquadFilterNode | null = null;
let sharedFormantF2: BiquadFilterNode | null = null;
let sharedFormantF3: BiquadFilterNode | null = null;
let sharedDryGain: GainNode | null = null;
let sharedReverbPreDelay: DelayNode | null = null;
let sharedReverbDamping: BiquadFilterNode | null = null;
let sharedReverbConvolver: ConvolverNode | null = null;
let sharedReverbWetGain: GainNode | null = null;
let lastLoadedIrKey = '';
let sharedNormGain: GainNode | null = null;
let sharedPitchWorklet: AudioWorkletNode | null = null;
let pitchWorkletAttempted = false;
const connectedMediaElements = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();

let currentNoiseConfig: NoiseReductionConfig = {
  enabled: false,
  strength: 65,
};

let currentPitchFormantConfig: PitchFormantConfig = {
  enabled: false,
  fundamentalSemitones: 0,
  formantSemitones: 0,
  mixPercent: 100,
};

let currentAcousticConfig: AcousticEnvironmentConfig = {
  preset: 'dry',
  wetMixPercent: 0,
  dampingHz: 20000,
};

let currentNormGainLinear = 1.0;

const speechActivityState = {
  active: false,
  lastBoundaryMs: 0,
  speed: 1.0,
  pitch: 0,
};

const OLA_WORKLET_CODE = `
class OlaPitchShifterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'pitchRatio', defaultValue: 1.0, minValue: 0.4, maxValue: 2.5, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 0.0, minValue: 0.0, maxValue: 1.0, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.bufSize = 4096;
    this.rings = [new Float32Array(this.bufSize), new Float32Array(this.bufSize)];
    this.writeIdx = 0;
    this.phase = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;
    const ratio = parameters.pitchRatio[0];
    const mix = parameters.mix[0];
    const winLen = 1024;
    const rateDelta = (1 - ratio) / winLen;

    for (let i = 0; i < output[0].length; i++) {
      const p1 = this.phase;
      const p2 = (p1 + 0.5) % 1;
      const w1 = 0.5 * (1 - Math.cos(2 * Math.PI * p1));
      const w2 = 0.5 * (1 - Math.cos(2 * Math.PI * p2));

      for (let ch = 0; ch < output.length; ch++) {
        const inCh = input[ch] || input[0];
        const ring = this.rings[ch] || this.rings[0];
        const x = inCh[i];
        ring[this.writeIdx] = x;

        if (mix <= 0.01 || Math.abs(ratio - 1.0) < 0.005) {
          output[ch][i] = x;
        } else {
          const d1 = p1 * winLen + 16;
          const d2 = p2 * winLen + 16;
          const r1 = (this.writeIdx - d1 + this.bufSize) % this.bufSize;
          const r2 = (this.writeIdx - d2 + this.bufSize) % this.bufSize;
          const i1a = Math.floor(r1);
          const i1b = (i1a + 1) % this.bufSize;
          const f1 = r1 - i1a;
          const s1 = ring[i1a] * (1 - f1) + ring[i1b] * f1;

          const i2a = Math.floor(r2);
          const i2b = (i2a + 1) % this.bufSize;
          const f2 = r2 - i2a;
          const s2 = ring[i2a] * (1 - f2) + ring[i2b] * f2;

          const wet = s1 * w1 + s2 * w2;
          output[ch][i] = x * (1 - mix) + wet * mix;
        }
      }

      this.writeIdx = (this.writeIdx + 1) % this.bufSize;
      this.phase = (this.phase + rateDelta + 1) % 1;
    }
    return true;
  }
}
registerProcessor('ola-pitch-shifter', OlaPitchShifterProcessor);
`;

function applyNoiseNodes(ctx: AudioContext, config: NoiseReductionConfig) {
  if (!sharedHighPass || !sharedPresence || !sharedLowPass || !sharedCompressor) return;
  const now = ctx.currentTime;
  const s = config.enabled ? Math.max(0, Math.min(1, config.strength / 100)) : 0;

  if (!config.enabled || s === 0) {
    sharedHighPass.frequency.setTargetAtTime(20, now, 0.03);
    sharedPresence.gain.setTargetAtTime(0, now, 0.03);
    sharedLowPass.frequency.setTargetAtTime(20000, now, 0.03);
    sharedCompressor.threshold.setTargetAtTime(0, now, 0.03);
    sharedCompressor.ratio.setTargetAtTime(1, now, 0.03);
    return;
  }

  // Real-time DSP voice cleanup: rumble cut + presence clarity + hiss tame + floor control
  sharedHighPass.frequency.setTargetAtTime(65 + s * 175, now, 0.03);
  sharedPresence.frequency.setTargetAtTime(2800, now, 0.03);
  sharedPresence.Q.setTargetAtTime(1.15, now, 0.03);
  sharedPresence.gain.setTargetAtTime(1.2 + s * 2.8, now, 0.03);
  sharedLowPass.frequency.setTargetAtTime(14500 - s * 9200, now, 0.03);
  sharedCompressor.threshold.setTargetAtTime(-18 - s * 16, now, 0.03);
  sharedCompressor.knee.setTargetAtTime(18, now, 0.03);
  sharedCompressor.ratio.setTargetAtTime(2 + s * 4, now, 0.03);
  sharedCompressor.attack.setTargetAtTime(0.005, now, 0.03);
  sharedCompressor.release.setTargetAtTime(0.16, now, 0.03);
}

function applyPitchFormantNodes(ctx: AudioContext, config: PitchFormantConfig) {
  const now = ctx.currentTime;
  const mix = config.enabled ? Math.max(0, Math.min(1, config.mixPercent / 100)) : 0;
  const f0Ratio = config.enabled ? Math.pow(2, config.fundamentalSemitones / 12) : 1.0;
  const formantRatio = config.enabled ? Math.pow(2, config.formantSemitones / 12) : 1.0;

  if (sharedPitchWorklet) {
    const pitchParam = sharedPitchWorklet.parameters.get('pitchRatio');
    const mixParam = sharedPitchWorklet.parameters.get('mix');
    if (pitchParam) pitchParam.setTargetAtTime(f0Ratio, now, 0.03);
    if (mixParam) mixParam.setTargetAtTime(mix, now, 0.03);
  }

  if (sharedFormantF1 && sharedFormantF2 && sharedFormantF3) {
    const activeFormant = config.enabled && Math.abs(config.formantSemitones) > 0.05;
    if (!activeFormant || mix <= 0.01) {
      sharedFormantF1.gain.setTargetAtTime(0, now, 0.03);
      sharedFormantF2.gain.setTargetAtTime(0, now, 0.03);
      sharedFormantF3.gain.setTargetAtTime(0, now, 0.03);
    } else {
      const fShiftNorm = Math.min(1, Math.abs(config.formantSemitones) / 12);
      const direction = config.formantSemitones >= 0 ? 1 : -1;
      sharedFormantF1.frequency.setTargetAtTime(
        Math.max(150, Math.min(2200, 520 * formantRatio)),
        now,
        0.03
      );
      sharedFormantF1.Q.setTargetAtTime(1.8, now, 0.03);
      sharedFormantF1.gain.setTargetAtTime(-direction * fShiftNorm * 5.5 * mix, now, 0.03);

      sharedFormantF2.frequency.setTargetAtTime(
        Math.max(450, Math.min(6000, 1550 * formantRatio)),
        now,
        0.03
      );
      sharedFormantF2.Q.setTargetAtTime(2.1, now, 0.03);
      sharedFormantF2.gain.setTargetAtTime(fShiftNorm * 4.8 * mix, now, 0.03);

      sharedFormantF3.frequency.setTargetAtTime(
        Math.max(900, Math.min(9500, 2750 * formantRatio)),
        now,
        0.03
      );
      sharedFormantF3.Q.setTargetAtTime(1.6, now, 0.03);
      sharedFormantF3.gain.setTargetAtTime(direction * fShiftNorm * 5.2 * mix, now, 0.03);
    }
  }
}

const impulseResponseCache = new Map<string, AudioBuffer>();

function createImpulseResponseBuffer(
  ctx: BaseAudioContext,
  presetId: AcousticEnvironmentId
): AudioBuffer {
  const spec = getAcousticPresetSpec(presetId);
  const sampleRate = ctx.sampleRate;
  const cacheKey = `${sampleRate}:${spec.id}`;
  const cached = impulseResponseCache.get(cacheKey);
  if (cached && cached.sampleRate === sampleRate) {
    return cached;
  }

  const decaySec = Math.max(0.08, spec.decaySec || 0.08);
  const totalSamples = Math.max(64, Math.floor(sampleRate * decaySec));
  const irBuffer = ctx.createBuffer(2, totalSamples, sampleRate);

  if (presetId === 'dry' || spec.decaySec <= 0) {
    irBuffer.getChannelData(0)[0] = 1;
    irBuffer.getChannelData(1)[0] = 1;
    impulseResponseCache.set(cacheKey, irBuffer);
    return irBuffer;
  }

  // Deterministic PRNG for clean, repeatable stereo decorrelated reflections
  let seedL = 48271;
  let seedR = 16807;
  const randL = () => {
    seedL = (seedL * 1664525 + 1013904223) >>> 0;
    return (seedL / 0xffffffff) * 2 - 1;
  };
  const randR = () => {
    seedR = (seedR * 214013 + 2531011) >>> 0;
    return (seedR / 0xffffffff) * 2 - 1;
  };

  const left = irBuffer.getChannelData(0);
  const right = irBuffer.getChannelData(1);

  // Early discrete reflections scaled by room size
  const tapOffsetsMs = [3.5, 9.2, 16.4, 24.8, 35.1, 47.6];
  tapOffsetsMs.forEach((ms, idx) => {
    const sampleIdx = Math.floor(((ms * Math.max(0.4, decaySec / 1.5)) / 1000) * sampleRate);
    if (sampleIdx > 0 && sampleIdx < totalSamples) {
      const amp = spec.earlyGain * Math.pow(0.76, idx);
      left[sampleIdx] += amp * (idx % 2 === 0 ? 1 : -0.82);
      right[Math.min(totalSamples - 1, sampleIdx + 7)] += amp * (idx % 2 === 0 ? 0.84 : -1);
    }
  });

  // Diffuse exponentially decaying stereo tail with progressive high-frequency air absorption
  const dampAlpha = presetId === 'church' ? 0.22 : presetId === 'concert-hall' ? 0.3 : presetId === 'stadium' ? 0.25 : 0.45;
  let lpL = 0;
  let lpR = 0;
  const attackEnd = Math.min(totalSamples, Math.floor(sampleRate * 0.015));

  for (let i = 0; i < totalSamples; i++) {
    const tNorm = i / totalSamples;
    const attackEnv = i < attackEnd ? i / Math.max(1, attackEnd) : 1;
    const decayEnv = Math.pow(1 - tNorm, 2.3) * Math.exp(-3.4 * tNorm);
    lpL = lpL + dampAlpha * (randL() - lpL);
    lpR = lpR + dampAlpha * (randR() - lpR);
    left[i] += lpL * decayEnv * attackEnv * 0.52;
    right[i] += lpR * decayEnv * attackEnv * 0.52;
  }

  impulseResponseCache.set(cacheKey, irBuffer);
  return irBuffer;
}

function applyAcousticNodes(ctx: AudioContext, config: AcousticEnvironmentConfig) {
  if (!sharedDryGain || !sharedReverbPreDelay || !sharedReverbDamping || !sharedReverbConvolver || !sharedReverbWetGain) {
    return;
  }
  const now = ctx.currentTime;
  const spec = getAcousticPresetSpec(config.preset);
  const wet =
    config.preset === 'dry' ? 0 : Math.max(0, Math.min(1, config.wetMixPercent / 100));

  if (wet <= 0.005 || config.preset === 'dry') {
    sharedDryGain.gain.setTargetAtTime(1.0, now, 0.03);
    sharedReverbWetGain.gain.setTargetAtTime(0, now, 0.03);
    return;
  }

  const irKey = `${ctx.sampleRate}:${spec.id}`;
  if (lastLoadedIrKey !== irKey) {
    sharedReverbConvolver.buffer = createImpulseResponseBuffer(ctx, spec.id);
    lastLoadedIrKey = irKey;
  }

  const preDelaySec = Math.max(0, Math.min(0.18, spec.preDelayMs / 1000));
  const dampingHz = Math.max(1200, Math.min(20000, config.dampingHz || spec.dampingHz));
  sharedReverbPreDelay.delayTime.setTargetAtTime(preDelaySec, now, 0.03);
  sharedReverbDamping.frequency.setTargetAtTime(dampingHz, now, 0.03);

  // Preserve perceived dry presence while adding lush convolution room energy
  const dryLevel = Math.max(0.55, 1.0 - wet * 0.35);
  const wetLevel = wet * 0.95;
  sharedDryGain.gain.setTargetAtTime(dryLevel, now, 0.03);
  sharedReverbWetGain.gain.setTargetAtTime(wetLevel, now, 0.03);
}

export function setLiveAcousticEnvironment(config: AcousticEnvironmentConfig): void {
  currentAcousticConfig = { ...config };
  if (sharedVizCtx && sharedVizCtx.state !== 'closed') {
    applyAcousticNodes(sharedVizCtx, currentAcousticConfig);
  }
}

export function getLiveAcousticEnvironment(): AcousticEnvironmentConfig {
  return { ...currentAcousticConfig };
}

export function setLiveNoiseReduction(enabled: boolean, strength: number): void {
  currentNoiseConfig = {
    enabled,
    strength: Math.max(0, Math.min(100, strength)),
  };
  if (sharedVizCtx && sharedVizCtx.state !== 'closed') {
    applyNoiseNodes(sharedVizCtx, currentNoiseConfig);
  }
}

export function getLiveNoiseReduction(): NoiseReductionConfig {
  return { ...currentNoiseConfig };
}

export function setLivePitchFormantConfig(config: PitchFormantConfig): void {
  currentPitchFormantConfig = { ...config };
  if (sharedVizCtx && sharedVizCtx.state !== 'closed') {
    applyPitchFormantNodes(sharedVizCtx, currentPitchFormantConfig);
  }
}

export function getLivePitchFormantConfig(): PitchFormantConfig {
  return { ...currentPitchFormantConfig };
}

export function setLiveNormalizationGain(enabled: boolean, gainLinear = 1.0): void {
  currentNormGainLinear = enabled ? Math.max(0.1, Math.min(6.0, gainLinear)) : 1.0;
  if (sharedVizCtx && sharedVizCtx.state !== 'closed' && sharedNormGain) {
    sharedNormGain.gain.setTargetAtTime(currentNormGainLinear, sharedVizCtx.currentTime, 0.03);
  }
}

export function attachAudioAnalyser(
  audioEl: HTMLAudioElement,
  noiseConfig?: NoiseReductionConfig
): AnalyserNode | null {
  if (typeof window === 'undefined') return null;
  if (noiseConfig) {
    currentNoiseConfig = {
      enabled: noiseConfig.enabled,
      strength: Math.max(0, Math.min(100, noiseConfig.strength)),
    };
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedVizCtx || sharedVizCtx.state === 'closed') {
      sharedVizCtx = new AudioCtx();
      sharedVizAnalyser = null;
      sharedHighPass = null;
      sharedPresence = null;
      sharedLowPass = null;
      sharedCompressor = null;
      sharedFormantF1 = null;
      sharedFormantF2 = null;
      sharedFormantF3 = null;
      sharedDryGain = null;
      sharedReverbPreDelay = null;
      sharedReverbDamping = null;
      sharedReverbConvolver = null;
      sharedReverbWetGain = null;
      lastLoadedIrKey = '';
      sharedNormGain = null;
      sharedPitchWorklet = null;
      pitchWorkletAttempted = false;
    }
    if (sharedVizCtx.state === 'suspended') {
      void sharedVizCtx.resume().catch(() => {});
    }
    if (!sharedVizAnalyser) {
      sharedHighPass = sharedVizCtx.createBiquadFilter();
      sharedHighPass.type = 'highpass';

      sharedPresence = sharedVizCtx.createBiquadFilter();
      sharedPresence.type = 'peaking';

      sharedLowPass = sharedVizCtx.createBiquadFilter();
      sharedLowPass.type = 'lowpass';

      sharedCompressor = sharedVizCtx.createDynamicsCompressor();

      sharedFormantF1 = sharedVizCtx.createBiquadFilter();
      sharedFormantF1.type = 'peaking';
      sharedFormantF1.frequency.value = 520;

      sharedFormantF2 = sharedVizCtx.createBiquadFilter();
      sharedFormantF2.type = 'peaking';
      sharedFormantF2.frequency.value = 1550;

      sharedFormantF3 = sharedVizCtx.createBiquadFilter();
      sharedFormantF3.type = 'peaking';
      sharedFormantF3.frequency.value = 2750;

      sharedDryGain = sharedVizCtx.createGain();
      sharedDryGain.gain.value = 1.0;

      sharedReverbPreDelay = sharedVizCtx.createDelay(0.25);
      sharedReverbPreDelay.delayTime.value = 0;

      sharedReverbDamping = sharedVizCtx.createBiquadFilter();
      sharedReverbDamping.type = 'lowpass';
      sharedReverbDamping.frequency.value = 6000;

      sharedReverbConvolver = sharedVizCtx.createConvolver();
      sharedReverbConvolver.normalize = true;

      sharedReverbWetGain = sharedVizCtx.createGain();
      sharedReverbWetGain.gain.value = 0;

      sharedNormGain = sharedVizCtx.createGain();
      sharedNormGain.gain.value = currentNormGainLinear;

      sharedVizAnalyser = sharedVizCtx.createAnalyser();
      sharedVizAnalyser.fftSize = 256;
      sharedVizAnalyser.smoothingTimeConstant = 0.78;

      sharedHighPass.connect(sharedPresence);
      sharedPresence.connect(sharedLowPass);
      sharedLowPass.connect(sharedCompressor);
      sharedCompressor.connect(sharedFormantF1);
      sharedFormantF1.connect(sharedFormantF2);
      sharedFormantF2.connect(sharedFormantF3);

      // Parallel Dry + Convolution Reverb paths summed into NormGain
      sharedFormantF3.connect(sharedDryGain);
      sharedDryGain.connect(sharedNormGain);

      sharedFormantF3.connect(sharedReverbPreDelay);
      sharedReverbPreDelay.connect(sharedReverbDamping);
      sharedReverbDamping.connect(sharedReverbConvolver);
      sharedReverbConvolver.connect(sharedReverbWetGain);
      sharedReverbWetGain.connect(sharedNormGain);

      sharedNormGain.connect(sharedVizAnalyser);
      sharedVizAnalyser.connect(sharedVizCtx.destination);

      if (!pitchWorkletAttempted && sharedVizCtx.audioWorklet) {
        pitchWorkletAttempted = true;
        const ctxRef = sharedVizCtx;
        const compRef = sharedCompressor;
        const f1Ref = sharedFormantF1;
        const workletBlob = new Blob([OLA_WORKLET_CODE], { type: 'application/javascript' });
        const workletUrl = URL.createObjectURL(workletBlob);
        ctxRef.audioWorklet
          .addModule(workletUrl)
          .then(() => {
            URL.revokeObjectURL(workletUrl);
            if (ctxRef.state === 'closed') return;
            const node = new AudioWorkletNode(ctxRef, 'ola-pitch-shifter');
            sharedPitchWorklet = node;
            try {
              compRef.disconnect(f1Ref);
            } catch {
              // ignore
            }
            compRef.connect(node);
            node.connect(f1Ref);
            applyPitchFormantNodes(ctxRef, currentPitchFormantConfig);
          })
          .catch(() => {
            URL.revokeObjectURL(workletUrl);
          });
      }
    }

    applyNoiseNodes(sharedVizCtx, currentNoiseConfig);
    applyPitchFormantNodes(sharedVizCtx, currentPitchFormantConfig);
    applyAcousticNodes(sharedVizCtx, currentAcousticConfig);
    if (sharedNormGain) {
      sharedNormGain.gain.setTargetAtTime(currentNormGainLinear, sharedVizCtx.currentTime, 0.03);
    }

    if (!connectedMediaElements.has(audioEl) && sharedHighPass) {
      const source = sharedVizCtx.createMediaElementSource(audioEl);
      source.connect(sharedHighPass);
      connectedMediaElements.set(audioEl, source);
    }

    return sharedVizAnalyser;
  } catch {
    return null;
  }
}

export function analyzeAudioPeak(audioBuffer: AudioBuffer): {
  peakLinear: number;
  peakDb: number;
  rmsDb: number;
} {
  let maxAbs = 0;
  let sumSq = 0;
  let totalSamples = 0;
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      const abs = Math.abs(v);
      if (abs > maxAbs) maxAbs = abs;
      sumSq += v * v;
      totalSamples += 1;
    }
  }
  const safePeak = Math.max(0.0001, maxAbs);
  const peakDb = Number((20 * Math.log10(safePeak)).toFixed(2));
  const rms = Math.sqrt(Math.max(0.000001, sumSq / Math.max(1, totalSamples)));
  const rmsDb = Number((20 * Math.log10(rms)).toFixed(2));
  return { peakLinear: safePeak, peakDb, rmsDb };
}

export function computeNormalizationGain(
  audioBuffer: AudioBuffer,
  targetPeakDb = -1.0
): {
  gainLinear: number;
  originalPeakDb: number;
  appliedGainDb: number;
  targetPeakDb: number;
} {
  const { peakLinear, peakDb } = analyzeAudioPeak(audioBuffer);
  const targetLinear = Math.min(0.995, Math.pow(10, targetPeakDb / 20));
  const rawGain = targetLinear / peakLinear;
  const clampedGain = Math.max(0.1, Math.min(12, rawGain));
  const appliedGainDb = Number((20 * Math.log10(clampedGain)).toFixed(2));
  return {
    gainLinear: clampedGain,
    originalPeakDb: peakDb,
    appliedGainDb,
    targetPeakDb,
  };
}

export async function normalizeAudioSourceToWav(
  source: Blob | string | WavSynthOptions,
  targetPeakDb = -1.0
): Promise<{
  blob: Blob;
  originalPeakDb: number;
  appliedGainDb: number;
  targetPeakDb: number;
  durationSec: number;
}> {
  const wavOrUrl: Blob | string =
    source instanceof Blob || typeof source === 'string'
      ? source
      : createSynthesizedWavBlob(source);
  const audioBuffer = await decodeAudioSource(wavOrUrl);
  const { gainLinear, originalPeakDb, appliedGainDb } = computeNormalizationGain(
    audioBuffer,
    targetPeakDb
  );

  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) {
    return {
      blob: audioBufferToWavBlob(audioBuffer, 0, audioBuffer.duration),
      originalPeakDb,
      appliedGainDb: 0,
      targetPeakDb,
      durationSec: Number(audioBuffer.duration.toFixed(2)),
    };
  }

  const offline = new OfflineCtx(
    Math.min(2, Math.max(1, audioBuffer.numberOfChannels)),
    audioBuffer.length,
    audioBuffer.sampleRate
  );
  const src = offline.createBufferSource();
  src.buffer = audioBuffer;
  const gainNode = offline.createGain();
  gainNode.gain.value = gainLinear;
  src.connect(gainNode);
  gainNode.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  return {
    blob: audioBufferToWavBlob(rendered, 0, rendered.duration),
    originalPeakDb,
    appliedGainDb,
    targetPeakDb,
    durationSec: Number(rendered.duration.toFixed(2)),
  };
}

export interface SilenceAnalysisResult {
  silentRegions: Array<{ startSec: number; endSec: number }>;
  keptRegions: Array<{ startSec: number; endSec: number }>;
  originalDurationSec: number;
  trimmedDurationSec: number;
  removedSeconds: number;
  segmentsRemoved: number;
}

export function analyzeSilenceRegions(
  audioBuffer: AudioBuffer,
  thresholdDb = -32,
  minSilenceSec = 0.25
): SilenceAnalysisResult {
  const sampleRate = audioBuffer.sampleRate;
  const totalFrames = audioBuffer.length;
  const originalDurationSec = Number(audioBuffer.duration.toFixed(2));
  const thresholdLinear = Math.pow(10, thresholdDb / 20);
  const windowSize = Math.max(1, Math.floor(sampleRate * 0.02)); // 20ms analysis frames
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  const silentRegions: Array<{ startSec: number; endSec: number }> = [];
  let silenceStartSample: number | null = null;

  for (let start = 0; start < totalFrames; start += windowSize) {
    const end = Math.min(totalFrames, start + windowSize);
    let maxPeak = 0;
    for (let i = start; i < end; i++) {
      for (let ch = 0; ch < channels.length; ch++) {
        const abs = Math.abs(channels[ch][i]);
        if (abs > maxPeak) maxPeak = abs;
      }
    }

    if (maxPeak < thresholdLinear) {
      if (silenceStartSample === null) silenceStartSample = start;
    } else if (silenceStartSample !== null) {
      const startSec = silenceStartSample / sampleRate;
      const endSec = start / sampleRate;
      if (endSec - startSec >= minSilenceSec) {
        silentRegions.push({
          startSec: Number(startSec.toFixed(3)),
          endSec: Number(endSec.toFixed(3)),
        });
      }
      silenceStartSample = null;
    }
  }

  if (silenceStartSample !== null) {
    const startSec = silenceStartSample / sampleRate;
    const endSec = totalFrames / sampleRate;
    if (endSec - startSec >= minSilenceSec) {
      silentRegions.push({
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
      });
    }
  }

  // Pad non-silent regions by 35ms on each side so word onsets/tails stay crisp
  const edgePad = 0.035;
  const keptRegions: Array<{ startSec: number; endSec: number }> = [];
  let cursor = 0;

  for (const sil of silentRegions) {
    const segEnd = Math.min(audioBuffer.duration, sil.startSec + edgePad);
    if (segEnd - cursor >= 0.05) {
      keptRegions.push({ startSec: cursor, endSec: segEnd });
    }
    cursor = Math.max(cursor, sil.endSec - edgePad);
  }
  if (audioBuffer.duration - cursor >= 0.05) {
    keptRegions.push({ startSec: cursor, endSec: audioBuffer.duration });
  }

  if (keptRegions.length === 0) {
    keptRegions.push({
      startSec: 0,
      endSec: Math.min(audioBuffer.duration, Math.max(0.25, audioBuffer.duration)),
    });
  }

  const keptTotal = keptRegions.reduce((acc, r) => acc + Math.max(0, r.endSec - r.startSec), 0);
  const trimmedDurationSec = Number(Math.max(0.2, keptTotal).toFixed(2));
  const removedSeconds = Number(Math.max(0, originalDurationSec - trimmedDurationSec).toFixed(2));

  return {
    silentRegions,
    keptRegions,
    originalDurationSec,
    trimmedDurationSec,
    removedSeconds,
    segmentsRemoved: silentRegions.length,
  };
}

export async function autoTrimSilenceFromSource(
  source: Blob | string | WavSynthOptions,
  thresholdDb = -32,
  minSilenceSec = 0.25
): Promise<SilenceAnalysisResult & { blob: Blob }> {
  const wavOrUrl: Blob | string =
    source instanceof Blob || typeof source === 'string'
      ? source
      : createSynthesizedWavBlob(source);
  const decoded = await decodeAudioSource(wavOrUrl);
  const analysis = analyzeSilenceRegions(decoded, thresholdDb, minSilenceSec);

  if (analysis.segmentsRemoved === 0 || analysis.removedSeconds < 0.05) {
    return {
      ...analysis,
      blob: audioBufferToWavBlob(decoded, 0, decoded.duration),
    };
  }

  const sampleRate = decoded.sampleRate;
  const numChannels = Math.min(2, Math.max(1, decoded.numberOfChannels));
  const fadeSamples = Math.floor(sampleRate * 0.01); // 10ms anti-click splice fade

  const segmentRanges = analysis.keptRegions.map((reg) => {
    const startSample = Math.max(0, Math.floor(reg.startSec * sampleRate));
    const endSample = Math.min(decoded.length, Math.ceil(reg.endSec * sampleRate));
    return { startSample, endSample, len: Math.max(0, endSample - startSample) };
  });

  const totalOutSamples = Math.max(
    Math.floor(sampleRate * 0.2),
    segmentRanges.reduce((acc, r) => acc + r.len, 0)
  );

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  const outBuf = OfflineCtx
    ? new OfflineCtx(numChannels, totalOutSamples, sampleRate).createBuffer(
        numChannels,
        totalOutSamples,
        sampleRate
      )
    : new AudioCtx().createBuffer(numChannels, totalOutSamples, sampleRate);

  for (let ch = 0; ch < numChannels; ch++) {
    const srcData = decoded.getChannelData(ch);
    const dstData = outBuf.getChannelData(ch);
    let writeOffset = 0;

    for (const seg of segmentRanges) {
      for (let i = 0; i < seg.len && writeOffset < totalOutSamples; i++) {
        let env = 1.0;
        if (i < fadeSamples) env = i / Math.max(1, fadeSamples);
        else if (seg.len - 1 - i < fadeSamples) env = (seg.len - 1 - i) / Math.max(1, fadeSamples);
        dstData[writeOffset++] = (srcData[seg.startSample + i] ?? 0) * env;
      }
    }
  }

  return {
    ...analysis,
    trimmedDurationSec: Number((totalOutSamples / sampleRate).toFixed(2)),
    removedSeconds: Number(Math.max(0, decoded.duration - totalOutSamples / sampleRate).toFixed(2)),
    blob: audioBufferToWavBlob(outBuf, 0, outBuf.duration),
  };
}

export function createTimelinePresetWavBlob(
  presetId: TimelinePresetId,
  durationSec?: number
): Blob {
  const sampleRate = 22050;
  const defaultDur = presetId.startsWith('sfx-') ? 1.8 : 6.0;
  const dur = Math.max(0.8, Math.min(20, durationSec ?? defaultDur));
  const numSamples = Math.floor(sampleRate * dur);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let noiseState = 1337;
  const nextNoise = () => {
    noiseState = (noiseState * 1664525 + 1013904223) >>> 0;
    return (noiseState / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 0.04);
    const fadeOut = Math.min(1, (dur - t) / 0.14);
    let sample = 0;

    if (presetId === 'music-lofi') {
      const chordIdx = Math.floor(t / 1.5) % 4;
      const roots = [220, 196, 174.61, 164.81];
      const f = roots[chordIdx];
      const beatPulse = 0.72 + 0.28 * Math.exp(-((t % 0.5) * 8));
      sample =
        (0.4 * Math.sin(2 * Math.PI * f * t) +
          0.25 * Math.sin(2 * Math.PI * f * 1.25 * t) +
          0.2 * Math.sin(2 * Math.PI * f * 1.5 * t)) *
        beatPulse *
        0.42;
    } else if (presetId === 'music-uplift') {
      const notes = [261.63, 329.63, 392.0, 523.25];
      const step = Math.floor(t * 4) % notes.length;
      const arpEnv = Math.exp(-((t % 0.25) * 9));
      sample =
        (0.45 * Math.sin(2 * Math.PI * notes[step] * t) +
          0.25 * Math.sin(2 * Math.PI * 130.81 * t)) *
        (0.45 + 0.55 * arpEnv) *
        0.42;
    } else if (presetId === 'music-ambient') {
      sample =
        (0.45 * Math.sin(2 * Math.PI * 110 * t) +
          0.3 * Math.sin(2 * Math.PI * 164.81 * t) +
          0.2 * Math.sin(2 * Math.PI * 246.94 * t * (1 + 0.004 * Math.sin(2 * Math.PI * 0.4 * t)))) *
        0.38;
    } else if (presetId === 'sfx-chime') {
      const env = Math.exp(-t * 2.6);
      sample =
        (0.55 * Math.sin(2 * Math.PI * 880 * t) +
          0.35 * Math.sin(2 * Math.PI * 1318.5 * t) +
          0.2 * Math.sin(2 * Math.PI * 1760 * t)) *
        env *
        0.55;
    } else if (presetId === 'sfx-whoosh') {
      const bell = Math.sin(Math.PI * Math.min(1, t / dur));
      sample = nextNoise() * bell * 0.45 + Math.sin(2 * Math.PI * (120 + 480 * (t / dur)) * t) * bell * 0.25;
    } else if (presetId === 'sfx-applause') {
      const env = Math.min(1, t / 0.15) * Math.exp(-Math.max(0, t - 0.35) * 1.4);
      sample = nextNoise() * (0.65 + 0.35 * Math.sin(2 * Math.PI * 14 * t)) * env * 0.48;
    } else {
      // sfx-bass
      const freq = 135 * Math.exp(-t * 2.1) + 42;
      const env = Math.exp(-t * 2.0);
      sample = Math.sin(2 * Math.PI * freq * t) * env * 0.65;
    }

    const out = Math.max(-1, Math.min(1, sample * fadeIn * fadeOut));
    view.setInt16(44 + i * 2, Math.floor(out * 32767), true);
  }

  return new Blob([view], { type: 'audio/wav' });
}

export async function renderTimelineMixToWav(
  items: Array<{
    startSec: number;
    durationSec: number;
    volume: number;
    audioUrl?: string;
    presetId?: TimelinePresetId;
    seedText?: string;
    baseFreq?: number;
  }>,
  totalDurationSec = 18
): Promise<{ blob: Blob; durationSec: number }> {
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;
  const sampleRate = 22050;
  const maxEnd = Math.max(
    4,
    totalDurationSec,
    ...items.map((item) => item.startSec + item.durationSec)
  );
  const totalFrames = Math.ceil(maxEnd * sampleRate);

  if (!OfflineCtx) {
    return {
      blob: createSynthesizedWavBlob({ durationSec: maxEnd }),
      durationSec: Number(maxEnd.toFixed(2)),
    };
  }

  const offline = new OfflineCtx(2, totalFrames, sampleRate);

  for (const item of items) {
    let buffer: AudioBuffer | null = null;
    if (item.audioUrl) {
      try {
        buffer = await decodeAudioSource(item.audioUrl);
      } catch {
        buffer = null;
      }
    }
    if (!buffer) {
      const synthBlob = item.presetId
        ? createTimelinePresetWavBlob(item.presetId, item.durationSec)
        : createSynthesizedWavBlob({
            durationSec: item.durationSec,
            baseFreq: item.baseFreq ?? 195,
            seedText: item.seedText ?? 'TimelineClip',
          });
      try {
        buffer = await decodeAudioSource(synthBlob);
      } catch {
        buffer = null;
      }
    }
    if (!buffer) continue;

    const src = offline.createBufferSource();
    src.buffer = buffer;
    const gain = offline.createGain();
    gain.gain.value = Math.max(0, Math.min(1.5, item.volume));
    src.connect(gain);
    gain.connect(offline.destination);
    src.start(Math.max(0, item.startSec));
  }

  const rendered = await offline.startRendering();
  return {
    blob: audioBufferToWavBlob(rendered, 0, rendered.duration),
    durationSec: Number(rendered.duration.toFixed(2)),
  };
}

function shiftChannelSamplesOLA(input: Float32Array, pitchRatio: number): Float32Array {
  if (Math.abs(pitchRatio - 1.0) < 0.005) return input;
  const out = new Float32Array(input.length);
  const winLen = 1024;
  const hopOut = 256;
  const hopIn = hopOut / pitchRatio;

  const hann = new Float32Array(winLen);
  for (let i = 0; i < winLen; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / winLen));
  }

  const norm = new Float32Array(input.length);
  let inPos = 0;
  for (let outPos = 0; outPos < input.length; outPos += hopOut) {
    const baseIn = Math.floor(inPos);
    const frac = inPos - baseIn;
    for (let j = 0; j < winLen; j++) {
      const idxO = outPos + j;
      if (idxO >= out.length) break;
      const idxA = baseIn + j;
      const idxB = idxA + 1;
      const sA = idxA >= 0 && idxA < input.length ? input[idxA] : 0;
      const sB = idxB >= 0 && idxB < input.length ? input[idxB] : 0;
      const sample = sA * (1 - frac) + sB * frac;
      const w = hann[j];
      out[idxO] += sample * w;
      norm[idxO] += w * w;
    }
    inPos += hopIn;
    if (inPos >= input.length) {
      inPos = inPos % Math.max(1, input.length);
    }
  }

  for (let i = 0; i < out.length; i++) {
    if (norm[i] > 0.001) {
      out[i] = Math.max(-1, Math.min(1, out[i] / norm[i]));
    }
  }
  return out;
}

export async function processAudioBlobWithPitchAndFormant(
  blob: Blob,
  config: PitchFormantConfig
): Promise<Blob> {
  if (!config.enabled) return blob;
  const mix = Math.max(0, Math.min(1, config.mixPercent / 100));
  if (
    mix <= 0.01 ||
    (Math.abs(config.fundamentalSemitones) < 0.05 && Math.abs(config.formantSemitones) < 0.05)
  ) {
    return blob;
  }

  try {
    const decoded = await decodeAudioSource(blob);
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (!OfflineCtx) return blob;

    const channels = Math.min(2, Math.max(1, decoded.numberOfChannels));
    const offline = new OfflineCtx(channels, decoded.length, decoded.sampleRate);

    const pitchRatio = Math.pow(2, config.fundamentalSemitones / 12);
    const workingBuf = offline.createBuffer(channels, decoded.length, decoded.sampleRate);
    for (let ch = 0; ch < channels; ch++) {
      const orig = decoded.getChannelData(ch);
      const shifted =
        Math.abs(config.fundamentalSemitones) >= 0.05
          ? shiftChannelSamplesOLA(orig, pitchRatio)
          : orig;
      const dst = workingBuf.getChannelData(ch);
      for (let i = 0; i < orig.length; i++) {
        dst[i] = orig[i] * (1 - mix) + shifted[i] * mix;
      }
    }

    const src = offline.createBufferSource();
    src.buffer = workingBuf;

    if (Math.abs(config.formantSemitones) >= 0.05) {
      const formantRatio = Math.pow(2, config.formantSemitones / 12);
      const fShiftNorm = Math.min(1, Math.abs(config.formantSemitones) / 12);
      const dir = config.formantSemitones >= 0 ? 1 : -1;

      const f1 = offline.createBiquadFilter();
      f1.type = 'peaking';
      f1.frequency.value = Math.max(150, Math.min(2200, 520 * formantRatio));
      f1.Q.value = 1.8;
      f1.gain.value = -dir * fShiftNorm * 5.5 * mix;

      const f2 = offline.createBiquadFilter();
      f2.type = 'peaking';
      f2.frequency.value = Math.max(450, Math.min(6000, 1550 * formantRatio));
      f2.Q.value = 2.1;
      f2.gain.value = fShiftNorm * 4.8 * mix;

      const f3 = offline.createBiquadFilter();
      f3.type = 'peaking';
      f3.frequency.value = Math.max(900, Math.min(9500, 2750 * formantRatio));
      f3.Q.value = 1.6;
      f3.gain.value = dir * fShiftNorm * 5.2 * mix;

      src.connect(f1);
      f1.connect(f2);
      f2.connect(f3);
      f3.connect(offline.destination);
    } else {
      src.connect(offline.destination);
    }

    src.start(0);
    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered, 0, rendered.duration);
  } catch {
    return blob;
  }
}

export async function processAudioBlobWithNoiseReduction(
  blob: Blob,
  strength: number
): Promise<Blob> {
  const s = Math.max(0, Math.min(1, strength / 100));
  if (s <= 0) return blob;
  try {
    const decoded = await decodeAudioSource(blob);
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (!OfflineCtx) return blob;

    const offline = new OfflineCtx(
      Math.min(2, Math.max(1, decoded.numberOfChannels)),
      decoded.length,
      decoded.sampleRate
    );
    const src = offline.createBufferSource();
    src.buffer = decoded;

    const hp = offline.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 65 + s * 175;

    const presence = offline.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2800;
    presence.Q.value = 1.15;
    presence.gain.value = 1.2 + s * 2.8;

    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 14500 - s * 9200;

    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -18 - s * 16;
    comp.knee.value = 18;
    comp.ratio.value = 2 + s * 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.16;

    src.connect(hp);
    hp.connect(presence);
    presence.connect(lp);
    lp.connect(comp);
    comp.connect(offline.destination);

    src.start(0);
    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered, 0, rendered.duration);
  } catch {
    return blob;
  }
}

export async function processAudioBlobWithAcousticEnvironment(
  blob: Blob,
  config: AcousticEnvironmentConfig
): Promise<Blob> {
  if (config.preset === 'dry' || config.wetMixPercent <= 0) {
    return blob;
  }
  try {
    const decoded = await decodeAudioSource(blob);
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (!OfflineCtx) return blob;

    const spec = getAcousticPresetSpec(config.preset);
    const wet = Math.max(0, Math.min(1, config.wetMixPercent / 100));
    const tailSec = Math.min(2.6, spec.decaySec * 0.65);
    const tailFrames = Math.floor(tailSec * decoded.sampleRate);
    const totalFrames = decoded.length + tailFrames;

    const offline = new OfflineCtx(2, totalFrames, decoded.sampleRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;

    const dryGain = offline.createGain();
    dryGain.gain.value = Math.max(0.55, 1.0 - wet * 0.35);

    const preDelay = offline.createDelay(0.25);
    preDelay.delayTime.value = Math.max(0, Math.min(0.18, spec.preDelayMs / 1000));

    const damping = offline.createBiquadFilter();
    damping.type = 'lowpass';
    damping.frequency.value = Math.max(1200, Math.min(20000, config.dampingHz || spec.dampingHz));

    const convolver = offline.createConvolver();
    convolver.normalize = true;
    convolver.buffer = createImpulseResponseBuffer(offline, spec.id);

    const wetGain = offline.createGain();
    wetGain.gain.value = wet * 0.95;

    src.connect(dryGain);
    dryGain.connect(offline.destination);

    src.connect(preDelay);
    preDelay.connect(damping);
    damping.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(offline.destination);

    src.start(0);
    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered, 0, rendered.duration);
  } catch {
    return blob;
  }
}

export function getActiveAudioAnalyser(): AnalyserNode | null {
  return sharedVizAnalyser;
}

export function getSpeechActivityState() {
  return { ...speechActivityState };
}

export function stopDemoAudio(): void {
  speechActivityState.active = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

export interface DemoSpeechPlayOptions {
  text: string;
  langCode?: string;
  speed?: number;
  pitch?: number;
  volume?: number;
  baseFreq?: number;
  durationSec?: number;
  onEnded?: () => void;
}

const LANG_BCP47_MAP: Record<string, string> = {
  am: 'am-ET',
  om: 'om-ET',
  ti: 'ti-ET',
  en: 'en-US',
  'en-GB': 'en-GB',
  es: 'es-MX',
  'es-ES': 'es-ES',
  fr: 'fr-FR',
  'fr-CA': 'fr-CA',
  de: 'de-DE',
  ja: 'ja-JP',
  ar: 'ar-SA',
  'ar-EG': 'ar-EG',
  zh: 'zh-CN',
  'zh-TW': 'zh-TW',
  hi: 'hi-IN',
  pt: 'pt-BR',
  'pt-PT': 'pt-PT',
  it: 'it-IT',
  ko: 'ko-KR',
  so: 'so-SO',
  sw: 'sw-KE',
  ru: 'ru-RU',
  tr: 'tr-TR',
  nl: 'nl-NL',
  pl: 'pl-PL',
  sv: 'sv-SE',
  uk: 'uk-UA',
  vi: 'vi-VN',
  th: 'th-TH',
  id: 'id-ID',
  fa: 'fa-IR',
  he: 'he-IL',
  el: 'el-GR',
};

/**
 * Plays speech via browser SpeechSynthesis when supported, and falls back to a synthesized
 * Web Audio WAV clip when OS speech voices are unavailable or text cannot be spoken natively.
 */
export function playDemoSpeech(opts: DemoSpeechPlayOptions): void {
  stopDemoAudio();

  const speed = Math.max(0.5, Math.min(2.0, opts.speed ?? 1.0));
  const pitchOffset = opts.pitch ?? 0;
  const volume = Math.max(0, Math.min(1, opts.volume ?? 0.85));
  const targetDuration = opts.durationSec ?? Math.max(3, Math.min(10, Math.ceil(opts.text.length / 18)));

  speechActivityState.speed = speed;
  speechActivityState.pitch = pitchOffset;

  let speechStarted = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && opts.text.trim()) {
    try {
      const utterance = new SpeechSynthesisUtterance(opts.text);
      const rawCode = opts.langCode || 'en';
      const bcp47 = LANG_BCP47_MAP[rawCode] || (rawCode.includes('-') ? rawCode : `${rawCode}-${rawCode.toUpperCase()}`);
      utterance.lang = bcp47;
      utterance.rate = speed;
      utterance.pitch = Math.max(0.5, Math.min(2.0, 1 + pitchOffset / 10));
      utterance.volume = volume;

      const voices = window.speechSynthesis.getVoices();
      const matchedVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith((opts.langCode || 'en').toLowerCase())
      );
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onstart = () => {
        speechActivityState.active = true;
        speechActivityState.lastBoundaryMs = performance.now();
      };
      utterance.onboundary = () => {
        speechActivityState.lastBoundaryMs = performance.now();
      };
      utterance.onend = () => {
        speechActivityState.active = false;
        opts.onEnded?.();
      };
      utterance.onerror = () => {
        speechActivityState.active = false;
        // Fallback to synthesized studio tone if speech engine errors
        playSynthesizedClip({
          durationSec: targetDuration,
          baseFreq: opts.baseFreq ?? 210,
          speed,
          pitch: pitchOffset,
          volume: volume * 0.55,
          seedText: opts.text,
          onEnded: opts.onEnded,
        });
      };

      speechActivityState.active = true;
      speechActivityState.lastBoundaryMs = performance.now();
      window.speechSynthesis.speak(utterance);
      speechStarted = true;
    } catch {
      speechStarted = false;
    }
  }

  if (!speechStarted) {
    playSynthesizedClip({
      durationSec: targetDuration,
      baseFreq: opts.baseFreq ?? 210,
      speed,
      pitch: pitchOffset,
      volume: volume * 0.55,
      seedText: opts.text,
      onEnded: opts.onEnded,
    });
  }
}

export function playSynthesizedClip(opts: WavSynthOptions & { onEnded?: () => void }): void {
  stopDemoAudio();
  const blob = createSynthesizedWavBlob(opts);
  const url = URL.createObjectURL(blob);
  activeObjectUrl = url;
  const audio = new Audio(url);
  audio.volume = Math.max(0, Math.min(1, opts.volume ?? 0.75));
  attachAudioAnalyser(audio);
  audio.onended = () => {
    opts.onEnded?.();
  };
  activeAudioEl = audio;
  audio.play().catch(() => {
    // Autoplay or headless audio may silently reject; progress timers still keep UI responsive
  });
}

export function playTestChime(volumePercent = 80, pitchOffset = 0): void {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      playSynthesizedClip({ durationSec: 1.5, baseFreq: 440, pitch: pitchOffset, volume: volumePercent / 100 });
      return;
    }
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    const vol = Math.max(0.05, Math.min(1, volumePercent / 100)) * 0.25;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    const mult = Math.pow(2, pitchOffset / 12);
    osc1.frequency.setValueAtTime(523.25 * mult, now);
    osc1.frequency.setValueAtTime(659.25 * mult, now + 0.14);
    osc1.frequency.setValueAtTime(783.99 * mult, now + 0.28);
    osc1.connect(gain);
    osc1.start(now);
    osc1.stop(now + 0.68);
  } catch {
    // ignore Web Audio failure
  }
}

const PHRASE_TRANSLATIONS: Array<Record<string, string>> = [
  {
    am: 'ሰላም እንዴት ነህ?',
    om: 'Akkam jirta, nagaa keetii?',
    ti: 'ሰላም ከመይ ኣለኻ?',
    sw: 'Habari, hujambo?',
    en: 'Hello, how are you?',
    es: '¡Hola! ¿Cómo estás?',
    fr: 'Bonjour, comment allez-vous ?',
    de: 'Hallo, wie geht es dir?',
    ja: 'こんにちは、お元気ですか？',
    ar: 'مرحباً، كيف حالك؟',
    zh: '你好，你好吗？',
    hi: 'नमस्ते, आप कैसे हैं?',
    pt: 'Olá, como você está?',
    it: 'Ciao, come stai?',
    ko: '안녕하세요, 어떻게 지내세요?',
  },
  {
    am: 'እንኳን ወደ ቮይስ AI ስቱዲዮ በደህና መጡ።',
    om: 'Baga gara Voice AI Studio nagaan dhuftan. Barreeffama keessan gara sagalee uumamaa qooqa hedduutti jijjiiraa.',
    ti: 'ናብ Voice AI Studio ብደሓን መጻእኩም። ጽሑፍኩም ናብ ተፈጥሮኣዊ ብዙሕ ቋንቋ ዝዛረብ ድምጺ ቀይሩ።',
    sw: 'Karibu kwenye Voice AI Studio. Badilisha maandishi yako kuwa sauti ya asili ya lugha nyingi.',
    en: 'Welcome to Voice AI Studio. Convert your text into natural multilingual speech.',
    es: 'Bienvenido a Voice AI Studio. Convierte tu texto en voz multilingüe natural.',
    fr: 'Bienvenue dans Voice AI Studio. Transformez votre texte en voix multilingue naturelle.',
    de: 'Willkommen bei Voice AI Studio. Verwandeln Sie Text in natürliche mehrsprachige Sprache.',
    ja: 'Voice AI Studioへようこそ。テキストを自然な多言語音声に変換します。',
    ar: 'مرحباً بكم في استوديو الذكاء الاصطناعي الصوتي. حوّل نصك إلى كلام طبيعي متعدد اللغات.',
    zh: '欢迎来到 Voice AI Studio。将您的文本转换为自然的多语言语音。',
    hi: 'Voice AI Studio में आपका स्वागत है। अपने टेक्स्ट को स्वाभाविक बहुभाषी आवाज़ में बदलें।',
    pt: 'Bem-vindo ao Voice AI Studio. Converta seu texto em fala multilíngue natural.',
    it: 'Benvenuto in Voice AI Studio. Trasforma il tuo testo in voce multilingue naturale.',
    ko: 'Voice AI Studio에 오신 것을 환영합니다. 텍스트를 자연스러운 다국어 음성으로 변환하세요.',
  },
  {
    am: 'ዛሬ አዲስ የድምጽ ፕሮጀክት እንጀምር።',
    om: 'Har’a pirojektii sagalee haaraa haa jalqabnu.',
    ti: 'ሎሚ ሓድሽ ናይ ድምጺ ፕሮጀክት ንጀምር።',
    sw: 'Tuanze mradi mpya wa sauti leo.',
    en: 'Let us start a new voice project today.',
    es: 'Comencemos hoy un nuevo proyecto de voz.',
    fr: "Commençons un nouveau projet vocal aujourd'hui.",
    de: 'Lassen Sie uns heute ein neues Sprachprojekt starten.',
    ja: '今日、新しい音声プロジェクトを始めましょう。',
    ar: 'لنبدأ مشروعاً صوتياً جديداً اليوم.',
    zh: '让我们今天开始一个新的语音项目。',
    hi: 'आइए आज एक नया वॉइस प्रोजेक्ट शुरू करें।',
    pt: 'Vamos começar um novo projeto de voz hoje.',
    it: 'Iniziamo oggi un nuovo progetto vocale.',
    ko: '오늘 새로운 음성 프로젝트를 시작해 봅시다.',
  },
];

export function demoTranslateText(
  inputText: string,
  sourceCode: string,
  targetCode: string,
  targetLangName: string
): string {
  const cleaned = inputText.trim();
  if (!cleaned) return '';
  if (sourceCode === targetCode) return cleaned;

  const normalized = cleaned.toLowerCase();
  for (const row of PHRASE_TRANSLATIONS) {
    const matchesAny = Object.values(row).some(
      (phrase) =>
        phrase.toLowerCase() === normalized ||
        normalized.includes(phrase.toLowerCase().slice(0, Math.min(12, phrase.length)))
    );
    if (matchesAny && row[targetCode]) {
      return row[targetCode];
    }
  }

  // Honest demo fallback for arbitrary custom text
  const wordSubs: Record<string, Record<string, string>> = {
    en: { hello: 'hello', welcome: 'welcome', thank: 'thank you', good: 'good' },
    am: { hello: 'ሰላም', welcome: 'እንኳን ደህና መጡ', thank: 'አመሰግናለሁ', good: 'ጥሩ' },
    om: { hello: 'akkam / nagaa', welcome: 'baga nagaan dhuftan', thank: 'galatoomi', good: 'gaarii' },
    ti: { hello: 'ሰላም', welcome: 'ብደሓን መጻእኩም', thank: 'የቐንየለይ', good: 'ጽቡቕ' },
    sw: { hello: 'habari', welcome: 'karibu', thank: 'asante', good: 'nzuri' },
    fr: { hello: 'bonjour', welcome: 'bienvenue', thank: 'merci', good: 'bon' },
    es: { hello: 'hola', welcome: 'bienvenido', thank: 'gracias', good: 'bueno' },
    de: { hello: 'hallo', welcome: 'willkommen', thank: 'danke', good: 'gut' },
    ar: { hello: 'مرحبا', welcome: 'أهلا بك', thank: 'شكرا', good: 'جيد' },
  };

  if (wordSubs[targetCode]) {
    for (const [key, translated] of Object.entries(wordSubs[targetCode])) {
      if (normalized === key) {
        return translated;
      }
    }
  }

  return `[Demo ${targetLangName} Translation]: ${cleaned}`;
}

export function generateDemoTranscript(langCode: string, sourceLabel?: string): string {
  const samples: Record<string, string> = {
    am: 'ሰላም፣ ይህ በ Voice AI Studio የቀረበ የሙከራ ንግግር ወደ ጽሁፍ ትራንስክሪፕት ነው።',
    om: 'Akkam! Kun barreeffama sagalee gara barruutti jijjiirame kan Voice AI Studio keessatti qophaa’edha.',
    ti: 'ሰላም! እዚ ብ Voice AI Studio ዝተዳለወ ናይ ፈተነ ድምጺ ናብ ጽሑፍ ትራንስክሪፕት እዩ።',
    sw: 'Habari! Hii ni nakala ya majaribio ya sauti kwenda maandishi iliyochakatwa katika Voice AI Studio.',
    en: 'Hello, this is a demo speech-to-text transcription processed in Voice AI Studio.',
    es: 'Hola, esta es una transcripción de demostración generada en Voice AI Studio.',
    fr: 'Bonjour, ceci est une transcription de démonstration traitée dans Voice AI Studio.',
    de: 'Hallo, dies ist eine Demo-Transkription aus dem Voice AI Studio.',
    ja: 'こんにちは。これはVoice AI Studioのデモ音声文字起こし結果です。',
    ar: 'مرحباً، هذا نص تجريبي لتحويل الكلام إلى نص في استوديو الصوت بالذكاء الاصطناعي.',
  };
  const base = samples[langCode] || samples.en;
  return sourceLabel ? `${base} (Source: ${sourceLabel})` : base;
}
