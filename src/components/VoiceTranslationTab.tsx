import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRightLeft,
  Mic,
  Upload,
  Link as LinkIcon,
  Play,
  Pause,
  Download,
  Volume2,
  Check,
  Globe,
  Sparkles,
  Square,
  AlertCircle,
  Copy,
  FileText,
  Headphones,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, GenerationHistoryItem, DemoToast } from '../types';
import { TranslationPrefill } from '../App';
import {
  demoTranslateText,
  downloadTextFile,
  downloadWavFile,
  generateDemoTranscript,
  playDemoSpeech,
  stopDemoAudio,
} from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface VoiceTranslationTabProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  prefill?: TranslationPrefill | null;
  onClearPrefill?: () => void;
  onSendToVoiceReader?: (text: string, languageCode?: string, sourceText?: string) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

export const VoiceTranslationTab: React.FC<VoiceTranslationTabProps> = ({
  onAddHistory,
  prefill,
  onClearPrefill,
  onSendToVoiceReader,
  notify,
}) => {
  const [sourceLang, setSourceLang] = useState<Language>(LANGUAGES[0]); // Amharic
  const [targetLang, setTargetLang] = useState<Language>(
    () => LANGUAGES.find((l) => l.code === 'en') ?? LANGUAGES[0]
  ); // English

  const [inputMethod, setInputMethod] = useState<'record' | 'upload' | 'url'>('record');
  const [audioUrlInput, setAudioUrlInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [uploadedAudioName, setUploadedAudioName] = useState('');

  const [isTranslating, setIsTranslating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(4);

  const [originalText, setOriginalText] = useState('ሰላም እንዴት ነህ?');
  const [translatedText, setTranslatedText] = useState('Hello, how are you?');

  const [voice, setVoice] = useState('Neural Voice');
  const [style, setStyle] = useState('Friendly');
  const [speed, setSpeed] = useState('1.0x');
  const [errorMsg, setErrorMsg] = useState('');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [copiedTranslation, setCopiedTranslation] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.text) {
      setOriginalText(prefill.text);
      const src = LANGUAGES.find((l) => l.code === prefill.sourceCode) ?? sourceLang;
      setSourceLang(src);
      const tgt = src.code === targetLang.code ? LANGUAGES.find((l) => l.code !== src.code)! : targetLang;
      setTargetLang(tgt);
      setTranslatedText(demoTranslateText(prefill.text, src.code, tgt.code, tgt.name));
    }
    onClearPrefill?.();
  }, [prefill]);

  useEffect(() => {
    if (isPlaying) {
      playTimerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 0.1;
        });
      }, 100);
    } else if (playTimerRef.current) {
      clearInterval(playTimerRef.current);
    }
    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying, duration]);

  useEffect(() => {
    let recTimer: number | null = null;
    if (isRecording) {
      recTimer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    }
    return () => {
      if (recTimer) clearInterval(recTimer);
    };
  }, [isRecording]);

  useEffect(() => {
    return () => {
      stopDemoAudio();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, []);

  const parseSpeedNumber = () => parseFloat(speed.replace('x', '')) || 1.0;

  const playTranslatedSpeech = (spokenText: string, dur: number) => {
    setIsPlaying(true);
    setCurrentTime(0);
    playDemoSpeech({
      text: spokenText,
      langCode: targetLang.code,
      speed: parseSpeedNumber(),
      baseFreq: voice.includes('Selam') ? 220 : 165,
      durationSec: dur,
      onEnded: () => {
        setIsPlaying(false);
        setCurrentTime(0);
      },
    });
  };

  const handleTranslate = () => {
    if (!originalText.trim()) {
      setErrorMsg('Please enter, record, or upload speech text to translate.');
      notify('Enter or capture text first.', 'error');
      return;
    }
    setErrorMsg('');
    stopDemoAudio();
    setIsTranslating(true);
    setIsPlaying(false);

    window.setTimeout(() => {
      const result = demoTranslateText(
        originalText,
        sourceLang.code,
        targetLang.code,
        targetLang.name.split(' ')[0]
      );
      const estDur = Math.max(3, Math.min(10, Math.round(result.length / 16)));
      setDuration(estDur);
      setTranslatedText(result);
      setIsTranslating(false);

      onAddHistory({
        id: 'trans-' + Date.now(),
        title: `Voice Translation (${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]})`,
        category: 'Translation',
        text: `${originalText.slice(0, 50)} → ${result.slice(0, 70)}`,
        voiceName: voice,
        voiceAvatar:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
        language: `${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]}`,
        emotion: style,
        badge: `${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]}`,
        speed: parseSpeedNumber(),
        pitch: 0,
        duration: `0:0${estDur}`,
        durationSec: estDur,
        createdAt: 'Just now',
        favorite: false,
      });

      notify(`Translated ${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]} (Demo Mode).`, 'success');
      playTranslatedSpeech(result, estDur);
    }, 800);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedAudioName(file.name);
    const extracted = generateDemoTranscript(sourceLang.code, file.name);
    setOriginalText(extracted);
    notify(`Loaded "${file.name}" for translation.`, 'success');
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      setIsRecording(false);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      const captured = generateDemoTranscript(sourceLang.code);
      setOriginalText((prev) => (prev && prev !== 'ሰላም እንዴት ነህ?' && recordSeconds > 1 ? prev : captured));
      notify('Captured speech sample in source language.', 'success');
      return;
    }

    setRecordSeconds(0);
    setIsRecording(true);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (typeof SpeechRec === 'function') {
      try {
        const rec = new (SpeechRec as new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onerror: () => void;
          start: () => void;
          stop: () => void;
        })();
        rec.lang = sourceLang.code === 'am' ? 'am-ET' : sourceLang.code;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let collected = '';
          for (let i = 0; i < event.results.length; i++) {
            collected += event.results[i][0].transcript + ' ';
          }
          if (collected.trim()) {
            setOriginalText(collected.trim());
          }
        };
        rec.onerror = () => {};
        rec.start();
        recognitionRef.current = rec;
      } catch {
        // fallback cleanly
      }
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
      } catch {
        // fallback cleanly to demo simulation
      }
    }
    notify(`Recording ${sourceLang.name.split(' ')[0]} speech... Click again to stop.`, 'info');
  };

  const handleLoadUrl = () => {
    if (!audioUrlInput.trim()) {
      notify('Paste a valid audio URL first.', 'error');
      return;
    }
    setOriginalText(generateDemoTranscript(sourceLang.code, audioUrlInput.trim()));
    notify('Loaded URL audio transcript (Demo Mode).', 'success');
  };

  const handleDownload = () => {
    if (!translatedText.trim()) {
      notify('Translate content first before downloading.', 'error');
      return;
    }
    downloadWavFile(`voice-translation-${targetLang.code}.wav`, {
      durationSec: duration,
      speed: parseSpeedNumber(),
      seedText: translatedText,
    });
    notify(`Downloaded translated WAV audio (${targetLang.name.split(' ')[0]}).`, 'success');
  };

  const formatClock = (sec: number) => `0:${Math.floor(sec).toString().padStart(2, '0')}`;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 mb-4 md:mb-0">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <Globe className="w-8 h-8 text-cyan-300" />
              <span>Voice Translation</span>
            </h2>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
              Demo Mode
            </span>
          </div>
          <p className="text-blue-100/90 text-sm">
            Enter, record, or upload speech in one language and synthesize translated voice in another.
          </p>
        </div>

        <div className="relative z-10 flex items-center space-x-2 bg-[#0a184b]/90 border border-cyan-400/40 px-4 py-2.5 rounded-2xl shadow-xl">
          <Globe className="w-4 h-4 text-cyan-300" />
          <span className="text-xs font-bold text-white tracking-wide">{LANGUAGES.length} World Languages</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1 & 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-11 gap-4 items-center">
            {/* Source Language */}
            <div className="sm:col-span-5 studio-card rounded-3xl p-5 space-y-2 relative">
              <div className="flex items-center space-x-2 text-xs font-bold text-blue-200/80">
                <span className="w-5 h-5 rounded-md bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center text-[10px]">
                  1
                </span>
                <span>Source Language</span>
              </div>
              <SearchableLanguageSelect
                selected={sourceLang}
                onSelect={(lang) => setSourceLang(lang)}
                placeholder="Search source language..."
              />
            </div>

            {/* Swap Button */}
            <div className="sm:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  const prevSrc = sourceLang;
                  const prevOrig = originalText;
                  setSourceLang(targetLang);
                  setTargetLang(prevSrc);
                  setOriginalText(translatedText);
                  setTranslatedText(prevOrig);
                }}
                className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/40 hover:scale-105 transition-transform"
                title="Swap languages"
              >
                <ArrowRightLeft className="w-5 h-5" />
              </button>
            </div>

            {/* Target Language */}
            <div className="sm:col-span-5 studio-card rounded-3xl p-5 space-y-2 relative">
              <div className="flex items-center space-x-2 text-xs font-bold text-blue-200/80">
                <span className="w-5 h-5 rounded-md bg-gradient-to-tr from-blue-500 to-purple-600 text-white flex items-center justify-center text-[10px]">
                  2
                </span>
                <span>Target Language</span>
              </div>
              <SearchableLanguageSelect
                selected={targetLang}
                onSelect={(lang) => setTargetLang(lang)}
                placeholder="Search target language..."
              />
            </div>
          </div>

          {/* Step 3 */}
          <div className="studio-card rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  3
                </span>
                <span>Enter Text or Audio Input</span>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2 studio-well p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => setInputMethod('record')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                  inputMethod === 'record'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Record</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMethod('upload')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                  inputMethod === 'upload'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMethod('url')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                  inputMethod === 'url'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Paste URL</span>
              </button>
            </div>

            {inputMethod === 'record' && (
              <div
                onClick={handleToggleRecord}
                className="studio-well rounded-2xl p-6 text-center relative overflow-hidden flex flex-col items-center justify-center space-y-3 cursor-pointer hover:border-cyan-400/50"
              >
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg ${
                    isRecording
                      ? 'bg-rose-500 animate-pulse ring-4 ring-rose-300/40'
                      : 'bg-gradient-to-tr from-cyan-400 via-blue-600 to-purple-600 ring-4 ring-cyan-300/40'
                  }`}
                >
                  {isRecording ? (
                    <Square className="w-6 h-6 text-white fill-white" />
                  ) : (
                    <Mic className="w-7 h-7 text-white" />
                  )}
                </div>
                <div>
                  <h4 className="text-white font-bold text-sm">
                    {isRecording ? `Recording (${recordSeconds}s)... Click to Finish` : 'Click to Record Source Speech'}
                  </h4>
                  <p className="text-xs text-blue-200/75 mt-0.5">
                    Or type/edit your source text below directly
                  </p>
                </div>
              </div>
            )}

            {inputMethod === 'upload' && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-cyan-400/40 hover:border-cyan-300 rounded-2xl p-6 text-center studio-well space-y-2 transition-all"
                >
                  <Upload className="w-7 h-7 text-cyan-300 mx-auto" />
                  <p className="text-xs font-bold text-white">
                    {uploadedAudioName ? `Loaded: ${uploadedAudioName}` : 'Click to Upload Audio File'}
                  </p>
                  <p className="text-[11px] text-blue-200/70">MP3, WAV, M4A, MP4</p>
                </button>
              </div>
            )}

            {inputMethod === 'url' && (
              <div className="studio-well rounded-2xl p-4 flex items-center space-x-2">
                <input
                  type="url"
                  value={audioUrlInput}
                  onChange={(e) => setAudioUrlInput(e.target.value)}
                  placeholder="https://example.com/sample-audio.mp3"
                  className="flex-1 bg-transparent text-xs text-white placeholder-blue-200/50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleLoadUrl}
                  className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-bold shrink-0"
                >
                  Load URL
                </button>
              </div>
            )}

            {/* Editable Source Script */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-blue-200/80">
                  Source Script ({sourceLang.name})
                </label>
                {originalText && (
                  <button
                    type="button"
                    onClick={() => setOriginalText('')}
                    className="text-[11px] text-blue-200/70 hover:text-white transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                value={originalText}
                onChange={(e) => {
                  setOriginalText(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                rows={3}
                placeholder="Type or paste text to translate..."
                className="w-full studio-well rounded-2xl p-3.5 text-sm text-white placeholder-blue-200/50 focus:outline-none focus:border-cyan-400 resize-none"
              />
              {errorMsg && (
                <div className="flex items-center space-x-2 text-xs text-rose-300 bg-rose-500/15 border border-rose-400/35 px-3 py-2 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>
          </div>

          {/* Step 4 */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <label className="text-sm font-bold text-white flex items-center space-x-2">
              <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-purple-500 to-fuchsia-600 text-white flex items-center justify-center text-xs font-bold">
                4
              </span>
              <span>Voice &amp; Style Settings</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">Voice:</label>
                <select
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="w-full studio-well rounded-2xl p-3 text-xs text-white font-medium focus:outline-none"
                >
                  <option value="Neural Voice" className="bg-[#0a1642]">
                    Neural Voice
                  </option>
                  <option value="Selam Pro" className="bg-[#0a1642]">
                    Selam Pro
                  </option>
                  <option value="Marcus HD" className="bg-[#0a1642]">
                    Marcus HD
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">Style:</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full studio-well rounded-2xl p-3 text-xs text-white font-medium focus:outline-none"
                >
                  <option value="Friendly" className="bg-[#0a1642]">
                    Friendly
                  </option>
                  <option value="Professional" className="bg-[#0a1642]">
                    Professional
                  </option>
                  <option value="Energetic" className="bg-[#0a1642]">
                    Energetic
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">Speed:</label>
                <select
                  value={speed}
                  onChange={(e) => setSpeed(e.target.value)}
                  className="w-full studio-well rounded-2xl p-3 text-xs text-white font-medium focus:outline-none"
                >
                  <option value="1.0x" className="bg-[#0a1642]">
                    1.0x
                  </option>
                  <option value="1.2x" className="bg-[#0a1642]">
                    1.2x
                  </option>
                  <option value="0.9x" className="bg-[#0a1642]">
                    0.9x
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="studio-card rounded-3xl p-6 flex flex-col justify-between min-h-[500px]">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-blue-500/20">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Translation Result</h3>
                </div>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full font-semibold border border-emerald-400/40 flex items-center space-x-1">
                  <span>{isTranslating ? 'Translating...' : 'Demo Ready'}</span>
                  <Check className="w-3 h-3" />
                </span>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-blue-200/80">
                  Original ({sourceLang.name}):
                </span>
                <div className="studio-well rounded-2xl p-4 text-sm text-slate-100 font-medium">
                  {originalText || '—'}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-purple-200/85">
                    Translated ({targetLang.name}):
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!translatedText.trim()) return;
                        if (navigator.clipboard?.writeText) {
                          navigator.clipboard.writeText(translatedText).catch(() => {});
                        }
                        setCopiedTranslation(true);
                        notify('Translated text copied to clipboard!', 'success');
                        setTimeout(() => setCopiedTranslation(false), 2000);
                      }}
                      className="text-[11px] text-cyan-300 hover:text-white flex items-center space-x-1"
                    >
                      {copiedTranslation ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedTranslation ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!translatedText.trim()) return;
                        downloadTextFile(`translation-${targetLang.code}.txt`, translatedText);
                        notify('Downloaded translated TXT file!', 'success');
                      }}
                      className="text-[11px] text-blue-200 hover:text-white flex items-center space-x-1"
                    >
                      <FileText className="w-3 h-3" />
                      <span>TXT</span>
                    </button>
                  </div>
                </div>
                <textarea
                  value={translatedText}
                  onChange={(e) => setTranslatedText(e.target.value)}
                  rows={3}
                  className="w-full bg-[#12164a]/90 border border-purple-400/35 rounded-2xl p-4 text-sm text-cyan-200 font-medium focus:outline-none focus:border-purple-400 resize-none"
                />
              </div>

              <div className="studio-well rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => {
                      if (isPlaying) {
                        stopDemoAudio();
                        setIsPlaying(false);
                      } else {
                        playTranslatedSpeech(translatedText, duration);
                      }
                    }}
                    className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/35"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-white" />
                    ) : (
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    )}
                  </button>
                  <div className="flex items-center space-x-1.5 h-10">
                    {Array.from({ length: 24 }).map((_, i) => {
                      const active = i / 24 <= currentTime / duration;
                      const h = isPlaying
                        ? 14 + Math.abs(Math.sin(i * 0.8 + currentTime * 7)) * 22
                        : Math.sin(i * 0.4) * 16 + 16;
                      return (
                        <div
                          key={i}
                          className={`w-1 rounded-full transition-all duration-150 ${
                            active
                              ? 'bg-gradient-to-t from-cyan-400 via-blue-500 to-fuchsia-400'
                              : 'bg-blue-500/40'
                          }`}
                          style={{ height: `${h}px` }}
                        />
                      );
                    })}
                  </div>
                  <Volume2 className="w-5 h-5 text-blue-200" />
                  <button onClick={handleDownload} className="text-blue-200 hover:text-white" title="Download WAV">
                    <Download className="w-5 h-5" />
                  </button>
                </div>
                <div className="text-right text-[11px] font-mono text-cyan-300">
                  {formatClock(currentTime)} / {formatClock(duration)}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-6">
              <button
                onClick={handleTranslate}
                disabled={isTranslating}
                className="w-full py-4 rounded-2xl studio-cta text-white font-bold text-sm transition-all flex items-center justify-center space-x-2"
              >
                {isTranslating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Translating &amp; Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Translate &amp; Play</span>
                  </>
                )}
              </button>

              {onSendToVoiceReader && (
                <button
                  type="button"
                  onClick={() => {
                    if (!translatedText.trim()) {
                      notify('Translate content first before opening Voice Reader.', 'error');
                      return;
                    }
                    onSendToVoiceReader(translatedText, targetLang.code, originalText);
                  }}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500/20 to-cyan-500/20 hover:from-sky-500/30 hover:to-cyan-500/30 text-cyan-200 hover:text-white font-bold text-xs border border-cyan-400/40 flex items-center justify-center space-x-2 transition-all"
                >
                  <Headphones className="w-4 h-4 text-cyan-300" />
                  <span>Open in Voice Reader (Read Aloud)</span>
                </button>
              )}

              <button
                onClick={handleDownload}
                className="w-full py-3.5 rounded-2xl bg-[#112259] hover:bg-[#172d73] text-blue-100 font-bold text-xs border border-blue-400/35 flex items-center justify-center space-x-2 transition-all shadow-md"
              >
                <Download className="w-4 h-4 text-cyan-300" />
                <span>Download Translated WAV</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
