/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Headphones,
  Play,
  Pause,
  Square,
  Volume2,
  Download,
  Copy,
  Check,
  Sparkles,
  Globe,
  Loader2,
  SlidersHorizontal,
  BookOpen,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, GenerationHistoryItem, DemoToast } from '../types';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';
import { downloadWavFile, playDemoSpeech, stopDemoAudio } from '../utils/audioDemo';

export interface VoiceReaderPrefill {
  text: string;
  languageCode?: string;
  sourceText?: string;
}

interface VoiceReaderTabProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  prefill?: VoiceReaderPrefill | null;
  onClearPrefill?: () => void;
  onOpenDictionary: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const READER_VOICES = [
  { id: 'Kore', label: 'Kore — Clear & Balanced' },
  { id: 'Puck', label: 'Puck — Bright & Energetic' },
  { id: 'Charon', label: 'Charon — Deep Narrator' },
  { id: 'Fenrir', label: 'Fenrir — Confident & Bold' },
  { id: 'Zephyr', label: 'Zephyr — Soft & Warm' },
] as const;

const READING_STYLES = [
  { id: 'Clear, natural, articulate reader', label: 'Clear & Natural' },
  { id: 'Slow, patient language-learner pronunciation coach', label: 'Learner Pace (Clear Syllables)' },
  { id: 'Warm, engaging audiobook storyteller', label: 'Storyteller' },
  { id: 'Crisp professional broadcast anchor', label: 'Broadcast Anchor' },
] as const;

const SAMPLE_PRESETS = [
  {
    label: 'Amharic Greeting',
    langCode: 'am',
    text: 'ሰላም እንዴት ነህ? ዛሬ ቀኑ ውብ ነው። ወደ ቮይስ AI ስቱዲዮ እንኳን በደህና መጡ።',
  },
  {
    label: 'Afaan Oromo',
    langCode: 'om',
    text: 'Akkam jirta? Har’a guyyaan baay’ee bareedaadha. Baga gara Voice AI Studio nagaan dhuftan.',
  },
  {
    label: 'English Story',
    langCode: 'en',
    text: 'Welcome to Voice Reader. Paste any converted language text here and listen to each sentence read aloud clearly.',
  },
  {
    label: 'French Phrase',
    langCode: 'fr',
    text: 'Bonjour et bienvenue. Voici votre texte traduit lu à haute voix avec une clarté naturelle.',
  },
];

function splitIntoSentences(raw: string): string[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(/(?<=[.!?።።\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
}

export const VoiceReaderTab: React.FC<VoiceReaderTabProps> = ({
  onAddHistory,
  prefill,
  onClearPrefill,
  onOpenDictionary,
  notify,
}) => {
  const [targetLang, setTargetLang] = useState<Language>(
    () => LANGUAGES.find((l) => l.code === 'en') ?? LANGUAGES[0]
  );
  const [text, setText] = useState(
    'Hello, how are you? Welcome to Voice Reader. Type or paste any translated language text here to hear it read aloud clearly.'
  );
  const [sourceReference, setSourceReference] = useState('');
  const [voiceName, setVoiceName] = useState<string>('Kore');
  const [readingStyle, setReadingStyle] = useState<string>(READING_STYLES[0].id);
  const [speed, setSpeed] = useState<number>(1.0);

  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [waveTick, setWaveTick] = useState(0);

  const sentences = useMemo(() => splitIntoSentences(text), [text]);

  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const sequenceCancelledRef = useRef(false);
  const lastAudioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.text) {
      setText(prefill.text);
    }
    if (prefill.sourceText) {
      setSourceReference(prefill.sourceText);
    } else {
      setSourceReference('');
    }
    if (prefill.languageCode) {
      const found = LANGUAGES.find((l) => l.code === prefill.languageCode);
      if (found) setTargetLang(found);
    }
    onClearPrefill?.();
  }, [prefill]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setWaveTick((t) => t + 1);
    }, 120);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const stopReading = () => {
    sequenceCancelledRef.current = true;
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    stopDemoAudio();
    if (htmlAudioRef.current) {
      try {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      htmlAudioRef.current = null;
    }
    setIsLoadingAudio(false);
    setIsPlaying(false);
    setActiveSentenceIdx(null);
  };

  useEffect(() => {
    return () => {
      stopReading();
    };
  }, []);

  const fetchOrGetAudioUrl = async (
    segmentText: string,
    signal: AbortSignal
  ): Promise<string | null> => {
    const cacheKey = `${targetLang.code}:${voiceName}:${readingStyle}:${segmentText}`;
    const cached = audioCacheRef.current.get(cacheKey);
    if (cached) return cached;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: segmentText,
          language: targetLang.name,
          voiceName,
          style: readingStyle,
        }),
        signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) return null;
      const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      audioCacheRef.current.set(cacheKey, url);
      return url;
    } catch {
      return null;
    }
  };

  const playSingleSegment = (
    segmentText: string,
    idx: number | null,
    controller: AbortController
  ): Promise<void> => {
    return new Promise((resolve) => {
      void (async () => {
        if (sequenceCancelledRef.current || controller.signal.aborted) {
          resolve();
          return;
        }
        setActiveSentenceIdx(idx);
        setIsLoadingAudio(true);

        const dataUrl = await fetchOrGetAudioUrl(segmentText, controller.signal);
        if (sequenceCancelledRef.current || controller.signal.aborted) {
          setIsLoadingAudio(false);
          resolve();
          return;
        }

        if (dataUrl) {
          lastAudioUrlRef.current = dataUrl;
          const audio = new Audio(dataUrl);
          audio.playbackRate = speed;
          htmlAudioRef.current = audio;
          setIsLoadingAudio(false);
          setIsPlaying(true);

          audio.onended = () => {
            htmlAudioRef.current = null;
            resolve();
          };
          audio.onerror = () => {
            htmlAudioRef.current = null;
            resolve();
          };
          audio.play().catch(() => {
            htmlAudioRef.current = null;
            resolve();
          });
          return;
        }

        // Offline / unconfigured fallback
        setIsLoadingAudio(false);
        setIsPlaying(true);
        const estDur = Math.max(2, Math.min(12, Math.ceil(segmentText.length / 15)));
        playDemoSpeech({
          text: segmentText,
          langCode: targetLang.code,
          speed,
          baseFreq: 185,
          durationSec: estDur,
          onEnded: () => resolve(),
        });
      })();
    });
  };

  const handleReadAll = async () => {
    const clean = text.trim();
    if (!clean) {
      notify('Enter or paste text to read aloud first.', 'error');
      return;
    }
    if (isPlaying || isLoadingAudio) {
      stopReading();
      return;
    }

    stopReading();
    sequenceCancelledRef.current = false;
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    // For short passages (<= 400 chars), read as one smooth neural clip for natural flow
    if (clean.length <= 400) {
      await playSingleSegment(clean, sentences.length === 1 ? 0 : null, controller);
    } else {
      for (let i = 0; i < sentences.length; i++) {
        if (sequenceCancelledRef.current || controller.signal.aborted) break;
        await playSingleSegment(sentences[i], i, controller);
      }
    }

    if (!sequenceCancelledRef.current) {
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setActiveSentenceIdx(null);

      const estDur = Math.max(3, Math.min(20, Math.ceil(clean.length / 15)));
      onAddHistory({
        id: 'reader-' + Date.now(),
        title: `Voice Reader (${targetLang.name.split(' ')[0]})`,
        category: 'TTS',
        text: clean.slice(0, 140),
        voiceName,
        voiceAvatar:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
        language: targetLang.name,
        emotion: 'Clear',
        badge: 'Voice Reader',
        speed,
        pitch: 0,
        duration: `0:${estDur.toString().padStart(2, '0')}`,
        durationSec: estDur,
        createdAt: 'Just now',
        favorite: false,
      });
    }
  };

  const handleReadSentence = async (idx: number) => {
    const seg = sentences[idx];
    if (!seg) return;

    if (isPlaying && activeSentenceIdx === idx) {
      stopReading();
      return;
    }

    stopReading();
    sequenceCancelledRef.current = false;
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    await playSingleSegment(seg, idx, controller);
    if (!sequenceCancelledRef.current) {
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setActiveSentenceIdx(null);
    }
  };

  const handleDownloadWav = async () => {
    const clean = text.trim();
    if (!clean) {
      notify('Enter text first before downloading.', 'error');
      return;
    }

    if (lastAudioUrlRef.current) {
      const a = document.createElement('a');
      a.href = lastAudioUrlRef.current;
      a.download = `voice-reader-${targetLang.code}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notify(`Downloaded WAV audio (${targetLang.name.split(' ')[0]}).`, 'success');
      return;
    }

    downloadWavFile(`voice-reader-${targetLang.code}.wav`, {
      durationSec: Math.max(3, Math.min(16, Math.ceil(clean.length / 15))),
      speed,
      seedText: clean,
    });
    notify(`Downloaded WAV audio (${targetLang.name.split(' ')[0]}).`, 'success');
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 pb-24">
      {/* Banner */}
      <div className="relative rounded-3xl studio-banner p-6 md:p-8 overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <Headphones className="w-8 h-8 text-cyan-300" />
              <span>Voice Reader (Read Aloud)</span>
            </h2>
            <span className="text-[11px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 px-2.5 py-0.5 rounded-full">
              Neural Speech Reader
            </span>
          </div>
          <p className="text-blue-100/90 text-sm max-w-2xl">
            Read any converted or translated language aloud with adjustable pace, neural voices, and sentence-by-sentence playback.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenDictionary}
          className="relative z-10 flex items-center space-x-2 bg-[#0a184b]/90 hover:bg-[#10246d] border border-cyan-400/45 px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold text-cyan-200 hover:text-white transition-all shrink-0"
        >
          <BookOpen className="w-4 h-4 text-amber-300" />
          <span>Translate in Dictionary</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Input & Sentence Reader */}
        <div className="lg:col-span-7 space-y-6">
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <Globe className="w-4 h-4 text-cyan-300" />
                <span>Text to Read Aloud</span>
              </label>
              <div className="flex items-center space-x-2">
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      stopReading();
                      setText(preset.text);
                      setSourceReference('');
                      const lang = LANGUAGES.find((l) => l.code === preset.langCode);
                      if (lang) setTargetLang(lang);
                    }}
                    className="px-2.5 py-1 rounded-xl studio-well text-[11px] font-semibold text-cyan-200 hover:border-cyan-400/60 transition-all"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {sourceReference && (
              <div className="studio-well rounded-2xl px-4 py-2.5 text-xs text-blue-200/85 flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-amber-300">Original word:</strong> {sourceReference}
                </span>
                <button
                  type="button"
                  onClick={() => setSourceReference('')}
                  className="text-[11px] text-blue-300 hover:text-white shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                lastAudioUrlRef.current = null;
              }}
              rows={5}
              placeholder="Paste or type your converted language text here..."
              className="w-full studio-well rounded-2xl p-4 text-sm text-white placeholder-blue-200/50 focus:outline-none focus:border-cyan-400 resize-none leading-relaxed"
            />

            <div className="flex items-center justify-between text-xs text-blue-200/75">
              <span>
                {text.trim().length} characters • {sentences.length} sentence
                {sentences.length === 1 ? '' : 's'}
              </span>
              {text && (
                <button
                  type="button"
                  onClick={() => {
                    stopReading();
                    setText('');
                    lastAudioUrlRef.current = null;
                  }}
                  className="text-blue-200 hover:text-white"
                >
                  Clear text
                </button>
              )}
            </div>
          </div>

          {/* Interactive Sentence-by-Sentence Cards */}
          {sentences.length > 0 && (
            <div className="studio-card rounded-3xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Sentence-by-Sentence Voice Playback
                </h3>
                <span className="text-[11px] text-cyan-300/80">
                  Tap any sentence to hear it read aloud
                </span>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                {sentences.map((seg, idx) => {
                  const isActive = activeSentenceIdx === idx && (isPlaying || isLoadingAudio);
                  return (
                    <button
                      key={`${idx}-${seg.slice(0, 16)}`}
                      type="button"
                      onClick={() => void handleReadSentence(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                        isActive
                          ? 'bg-gradient-to-r from-cyan-500/20 via-blue-600/20 to-indigo-600/20 border-cyan-400 shadow-md'
                          : 'studio-well hover:border-cyan-400/50'
                      }`}
                    >
                      <div className="flex items-start space-x-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            isActive
                              ? 'bg-cyan-500 text-white'
                              : 'bg-blue-500/20 text-cyan-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <p className="text-xs sm:text-sm text-slate-100 leading-relaxed break-words">
                          {seg}
                        </p>
                      </div>
                      <span className="shrink-0 p-1.5 rounded-xl bg-blue-500/20 text-cyan-300">
                        {isActive && isLoadingAudio ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isActive && isPlaying ? (
                          <Square className="w-4 h-4 fill-current" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Voice Reader Controls & Player */}
        <div className="lg:col-span-5 space-y-6">
          <div className="studio-card rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-blue-500/20">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-5 h-5 text-cyan-300" />
                <h3 className="text-base font-bold text-white">Voice Controls</h3>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full font-semibold border border-emerald-400/40">
                Ready to Read
              </span>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-blue-200/80">
                  Target Reading Language
                </label>
                <SearchableLanguageSelect
                  selected={targetLang}
                  onSelect={(l) => {
                    setTargetLang(l);
                    lastAudioUrlRef.current = null;
                  }}
                  placeholder="Search reading language..."
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-blue-200/80">Neural Voice</label>
                <select
                  value={voiceName}
                  onChange={(e) => {
                    setVoiceName(e.target.value);
                    lastAudioUrlRef.current = null;
                  }}
                  className="w-full studio-well rounded-2xl px-3.5 py-3 text-xs text-white font-semibold focus:outline-none focus:border-cyan-400"
                >
                  {READER_VOICES.map((v) => (
                    <option key={v.id} value={v.id} className="bg-[#0a1642]">
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-blue-200/80">Reading Style</label>
                <select
                  value={readingStyle}
                  onChange={(e) => {
                    setReadingStyle(e.target.value);
                    lastAudioUrlRef.current = null;
                  }}
                  className="w-full studio-well rounded-2xl px-3.5 py-3 text-xs text-white font-semibold focus:outline-none focus:border-cyan-400"
                >
                  {READING_STYLES.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#0a1642]">
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-blue-200/80">Reading Speed</span>
                  <span className="font-mono font-bold text-cyan-300">{speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={speed}
                  onChange={(e) => {
                    const nextSpeed = parseFloat(e.target.value);
                    setSpeed(nextSpeed);
                    if (htmlAudioRef.current) {
                      htmlAudioRef.current.playbackRate = nextSpeed;
                    }
                  }}
                  className="w-full"
                />
                <div className="flex justify-between text-[10px] text-blue-200/60">
                  <span>0.70x Slower</span>
                  <span>1.00x Normal</span>
                  <span>1.40x Faster</span>
                </div>
              </div>
            </div>

            {/* Waveform Visualizer */}
            <div className="studio-well rounded-2xl p-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void handleReadAll()}
                className="w-12 h-12 rounded-2xl studio-cta text-white flex items-center justify-center shrink-0"
                title={isPlaying ? 'Stop reading' : 'Read all aloud'}
              >
                {isLoadingAudio ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-white" />
                ) : (
                  <Play className="w-5 h-5 fill-white ml-0.5" />
                )}
              </button>

              <div className="flex items-center space-x-1.5 h-12 flex-1 justify-center">
                {Array.from({ length: 22 }).map((_, i) => {
                  const h = isPlaying
                    ? 10 + Math.abs(Math.sin(i * 0.75 + waveTick * 0.7)) * 28
                    : 8 + Math.abs(Math.sin(i * 0.45)) * 18;
                  return (
                    <div
                      key={i}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        isPlaying
                          ? 'bg-gradient-to-t from-cyan-400 via-blue-500 to-purple-400'
                          : 'bg-blue-500/40'
                      }`}
                      style={{ height: `${h}px` }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleReadAll()}
                className="w-full py-4 rounded-2xl studio-cta text-white font-bold text-sm flex items-center justify-center space-x-2"
              >
                {isLoadingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Preparing Neural Voice...</span>
                  </>
                ) : isPlaying ? (
                  <>
                    <Square className="w-4 h-4 fill-white" />
                    <span>Stop Reading</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Read All Aloud ({targetLang.name.split(' ')[0]})</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!text.trim()) return;
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(text).catch(() => {});
                    }
                    setCopied(true);
                    notify('Copied text to clipboard!', 'success');
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="py-3 rounded-2xl studio-well hover:bg-blue-500/20 text-white font-bold text-xs border border-blue-400/35 flex items-center justify-center space-x-1.5"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-cyan-300" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Text'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadWav()}
                  className="py-3 rounded-2xl bg-[#112259] hover:bg-[#172d73] text-blue-100 font-bold text-xs border border-blue-400/35 flex items-center justify-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Save WAV</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
