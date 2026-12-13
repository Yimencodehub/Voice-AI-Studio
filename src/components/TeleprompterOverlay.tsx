/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Minimize2,
  Maximize2,
  Upload,
  Play,
  Pause,
  RotateCcw,
  Highlighter,
  Edit3,
  Check,
  Mic,
  Square,
  GripHorizontal,
  FlipHorizontal2,
  Sparkles,
} from 'lucide-react';
import { DemoToast } from '../types';

type HighlightColor = 'amber' | 'cyan' | 'rose';

interface TeleprompterOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  isRecording: boolean;
  recordingSec: number;
  onToggleRecording: () => void;
  externalScript?: { text: string; version: number } | null;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const DEFAULT_SCRIPT = `Welcome to Voice AI Studio — take a deep breath and smile before you speak.
[Cue: Warm & Confident] Every story deserves a clear, natural voice that connects with your audience.
Pause slightly here for dramatic impact... then bring the energy up!
With real-time Noise Reduction active, every syllable cuts through cleanly with zero background hum.
Now wrap up smoothly and hold your final tone for one full second.`;

const HIGHLIGHT_CLASSES: Record<HighlightColor, string> = {
  amber: 'bg-amber-400/25 border-amber-400/70 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.2)]',
  cyan: 'bg-cyan-400/25 border-cyan-400/70 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.2)]',
  rose: 'bg-rose-400/25 border-rose-400/70 text-rose-100 shadow-[0_0_16px_rgba(251,113,133,0.2)]',
};

function cleanImportedScript(raw: string, filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.srt') || lower.endsWith('.vtt')) {
    return raw
      .replace(/^WEBVTT.*$/gim, '')
      .split(/\r?\n/)
      .filter((line) => {
        const trimmed = line.trim();
        if (!trimmed) return false;
        if (/^\d+$/.test(trimmed)) return false;
        if (/^\d{1,2}:\d{2}(:\d{2})?[.,]\d{3}\s*-->/.test(trimmed)) return false;
        return true;
      })
      .join('\n');
  }
  return raw;
}

export const TeleprompterOverlay: React.FC<TeleprompterOverlayProps> = ({
  isOpen,
  onClose,
  isRecording,
  recordingSec,
  onToggleRecording,
  externalScript,
  notify,
}) => {
  const [scriptText, setScriptText] = useState(DEFAULT_SCRIPT);
  const [isEditing, setIsEditing] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(1.2); // 0.4 .. 4.0
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg' | 'xl'>('lg');
  const [mirrorText, setMirrorText] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const [highlightMode, setHighlightMode] = useState(true);
  const [activeHighlightColor, setActiveHighlightColor] = useState<HighlightColor>('amber');
  const [highlightedLines, setHighlightedLines] = useState<Record<number, HighlightColor>>({
    1: 'amber',
    3: 'cyan',
  });
  const [activeLineIdx, setActiveLineIdx] = useState(0);

  // Floating drag position
  const [position, setPosition] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 520) : 400,
    y: 88,
  }));

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const lines = scriptText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  useEffect(() => {
    if (externalScript && externalScript.text.trim()) {
      setScriptText(externalScript.text);
      setIsEditing(false);
      setIsMinimized(false);
      setActiveLineIdx(0);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    }
  }, [externalScript?.version]);

  // Auto-scroll animation loop
  useEffect(() => {
    if (!isOpen || !isScrolling || isEditing || isMinimized) return;

    let rafId = 0;
    let lastTs = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const el = scrollContainerRef.current;
      if (el) {
        carry += dt * scrollSpeed * 32;
        if (carry >= 1) {
          const step = Math.floor(carry);
          carry -= step;
          el.scrollTop += step;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
            setIsScrolling(false);
            return;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, isScrolling, scrollSpeed, isEditing, isMinimized]);

  // Drag listeners for floating window
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (!dragStateRef.current.dragging) return;
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;
      const maxX = Math.max(16, window.innerWidth - 360);
      const maxY = Math.max(16, window.innerHeight - 120);
      setPosition({
        x: Math.max(12, Math.min(maxX, dragStateRef.current.originX + dx)),
        y: Math.max(12, Math.min(maxY, dragStateRef.current.originY + dy)),
      });
    };

    const handleUp = () => {
      dragStateRef.current.dragging = false;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, []);

  const handleTrackActiveLine = () => {
    const el = scrollContainerRef.current;
    if (!el || lines.length === 0) return;
    const centerY = el.scrollTop + el.clientHeight * 0.42;
    const children = el.querySelectorAll<HTMLElement>('[data-tele-line]');
    let bestIdx = 0;
    let bestDist = Infinity;
    children.forEach((child, idx) => {
      const mid = child.offsetTop + child.offsetHeight / 2;
      const dist = Math.abs(mid - centerY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    setActiveLineIdx(bestIdx);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const cleaned = cleanImportedScript(raw, file.name).trim();
      if (!cleaned) {
        notify('Imported script file is empty.', 'error');
        return;
      }
      setScriptText(cleaned);
      setHighlightedLines({});
      setActiveLineIdx(0);
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
      notify(`Imported script "${file.name}" into Teleprompter!`, 'success');
    } catch {
      notify('Could not read the selected script file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleLineClick = (idx: number) => {
    setActiveLineIdx(idx);
    if (highlightMode) {
      setHighlightedLines((prev) => {
        const next = { ...prev };
        if (next[idx] === activeHighlightColor) {
          delete next[idx];
        } else {
          next[idx] = activeHighlightColor;
        }
        return next;
      });
    } else {
      const el = scrollContainerRef.current;
      const target = el?.querySelector<HTMLElement>(`[data-tele-line="${idx}"]`);
      if (el && target) {
        el.scrollTo({
          top: Math.max(0, target.offsetTop - el.clientHeight * 0.35),
          behavior: 'smooth',
        });
      }
    }
  };

  const resetScrollTop = () => {
    setIsScrolling(false);
    setActiveLineIdx(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!isOpen) return null;

  const fontClass =
    fontSize === 'sm'
      ? 'text-sm leading-relaxed'
      : fontSize === 'md'
      ? 'text-base leading-relaxed'
      : fontSize === 'lg'
      ? 'text-lg leading-relaxed'
      : 'text-2xl leading-snug';

  const formatRecClock = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed z-40 w-[min(94vw,490px)] rounded-3xl bg-[#07113a]/95 backdrop-blur-xl border border-cyan-400/50 shadow-[0_20px_60px_rgba(2,6,23,0.85)] overflow-hidden flex flex-col"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
    >
      {/* Draggable Title Bar */}
      <div
        onPointerDown={(e) => {
          dragStateRef.current = {
            dragging: true,
            startX: e.clientX,
            startY: e.clientY,
            originX: position.x,
            originY: position.y,
          };
        }}
        className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0d2063] via-[#1d1968] to-[#3c1670] border-b border-cyan-400/30 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center space-x-2.5 min-w-0">
          <GripHorizontal className="w-4 h-4 text-cyan-300 shrink-0" />
          <span className="text-xs font-extrabold text-white tracking-wide truncate">
            Floating Teleprompter
          </span>
          {isRecording && (
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-[10px] font-bold text-rose-200 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              <span>REC {formatRecClock(recordingSec)}</span>
            </span>
          )}
        </div>

        <div className="flex items-center space-x-1.5 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setIsMinimized((v) => !v)}
            className="w-7 h-7 rounded-lg bg-[#0d1a4f] hover:bg-[#162b7c] text-blue-200 hover:text-white flex items-center justify-center border border-blue-400/30"
            title={isMinimized ? 'Expand teleprompter' : 'Minimize teleprompter'}
          >
            {isMinimized ? (
              <Maximize2 className="w-3.5 h-3.5" />
            ) : (
              <Minimize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-[#0d1a4f] hover:bg-rose-600/40 text-blue-200 hover:text-white flex items-center justify-center border border-blue-400/30"
            title="Close teleprompter"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Top Toolbar: Import, Edit, Highlight Mode, Font Size & Mirror */}
          <div className="px-4 py-2.5 bg-[#091544] border-b border-blue-400/20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.srt,.vtt"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/35 text-cyan-200 text-[11px] font-bold flex items-center space-x-1"
                title="Import .txt, .md, .srt, or .vtt script"
              >
                <Upload className="w-3 h-3" />
                <span>Import</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsEditing((v) => !v);
                  setIsScrolling(false);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center space-x-1 transition-all ${
                  isEditing
                    ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                    : 'studio-well text-blue-200 hover:text-white'
                }`}
              >
                {isEditing ? <Check className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
                <span>{isEditing ? 'Done' : 'Edit'}</span>
              </button>

              <button
                type="button"
                onClick={() => setHighlightMode((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center space-x-1 transition-all ${
                  highlightMode
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                    : 'studio-well text-blue-200 hover:text-white'
                }`}
                title="Click any script line to highlight cues while recording"
              >
                <Highlighter className="w-3 h-3" />
                <span>Highlight</span>
              </button>
            </div>

            <div className="flex items-center space-x-1.5">
              {highlightMode && (
                <div className="flex items-center space-x-1 pr-1.5 border-r border-blue-400/25">
                  {(['amber', 'cyan', 'rose'] as HighlightColor[]).map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setActiveHighlightColor(color)}
                      className={`w-4 h-4 rounded-full border transition-transform ${
                        color === 'amber'
                          ? 'bg-amber-400'
                          : color === 'cyan'
                          ? 'bg-cyan-400'
                          : 'bg-rose-400'
                      } ${
                        activeHighlightColor === color
                          ? 'scale-125 border-white'
                          : 'opacity-60 border-transparent'
                      }`}
                      title={`Highlight color: ${color}`}
                    />
                  ))}
                </div>
              )}

              <select
                value={fontSize}
                onChange={(e) => setFontSize(e.target.value as 'sm' | 'md' | 'lg' | 'xl')}
                className="studio-well rounded-lg px-2 py-1 text-[11px] text-white font-semibold focus:outline-none"
                aria-label="Teleprompter font size"
              >
                <option value="sm" className="bg-[#0a1642]">
                  Small
                </option>
                <option value="md" className="bg-[#0a1642]">
                  Medium
                </option>
                <option value="lg" className="bg-[#0a1642]">
                  Large
                </option>
                <option value="xl" className="bg-[#0a1642]">
                  XL
                </option>
              </select>

              <button
                type="button"
                onClick={() => setMirrorText((v) => !v)}
                className={`p-1.5 rounded-lg border transition-all ${
                  mirrorText
                    ? 'bg-purple-500/30 border-purple-400 text-white'
                    : 'studio-well text-blue-200 hover:text-white'
                }`}
                title="Mirror text horizontally"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Script Body */}
          {isEditing ? (
            <div className="p-4 bg-[#040a24]">
              <textarea
                rows={8}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                placeholder="Paste or type your voiceover script here..."
                className="w-full studio-well rounded-2xl p-3.5 text-sm text-white leading-relaxed focus:outline-none focus:border-cyan-400 resize-none custom-scrollbar"
              />
              <div className="flex items-center justify-between mt-2 text-[11px] text-blue-200/75">
                <span>Each line becomes a clickable cue you can highlight.</span>
                <button
                  type="button"
                  onClick={() => setScriptText(DEFAULT_SCRIPT)}
                  className="text-cyan-300 hover:text-cyan-200 font-semibold flex items-center space-x-1"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Load Sample</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative bg-[#040a24]">
              {/* Center reading focus guide */}
              <div className="pointer-events-none absolute inset-x-3 top-[38%] h-12 rounded-xl border border-cyan-400/25 bg-cyan-400/5 z-0" />

              <div
                ref={scrollContainerRef}
                onScroll={handleTrackActiveLine}
                className={`relative z-10 h-64 overflow-y-auto px-5 py-10 space-y-3 custom-scrollbar ${
                  mirrorText ? '-scale-x-100' : ''
                }`}
              >
                {lines.length === 0 ? (
                  <p className="text-center text-xs text-blue-200/60 py-16">
                    No script loaded. Click Edit or Import to add your lines.
                  </p>
                ) : (
                  lines.map((line, idx) => {
                    const hl = highlightedLines[idx];
                    const isCurrent = idx === activeLineIdx;
                    return (
                      <button
                        key={`${idx}-${line.slice(0, 12)}`}
                        type="button"
                        data-tele-line={idx}
                        onClick={() => handleLineClick(idx)}
                        className={`w-full text-left px-3.5 py-2 rounded-2xl border transition-all font-semibold ${fontClass} ${
                          hl
                            ? HIGHLIGHT_CLASSES[hl]
                            : isCurrent
                            ? 'bg-blue-500/15 border-cyan-400/45 text-white'
                            : 'border-transparent text-slate-300/80 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {line}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Bottom Controls: Scroll Speed + Auto Scroll + Synced Record */}
          <div className="px-4 py-3 bg-[#091544] border-t border-blue-400/25 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center space-x-2 flex-1">
                <span className="text-[11px] font-semibold text-blue-200/85 shrink-0">
                  Scroll Speed
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={4.0}
                  step={0.1}
                  value={scrollSpeed}
                  onChange={(e) => setScrollSpeed(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <span className="text-[11px] font-mono text-cyan-300 w-9 text-right">
                  {scrollSpeed.toFixed(1)}x
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={isEditing}
                  onClick={() => setIsScrolling((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all disabled:opacity-45 ${
                    isScrolling
                      ? 'bg-amber-500/25 border border-amber-400/50 text-amber-100'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-blue-500/30'
                  }`}
                >
                  {isScrolling ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>Pause Scroll</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Auto-Scroll</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={resetScrollTop}
                  className="p-2 rounded-xl studio-well text-blue-200 hover:text-white"
                  title="Reset scroll to top"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!isRecording && !isScrolling && !isEditing) {
                    setIsScrolling(true);
                  }
                  onToggleRecording();
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
                  isRecording
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/40'
                    : 'bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110 text-white shadow-lg shadow-purple-600/30'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-white" />
                    <span>Stop Recording</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>Record Voiceover</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
