import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Mic,
  Play,
  Pause,
  Square,
  Copy,
  Check,
  Download,
  Share2,
  ChevronDown,
  Lightbulb,
  Languages as LanguagesIcon,
  FileAudio,
  AlertCircle,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, GenerationHistoryItem, DemoToast } from '../types';
import { downloadTextFile, generateDemoTranscript } from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface SpeechToTextTabProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  onSendToTranslation: (text: string, sourceCode?: string) => void;
  defaultLangCode?: string;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

export const SpeechToTextTab: React.FC<SpeechToTextTabProps> = ({
  onAddHistory,
  onSendToTranslation,
  defaultLangCode,
  notify,
}) => {
  const [activeTab, setActiveTab] = useState<'record' | 'upload'>('record');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [micModeNote, setMicModeNote] = useState<string>('');
  const [isTranscribing, setIsTranscribing] = useState(false);

  const initialLang = LANGUAGES.find((l) => l.code === defaultLangCode) ?? LANGUAGES[0];
  const [selectedLang, setSelectedLang] = useState<Language>(initialLang);
  const [audioQuality, setAudioQuality] = useState('High');
  const [isQualityOpen, setIsQualityOpen] = useState(false);

  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    sizeLabel: string;
    url: string;
  } | null>(null);

  const [transcript, setTranscript] = useState(
    'ይህ የሰንሰለ ድምፅ ትራንስክሪፕት ድምፅ ነው። አሁን በቀላሉ ወደ ጽሁፍ ተቀይሯል!'
  );
  const [lastDurationLabel, setLastDurationLabel] = useState('00:00:08');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const qualityMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (qualityMenuRef.current && !qualityMenuRef.current.contains(e.target as Node)) {
        setIsQualityOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsQualityOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Timer counter while recording
  useEffect(() => {
    let interval: number | null = null;
    if (isRecording && !isPaused) {
      interval = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording, isPaused]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainingSecs = sec % 60;
    return `00:${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`;
  };

  const saveTranscriptToHistory = (textResult: string, sourceLabel: string, secCount: number) => {
    const cleanDuration = `0:${Math.max(3, secCount).toString().padStart(2, '0')}`;
    onAddHistory({
      id: 'stt-' + Date.now(),
      title: 'Speech to Text Transcription',
      category: 'STT',
      text: textResult.slice(0, 120) + (textResult.length > 120 ? '...' : ''),
      voiceName: sourceLabel,
      voiceAvatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      language: selectedLang.name,
      emotion: `${audioQuality} Quality`,
      badge: `${selectedLang.name.split(' ')[0]} • ${sourceLabel}`,
      speed: 1.0,
      pitch: 0,
      duration: cleanDuration,
      durationSec: Math.max(3, secCount),
      createdAt: 'Just now',
      favorite: false,
    });
  };

  const startRecording = async () => {
    setErrorMsg('');
    setSeconds(0);
    setIsPaused(false);
    setIsRecording(true);
    setMicModeNote('');

    // Attempt live browser SpeechRecognition if present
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
        rec.lang = selectedLang.code === 'am' ? 'am-ET' : `${selectedLang.code}-${selectedLang.code.toUpperCase()}`;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let collected = '';
          for (let i = 0; i < event.results.length; i++) {
            collected += event.results[i][0].transcript + ' ';
          }
          if (collected.trim()) {
            setTranscript(collected.trim());
          }
        };
        rec.onerror = () => {};
        rec.start();
        recognitionRef.current = rec;
      } catch {
        // ignore speech recognition startup issues
      }
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          recorder.start();
          mediaRecorderRef.current = recorder;
        }
        setMicModeNote('Live microphone active (Demo transcription fallback on stop if silent).');
        notify('Microphone recording started.', 'info');
        return;
      } catch {
        // Fallback smoothly to demo mic simulation
      }
    }

    setMicModeNote('Demo Mode: Simulated microphone capture active (real mic permission unavailable).');
    notify('Recording started in Demo Mode simulation.', 'info');
  };

  const stopRecordingAndTranscribe = () => {
    setIsRecording(false);
    setIsPaused(false);
    try {
      mediaRecorderRef.current?.stop();
    } catch {
      // ignore
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    const recordedSec = Math.max(3, seconds);
    setLastDurationLabel(formatTime(recordedSec));
    setIsTranscribing(true);

    window.setTimeout(() => {
      setIsTranscribing(false);
      const demoText = generateDemoTranscript(selectedLang.code, 'Microphone Capture');
      setTranscript((prev) => (prev && seconds > 1 && prev.length > 10 && micModeNote.includes('Live') ? prev : demoText));
      saveTranscriptToHistory(demoText, 'Microphone Capture', recordedSec);
      notify('Transcription completed and saved to History!', 'success');
    }, 800);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    if (uploadedFile?.url) {
      URL.revokeObjectURL(uploadedFile.url);
    }

    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    const objectUrl = URL.createObjectURL(file);
    setUploadedFile({
      name: file.name,
      sizeLabel: `${sizeMb} MB`,
      url: objectUrl,
    });

    setIsTranscribing(true);
    window.setTimeout(() => {
      setIsTranscribing(false);
      const resultText = generateDemoTranscript(selectedLang.code, file.name);
      setTranscript(resultText);
      setLastDurationLabel('00:00:12');
      saveTranscriptToHistory(resultText, file.name, 12);
      notify(`Transcribed "${file.name}" in Demo Mode!`, 'success');
    }, 1000);
  };

  const handleCopy = () => {
    if (!transcript.trim()) {
      setErrorMsg('Transcript is empty.');
      return;
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(transcript).catch(() => {});
    }
    setCopied(true);
    notify('Transcription copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!transcript.trim()) {
      setErrorMsg('Generate or enter a transcription before downloading.');
      return;
    }
    downloadTextFile(`transcript-${selectedLang.code}.txt`, transcript);
    notify('Transcript TXT downloaded!', 'success');
  };

  const handleShare = () => {
    if (!transcript.trim()) {
      setErrorMsg('No transcription to share yet.');
      return;
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(`Transcript (${selectedLang.name}): ${transcript}`).catch(() => {});
    }
    notify('Transcription share text copied to clipboard!', 'info');
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 max-w-xl mb-4 md:mb-0">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <Mic className="w-8 h-8 text-cyan-300" />
              <span>Speech-to-Text</span>
            </h2>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
              Demo Mode
            </span>
          </div>
          <p className="text-blue-100/90 text-sm">
            Record or upload audio and transcribe speech to editable text in any language.
          </p>
        </div>

        <div className="relative z-10 flex items-center space-x-3 bg-[#0a184b]/90 border border-emerald-400/40 px-4 py-2.5 rounded-2xl shadow-xl">
          <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
            <Check className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-white tracking-wide">
            Browser Mic + Demo Transcription
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="studio-card rounded-3xl p-6 space-y-6">
            {/* Top Toggle */}
            <div className="grid grid-cols-2 gap-2 studio-well p-1.5 rounded-2xl">
              <button
                onClick={() => setActiveTab('record')}
                className={`py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-2 ${
                  activeTab === 'record'
                    ? 'bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/35'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>Record Audio</span>
              </button>
              <button
                onClick={() => setActiveTab('upload')}
                className={`py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-2 ${
                  activeTab === 'upload'
                    ? 'bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/35'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Upload File</span>
              </button>
            </div>

            {activeTab === 'record' ? (
              <div className="space-y-6">
                <div className="studio-well rounded-3xl p-8 text-center relative overflow-hidden flex flex-col items-center justify-center space-y-5">
                  <div className="absolute inset-0 bg-blue-500/10 blur-3xl pointer-events-none" />

                  <div className="relative">
                    <div
                      className={`absolute inset-0 rounded-full bg-cyan-400/30 blur-xl ${
                        isRecording && !isPaused ? 'animate-pulse' : ''
                      }`}
                    />
                    <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-cyan-400 via-blue-600 to-purple-600 flex items-center justify-center shadow-[0_0_32px_rgba(56,189,248,0.5)] relative z-10 ring-4 ring-cyan-300/40">
                      <Mic className="w-10 h-10 text-white" />
                    </div>
                  </div>

                  <div>
                    <h4 className="text-white font-bold text-base">
                      {isTranscribing
                        ? 'Transcribing audio...'
                        : isRecording
                        ? isPaused
                          ? 'Paused...'
                          : 'Recording...'
                        : 'Ready to record'}
                    </h4>
                    <p className="text-xl font-mono font-bold text-rose-400 mt-1">{formatTime(seconds)}</p>
                    {micModeNote && <p className="text-[11px] text-amber-200/85 mt-1">{micModeNote}</p>}
                  </div>

                  {/* Waveform Animation */}
                  <div className="flex items-center justify-center space-x-1.5 h-12 w-full">
                    {Array.from({ length: 28 }).map((_, i) => {
                      const factor = Math.sin(i * 0.4) * 0.5 + 0.5;
                      const height =
                        isRecording && !isPaused
                          ? 14 + Math.abs(Math.sin(i * 0.8 + seconds)) * 34
                          : 14 * factor + 8;
                      return (
                        <div
                          key={i}
                          className="w-1.5 bg-gradient-to-t from-cyan-400 via-blue-500 to-fuchsia-400 rounded-full shadow-sm shadow-cyan-400/50 transition-all duration-150"
                          style={{ height: `${height}px` }}
                        />
                      );
                    })}
                  </div>

                  {/* Record / Stop / Pause Controls */}
                  <div className="flex items-center space-x-4 w-full justify-center pt-2">
                    {!isRecording ? (
                      <button
                        onClick={startRecording}
                        disabled={isTranscribing}
                        className="flex-1 max-w-[220px] py-3 px-6 rounded-2xl studio-cta text-white font-bold text-xs shadow-lg flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
                      >
                        <Mic className="w-4 h-4" />
                        <span>Start Recording</span>
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={stopRecordingAndTranscribe}
                          className="flex-1 max-w-[160px] py-3 px-5 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-110 text-white font-bold text-xs shadow-lg shadow-rose-600/40 flex items-center justify-center space-x-2 transition-all"
                        >
                          <Square className="w-4 h-4 fill-white" />
                          <span>Stop &amp; Transcribe</span>
                        </button>
                        <button
                          onClick={() => setIsPaused(!isPaused)}
                          className="flex-1 max-w-[140px] py-3 px-5 rounded-2xl bg-[#112259] hover:bg-[#172d73] text-slate-100 font-bold text-xs border border-blue-400/35 flex items-center justify-center space-x-2 transition-all"
                        >
                          {isPaused ? (
                            <Play className="w-4 h-4 fill-white" />
                          ) : (
                            <Pause className="w-4 h-4 fill-white" />
                          )}
                          <span>{isPaused ? 'Resume' : 'Pause'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-cyan-400/40 hover:border-cyan-300 rounded-3xl p-10 text-center studio-well transition-all cursor-pointer space-y-4"
                >
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/30">
                    <Upload className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Upload audio or video file</h4>
                    <p className="text-xs text-blue-200/75 mt-1">Supports MP3, WAV, M4A, OGG, MP4</p>
                  </div>
                  <button
                    type="button"
                    className="px-6 py-3 rounded-2xl studio-cta text-white text-xs font-semibold transition-all"
                  >
                    Browse Files
                  </button>
                </div>

                {uploadedFile && (
                  <div className="studio-well rounded-2xl p-4 space-y-2.5 border border-emerald-400/35">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center space-x-2 text-white font-semibold truncate">
                        <FileAudio className="w-4 h-4 text-cyan-300 shrink-0" />
                        <span className="truncate">{uploadedFile.name}</span>
                      </span>
                      <span className="text-emerald-300 font-mono shrink-0">{uploadedFile.sizeLabel}</span>
                    </div>
                    <audio controls src={uploadedFile.url} className="w-full h-9" />
                  </div>
                )}
              </div>
            )}

            {/* Dropdowns Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                  Language ({LANGUAGES.length})
                </label>
                <SearchableLanguageSelect
                  selected={selectedLang}
                  onSelect={(lang) => {
                    setSelectedLang(lang);
                    setIsQualityOpen(false);
                  }}
                  placeholder="Search world languages..."
                />
              </div>

              <div ref={qualityMenuRef} className="relative">
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                  Audio Quality
                </label>
                <button
                  onClick={() => {
                    setIsQualityOpen(!isQualityOpen);
                  }}
                  className="w-full studio-well p-3 rounded-2xl flex items-center justify-between text-xs text-white font-medium hover:border-cyan-400/50 transition-all"
                >
                  <span className="truncate">{audioQuality}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                </button>

                {isQualityOpen && (
                  <div className="absolute left-0 mt-2 w-full bg-[#0a1642] border border-blue-400/35 rounded-2xl shadow-2xl py-2 z-50">
                    {['High', 'Ultra', 'Standard'].map((q) => (
                      <button
                        key={q}
                        onClick={() => {
                          setAudioQuality(q);
                          setIsQualityOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-slate-100 hover:bg-blue-500/25"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="studio-card rounded-3xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-blue-500/20 mb-4">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Transcription Result</h3>
                </div>
                <span className="text-[11px] bg-emerald-500/15 text-emerald-300 px-3 py-1 rounded-full border border-emerald-400/35 font-medium">
                  {isTranscribing ? 'Processing...' : `Completed • ${lastDurationLabel}`}
                </span>
              </div>

              {errorMsg && (
                <div className="mb-3 flex items-center space-x-2 text-xs text-rose-300 bg-rose-500/15 border border-rose-400/35 px-3 py-2 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="relative">
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={6}
                  placeholder="Transcribed speech will appear here..."
                  className="w-full studio-well rounded-2xl p-5 pb-12 text-sm text-slate-100 font-medium leading-relaxed focus:outline-none focus:border-cyan-400 resize-none custom-scrollbar"
                />
                <div className="absolute left-4 bottom-3 text-[11px] text-blue-200/65 font-mono">
                  {transcript.trim() ? transcript.trim().split(/\s+/).length : 0} words · {transcript.length} chars
                </div>
                <div className="absolute right-3 bottom-3 flex items-center space-x-2">
                  {transcript && (
                    <button
                      type="button"
                      onClick={() => setTranscript('')}
                      className="px-2.5 py-1.5 rounded-xl bg-blue-600/15 hover:bg-blue-600/30 text-blue-200 hover:text-white text-xs border border-blue-400/25 transition-all"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    onClick={handleCopy}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 text-blue-100 text-xs border border-blue-400/35 transition-all shadow-sm"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-cyan-300" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-6">
              <button
                onClick={handleDownloadTxt}
                className="py-3 px-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-semibold text-xs shadow-lg shadow-blue-500/35 flex flex-col items-center justify-center space-y-1 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Download TXT</span>
              </button>
              <button
                onClick={handleShare}
                className="py-3 px-3 rounded-2xl bg-[#112259] hover:bg-[#172d73] text-blue-100 font-semibold text-xs border border-blue-400/35 flex flex-col items-center justify-center space-y-1 transition-all"
              >
                <Share2 className="w-4 h-4 text-cyan-300" />
                <span>Share</span>
              </button>
              <button
                onClick={() => {
                  if (!transcript.trim()) {
                    setErrorMsg('Nothing to translate yet.');
                    return;
                  }
                  onSendToTranslation(transcript, selectedLang.code);
                }}
                className="py-3 px-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 text-white font-semibold text-xs border border-purple-400/40 flex flex-col items-center justify-center space-y-1 transition-all shadow-md"
              >
                <LanguagesIcon className="w-4 h-4" />
                <span>Translate</span>
              </button>
            </div>
          </div>

          {/* Key Features Card */}
          <div className="studio-banner rounded-3xl p-6 flex items-center justify-between">
            <div className="space-y-3">
              <div className="flex items-center space-x-2 text-amber-300 font-bold text-sm">
                <Lightbulb className="w-4 h-4 fill-amber-300" />
                <span>Key Features</span>
              </div>
              <div className="space-y-1.5 text-xs text-blue-100">
                <div className="flex items-center space-x-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Browser Mic &amp; File Upload</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Multiple Languages ({LANGUAGES.length} World Languages)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>1-Click Send to Translation</span>
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center space-x-1">
              {Array.from({ length: 16 }).map((_, i) => (
                <div
                  key={i}
                  className="w-1 bg-gradient-to-t from-cyan-400 via-blue-400 to-purple-400 rounded-full"
                  style={{ height: `${Math.sin(i * 0.5) * 20 + 25}px` }}
                />
              ))}
              <div className="pl-3">
                <Mic className="w-8 h-8 text-cyan-300" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
