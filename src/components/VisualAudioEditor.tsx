/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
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
  X,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import { AudioExportFormat, DemoToast, GenerationHistoryItem } from '../types';
import {
  audioBufferToWavBlob,
  createSynthesizedWavBlob,
  decodeAudioSource,
  exportAudioBufferAsFormat,
  extractWaveformPeaks,
  triggerBlobDownload,
} from '../utils/audioDemo';

export interface VisualTrimResult {
  item: GenerationHistoryItem;
  blob: Blob;
  audioUrl: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  title: string;
}

interface VisualAudioEditorProps {
  item: GenerationHistoryItem;
  preferredFormat?: AudioExportFormat;
  onClose: () => void;
  onSaveAsNewClip?: (result: VisualTrimResult) => void;
  onOverwriteClip?: (result: VisualTrimResult) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const MIN_CLIP_LEN = 0.5;

function formatTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const VisualAudioEditor: React.FC<VisualAudioEditorProps> = ({
  item,
  preferredFormat = 'wav',
  onClose,
  onSaveAsNewClip,
  onOverwriteClip,
  notify,
}) => {
  const baseTitle = item.title || `${item.voiceName} (${item.language})`;
  const [clipTitle, setClipTitle] = useState(`${baseTitle} (Trimmed)`);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [totalDuration, setTotalDuration] = useState(item.durationSec || 6);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(item.durationSec || 6);
  const [peaks, setPeaks] = useState<number[]>(() =>
    Array.from({ length: 72 }, (_, i) => 0.24 + 0.68 * Math.abs(Math.sin(i * 0.32)))
  );
  const [exportFormat, setExportFormat] = useState<AudioExportFormat>(() => preferredFormat);
  useEffect(() => {
    setExportFormat(preferredFormat);
  }, [preferredFormat]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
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
    let cancelled = false;
    stopPlayback();
    setClipTitle(`${item.title || `${item.voiceName} (${item.language})`} (Trimmed)`);
    setIsLoadingAudio(true);

    const loadAudio = async () => {
      try {
        let blobOrUrl: Blob | string | null = null;
        let kind: 'uploaded' | 'neural' | 'synth' = 'synth';

        if (item.audioUrl) {
          blobOrUrl = item.audioUrl;
          kind = 'uploaded';
        } else if (item.text && item.text.trim()) {
          try {
            const res = await fetch('/api/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: item.text.slice(0, 500),
                language: item.language || 'English',
                voiceName: 'Kore',
                style: item.emotion ? `${item.emotion} tone` : undefined,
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
            // fallback below
          }
        }

        if (!blobOrUrl) {
          blobOrUrl = createSynthesizedWavBlob({
            durationSec: Math.max(2, Math.min(18, item.durationSec ?? 6)),
            speed: item.speed ?? 1,
            pitch: item.pitch ?? 0,
            seedText: item.text || item.title || item.voiceName,
          });
          kind = 'synth';
        }

        let buffer: AudioBuffer;
        try {
          buffer = await decodeAudioSource(blobOrUrl);
        } catch {
          const fallback = createSynthesizedWavBlob({
            durationSec: Math.max(2, Math.min(18, item.durationSec ?? 6)),
            speed: item.speed ?? 1,
            pitch: item.pitch ?? 0,
            seedText: item.text || item.title || item.voiceName,
          });
          buffer = await decodeAudioSource(fallback);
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
        setPeaks(extractWaveformPeaks(buffer, 72));
      } catch {
        if (!cancelled) {
          notify('Could not decode audio clip for visual editing.', 'error');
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
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (Math.abs(clickedSec - startSec) <= Math.abs(clickedSec - endSec)) {
      updateStart(clickedSec);
    } else {
      updateEnd(clickedSec);
    }
  };

  const handleTogglePlaySelection = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    const buffer = decodedBufferRef.current;
    if (!buffer) {
      notify('Audio waveform is still loading.', 'info');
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
      notify('Unable to preview selection in this browser.', 'error');
    }
  };

  const buildTrimmedResult = (): VisualTrimResult | null => {
    const buffer = decodedBufferRef.current;
    if (!buffer) return null;
    const blob = audioBufferToWavBlob(buffer, startSec, endSec);
    const audioUrl = URL.createObjectURL(blob);
    const durationSec = Number(Math.max(MIN_CLIP_LEN, endSec - startSec).toFixed(2));
    return {
      item,
      blob,
      audioUrl,
      startSec: Number(startSec.toFixed(1)),
      endSec: Number(endSec.toFixed(1)),
      durationSec,
      title: clipTitle.trim() || `${baseTitle} (Trimmed)`,
    };
  };

  const handleDownloadTrimmed = async () => {
    const buffer = decodedBufferRef.current;
    if (!buffer) {
      notify('Audio is still loading.', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const result = await exportAudioBufferAsFormat(buffer, exportFormat, startSec, endSec);
      const slug = (clipTitle || baseTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerBlobDownload(
        result.blob,
        `${slug}-${startSec.toFixed(1)}s-${endSec.toFixed(1)}s.${result.ext}`
      );
      if (result.usedFallback) {
        notify(
          `Native AAC encoding is unavailable in this browser—exported trimmed audio as .${result.ext.toUpperCase()}.`,
          'info'
        );
      } else {
        notify(
          `Exported trimmed ${result.ext.toUpperCase()} (${formatTimestamp(startSec)} → ${formatTimestamp(endSec)})!`,
          'success'
        );
      }
    } catch {
      notify('Failed to export trimmed audio.', 'error');
    } finally {
      setIsExporting(false);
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
    <div className="studio-card rounded-3xl p-5 md:p-6 border border-cyan-400/55 shadow-[0_12px_36px_rgba(34,211,238,0.2)] space-y-5">
      {/* Editor Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-400/20">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-lg shrink-0">
            <SlidersHorizontal className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <h3 className="text-base font-extrabold text-white">Visual Audio Editor</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/35">
                {audioSourceKind === 'uploaded'
                  ? 'Recorded / Saved Clip'
                  : audioSourceKind === 'neural'
                  ? 'Neural TTS'
                  : 'Studio WAV'}
              </span>
              <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-0.5 rounded-full">
                Selection: {croppedDuration.toFixed(1)}s / {totalDuration.toFixed(1)}s
              </span>
            </div>
            <p className="text-xs text-blue-200/80 truncate mt-0.5">
              Drag the cyan &amp; purple waveform handles or adjust timestamps to trim &ldquo;{baseTitle}&rdquo;.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            stopPlayback();
            onClose();
          }}
          className="self-end sm:self-center px-3 py-1.5 rounded-xl bg-[#0e1e56] hover:bg-[#172f80] border border-blue-400/35 text-xs font-semibold text-blue-200 hover:text-white flex items-center space-x-1.5 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Close Editor</span>
        </button>
      </div>

      {/* Clip Title & Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-5">
          <label className="block text-[11px] font-semibold text-blue-200/80 mb-1">
            Edited Clip Name
          </label>
          <input
            type="text"
            value={clipTitle}
            onChange={(e) => setClipTitle(e.target.value)}
            className="w-full studio-well rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
          />
        </div>
        <div className="lg:col-span-7 flex flex-wrap items-center justify-between gap-2">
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
                className="px-2.5 py-1.5 rounded-xl bg-[#0c1d54] hover:bg-[#152d7a] text-[11px] font-semibold text-blue-100 border border-blue-400/30 transition-all disabled:opacity-40"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => applyPreset('full')}
            className="text-xs text-cyan-300 hover:text-cyan-200 font-semibold flex items-center space-x-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Interactive Waveform Timeline */}
      <div className="studio-well rounded-2xl p-4 space-y-2.5 border border-blue-400/30">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-white flex items-center space-x-1.5">
            <Volume2 className="w-4 h-4 text-cyan-300" />
            <span>Waveform Trim Timeline</span>
          </span>
          <span className="font-mono text-cyan-300">
            {formatTimestamp(startSec)} → {formatTimestamp(endSec)}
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
            title="Click or drag handles to trim start and end"
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#020514]/80 pointer-events-none z-10"
              style={{ width: `${startPct}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-[#020514]/80 pointer-events-none z-10"
              style={{ width: `${Math.max(0, 100 - endPct)}%` }}
            />
            <div
              className="absolute inset-y-0 border-y-2 border-cyan-400/75 bg-cyan-400/10 pointer-events-none z-10"
              style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
            />

            {/* Draggable Start Handle */}
            <div
              role="slider"
              aria-label="Trim start handle"
              aria-valuemin={0}
              aria-valuemax={totalDuration}
              aria-valuenow={startSec}
              onPointerDown={(e) => {
                e.stopPropagation();
                draggingEdgeRef.current = 'start';
              }}
              className="absolute inset-y-0 w-3.5 -ml-1.5 bg-cyan-400 hover:bg-cyan-300 cursor-ew-resize z-20 flex items-center justify-center shadow-[0_0_12px_rgba(34,211,238,0.85)]"
              style={{ left: `${startPct}%` }}
            >
              <div className="w-0.5 h-7 bg-[#041033] rounded-full" />
            </div>

            {/* Draggable End Handle */}
            <div
              role="slider"
              aria-label="Trim end handle"
              aria-valuemin={0}
              aria-valuemax={totalDuration}
              aria-valuenow={endSec}
              onPointerDown={(e) => {
                e.stopPropagation();
                draggingEdgeRef.current = 'end';
              }}
              className="absolute inset-y-0 w-3.5 -ml-1.5 bg-purple-400 hover:bg-purple-300 cursor-ew-resize z-20 flex items-center justify-center shadow-[0_0_12px_rgba(192,132,252,0.85)]"
              style={{ left: `${endPct}%` }}
            >
              <div className="w-0.5 h-7 bg-[#170936] rounded-full" />
            </div>

            {isPlaying && (
              <div
                className="absolute inset-y-0 w-0.5 bg-amber-300 shadow-[0_0_10px_#fde047] z-30 pointer-events-none"
                style={{ left: `${playheadPct}%` }}
              />
            )}

            {peaks.map((amp, i) => {
              const pct = ((i + 0.5) / peaks.length) * 100;
              const inside = pct >= startPct && pct <= endPct;
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-full transition-colors ${
                    inside
                      ? 'bg-gradient-to-t from-cyan-400 via-blue-400 to-fuchsia-400'
                      : 'bg-slate-600/40'
                  }`}
                  style={{ height: `${Math.round(amp * 84)}%` }}
                />
              );
            })}
          </div>
        )}

        <div className="flex justify-between text-[10px] font-mono text-blue-200/60 px-0.5">
          <span>0:00.0</span>
          <span>{formatTimestamp(totalDuration * 0.25)}</span>
          <span>{formatTimestamp(totalDuration * 0.5)}</span>
          <span>{formatTimestamp(totalDuration * 0.75)}</span>
          <span>{formatTimestamp(totalDuration)}</span>
        </div>
      </div>

      {/* Start & End Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="studio-well rounded-2xl p-3.5 space-y-2 border border-cyan-400/25">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-cyan-200 flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Start Trim</span>
            </span>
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
              className="px-2.5 py-1 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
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
              className="w-20 bg-[#060d2b] border border-blue-400/35 rounded-lg px-2 py-1 text-center font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => updateStart(startSec + 0.5)}
              className="px-2.5 py-1 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
            >
              <Plus className="w-3 h-3" />
              <span>0.5s</span>
            </button>
          </div>
        </div>

        <div className="studio-well rounded-2xl p-3.5 space-y-2 border border-purple-400/25">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-purple-200 flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>End Trim</span>
            </span>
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
              className="px-2.5 py-1 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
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
              className="w-20 bg-[#060d2b] border border-blue-400/35 rounded-lg px-2 py-1 text-center font-mono text-xs text-white focus:outline-none focus:border-purple-400"
            />
            <button
              type="button"
              onClick={() => updateEnd(endSec + 0.5)}
              className="px-2.5 py-1 rounded-lg bg-[#10205a] hover:bg-[#172e7d] text-blue-100 text-[11px] font-semibold border border-blue-400/30 flex items-center space-x-1"
            >
              <Plus className="w-3 h-3" />
              <span>0.5s</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editor Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isLoadingAudio}
            onClick={handleTogglePlaySelection}
            className="px-4 py-2.5 rounded-xl studio-well hover:border-cyan-400/60 text-white font-bold text-xs flex items-center space-x-2 disabled:opacity-50"
          >
            {isPlaying ? (
              <>
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Preview ({croppedDuration.toFixed(1)}s)</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-1 bg-[#071133] border border-blue-400/30 rounded-xl p-1">
            {(['wav', 'mp3', 'flac', 'ogg', 'aac'] as AudioExportFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setExportFormat(fmt)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold uppercase transition-all ${
                  exportFormat === fmt
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isLoadingAudio || isExporting}
            onClick={() => void handleDownloadTrimmed()}
            className="px-4 py-2.5 rounded-xl bg-[#112259] hover:bg-[#172d73] text-cyan-200 font-bold text-xs border border-cyan-400/40 flex items-center space-x-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Exporting...' : `Export ${exportFormat.toUpperCase()}`}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOverwriteClip && (
            <button
              type="button"
              disabled={isLoadingAudio}
              onClick={() => {
                const res = buildTrimmedResult();
                if (!res) return;
                onOverwriteClip(res);
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/45 border border-purple-400/45 text-purple-100 font-bold text-xs flex items-center space-x-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Replace Original</span>
            </button>
          )}
          {onSaveAsNewClip && (
            <button
              type="button"
              disabled={isLoadingAudio}
              onClick={() => {
                const res = buildTrimmedResult();
                if (!res) return;
                onSaveAsNewClip(res);
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl studio-cta text-white font-bold text-xs flex items-center space-x-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save as New Clip</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
