/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Scissors,
  Play,
  Square,
  Download,
  Save,
  RotateCcw,
  Loader2,
  Clock,
  Volume2,
  Minus,
  Plus,
} from 'lucide-react';
import { DemoToast, HistoryCategory } from '../types';
import {
  audioBufferToWavBlob,
  createSynthesizedWavBlob,
  decodeAudioSource,
  extractWaveformPeaks,
} from '../utils/audioDemo';

export interface AudioTrimmerSource {
  id?: string;
  title: string;
  subtitle?: string;
  text?: string;
  language?: string;
  voiceName?: string;
  emotion?: string;
  durationSec?: number;
  speed?: number;
  pitch?: number;
  audioUrl?: string;
  avatar?: string;
  category?: HistoryCategory;
}

export interface TrimmedAudioResult {
  blob: Blob;
  audioUrl: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  title: string;
}

interface AudioTrimmerModalProps {
  source: AudioTrimmerSource | null;
  onClose: () => void;
  onSaveTrimmedClip?: (result: TrimmedAudioResult) => void;
  saveButtonLabel?: string;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const MIN_CLIP_LEN = 0.5;

function formatTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const AudioTrimmerModal: React.FC<AudioTrimmerModalProps> = ({
  source,
  onClose,
  onSaveTrimmedClip,
  saveButtonLabel = 'Save Cropped Clip',
  notify,
}) => {
  const [clipTitle, setClipTitle] = useState('');
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [totalDuration, setTotalDuration] = useState(8);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(8);
  const [peaks, setPeaks] = useState<number[]>(() =>
    Array.from({ length: 64 }, (_, i) => 0.25 + 0.65 * Math.abs(Math.sin(i * 0.35)))
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isCropping, setIsCropping] = useState(false);
  const [audioSourceKind, setAudioSourceKind] = useState<'uploaded' | 'neural' | 'synth'>('synth');

  const decodedBufferRef = useRef<AudioBuffer | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const draggingEdgeRef = useRef<'start' | 'end' | null>(null);

  const stopPlayback = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    if (!source) {
      stopPlayback();
      decodedBufferRef.current = null;
      return;
    }

    let cancelled = false;
    stopPlayback();
    setClipTitle(`${source.title} (Trimmed)`);
    setIsLoadingAudio(true);

    const loadAudio = async () => {
      try {
        let blobOrUrl: Blob | string | null = null;
        let kind: 'uploaded' | 'neural' | 'synth' = 'synth';

        if (source.audioUrl) {
          blobOrUrl = source.audioUrl;
          kind = 'uploaded';
        } else if (source.text && source.text.trim()) {
          try {
            const res = await fetch('/api/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: source.text.slice(0, 600),
                language: source.language || 'English',
                voiceName: 'Kore',
                style: source.emotion ? `${source.emotion} tone` : undefined,
              }),
            });
            if (res.ok) {
              const data = (await res.json()) as { audioBase64?: string };
              if (data.audioBase64) {
                const binary = atob(data.audioBase64);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) {
                  bytes[i] = binary.charCodeAt(i);
                }
                blobOrUrl = new Blob([bytes], { type: 'audio/wav' });
                kind = 'neural';
              }
            }
          } catch {
            // fallback to synthesized WAV below
          }
        }

        if (!blobOrUrl) {
          blobOrUrl = createSynthesizedWavBlob({
            durationSec: Math.max(2, Math.min(18, source.durationSec ?? 6)),
            speed: source.speed ?? 1,
            pitch: source.pitch ?? 0,
            seedText: source.text || source.title,
          });
          kind = 'synth';
        }

        let buffer: AudioBuffer;
        try {
          buffer = await decodeAudioSource(blobOrUrl);
        } catch {
          const fallbackBlob = createSynthesizedWavBlob({
            durationSec: Math.max(2, Math.min(18, source.durationSec ?? 6)),
            speed: source.speed ?? 1,
            pitch: source.pitch ?? 0,
            seedText: source.text || source.title,
          });
          buffer = await decodeAudioSource(fallbackBlob);
          kind = 'synth';
        }

        if (cancelled) return;

        decodedBufferRef.current = buffer;
        const dur = Number(Math.max(1, buffer.duration).toFixed(2));
        setAudioSourceKind(kind);
        setTotalDuration(dur);
        setStartSec(0);
        setEndSec(dur);
        setPlayheadSec(0);
        setPeaks(extractWaveformPeaks(buffer, 64));
      } catch {
        if (!cancelled) {
          notify('Could not decode audio buffer for trimming.', 'error');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAudio(false);
        }
      }
    };

    void loadAudio();

    return () => {
      cancelled = true;
      stopPlayback();
    };
  }, [source, stopPlayback, notify]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!draggingEdgeRef.current || !waveformRef.current) return;
      const rect = waveformRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const sec = Number((ratio * totalDuration).toFixed(1));
      if (draggingEdgeRef.current === 'start') {
        setStartSec(Math.max(0, Math.min(sec, Number((endSec - MIN_CLIP_LEN).toFixed(1)))));
      } else {
        setEndSec(Math.min(totalDuration, Math.max(sec, Number((startSec + MIN_CLIP_LEN).toFixed(1)))));
      }
    };

    const handlePointerUp = () => {
      draggingEdgeRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [totalDuration, startSec, endSec]);

  if (!source) return null;

  const updateStart = (val: number) => {
    const next = Math.max(0, Math.min(val, Number((endSec - MIN_CLIP_LEN).toFixed(1))));
    setStartSec(Number(next.toFixed(1)));
  };

  const updateEnd = (val: number) => {
    const next = Math.min(totalDuration, Math.max(val, Number((startSec + MIN_CLIP_LEN).toFixed(1))));
    setEndSec(Number(next.toFixed(1)));
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingEdgeRef.current || !waveformRef.current || totalDuration <= 0) return;
    const rect = waveformRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const clickedSec = Number((ratio * totalDuration).toFixed(1));
    const distToStart = Math.abs(clickedSec - startSec);
    const distToEnd = Math.abs(clickedSec - endSec);
    if (distToStart <= distToEnd) {
      updateStart(clickedSec);
    } else {
      updateEnd(clickedSec);
    }
  };

  const handleTogglePlaySegment = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    const buffer = decodedBufferRef.current;
    if (!buffer) {
      notify('Audio is still loading. Please wait a moment.', 'info');
      return;
    }

    stopPlayback();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      sourceNodeRef.current = node;

      const clipDur = Math.max(MIN_CLIP_LEN, endSec - startSec);
      const startedAt = performance.now();
      setIsPlaying(true);
      setPlayheadSec(startSec);

      node.onended = () => {
        stopPlayback();
        setPlayheadSec(startSec);
      };

      node.start(0, startSec, clipDur);

      const tick = () => {
        const elapsed = (performance.now() - startedAt) / 1000;
        const pos = Math.min(endSec, startSec + elapsed);
        setPlayheadSec(pos);
        if (elapsed < clipDur && sourceNodeRef.current) {
          rafRef.current = requestAnimationFrame(tick);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      stopPlayback();
      notify('Unable to play trimmed preview in this browser.', 'error');
    }
  };

  const buildCroppedWav = (): { blob: Blob; durationSec: number } | null => {
    const buffer = decodedBufferRef.current;
    if (!buffer) return null;
    const blob = audioBufferToWavBlob(buffer, startSec, endSec);
    const durationSec = Number(Math.max(MIN_CLIP_LEN, endSec - startSec).toFixed(2));
    return { blob, durationSec };
  };

  const handleDownloadCropped = () => {
    setIsCropping(true);
    try {
      const cropped = buildCroppedWav();
      if (!cropped) {
        notify('Audio buffer is not ready yet.', 'error');
        return;
      }
      const url = URL.createObjectURL(cropped.blob);
      const slug = (clipTitle || source.title || 'trimmed-audio')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-${startSec.toFixed(1)}s-${endSec.toFixed(1)}s.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(
        `Downloaded cropped WAV (${formatTimestamp(startSec)} → ${formatTimestamp(endSec)})!`,
        'success'
      );
    } finally {
      setIsCropping(false);
    }
  };

  const handleSaveCropped = () => {
    if (!onSaveTrimmedClip) return;
    setIsCropping(true);
    try {
      const cropped = buildCroppedWav();
      if (!cropped) {
        notify('Audio buffer is not ready yet.', 'error');
        return;
      }
      const audioUrl = URL.createObjectURL(cropped.blob);
      onSaveTrimmedClip({
        blob: cropped.blob,
        audioUrl,
        startSec: Number(startSec.toFixed(1)),
        endSec: Number(endSec.toFixed(1)),
        durationSec: cropped.durationSec,
        title: clipTitle.trim() || `${source.title} (Trimmed)`,
      });
      onClose();
    } finally {
      setIsCropping(false);
    }
  };

  const applyPreset = (type: 'full' | 'first-half' | 'second-half' | 'center' | 'trim-edges') => {
    stopPlayback();
    if (totalDuration <= MIN_CLIP_LEN) return;
    if (type === 'full') {
      setStartSec(0);
      setEndSec(Number(totalDuration.toFixed(1)));
    } else if (type === 'first-half') {
      setStartSec(0);
      setEndSec(Number(Math.max(MIN_CLIP_LEN, totalDuration / 2).toFixed(1)));
    } else if (type === 'second-half') {
      setStartSec(Number(Math.min(totalDuration - MIN_CLIP_LEN, totalDuration / 2).toFixed(1)));
      setEndSec(Number(totalDuration.toFixed(1)));
    } else if (type === 'center') {
      const s = Number((totalDuration * 0.25).toFixed(1));
      const e = Number((totalDuration * 0.75).toFixed(1));
      setStartSec(s);
      setEndSec(Math.max(Number((s + MIN_CLIP_LEN).toFixed(1)), e));
    } else {
      const pad = Math.min(totalDuration * 0.1, (totalDuration - MIN_CLIP_LEN) / 2);
      setStartSec(Number(pad.toFixed(1)));
      setEndSec(Number((totalDuration - pad).toFixed(1)));
    }
  };

  const startPct = totalDuration > 0 ? (startSec / totalDuration) * 100 : 0;
  const endPct = totalDuration > 0 ? (endSec / totalDuration) * 100 : 100;
  const playheadPct = totalDuration > 0 ? (playheadSec / totalDuration) * 100 : 0;
  const croppedDuration = Math.max(MIN_CLIP_LEN, endSec - startSec);

  return (
    <div className="fixed inset-0 z-50 bg-[#03071d]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-3xl w-full p-6 md:p-7 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
        <button
          type="button"
          onClick={() => {
            stopPlayback();
            onClose();
          }}
          className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center z-10"
          aria-label="Close trimmer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 mb-5 pr-10">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-lg shrink-0">
            <Scissors className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2 flex-wrap">
              <h3 className="text-xl font-extrabold text-white">Audio Trimmer &amp; Cropper</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/35">
                {audioSourceKind === 'uploaded'
                  ? 'Uploaded Audio'
                  : audioSourceKind === 'neural'
                  ? 'Neural TTS Audio'
                  : 'Studio WAV'}
              </span>
            </div>
            <p className="text-xs text-blue-200/80 truncate">
              Select start and end timestamps to crop "{source.title}" into a clean WAV segment.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {/* Clip Output Name */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-blue-200/85 mb-1">
                Cropped Clip Name
              </label>
              <input
                type="text"
                value={clipTitle}
                onChange={(e) => setClipTitle(e.target.value)}
                className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="studio-well rounded-xl px-3.5 py-2 flex items-center justify-between text-xs">
              <span className="text-blue-200/75 flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-300" />
                <span>Crop Length</span>
              </span>
              <span className="font-mono font-bold text-emerald-300">
                {croppedDuration.toFixed(1)}s / {totalDuration.toFixed(1)}s
              </span>
            </div>
          </div>

          {/* Interactive Waveform Region Selector */}
          <div className="studio-well rounded-2xl p-4 space-y-3 border border-blue-400/30">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center space-x-1.5">
                <Volume2 className="w-4 h-4 text-cyan-300" />
                <span>Waveform Crop Window</span>
              </span>
              <span className="font-mono text-cyan-300">
                {formatTimestamp(startSec)} — {formatTimestamp(endSec)}
              </span>
            </div>

            {isLoadingAudio ? (
              <div className="h-28 flex flex-col items-center justify-center space-y-2 text-xs text-blue-200/80">
                <Loader2 className="w-6 h-6 animate-spin text-cyan-300" />
                <span>Decoding audio waveform...</span>
              </div>
            ) : (
              <div
                ref={waveformRef}
                onClick={handleWaveformClick}
                className="relative h-28 bg-[#050b29] rounded-xl border border-blue-500/25 px-2 flex items-center justify-between gap-0.5 cursor-crosshair select-none overflow-hidden"
                title="Click or drag handles to adjust start & end timestamps"
              >
                {/* Left trimmed-out overlay */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#020514]/75 pointer-events-none z-10"
                  style={{ width: `${startPct}%` }}
                />

                {/* Right trimmed-out overlay */}
                <div
                  className="absolute inset-y-0 right-0 bg-[#020514]/75 pointer-events-none z-10"
                  style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                />

                {/* Selected Crop Region Highlight */}
                <div
                  className="absolute inset-y-0 border-y-2 border-cyan-400/70 bg-cyan-400/10 pointer-events-none z-10"
                  style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
                />

                {/* Start Draggable Handle */}
                <div
                  role="slider"
                  aria-label="Crop start handle"
                  aria-valuemin={0}
                  aria-valuemax={totalDuration}
                  aria-valuenow={startSec}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    draggingEdgeRef.current = 'start';
                  }}
                  className="absolute inset-y-0 w-3 -ml-1.5 bg-cyan-400 hover:bg-cyan-300 cursor-ew-resize z-20 flex items-center justify-center shadow-[0_0_12px_rgba(34,211,238,0.8)]"
                  style={{ left: `${startPct}%` }}
                >
                  <div className="w-0.5 h-6 bg-[#041033] rounded-full" />
                </div>

                {/* End Draggable Handle */}
                <div
                  role="slider"
                  aria-label="Crop end handle"
                  aria-valuemin={0}
                  aria-valuemax={totalDuration}
                  aria-valuenow={endSec}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    draggingEdgeRef.current = 'end';
                  }}
                  className="absolute inset-y-0 w-3 -ml-1.5 bg-purple-400 hover:bg-purple-300 cursor-ew-resize z-20 flex items-center justify-center shadow-[0_0_12px_rgba(192,132,252,0.8)]"
                  style={{ left: `${endPct}%` }}
                >
                  <div className="w-0.5 h-6 bg-[#170936] rounded-full" />
                </div>

                {/* Live Playhead */}
                {isPlaying && (
                  <div
                    className="absolute inset-y-0 w-0.5 bg-amber-300 shadow-[0_0_10px_#fde047] z-30 pointer-events-none"
                    style={{ left: `${playheadPct}%` }}
                  />
                )}

                {/* Waveform Bars */}
                {peaks.map((amp, i) => {
                  const pct = ((i + 0.5) / peaks.length) * 100;
                  const inside = pct >= startPct && pct <= endPct;
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-colors ${
                        inside
                          ? 'bg-gradient-to-t from-cyan-400 via-blue-400 to-fuchsia-400'
                          : 'bg-slate-600/45'
                      }`}
                      style={{ height: `${Math.round(amp * 84)}%` }}
                    />
                  );
                })}
              </div>
            )}

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'full', label: 'Full Clip' },
                  { id: 'first-half', label: 'First Half' },
                  { id: 'second-half', label: 'Second Half' },
                  { id: 'center', label: 'Center 50%' },
                  { id: 'trim-edges', label: 'Trim 10% Edges' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isLoadingAudio}
                    onClick={() =>
                      applyPreset(
                        preset.id as 'full' | 'first-half' | 'second-half' | 'center' | 'trim-edges'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-[11px] font-semibold text-blue-100 border border-blue-400/30 transition-all disabled:opacity-40"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => applyPreset('full')}
                className="text-[11px] text-cyan-300 hover:text-cyan-200 font-semibold flex items-center space-x-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Start & End Timestamp Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Start Timestamp */}
            <div className="studio-well rounded-2xl p-4 space-y-2.5 border border-cyan-400/25">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-cyan-200">Start Timestamp</span>
                <span className="font-mono text-white">{formatTimestamp(startSec)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, Number((endSec - MIN_CLIP_LEN).toFixed(1)))}
                step={0.1}
                value={startSec}
                disabled={isLoadingAudio}
                onChange={(e) => updateStart(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => updateStart(startSec - 0.5)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
                >
                  <Minus className="w-3 h-3" />
                  <span>0.5s</span>
                </button>
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, Number((endSec - MIN_CLIP_LEN).toFixed(1)))}
                  step={0.1}
                  value={startSec}
                  onChange={(e) => updateStart(parseFloat(e.target.value) || 0)}
                  className="w-24 bg-[#060d2b] border border-blue-400/35 rounded-lg px-2.5 py-1 text-center font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => updateStart(startSec + 0.5)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>0.5s</span>
                </button>
              </div>
            </div>

            {/* End Timestamp */}
            <div className="studio-well rounded-2xl p-4 space-y-2.5 border border-purple-400/25">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-purple-200">End Timestamp</span>
                <span className="font-mono text-white">{formatTimestamp(endSec)}</span>
              </div>
              <input
                type="range"
                min={Math.min(totalDuration, Number((startSec + MIN_CLIP_LEN).toFixed(1)))}
                max={totalDuration}
                step={0.1}
                value={endSec}
                disabled={isLoadingAudio}
                onChange={(e) => updateEnd(parseFloat(e.target.value))}
                className="w-full accent-purple-400 cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => updateEnd(endSec - 0.5)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
                >
                  <Minus className="w-3 h-3" />
                  <span>0.5s</span>
                </button>
                <input
                  type="number"
                  min={Math.min(totalDuration, Number((startSec + MIN_CLIP_LEN).toFixed(1)))}
                  max={totalDuration}
                  step={0.1}
                  value={endSec}
                  onChange={(e) => updateEnd(parseFloat(e.target.value) || totalDuration)}
                  className="w-24 bg-[#060d2b] border border-blue-400/35 rounded-lg px-2.5 py-1 text-center font-mono text-xs text-white focus:outline-none focus:border-purple-400"
                />
                <button
                  type="button"
                  onClick={() => updateEnd(endSec + 0.5)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>0.5s</span>
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <button
              type="button"
              disabled={isLoadingAudio}
              onClick={handleTogglePlaySegment}
              className="py-3.5 px-4 rounded-2xl studio-well hover:border-cyan-400/60 text-white font-bold text-xs flex items-center justify-center space-x-2 disabled:opacity-50 transition-all"
            >
              {isPlaying ? (
                <>
                  <Square className="w-4 h-4 fill-white" />
                  <span>Stop Preview</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Play Selection ({croppedDuration.toFixed(1)}s)</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isLoadingAudio || isCropping}
              onClick={handleDownloadCropped}
              className="py-3.5 px-4 rounded-2xl bg-[#112259] hover:bg-[#172d73] text-cyan-200 font-bold text-xs border border-cyan-400/40 flex items-center justify-center space-x-2 disabled:opacity-50 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download Cropped WAV</span>
            </button>

            {onSaveTrimmedClip && (
              <button
                type="button"
                disabled={isLoadingAudio || isCropping}
                onClick={handleSaveCropped}
                className="py-3.5 px-4 rounded-2xl studio-cta text-white font-bold text-xs flex items-center justify-center space-x-2 disabled:opacity-50 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{saveButtonLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
