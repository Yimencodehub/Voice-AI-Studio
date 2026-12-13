/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Activity, AudioWaveform, BarChart2, Waves } from 'lucide-react';
import { getActiveAudioAnalyser, getSpeechActivityState } from '../utils/audioDemo';

export type VisualizerPattern = 'wave' | 'bars' | 'mirror' | 'ribbon';
export type VisualizerTheme = 'cyan' | 'purple' | 'emerald' | 'amber';

interface AudioVisualizerProps {
  isPlaying: boolean;
  pattern?: VisualizerPattern;
  onPatternChange?: (pattern: VisualizerPattern) => void;
  showPatternSelector?: boolean;
  analyser?: AnalyserNode | null;
  accentTheme?: VisualizerTheme;
  height?: number;
  compact?: boolean;
  speed?: number;
  pitch?: number;
  intensity?: number; // 0..100
  progress?: number; // 0..1 optional playback progress
  className?: string;
}

const THEME_PALETTES: Record<
  VisualizerTheme,
  { c1: string; c2: string; c3: string; glow: string }
> = {
  cyan: {
    c1: '#22d3ee',
    c2: '#3b82f6',
    c3: '#c084fc',
    glow: 'rgba(34, 211, 238, 0.45)',
  },
  purple: {
    c1: '#c084fc',
    c2: '#e879f9',
    c3: '#38bdf8',
    glow: 'rgba(192, 132, 252, 0.45)',
  },
  emerald: {
    c1: '#34d399',
    c2: '#2dd4bf',
    c3: '#38bdf8',
    glow: 'rgba(52, 211, 153, 0.45)',
  },
  amber: {
    c1: '#fbbf24',
    c2: '#f97316',
    c3: '#f472b6',
    glow: 'rgba(251, 191, 36, 0.45)',
  },
};

const PATTERN_OPTIONS: Array<{
  id: VisualizerPattern;
  label: string;
  icon: typeof Waves;
}> = [
  { id: 'wave', label: 'Wave', icon: Waves },
  { id: 'bars', label: 'Bars', icon: BarChart2 },
  { id: 'mirror', label: 'Mirror', icon: AudioWaveform },
  { id: 'ribbon', label: 'Ribbon', icon: Activity },
];

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  isPlaying,
  pattern: controlledPattern,
  onPatternChange,
  showPatternSelector = false,
  analyser,
  accentTheme = 'cyan',
  height = 104,
  compact = false,
  speed = 1,
  pitch = 0,
  intensity = 70,
  progress,
  className = '',
}) => {
  const [internalPattern, setInternalPattern] = useState<VisualizerPattern>('wave');
  const activePattern = controlledPattern ?? internalPattern;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<{ width: number; height: number }>({
    width: compact ? 150 : 360,
    height,
  });
  const peakCapsRef = useRef<number[]>(new Array(40).fill(0));
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const timeDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const handleSelectPattern = (next: VisualizerPattern) => {
    setInternalPattern(next);
    onPatternChange?.(next);
  };

  // Track container dimensions cleanly for crisp HiDPI rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        sizeRef.current = { width: rect.width, height };
      }
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [height]);

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.max(80, Math.round(sizeRef.current.width));
      const targetH = height;

      if (canvas.width !== width * dpr || canvas.height !== targetH * dpr) {
        canvas.width = width * dpr;
        canvas.height = targetH * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, targetH);

      const palette = THEME_PALETTES[accentTheme] ?? THEME_PALETTES.cyan;
      const elapsed = (now - startTime) / 1000;
      const speechState = getSpeechActivityState();
      const activeAnalyser = analyser ?? getActiveAudioAnalyser();

      const numPoints = compact ? 22 : 40;
      const levels = new Array<number>(numPoints).fill(0);
      const waveSamples = new Array<number>(64).fill(0);

      let hasLiveAnalyserSignal = false;
      if (isPlaying && activeAnalyser) {
        const binCount = activeAnalyser.frequencyBinCount;
        if (!freqDataRef.current || freqDataRef.current.length !== binCount) {
          freqDataRef.current = new Uint8Array(new ArrayBuffer(binCount));
        }
        if (!timeDataRef.current || timeDataRef.current.length !== binCount) {
          timeDataRef.current = new Uint8Array(new ArrayBuffer(binCount));
        }
        activeAnalyser.getByteFrequencyData(freqDataRef.current);
        activeAnalyser.getByteTimeDomainData(timeDataRef.current);

        let maxFreq = 0;
        for (let i = 0; i < binCount; i++) {
          if (freqDataRef.current[i] > maxFreq) maxFreq = freqDataRef.current[i];
        }

        if (maxFreq > 6) {
          hasLiveAnalyserSignal = true;
          const step = Math.max(1, Math.floor((binCount * 0.75) / numPoints));
          for (let i = 0; i < numPoints; i++) {
            const raw = freqDataRef.current[i * step] ?? 0;
            levels[i] = Math.max(0.08, Math.min(1, raw / 215));
          }
          const tStep = Math.max(1, Math.floor(binCount / waveSamples.length));
          for (let i = 0; i < waveSamples.length; i++) {
            const centered = ((timeDataRef.current[i * tStep] ?? 128) - 128) / 128;
            waveSamples[i] = centered;
          }
        }
      }

      if (!hasLiveAnalyserSignal) {
        const rate = Math.max(0.6, speed || speechState.speed || 1);
        const pitchShift = 1 + (pitch || speechState.pitch || 0) * 0.04;
        const intensityScale = 0.55 + Math.max(0, Math.min(100, intensity)) / 180;
        const msSinceBoundary = now - speechState.lastBoundaryMs;
        const boundaryPulse =
          isPlaying && msSinceBoundary >= 0 && msSinceBoundary < 450
            ? Math.exp(-msSinceBoundary / 180) * 0.35
            : 0;

        for (let i = 0; i < numPoints; i++) {
          const norm = i / Math.max(1, numPoints - 1);
          const centerEnv = 0.45 + 0.55 * Math.sin(norm * Math.PI);
          if (isPlaying) {
            const syllable =
              0.38 +
              0.42 * Math.abs(Math.sin(elapsed * 4.8 * rate + i * 0.42)) +
              0.24 * Math.abs(Math.cos(elapsed * 8.2 * rate * pitchShift - i * 0.28));
            levels[i] = Math.min(
              1,
              (syllable * centerEnv + boundaryPulse * centerEnv) * intensityScale
            );
          } else {
            levels[i] = 0.14 + 0.16 * Math.abs(Math.sin(i * 0.55 + elapsed * 0.9)) * centerEnv;
          }
        }

        for (let i = 0; i < waveSamples.length; i++) {
          const norm = i / (waveSamples.length - 1);
          const env = Math.sin(norm * Math.PI);
          if (isPlaying) {
            const carrier =
              Math.sin(norm * 14 + elapsed * 7.5 * rate * pitchShift) * 0.55 +
              Math.sin(norm * 27 - elapsed * 11.2 * rate) * 0.32 +
              Math.cos(norm * 7 + elapsed * 4.2) * 0.18;
            waveSamples[i] =
              carrier * env * (0.65 + boundaryPulse) * Math.min(1.15, intensityScale);
          } else {
            waveSamples[i] = Math.sin(norm * 8 + elapsed * 1.4) * 0.14 * env;
          }
        }
      }

      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, palette.c1);
      grad.addColorStop(0.5, palette.c2);
      grad.addColorStop(1, palette.c3);

      const centerY = targetH / 2;

      if (activePattern === 'bars') {
        const padX = compact ? 2 : 6;
        const usableW = width - padX * 2;
        const gap = usableW / numPoints;
        const barW = Math.max(2, gap * 0.58);
        const maxH = targetH * 0.82;

        if (peakCapsRef.current.length !== numPoints) {
          peakCapsRef.current = new Array(numPoints).fill(0);
        }

        for (let i = 0; i < numPoints; i++) {
          const h = Math.max(compact ? 4 : 6, levels[i] * maxH);
          const x = padX + i * gap + (gap - barW) / 2;
          const y = targetH - (targetH - maxH) / 2 - h;
          const isAhead = progress !== undefined && i / numPoints <= progress;

          ctx.fillStyle = grad;
          ctx.globalAlpha = isPlaying ? 0.95 : isAhead ? 0.85 : 0.45;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, h, barW / 2);
          ctx.fill();

          if (!compact && isPlaying) {
            peakCapsRef.current[i] = Math.max(
              peakCapsRef.current[i] - 0.018,
              levels[i]
            );
            const capY =
              targetH - (targetH - maxH) / 2 - Math.max(6, peakCapsRef.current[i] * maxH) - 4;
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            ctx.roundRect(x, Math.max(2, capY), barW, 2.5, 1.25);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      } else if (activePattern === 'mirror') {
        const padX = compact ? 2 : 6;
        const usableW = width - padX * 2;
        const gap = usableW / numPoints;
        const barW = Math.max(2, gap * 0.58);
        const halfMax = targetH * 0.44;

        for (let i = 0; i < numPoints; i++) {
          const h = Math.max(compact ? 3 : 4, levels[i] * halfMax);
          const x = padX + i * gap + (gap - barW) / 2;
          const isAhead = progress !== undefined && i / numPoints <= progress;

          ctx.fillStyle = grad;
          ctx.globalAlpha = isPlaying ? 0.95 : isAhead ? 0.85 : 0.45;
          ctx.beginPath();
          ctx.roundRect(x, centerY - h, barW, h * 2, barW / 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (activePattern === 'ribbon') {
        const layers = compact ? 2 : 3;
        for (let layer = 0; layer < layers; layer++) {
          ctx.beginPath();
          const phaseOffset = layer * 1.15;
          const ampScale = (1 - layer * 0.22) * (targetH * 0.38);

          for (let i = 0; i < waveSamples.length; i++) {
            const x = (i / (waveSamples.length - 1)) * width;
            const mod = Math.sin(elapsed * (2.6 + layer) + phaseOffset + i * 0.25);
            const y = centerY + (waveSamples[i] * 0.78 + mod * (isPlaying ? 0.22 : 0.06)) * ampScale;
            if (i === 0) {
              ctx.moveTo(x, y);
            } else {
              const prevX = ((i - 1) / (waveSamples.length - 1)) * width;
              const prevMod = Math.sin(elapsed * (2.6 + layer) + phaseOffset + (i - 1) * 0.25);
              const prevY =
                centerY +
                (waveSamples[i - 1] * 0.78 + prevMod * (isPlaying ? 0.22 : 0.06)) * ampScale;
              ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
            }
          }

          ctx.strokeStyle = grad;
          ctx.lineWidth = layer === 0 ? (compact ? 2.2 : 2.8) : 1.5;
          ctx.globalAlpha = layer === 0 ? 0.95 : 0.42;
          if (isPlaying && layer === 0) {
            ctx.shadowColor = palette.glow;
            ctx.shadowBlur = 12;
          } else {
            ctx.shadowBlur = 0;
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      } else {
        // 'wave' — glowing oscilloscope bezier wave with soft area fill
        const ampScale = targetH * 0.4;
        const points: Array<{ x: number; y: number }> = [];
        for (let i = 0; i < waveSamples.length; i++) {
          const x = (i / (waveSamples.length - 1)) * width;
          const y = centerY + waveSamples[i] * ampScale;
          points.push({ x, y });
        }

        // Subtle center guide line
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        ctx.lineTo(width, centerY);
        ctx.stroke();

        // Fill under upper wave
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        for (let i = 0; i < points.length; i++) {
          if (i === 0) {
            ctx.lineTo(points[0].x, points[0].y);
          } else {
            const xc = (points[i - 1].x + points[i].x) / 2;
            const yc = (points[i - 1].y + points[i].y) / 2;
            ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, xc, yc);
          }
        }
        ctx.lineTo(width, centerY);
        ctx.closePath();

        const fillGrad = ctx.createLinearGradient(0, 0, 0, targetH);
        fillGrad.addColorStop(0, `${palette.c1}33`);
        fillGrad.addColorStop(0.5, `${palette.c2}18`);
        fillGrad.addColorStop(1, `${palette.c3}33`);
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Primary stroke
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          if (i === 0) {
            ctx.moveTo(points[0].x, points[0].y);
          } else {
            const xc = (points[i - 1].x + points[i].x) / 2;
            const yc = (points[i - 1].y + points[i].y) / 2;
            ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, xc, yc);
          }
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = compact ? 2.2 : 2.8;
        ctx.shadowColor = isPlaying ? palette.glow : 'transparent';
        ctx.shadowBlur = isPlaying ? 12 : 0;
        ctx.stroke();

        // Harmonic echo stroke when playing
        if (isPlaying) {
          ctx.beginPath();
          for (let i = 0; i < points.length; i++) {
            const echoY = centerY - (points[i].y - centerY) * 0.55;
            if (i === 0) {
              ctx.moveTo(points[0].x, echoY);
            } else {
              const prevEchoY = centerY - (points[i - 1].y - centerY) * 0.55;
              ctx.quadraticCurveTo(
                points[i - 1].x,
                prevEchoY,
                (points[i - 1].x + points[i].x) / 2,
                (prevEchoY + echoY) / 2
              );
            }
          }
          ctx.strokeStyle = palette.c3;
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.5;
          ctx.shadowBlur = 0;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.shadowBlur = 0;
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [accentTheme, activePattern, analyser, compact, height, intensity, isPlaying, pitch, progress, speed]);

  return (
    <div className={`space-y-2 ${className}`}>
      {showPatternSelector && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300/90 flex items-center space-x-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isPlaying ? 'bg-emerald-400 animate-ping' : 'bg-blue-400/60'
              }`}
            />
            <span>{isPlaying ? 'Live Audio Wave' : 'Visualizer Ready'}</span>
          </span>
          <div className="flex items-center space-x-1 bg-[#060d2b]/90 p-1 rounded-xl border border-blue-400/25">
            {PATTERN_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = activePattern === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPattern(opt.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center space-x-1 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-cyan-500/35 to-purple-600/35 text-white border border-cyan-400/45'
                      : 'text-blue-200/70 hover:text-white'
                  }`}
                  title={`${opt.label} pattern`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div ref={containerRef} className="w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block w-full"
          style={{ height: `${height}px` }}
        />
      </div>
    </div>
  );
};
