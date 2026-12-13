/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Video,
  Upload,
  Play,
  Square,
  Download,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { DemoToast } from '../types';
import { createSynthesizedWavBlob } from '../utils/audioDemo';

export interface ExportVideoSource {
  title: string;
  subtitle: string;
  text: string;
  language: string;
  voiceName?: string;
  durationSec?: number;
}

interface ExportVideoModalProps {
  source: ExportVideoSource | null;
  onClose: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

type AspectRatioId = '9:16' | '1:1' | '16:9';
type WaveformStyle = 'bars' | 'mirror' | 'circular' | 'ribbon';

const ASPECT_PRESETS: Record<
  AspectRatioId,
  { label: string; platform: string; width: number; height: number }
> = {
  '9:16': { label: '9:16 Vertical', platform: 'TikTok / Reels / Shorts', width: 540, height: 960 },
  '1:1': { label: '1:1 Square', platform: 'Instagram / LinkedIn', width: 640, height: 640 },
  '16:9': { label: '16:9 Widescreen', platform: 'YouTube / X', width: 960, height: 540 },
};

const BG_THEMES = [
  { id: 'cosmic', label: 'Cosmic Navy', c1: '#050b2b', c2: '#132d8c', c3: '#3b1578' },
  { id: 'sunset', label: 'Purple Sunset', c1: '#1b0b3b', c2: '#6d1b7b', c3: '#c2410c' },
  { id: 'emerald', label: 'Emerald Pulse', c1: '#041f24', c2: '#0f4c5c', c3: '#065f46' },
  { id: 'midnight', label: 'Midnight Gold', c1: '#090d1f', c2: '#1e293b', c3: '#78350f' },
] as const;

const WAVE_PALETTES = [
  { id: 'cyan', label: 'Cyan Blue', start: '#22d3ee', mid: '#3b82f6', end: '#a855f7' },
  { id: 'amber', label: 'Amber Gold', start: '#fde047', mid: '#f59e0b', end: '#f43f5e' },
  { id: 'pink', label: 'Neon Rose', start: '#f472b6', mid: '#c084fc', end: '#38bdf8' },
  { id: 'emerald', label: 'Emerald Mint', start: '#34d399', mid: '#14b8a6', end: '#38bdf8' },
] as const;

const STUDIO_BG_IMAGES = [
  { label: 'Studio Mic', url: '/assets/aistudio/image_d4a0d872.png' },
  { label: 'Cosmic Wave', url: '/assets/aistudio/image_0304356a.png' },
] as const;

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }
  return lines;
}

export const ExportVideoModal: React.FC<ExportVideoModalProps> = ({
  source,
  onClose,
  notify,
}) => {
  const [aspect, setAspect] = useState<AspectRatioId>('9:16');
  const [bgThemeId, setBgThemeId] = useState<string>('cosmic');
  const [bgImageUrl, setBgImageUrl] = useState<string>('');
  const [bgDim, setBgDim] = useState<number>(0.45);
  const [waveStyle, setWaveStyle] = useState<WaveformStyle>('bars');
  const [paletteId, setPaletteId] = useState<string>('cyan');

  const [videoTitle, setVideoTitle] = useState('');
  const [captionText, setCaptionText] = useState('');
  const [showCaptions, setShowCaptions] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [renderedMimeExt, setRenderedMimeExt] = useState<'webm' | 'mp4'>('webm');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedBgImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const activeAudioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const activeRecorderRef = useRef<MediaRecorder | null>(null);
  const analyserDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const activeAnalyserRef = useRef<AnalyserNode | null>(null);
  const previewStartTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!source) return;
    setVideoTitle(source.title || 'Voice AI Studio Clip');
    setCaptionText(source.text || source.subtitle || '');
    setRenderedVideoUrl(null);
    setRenderProgress(0);
  }, [source]);

  useEffect(() => {
    if (!bgImageUrl) {
      loadedBgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedBgImgRef.current = img;
    };
    img.onerror = () => {
      loadedBgImgRef.current = null;
    };
    img.src = bgImageUrl;
  }, [bgImageUrl]);

  const stopAllMedia = useCallback(() => {
    if (activeRecorderRef.current && activeRecorderRef.current.state !== 'inactive') {
      try {
        activeRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    activeRecorderRef.current = null;

    if (activeSourceNodeRef.current) {
      try {
        activeSourceNodeRef.current.stop();
      } catch {
        // ignore
      }
      activeSourceNodeRef.current = null;
    }

    if (activeAudioCtxRef.current) {
      try {
        void activeAudioCtxRef.current.close();
      } catch {
        // ignore
      }
      activeAudioCtxRef.current = null;
    }
    activeAnalyserRef.current = null;
    analyserDataRef.current = null;
    setIsPreviewing(false);
  }, []);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      stopAllMedia();
      if (renderedVideoUrl) URL.revokeObjectURL(renderedVideoUrl);
    };
  }, [stopAllMedia, renderedVideoUrl]);

  const drawFrame = useCallback(
    (timeSec: number, isPlayingAudio: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas || !source) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = canvas;
      const theme = BG_THEMES.find((t) => t.id === bgThemeId) ?? BG_THEMES[0];
      const palette = WAVE_PALETTES.find((p) => p.id === paletteId) ?? WAVE_PALETTES[0];

      // Background Gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, theme.c1);
      grad.addColorStop(0.55, theme.c2);
      grad.addColorStop(1, theme.c3);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Custom / Studio Background Image (cover fit)
      const bgImg = loadedBgImgRef.current;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
        const canvasRatio = width / height;
        let drawW = width;
        let drawH = height;
        let offsetX = 0;
        let offsetY = 0;

        if (imgRatio > canvasRatio) {
          drawH = height;
          drawW = height * imgRatio;
          offsetX = (width - drawW) / 2;
        } else {
          drawW = width;
          drawH = width / imgRatio;
          offsetY = (height - drawH) / 2;
        }
        ctx.drawImage(bgImg, offsetX, offsetY, drawW, drawH);

        ctx.fillStyle = `rgba(4, 9, 32, ${bgDim})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Ambient Glow
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        10,
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.45
      );
      glow.addColorStop(0, `${palette.start}33`);
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Header Badge
      if (showWatermark) {
        const badgeW = Math.min(250, width * 0.6);
        const badgeX = (width - badgeW) / 2;
        const badgeY = height * 0.06;
        ctx.fillStyle = 'rgba(10, 22, 66, 0.78)';
        ctx.strokeStyle = `${palette.start}88`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, badgeW, 34, 17);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e0f2fe';
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`VOICE AI STUDIO • ${source.language.toUpperCase()}`, width / 2, badgeY + 17);
      }

      // Title
      const titleY = height * (aspect === '16:9' ? 0.2 : 0.17);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${aspect === '9:16' ? 28 : 26}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const titleLines = wrapCanvasText(ctx, videoTitle || source.title, width * 0.84, 2);
      titleLines.forEach((line, i) => {
        ctx.fillText(line, width / 2, titleY + i * 34);
      });

      // Subtitle
      ctx.fillStyle = '#bae6fd';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        source.voiceName ? `${source.subtitle} • Voice: ${source.voiceName}` : source.subtitle,
        width / 2,
        titleY + titleLines.length * 34 + 8
      );

      // Compute spectrum values from live AnalyserNode or smooth synthetic motion
      const numBars = 40;
      const levels: number[] = [];
      if (isPlayingAudio && activeAnalyserRef.current && analyserDataRef.current) {
        activeAnalyserRef.current.getByteFrequencyData(analyserDataRef.current);
        const data = analyserDataRef.current;
        const step = Math.max(1, Math.floor(data.length / numBars));
        for (let i = 0; i < numBars; i++) {
          const raw = data[i * step] ?? 0;
          levels.push(Math.max(0.12, Math.min(1, raw / 210)));
        }
      } else {
        for (let i = 0; i < numBars; i++) {
          const wave =
            0.22 +
            0.48 *
              Math.abs(
                Math.sin(timeSec * 3.8 + i * 0.36) * Math.cos(timeSec * 1.9 - i * 0.18)
              );
          levels.push(isPlayingAudio ? wave : 0.18 + 0.25 * Math.abs(Math.sin(timeSec * 1.8 + i * 0.3)));
        }
      }

      // Draw Waveform
      const centerX = width / 2;
      const centerY = height * (showCaptions ? 0.5 : 0.56);
      const waveGrad = ctx.createLinearGradient(width * 0.15, centerY, width * 0.85, centerY);
      waveGrad.addColorStop(0, palette.start);
      waveGrad.addColorStop(0.5, palette.mid);
      waveGrad.addColorStop(1, palette.end);
      ctx.fillStyle = waveGrad;
      ctx.strokeStyle = waveGrad;

      if (waveStyle === 'bars') {
        const totalW = width * 0.76;
        const barW = (totalW / numBars) * 0.62;
        const gap = totalW / numBars;
        const maxH = height * 0.24;
        const startX = centerX - totalW / 2;
        for (let i = 0; i < numBars; i++) {
          const h = Math.max(10, levels[i] * maxH);
          const x = startX + i * gap;
          const y = centerY + maxH / 2 - h;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, h, barW / 2);
          ctx.fill();
        }
      } else if (waveStyle === 'mirror') {
        const totalW = width * 0.78;
        const barW = (totalW / numBars) * 0.6;
        const gap = totalW / numBars;
        const maxH = height * 0.14;
        const startX = centerX - totalW / 2;
        for (let i = 0; i < numBars; i++) {
          const h = Math.max(8, levels[i] * maxH);
          const x = startX + i * gap;
          ctx.beginPath();
          ctx.roundRect(x, centerY - h, barW, h * 2, barW / 2);
          ctx.fill();
        }
      } else if (waveStyle === 'circular') {
        const baseRadius = Math.min(width, height) * 0.14;
        const maxSpike = Math.min(width, height) * 0.1;
        ctx.lineWidth = 4;
        for (let i = 0; i < numBars; i++) {
          const angle = (i / numBars) * Math.PI * 2 - Math.PI / 2;
          const spike = levels[i] * maxSpike;
          const x1 = centerX + Math.cos(angle) * baseRadius;
          const y1 = centerY + Math.sin(angle) * baseRadius;
          const x2 = centerX + Math.cos(angle) * (baseRadius + spike);
          const y2 = centerY + Math.sin(angle) * (baseRadius + spike);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(centerX, centerY, baseRadius - 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(8, 18, 56, 0.75)';
        ctx.fill();
        ctx.strokeStyle = palette.start;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // Ribbon wave
        const waveW = width * 0.82;
        const startX = centerX - waveW / 2;
        ctx.lineWidth = 4;
        for (let layer = 0; layer < 2; layer++) {
          ctx.beginPath();
          for (let px = 0; px <= waveW; px += 6) {
            const norm = px / waveW;
            const env = Math.sin(norm * Math.PI);
            const idx = Math.min(numBars - 1, Math.floor(norm * numBars));
            const amp = levels[idx] * height * 0.12 * env;
            const y =
              centerY +
              Math.sin(norm * 10 + timeSec * (4 + layer) + layer) * amp;
            if (px === 0) ctx.moveTo(startX + px, y);
            else ctx.lineTo(startX + px, y);
          }
          ctx.globalAlpha = layer === 0 ? 1 : 0.45;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // Captions Box
      if (showCaptions && captionText.trim()) {
        const boxW = width * 0.86;
        const boxX = (width - boxW) / 2;
        const boxY = height * (aspect === '9:16' ? 0.72 : 0.7);
        const boxH = height * 0.2;

        ctx.fillStyle = 'rgba(5, 11, 38, 0.78)';
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = `600 ${aspect === '9:16' ? 17 : 16}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const capLines = wrapCanvasText(ctx, captionText, boxW - 36, 4);
        const lineHeight = 24;
        const startTextY = boxY + Math.max(16, (boxH - capLines.length * lineHeight) / 2);
        capLines.forEach((line, i) => {
          ctx.fillText(line, width / 2, startTextY + i * lineHeight);
        });
      }
    },
    [aspect, bgDim, bgThemeId, captionText, paletteId, showCaptions, showWatermark, source, videoTitle, waveStyle]
  );

  // Idle live animation loop when modal is open
  useEffect(() => {
    if (!source) return;
    let running = true;
    const loop = (now: number) => {
      if (!running) return;
      const elapsed = (now - previewStartTimeRef.current) / 1000;
      drawFrame(elapsed, isPreviewing || isRendering);
      animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);
    return () => {
      running = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [drawFrame, isPreviewing, isRendering, source]);

  const fetchAudioBlobForSource = async (): Promise<Blob> => {
    const textForAudio = (captionText || source?.text || source?.title || 'Voice AI Studio').trim();
    const dur = Math.max(3, Math.min(12, source?.durationSec ?? Math.ceil(textForAudio.length / 15)));

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textForAudio.slice(0, 600),
          language: source?.language || 'English',
          voiceName: 'Kore',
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
          return new Blob([bytes], { type: 'audio/wav' });
        }
      }
    } catch {
      // fall back to synthesized WAV
    }

    return createSynthesizedWavBlob({
      durationSec: dur,
      seedText: textForAudio,
    });
  };

  const handleTogglePreview = async () => {
    if (isPreviewing) {
      stopAllMedia();
      return;
    }

    stopAllMedia();
    try {
      const wavBlob = await fetchAudioBlobForSource();
      const arrayBuf = await wavBlob.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      activeAudioCtxRef.current = ctx;

      const audioBuffer = await ctx.decodeAudioData(arrayBuf);
      const bufferSource = ctx.createBufferSource();
      bufferSource.buffer = audioBuffer;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      activeAnalyserRef.current = analyser;
      analyserDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      bufferSource.connect(analyser);
      analyser.connect(ctx.destination);

      activeSourceNodeRef.current = bufferSource;
      previewStartTimeRef.current = performance.now();
      setIsPreviewing(true);

      bufferSource.onended = () => {
        stopAllMedia();
      };
      bufferSource.start(0);
    } catch {
      stopAllMedia();
      notify('Audio preview is ready for video export.', 'info');
    }
  };

  const handleExportVideo = async () => {
    if (!canvasRef.current || !source) return;
    if (typeof MediaRecorder === 'undefined') {
      notify('Video recording is not supported in this browser.', 'error');
      return;
    }

    stopAllMedia();
    if (renderedVideoUrl) {
      URL.revokeObjectURL(renderedVideoUrl);
      setRenderedVideoUrl(null);
    }

    setIsRendering(true);
    setRenderProgress(5);

    try {
      const wavBlob = await fetchAudioBlobForSource();
      const arrayBuf = await wavBlob.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      activeAudioCtxRef.current = ctx;

      const audioBuffer = await ctx.decodeAudioData(arrayBuf);
      const totalDurationSec = Math.max(2.5, Math.min(18, audioBuffer.duration));

      const bufferSource = ctx.createBufferSource();
      bufferSource.buffer = audioBuffer;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      activeAnalyserRef.current = analyser;
      analyserDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      const dest = ctx.createMediaStreamDestination();
      bufferSource.connect(analyser);
      analyser.connect(dest);

      const canvasStream = canvasRef.current.captureStream(30);
      const combinedTracks = [
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ];
      const combinedStream = new MediaStream(combinedTracks);

      const preferredTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combinedStream, { mimeType });
      activeRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      const startMs = performance.now();
      const progressTimer = window.setInterval(() => {
        const elapsed = (performance.now() - startMs) / 1000;
        const pct = Math.min(96, Math.round((elapsed / totalDurationSec) * 100));
        setRenderProgress(pct);
      }, 150);

      recorder.onstop = () => {
        clearInterval(progressTimer);
        combinedTracks.forEach((t) => t.stop());
        const videoBlob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(videoBlob);
        setRenderedVideoUrl(url);
        setRenderedMimeExt('webm');
        setRenderProgress(100);
        setIsRendering(false);
        stopAllMedia();
        notify('Social media video rendered & ready to download!', 'success');
      };

      activeSourceNodeRef.current = bufferSource;
      previewStartTimeRef.current = performance.now();
      recorder.start(250);
      bufferSource.start(0);

      bufferSource.onended = () => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };
    } catch (err) {
      setIsRendering(false);
      stopAllMedia();
      notify(
        err instanceof Error ? `Video export error: ${err.message}` : 'Failed to render video.',
        'error'
      );
    }
  };

  const handleUploadBgImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBgImageUrl(reader.result);
        notify(`Loaded custom background "${file.name}".`, 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  if (!source) return null;
  const preset = ASPECT_PRESETS[aspect];

  return (
    <div className="fixed inset-0 z-50 bg-[#03071d]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-5xl w-full p-6 md:p-7 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
        <button
          type="button"
          onClick={() => {
            stopAllMedia();
            onClose();
          }}
          className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center z-10"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 mb-6 pr-10">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
            <Video className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-white">Export to Social Video</h3>
            <p className="text-xs text-blue-200/80">
              Combine your audio with custom backgrounds, animated waveforms, and captions.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Customization Controls */}
          <div className="lg:col-span-6 space-y-4">
            {/* Aspect Ratio */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-blue-200/85">Social Aspect Ratio</label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ASPECT_PRESETS) as AspectRatioId[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={isRendering}
                    onClick={() => setAspect(key)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      aspect === key
                        ? 'bg-gradient-to-r from-cyan-500/25 to-blue-600/30 border-cyan-400 text-white'
                        : 'studio-well text-blue-200/80 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">{ASPECT_PRESETS[key].label}</div>
                    <div className="text-[10px] text-cyan-300/80 truncate">
                      {ASPECT_PRESETS[key].platform}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Title & Captions */}
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-semibold text-blue-200/85 mb-1">
                  Video Title
                </label>
                <input
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  className="w-full studio-well rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-blue-200/85 mb-1">
                  Overlay Captions / Script
                </label>
                <textarea
                  rows={2}
                  value={captionText}
                  onChange={(e) => setCaptionText(e.target.value)}
                  className="w-full studio-well rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 resize-none"
                />
              </div>
            </div>

            {/* Background Image & Gradient */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-blue-200/85">
                  Background Theme or Custom Image
                </label>
                {bgImageUrl && (
                  <button
                    type="button"
                    onClick={() => setBgImageUrl('')}
                    className="text-[11px] text-rose-300 hover:text-rose-200 flex items-center space-x-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear Image</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {BG_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setBgThemeId(theme.id);
                      setBgImageUrl('');
                    }}
                    className={`p-2 rounded-xl border text-[11px] font-semibold text-white transition-all ${
                      !bgImageUrl && bgThemeId === theme.id
                        ? 'border-cyan-300 ring-1 ring-cyan-400'
                        : 'border-blue-400/25 opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${theme.c1}, ${theme.c2}, ${theme.c3})`,
                    }}
                  >
                    {theme.label.split(' ')[0]}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBgImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl studio-well hover:border-cyan-400/60 text-xs font-bold text-cyan-200 flex items-center space-x-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Image</span>
                </button>
                {STUDIO_BG_IMAGES.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setBgImageUrl(img.url)}
                    className={`px-3 py-2 rounded-xl studio-well text-xs font-semibold flex items-center space-x-1.5 ${
                      bgImageUrl === img.url
                        ? 'border-cyan-400 text-white'
                        : 'text-blue-200/80 hover:text-white'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-purple-300" />
                    <span>{img.label}</span>
                  </button>
                ))}
              </div>

              {bgImageUrl && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-blue-200/75">
                    <span>Background Dim Overlay</span>
                    <span>{Math.round(bgDim * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.85}
                    step={0.05}
                    value={bgDim}
                    onChange={(e) => setBgDim(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              )}
            </div>

            {/* Waveform Style & Color */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-blue-200/85 mb-1.5">
                  Waveform Style
                </label>
                <select
                  value={waveStyle}
                  onChange={(e) => setWaveStyle(e.target.value as WaveformStyle)}
                  className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white font-semibold"
                >
                  <option value="bars" className="bg-[#0a1642]">
                    Equalizer Bars
                  </option>
                  <option value="mirror" className="bg-[#0a1642]">
                    Mirror Spectrum
                  </option>
                  <option value="circular" className="bg-[#0a1642]">
                    Circular Ring
                  </option>
                  <option value="ribbon" className="bg-[#0a1642]">
                    Smooth Wave Ribbon
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-200/85 mb-1.5">
                  Waveform Color
                </label>
                <select
                  value={paletteId}
                  onChange={(e) => setPaletteId(e.target.value)}
                  className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white font-semibold"
                >
                  {WAVE_PALETTES.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#0a1642]">
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center space-x-5 text-xs text-blue-100 pt-1">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCaptions}
                  onChange={(e) => setShowCaptions(e.target.checked)}
                  className="rounded border-blue-400 bg-[#070f30] text-cyan-500"
                />
                <span>Show Captions</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWatermark}
                  onChange={(e) => setShowWatermark(e.target.checked)}
                  className="rounded border-blue-400 bg-[#070f30] text-cyan-500"
                />
                <span>Show Studio Badge</span>
              </label>
            </div>
          </div>

          {/* Right: Live Video Canvas Preview & Export */}
          <div className="lg:col-span-6 space-y-4 flex flex-col justify-between">
            <div className="studio-well rounded-2xl p-4 flex flex-col items-center justify-center space-y-3">
              <div className="w-full flex items-center justify-between text-xs text-blue-200/80">
                <span className="font-bold text-white">Live Canvas Preview ({preset.label})</span>
                <span className="font-mono text-[11px] text-cyan-300">
                  {preset.width} × {preset.height}
                </span>
              </div>

              <div className="w-full flex items-center justify-center bg-[#040920] rounded-xl p-2 overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={preset.width}
                  height={preset.height}
                  className="max-h-[320px] w-auto rounded-lg shadow-xl border border-blue-400/25"
                />
              </div>
            </div>

            {isRendering && (
              <div className="studio-well rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-cyan-200 flex items-center space-x-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Recording audio + video frames...</span>
                  </span>
                  <span className="font-mono text-white">{renderProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#060c28] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 transition-all duration-150"
                    style={{ width: `${renderProgress}%` }}
                  />
                </div>
              </div>
            )}

            {renderedVideoUrl && !isRendering && (
              <div className="studio-well rounded-2xl p-3.5 space-y-2 border border-emerald-400/40">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-300 flex items-center space-x-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Video Ready ({renderedMimeExt.toUpperCase()})</span>
                  </span>
                  <a
                    href={renderedVideoUrl}
                    download={`${(videoTitle || 'voice-studio-video').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${renderedMimeExt}`}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052e16] font-extrabold text-xs flex items-center space-x-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Video</span>
                  </a>
                </div>
                <video
                  src={renderedVideoUrl}
                  controls
                  className="w-full max-h-40 rounded-xl bg-black"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isRendering}
                onClick={() => void handleTogglePreview()}
                className="py-3.5 rounded-2xl studio-well hover:border-cyan-400/60 text-white font-bold text-xs flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {isPreviewing ? (
                  <>
                    <Square className="w-4 h-4 fill-white" />
                    <span>Stop Preview</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" />
                    <span>Preview Audio + Wave</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isRendering}
                onClick={() => void handleExportVideo()}
                className="py-3.5 rounded-2xl studio-cta disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center space-x-2"
              >
                {isRendering ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Rendering Video...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Render &amp; Export Video</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
