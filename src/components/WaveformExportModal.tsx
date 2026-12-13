import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Download,
  Copy,
  Check,
  AudioLines,
  Image as ImageIcon,
  FileCode2,
  Loader2,
} from 'lucide-react';
import { GenerationHistoryItem, DemoToast } from '../types';
import {
  createSynthesizedWavBlob,
  decodeAudioSource,
  extractWaveformPeaks,
  triggerBlobDownload,
} from '../utils/audioDemo';

interface WaveformExportModalProps {
  item: GenerationHistoryItem | null;
  onClose: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

type ResolutionPreset = 'overlay' | '16:9' | '9:16' | '1:1';
type WaveStyle = 'bars' | 'line' | 'area';
type BgMode = 'transparent' | 'cosmic' | 'charcoal';
type ColorTheme = 'cyan' | 'purple' | 'emerald' | 'white' | 'amber';

const RESOLUTION_MAP: Record<
  ResolutionPreset,
  { label: string; width: number; height: number }
> = {
  overlay: { label: '1920×480 (Video Overlay)', width: 1920, height: 480 },
  '16:9': { label: '1920×1080 (16:9 HD)', width: 1920, height: 1080 },
  '9:16': { label: '1080×1920 (9:16 Reels)', width: 1080, height: 1920 },
  '1:1': { label: '1080×1080 (1:1 Square)', width: 1080, height: 1080 },
};

const COLOR_MAP: Record<ColorTheme, { label: string; start: string; end: string }> = {
  cyan: { label: 'Cyan Studio', start: '#22d3ee', end: '#3b82f6' },
  purple: { label: 'Neon Purple', start: '#c084fc', end: '#ec4899' },
  emerald: { label: 'Emerald', start: '#34d399', end: '#06b6d4' },
  white: { label: 'Pure White', start: '#ffffff', end: '#cbd5e1' },
  amber: { label: 'Amber Gold', start: '#fbbf24', end: '#f97316' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const WaveformExportModal: React.FC<WaveformExportModalProps> = ({
  item,
  onClose,
  notify,
}) => {
  const [resolution, setResolution] = useState<ResolutionPreset>('overlay');
  const [waveStyle, setWaveStyle] = useState<WaveStyle>('bars');
  const [barCount, setBarCount] = useState<number>(80);
  const [bgMode, setBgMode] = useState<BgMode>('transparent');
  const [colorTheme, setColorTheme] = useState<ColorTheme>('cyan');
  const [showCaption, setShowCaption] = useState<boolean>(true);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [isLoadingPeaks, setIsLoadingPeaks] = useState<boolean>(false);
  const [copiedSvg, setCopiedSvg] = useState<boolean>(false);

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    setIsLoadingPeaks(true);

    const loadPeaks = async () => {
      try {
        const source = item.audioUrl
          ? item.audioUrl
          : createSynthesizedWavBlob({
              durationSec: item.durationSec || 6,
              speed: item.speed || 1,
              pitch: item.pitch || 0,
              seedText: item.text || item.title || item.voiceName,
            });
        const decoded = await decodeAudioSource(source);
        if (!cancelled) {
          setPeaks(extractWaveformPeaks(decoded, barCount));
        }
      } catch {
        if (!cancelled) {
          // Deterministic smooth fallback peaks if AudioContext is unavailable
          const fallback = Array.from({ length: barCount }, (_, i) => {
            const v = 0.25 + 0.65 * Math.abs(Math.sin(i * 0.45 + 1.2) * Math.cos(i * 0.17));
            return Math.max(0.1, Math.min(1, v));
          });
          setPeaks(fallback);
        }
      } finally {
        if (!cancelled) setIsLoadingPeaks(false);
      }
    };

    void loadPeaks();
    return () => {
      cancelled = true;
    };
  }, [item, barCount]);

  const { width, height } = RESOLUTION_MAP[resolution];
  const palette = COLOR_MAP[colorTheme];
  const clipTitle = item?.title || `${item?.voiceName || 'Voice'} (${item?.language || 'Audio'})`;
  const captionText = `${clipTitle} · ${item?.voiceName || ''} · ${item?.duration || '0:06'}`;

  const svgMarkup = useMemo(() => {
    if (!item || peaks.length === 0) return '';
    const padX = Math.round(width * 0.06);
    const captionHeight = showCaption ? Math.round(height * 0.14) : 0;
    const waveTop = Math.round(height * 0.12);
    const waveBottom = height - Math.round(height * 0.12) - captionHeight;
    const waveH = Math.max(40, waveBottom - waveTop);
    const centerY = waveTop + waveH / 2;
    const availW = width - padX * 2;
    const count = peaks.length;

    let bgXml = '';
    if (bgMode === 'cosmic') {
      bgXml = `<rect width="${width}" height="${height}" fill="url(#bgCosmic)" />`;
    } else if (bgMode === 'charcoal') {
      bgXml = `<rect width="${width}" height="${height}" fill="#111827" />`;
    }

    let waveformXml = '';
    if (waveStyle === 'bars') {
      const step = availW / count;
      const barW = Math.max(2, step * 0.62);
      const rx = Math.max(1, barW / 2);
      waveformXml = peaks
        .map((p, i) => {
          const h = Math.max(6, p * waveH * 0.92);
          const x = (padX + i * step + (step - barW) / 2).toFixed(1);
          const y = (centerY - h / 2).toFixed(1);
          return `<rect x="${x}" y="${y}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx.toFixed(1)}" fill="url(#waveGrad)" />`;
        })
        .join('\n    ');
    } else if (waveStyle === 'line') {
      const step = availW / Math.max(1, count - 1);
      const pts = peaks
        .map((p, i) => {
          const dir = i % 2 === 0 ? -1 : 1;
          const x = (padX + i * step).toFixed(1);
          const y = (centerY + dir * p * (waveH * 0.44)).toFixed(1);
          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
        })
        .join(' ');
      const strokeW = Math.max(3, Math.round(width / 320));
      waveformXml = `<path d="${pts}" fill="none" stroke="url(#waveGrad)" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round" />`;
    } else {
      // Smooth mirrored area spectrum
      const step = availW / Math.max(1, count - 1);
      const upper = peaks.map((p, i) => {
        const x = (padX + i * step).toFixed(1);
        const y = (centerY - p * (waveH * 0.46)).toFixed(1);
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
      });
      const lower = [...peaks]
        .reverse()
        .map((p, revIdx) => {
          const i = count - 1 - revIdx;
          const x = (padX + i * step).toFixed(1);
          const y = (centerY + p * (waveH * 0.46)).toFixed(1);
          return `L ${x} ${y}`;
        });
      const d = `${upper.join(' ')} ${lower.join(' ')} Z`;
      waveformXml = `<path d="${d}" fill="url(#waveGrad)" fill-opacity="0.88" stroke="url(#waveGrad)" stroke-width="2" />`;
    }

    const captionFill = bgMode === 'transparent' && colorTheme === 'white' ? '#ffffff' : '#e2e8f0';
    const fontSize = Math.max(18, Math.round(height * 0.048));
    const captionXml = showCaption
      ? `<text x="${width / 2}" y="${height - Math.round(height * 0.055)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="${fontSize}" font-weight="600" fill="${captionFill}">${escapeXml(
          captionText
        )}</text>`
      : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="waveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${palette.start}" />
      <stop offset="100%" stop-color="${palette.end}" />
    </linearGradient>
    <linearGradient id="bgCosmic" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#040b24" />
      <stop offset="50%" stop-color="#0b1b4f" />
      <stop offset="100%" stop-color="#1a0d3d" />
    </linearGradient>
  </defs>
  ${bgXml}
  ${waveformXml}
  ${captionXml}
</svg>`;
  }, [item, peaks, width, height, waveStyle, bgMode, palette, showCaption, captionText, colorTheme]);

  if (!item) return null;

  const slug = clipTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'waveform';

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${slug}-waveform.svg`);
    notify(`Downloaded vector waveform "${slug}-waveform.svg" (${width}×${height}).`, 'success');
  };

  const handleCopySvg = async () => {
    try {
      await navigator.clipboard.writeText(svgMarkup);
      setCopiedSvg(true);
      notify('Copied SVG waveform markup to clipboard!', 'info');
      window.setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      notify('Clipboard access unavailable—use Download SVG instead.', 'error');
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      notify('Canvas 2D context is not available in this browser.', 'error');
      return;
    }

    if (bgMode === 'cosmic') {
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#040b24');
      bgGrad.addColorStop(0.5, '#0b1b4f');
      bgGrad.addColorStop(1, '#1a0d3d');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
    } else if (bgMode === 'charcoal') {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    const padX = Math.round(width * 0.06);
    const captionHeight = showCaption ? Math.round(height * 0.14) : 0;
    const waveTop = Math.round(height * 0.12);
    const waveBottom = height - Math.round(height * 0.12) - captionHeight;
    const waveH = Math.max(40, waveBottom - waveTop);
    const centerY = waveTop + waveH / 2;
    const availW = width - padX * 2;
    const count = peaks.length;

    const grad = ctx.createLinearGradient(padX, 0, width - padX, 0);
    grad.addColorStop(0, palette.start);
    grad.addColorStop(1, palette.end);

    if (waveStyle === 'bars') {
      const step = availW / count;
      const barW = Math.max(2, step * 0.62);
      const radius = Math.max(1, barW / 2);
      ctx.fillStyle = grad;
      peaks.forEach((p, i) => {
        const h = Math.max(6, p * waveH * 0.92);
        const x = padX + i * step + (step - barW) / 2;
        const y = centerY - h / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, h, radius);
        ctx.fill();
      });
    } else if (waveStyle === 'line') {
      const step = availW / Math.max(1, count - 1);
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(3, Math.round(width / 320));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      peaks.forEach((p, i) => {
        const dir = i % 2 === 0 ? -1 : 1;
        const x = padX + i * step;
        const y = centerY + dir * p * (waveH * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    } else {
      const step = availW / Math.max(1, count - 1);
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      peaks.forEach((p, i) => {
        const x = padX + i * step;
        const y = centerY - p * (waveH * 0.46);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      for (let i = count - 1; i >= 0; i--) {
        const x = padX + i * step;
        const y = centerY + peaks[i] * (waveH * 0.46);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (showCaption) {
      const fontSize = Math.max(18, Math.round(height * 0.048));
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = bgMode === 'transparent' && colorTheme === 'white' ? '#ffffff' : '#e2e8f0';
      ctx.fillText(captionText, width / 2, height - Math.round(height * 0.055));
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        notify('Could not render PNG waveform image.', 'error');
        return;
      }
      triggerBlobDownload(blob, `${slug}-waveform-${width}x${height}.png`);
      notify(
        `Downloaded ${bgMode === 'transparent' ? 'transparent ' : ''}PNG waveform (${width}×${height}).`,
        'success'
      );
    }, 'image/png');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#03071d]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-3xl w-full p-6 shadow-2xl relative space-y-5 my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
          aria-label="Close waveform generator"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 pr-10">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
            <AudioLines className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-white">
              Waveform Image Generator (PNG / SVG)
            </h3>
            <p className="text-xs text-blue-200/80">
              Export high-resolution waveform graphics for video editors (Premiere, DaVinci Resolve, CapCut, Final Cut).
            </p>
          </div>
        </div>

        {/* Live Preview Canvas */}
        <div
          className="rounded-2xl border border-blue-400/35 p-4 flex items-center justify-center min-h-[190px] overflow-hidden"
          style={
            bgMode === 'transparent'
              ? {
                  backgroundColor: '#0f172a',
                  backgroundImage:
                    'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }
              : undefined
          }
        >
          {isLoadingPeaks ? (
            <div className="flex items-center space-x-2 text-xs text-cyan-200">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Extracting audio waveform peaks...</span>
            </div>
          ) : (
            <div
              className="w-full max-h-[250px] flex items-center justify-center [&>svg]:max-h-[240px] [&>svg]:w-auto [&>svg]:max-w-full [&>svg]:rounded-xl"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          )}
        </div>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-blue-200/85 mb-1">
              Resolution / Canvas
            </label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as ResolutionPreset)}
              className="w-full studio-well rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              {(Object.keys(RESOLUTION_MAP) as ResolutionPreset[]).map((k) => (
                <option key={k} value={k} className="bg-[#0a1642]">
                  {RESOLUTION_MAP[k].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-blue-200/85 mb-1">
              Waveform Style
            </label>
            <select
              value={waveStyle}
              onChange={(e) => setWaveStyle(e.target.value as WaveStyle)}
              className="w-full studio-well rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="bars" className="bg-[#0a1642]">
                Mirrored Bars
              </option>
              <option value="line" className="bg-[#0a1642]">
                Classic Center Wave
              </option>
              <option value="area" className="bg-[#0a1642]">
                Smooth Area Spectrum
              </option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-blue-200/85 mb-1">
              Background
            </label>
            <select
              value={bgMode}
              onChange={(e) => setBgMode(e.target.value as BgMode)}
              className="w-full studio-well rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="transparent" className="bg-[#0a1642]">
                Transparent (Alpha Overlay)
              </option>
              <option value="cosmic" className="bg-[#0a1642]">
                Dark Cosmic Studio
              </option>
              <option value="charcoal" className="bg-[#0a1642]">
                Deep Charcoal
              </option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-blue-200/85 mb-1">
              Palette
            </label>
            <select
              value={colorTheme}
              onChange={(e) => setColorTheme(e.target.value as ColorTheme)}
              className="w-full studio-well rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              {(Object.keys(COLOR_MAP) as ColorTheme[]).map((k) => (
                <option key={k} value={k} className="bg-[#0a1642]">
                  {COLOR_MAP[k].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center space-x-2 text-xs text-blue-100">
              <span>Sample Density:</span>
              {[48, 80, 120].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setBarCount(d)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-all ${
                    barCount === d
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                      : 'studio-well text-blue-200/75 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <label className="flex items-center space-x-2 text-xs text-blue-100 cursor-pointer">
              <input
                type="checkbox"
                checked={showCaption}
                onChange={(e) => setShowCaption(e.target.checked)}
                className="accent-cyan-400 rounded"
              />
              <span>Include Clip Title Overlay</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isLoadingPeaks}
              onClick={() => void handleCopySvg()}
              className="px-3.5 py-2.5 rounded-xl studio-well hover:border-cyan-400/50 text-xs font-semibold text-blue-100 flex items-center space-x-1.5"
            >
              {copiedSvg ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSvg ? 'Copied SVG' : 'Copy SVG'}</span>
            </button>

            <button
              type="button"
              disabled={isLoadingPeaks}
              onClick={handleDownloadSvg}
              className="px-4 py-2.5 rounded-xl bg-purple-600/35 hover:bg-purple-600/50 border border-purple-400/50 text-purple-100 text-xs font-bold flex items-center space-x-1.5 transition-all"
            >
              <FileCode2 className="w-3.5 h-3.5 text-purple-200" />
              <span>Download SVG</span>
            </button>

            <button
              type="button"
              disabled={isLoadingPeaks}
              onClick={handleDownloadPng}
              className="px-4 py-2.5 rounded-xl studio-cta text-white text-xs font-bold flex items-center space-x-1.5 transition-all"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
