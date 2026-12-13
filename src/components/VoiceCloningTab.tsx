import React, { useState, useRef, useEffect } from 'react';
import {
  Wand2,
  Mic,
  Upload,
  Check,
  Play,
  Pause,
  Download,
  Volume2,
  Bookmark,
  Plus,
  Square,
  AlertCircle,
  Info,
  FileAudio,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, Voice, GenerationHistoryItem, DemoToast } from '../types';
import { downloadWavFile, playDemoSpeech, stopDemoAudio } from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface VoiceCloningTabProps {
  onAddCustomVoice: (voice: Voice) => void;
  onDeleteCustomVoice?: (voiceId: string) => void;
  customVoices: Voice[];
  onAddHistory: (item: GenerationHistoryItem) => void;
  onUseInTts: (voice: Voice) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

export const VoiceCloningTab: React.FC<VoiceCloningTabProps> = ({
  onAddCustomVoice,
  onDeleteCustomVoice,
  customVoices,
  onAddHistory,
  onUseInTts,
  notify,
}) => {
  const [cloneName, setCloneName] = useState('My Custom Clone');
  const [text, setText] = useState(
    'Hello! This is my cloned voice demo. Welcome to our Professional Voice AI Studio.'
  );
  const [selectedLang, setSelectedLang] = useState<Language>(
    () => LANGUAGES.find((l) => l.code === 'en') ?? LANGUAGES[0]
  );
  const [voiceStyle, setVoiceStyle] = useState('Natural');

  const [sampleInfo, setSampleInfo] = useState<{
    name: string;
    sourceType: 'demo' | 'upload' | 'record';
    url?: string;
    durationLabel: string;
  }>({
    name: 'Studio Reference Sample (Demo)',
    sourceType: 'demo',
    durationLabel: '0:08',
  });

  const [isRecordingSample, setIsRecordingSample] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isCloning, setIsCloning] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(6);
  const [saved, setSaved] = useState(false);
  const [activeVoiceIndex, setActiveVoiceIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const playTimerRef = useRef<number | null>(null);
  const topFormRef = useRef<HTMLDivElement | null>(null);

  const defaultClonedVoices = [
    {
      id: 'preset-clone-1',
      name: 'My Voice Clone',
      lang: 'English (US) • Demo',
      language: 'English (US)',
      avatar:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
      gender: 'Male' as const,
    },
    {
      id: 'preset-clone-2',
      name: 'Amharic Clone',
      lang: 'Amharic • Demo',
      language: 'Amharic',
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      gender: 'Female' as const,
    },
    {
      id: 'preset-clone-3',
      name: 'English Pro',
      lang: 'English (US) • Demo',
      language: 'English (US)',
      avatar:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
      gender: 'Male' as const,
    },
    {
      id: 'preset-clone-4',
      name: 'Oromo Clone',
      lang: 'Amharic / Oromo • Demo',
      language: 'Amharic',
      avatar:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
      gender: 'Female' as const,
    },
  ];

  const displayedClonedVoices = [
    ...customVoices
      .filter((v) => v.badge === 'Cloned')
      .map((v) => ({
        id: v.id,
        name: v.name,
        lang: `${v.language} • Saved`,
        language: v.language,
        avatar: v.avatar,
        gender: v.gender,
        isSaved: true,
      })),
    ...defaultClonedVoices.map((v) => ({ ...v, isSaved: false })),
  ];

  useEffect(() => {
    let timer: number | null = null;
    if (isRecordingSample) {
      timer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecordingSample]);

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
    return () => {
      stopDemoAudio();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, []);

  const handleUploadSample = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (sampleInfo.url) URL.revokeObjectURL(sampleInfo.url);

    const url = URL.createObjectURL(file);
    setSampleInfo({
      name: file.name,
      sourceType: 'upload',
      url,
      durationLabel: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
    });
    notify(`Uploaded voice sample "${file.name}" for Demo cloning.`, 'success');
  };

  const handleToggleRecordSample = async () => {
    if (isRecordingSample) {
      setIsRecordingSample(false);
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      const recordedSec = Math.max(2, recordSeconds);
      if (chunksRef.current.length === 0) {
        setSampleInfo({
          name: 'Recorded Mic Sample (Demo Simulation)',
          sourceType: 'record',
          durationLabel: `0:${recordedSec.toString().padStart(2, '0')}`,
        });
      }
      notify('Voice sample captured for Demo cloning.', 'success');
      return;
    }

    setRecordSeconds(0);
    chunksRef.current = [];
    setIsRecordingSample(true);

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        if (typeof MediaRecorder !== 'undefined') {
          const mr = new MediaRecorder(stream);
          mr.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunksRef.current.push(ev.data);
          };
          mr.onstop = () => {
            if (chunksRef.current.length > 0) {
              const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
              const url = URL.createObjectURL(blob);
              setSampleInfo({
                name: 'My Microphone Sample',
                sourceType: 'record',
                url,
                durationLabel: `0:${Math.max(2, recordSeconds).toString().padStart(2, '0')}`,
              });
            }
          };
          mr.start();
          mediaRecorderRef.current = mr;
        }
        notify('Recording voice sample...', 'info');
        return;
      } catch {
        // Fallback to demo timer
      }
    }
    notify('Recording voice sample in Demo Mode simulation.', 'info');
  };

  const playClonedPreview = (dur: number) => {
    setIsPlaying(true);
    setCurrentTime(0);
    playDemoSpeech({
      text,
      langCode: selectedLang.code,
      speed: 1.0,
      pitch: voiceStyle === 'Expressive' ? 2 : 0,
      baseFreq: 175,
      durationSec: dur,
      onEnded: () => {
        setIsPlaying(false);
        setCurrentTime(0);
      },
    });
  };

  const handleClone = () => {
    if (!text.trim()) {
      setErrorMsg('Please enter text for your cloned voice to speak.');
      notify('Enter text to generate cloned speech.', 'error');
      return;
    }
    setErrorMsg('');
    stopDemoAudio();
    setIsCloning(true);
    setIsPlaying(false);

    const estDur = Math.max(3, Math.min(10, Math.round(text.length / 18)));
    setDuration(estDur);

    window.setTimeout(() => {
      setIsCloning(false);
      const profileName = cloneName.trim() || 'My Custom Clone';
      const newVoice: Voice = {
        id: 'cloned-' + Date.now(),
        name: profileName,
        gender: 'Male',
        language: selectedLang.name,
        avatar:
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
        badge: 'Cloned',
        style: voiceStyle,
        isCustom: true,
        createdAt: 'Just now',
      };
      onAddCustomVoice(newVoice);

      onAddHistory({
        id: 'clone-hist-' + Date.now(),
        title: `Voice Cloning (${profileName})`,
        category: 'Cloning',
        text: text.slice(0, 120) + (text.length > 120 ? '...' : ''),
        voiceName: profileName,
        voiceAvatar: newVoice.avatar,
        language: selectedLang.name,
        emotion: voiceStyle,
        badge: `Demo Clone • ${sampleInfo.sourceType}`,
        speed: 1.0,
        pitch: 0,
        duration: `0:0${estDur}`,
        durationSec: estDur,
        createdAt: 'Just now',
        favorite: false,
      });

      notify(`Demo cloned voice "${profileName}" generated & saved!`, 'success');
      playClonedPreview(estDur);
    }, 1100);
  };

  const handleSaveToLibrary = () => {
    const profileName = cloneName.trim() || 'My Custom Clone';
    const voiceObj: Voice = {
      id: 'cloned-save-' + Date.now(),
      name: profileName,
      gender: 'Male',
      language: selectedLang.name,
      avatar:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
      badge: 'Cloned',
      style: voiceStyle,
      isCustom: true,
    };
    onAddCustomVoice(voiceObj);
    setSaved(true);
    notify(`Saved "${profileName}" to Voice Library!`, 'success');
    setTimeout(() => setSaved(false), 3000);
  };

  const handleDownload = () => {
    if (!text.trim()) {
      notify('Enter text first to download cloned preview.', 'error');
      return;
    }
    downloadWavFile(`voice-clone-${(cloneName || 'demo').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wav`, {
      durationSec: duration,
      baseFreq: 175,
      seedText: text,
    });
    notify('Downloaded Demo cloned voice WAV audio!', 'success');
  };

  const formatClock = (s: number) => `0:${Math.floor(s).toString().padStart(2, '0')}`;

  return (
    <div ref={topFormRef} className="p-8 max-w-7xl mx-auto space-y-6 pb-24">
      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 mb-4 md:mb-0">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <span className="text-2xl">🧬</span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              Voice Cloning
            </h2>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
              Demo Mode
            </span>
          </div>
          <p className="text-blue-100/90 text-sm">
            Upload or record a reference sample, preview it, and synthesize speech in Demo Mode.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap gap-3">
          <div className="flex items-center space-x-1.5 bg-[#0a184b]/90 border border-emerald-400/40 px-3 py-1.5 rounded-full text-xs font-semibold text-white">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sample Preview</span>
          </div>
          <div className="flex items-center space-x-1.5 bg-[#0a184b]/90 border border-cyan-400/40 px-3 py-1.5 rounded-full text-xs font-semibold text-white">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>Multi-Language</span>
          </div>
          <div className="flex items-center space-x-1.5 bg-[#0a184b]/90 border border-purple-400/40 px-3 py-1.5 rounded-full text-xs font-semibold text-white">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>Library Sync</span>
          </div>
        </div>
      </div>

      {/* Clear API Requirement Notice */}
      <div className="flex items-start space-x-3 bg-amber-500/15 border border-amber-400/40 rounded-2xl px-5 py-3.5 text-xs text-amber-100">
        <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <p>
          <span className="font-bold text-amber-200">Demo Mode Notice:</span> Uploading/recording a sample and previewing playback work locally in this browser. True neural voice cloning timbre transfer requires connecting an external Voice Cloning AI API key on a backend server.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-6">
          {/* Step 1 */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  1
                </span>
                <span>Upload or Record Voice Sample</span>
              </label>
              <input
                type="text"
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                placeholder="Clone profile name"
                className="studio-well rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400 w-44"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadSample}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Upload Box */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-blue-400/40 hover:border-cyan-400 rounded-2xl p-5 text-center studio-well cursor-pointer transition-all flex flex-col items-center justify-center space-y-2"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-cyan-500/30 to-blue-600/30 border border-cyan-400/40 text-cyan-300 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Upload Audio File</h4>
                  <p className="text-[10px] text-blue-200/75 mt-0.5">MP3, WAV, M4A (Click to browse)</p>
                </div>
              </button>

              {/* Record Box */}
              <button
                type="button"
                onClick={handleToggleRecordSample}
                className={`border rounded-2xl p-5 text-center studio-well cursor-pointer transition-all flex flex-col items-center justify-center space-y-2 ${
                  isRecordingSample
                    ? 'border-rose-400 bg-rose-500/15'
                    : 'border-purple-400/35 hover:border-purple-400'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center ${
                    isRecordingSample
                      ? 'bg-rose-500 text-white border-rose-300 animate-pulse'
                      : 'bg-gradient-to-tr from-indigo-500/30 to-purple-600/30 border-purple-400/40 text-purple-300'
                  }`}
                >
                  {isRecordingSample ? <Square className="w-4 h-4 fill-white" /> : <Mic className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">
                    {isRecordingSample ? `Stop Recording (${recordSeconds}s)` : 'Record Your Voice'}
                  </h4>
                  <p className="text-[10px] text-blue-200/75 mt-0.5">
                    {isRecordingSample ? 'Click to finish sample capture' : 'Click to record reference audio'}
                  </p>
                </div>
              </button>
            </div>

            {/* Active Sample Preview */}
            <div className="studio-well rounded-2xl p-3.5 space-y-2 border border-cyan-400/30">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center space-x-2 text-cyan-200 font-semibold truncate">
                  <FileAudio className="w-4 h-4 shrink-0" />
                  <span className="truncate">Active Sample: {sampleInfo.name}</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                  {sampleInfo.durationLabel}
                </span>
              </div>
              {sampleInfo.url ? (
                <audio controls src={sampleInfo.url} className="w-full h-8" />
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    playDemoSpeech({
                      text: 'Reference sample voice preview ready for cloning.',
                      durationSec: 3,
                    })
                  }
                  className="text-[11px] text-cyan-300 hover:text-white font-semibold flex items-center space-x-1.5"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Preview Demo Reference Sample</span>
                </button>
              )}
            </div>
          </div>

          {/* Step 2 */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-blue-500 to-purple-600 text-white flex items-center justify-center text-xs font-bold">
                  2
                </span>
                <span>Enter Text to Generate</span>
              </label>
              <span className="text-xs font-mono text-cyan-300">{text.length}/300</span>
            </div>

            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, 300));
                if (errorMsg) setErrorMsg('');
              }}
              rows={3}
              placeholder="Enter text for your cloned voice to speak..."
              className="w-full studio-well rounded-2xl p-4 text-slate-100 text-sm focus:outline-none focus:border-cyan-400 resize-none custom-scrollbar"
            />

            {errorMsg && (
              <div className="flex items-center space-x-2 text-xs text-rose-300 bg-rose-500/15 border border-rose-400/35 px-3 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                  Language ({LANGUAGES.length})
                </label>
                <SearchableLanguageSelect
                  selected={selectedLang}
                  onSelect={(lang) => setSelectedLang(lang)}
                  placeholder="Search world languages..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                  Voice Style
                </label>
                <select
                  value={voiceStyle}
                  onChange={(e) => setVoiceStyle(e.target.value)}
                  className="w-full studio-well rounded-2xl p-3 text-xs text-white font-medium focus:outline-none"
                >
                  <option value="Natural" className="bg-[#0a1642]">
                    🎙️ Natural
                  </option>
                  <option value="Professional" className="bg-[#0a1642]">
                    🎙️ Professional
                  </option>
                  <option value="Expressive" className="bg-[#0a1642]">
                    🎭 Expressive
                  </option>
                </select>
              </div>
            </div>
          </div>

          <button
            onClick={handleClone}
            disabled={isCloning}
            className="w-full py-4 rounded-2xl studio-cta text-white font-bold text-base transition-all flex items-center justify-center space-x-2"
          >
            {isCloning ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Generating Demo Clone Preview...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-5 h-5" />
                <span>Clone Voice (Demo) →</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-gradient-to-b from-[#11256a]/90 via-[#0b1746]/95 to-[#1b114d]/90 border border-cyan-400/40 rounded-3xl p-6 shadow-[0_12px_36px_rgba(37,99,235,0.35)] relative overflow-hidden space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <h4 className="text-white font-bold text-sm">
                  Voice Cloning Result ({cloneName || 'Demo'})
                </h4>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full font-semibold border border-emerald-400/40">
                {isPlaying ? 'Playing' : 'Demo Ready'}
              </span>
            </div>

            <div className="relative py-4 flex items-center justify-center">
              <div className="absolute inset-0 bg-blue-500/15 blur-2xl rounded-full" />
              <div className="flex items-center space-x-3 w-full justify-center">
                <div className="flex space-x-1">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="w-1.5 bg-gradient-to-t from-cyan-400 to-blue-500 rounded-full transition-all"
                      style={{
                        height: `${isPlaying ? 18 + Math.abs(Math.sin(i + currentTime * 6)) * 24 : Math.sin(i * 0.5) * 20 + 15}px`,
                      }}
                    />
                  ))}
                </div>

                <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-cyan-400 via-blue-600 to-purple-600 flex items-center justify-center shadow-[0_0_32px_rgba(56,189,248,0.5)] relative z-10 ring-4 ring-cyan-300/40">
                  <Mic className="w-10 h-10 text-white" />
                </div>

                <div className="flex space-x-1">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="w-1.5 bg-gradient-to-t from-purple-500 to-fuchsia-400 rounded-full transition-all"
                      style={{
                        height: `${isPlaying ? 18 + Math.abs(Math.cos(i + currentTime * 6)) * 24 : Math.sin(i * 0.5) * 20 + 15}px`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Audio Player */}
            <div className="studio-well rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => {
                    if (isPlaying) {
                      stopDemoAudio();
                      setIsPlaying(false);
                    } else {
                      playClonedPreview(duration);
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
                <div className="flex-1 mx-4 bg-blue-950 h-2 rounded-full overflow-hidden border border-blue-500/30">
                  <div
                    className="bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, (currentTime / duration) * 100)}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-cyan-300">
                  {formatClock(currentTime)} / {formatClock(duration)}
                </span>
                <Volume2 className="w-5 h-5 text-blue-200 ml-3" />
                <button onClick={handleDownload} className="ml-3 text-blue-200 hover:text-white" title="Download WAV">
                  <Download className="w-5 h-5" />
                </button>
              </div>
            </div>

            {saved && (
              <div className="p-3 bg-emerald-500/20 border border-emerald-400/40 rounded-xl text-emerald-300 text-xs font-semibold text-center">
                Cloned voice saved to your library!
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleDownload}
                className="py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-semibold text-xs shadow-lg shadow-blue-500/35 flex items-center justify-center space-x-2 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Download WAV</span>
              </button>
              <button
                onClick={handleSaveToLibrary}
                className="py-3 px-4 rounded-2xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110 text-white font-semibold text-xs shadow-lg shadow-purple-600/35 flex items-center justify-center space-x-2 transition-all"
              >
                <Bookmark className="w-4 h-4" />
                <span>Save to Library</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Your Cloned Voices */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center space-x-2">
            <span>⭐ Your Cloned Voices</span>
          </h3>
          <span className="text-xs text-blue-200/75">Click a card to preview or send to Text-to-Speech</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {displayedClonedVoices.map((voice, idx) => (
            <div
              key={voice.id}
              onClick={() => {
                setActiveVoiceIndex(idx);
                setCloneName(voice.name);
                playDemoSpeech({
                  text: `Hello, this is ${voice.name} speaking in ${voice.language}.`,
                  baseFreq: voice.gender === 'Male' ? 145 : 220,
                  durationSec: 4,
                });
                notify(`Previewing ${voice.name}...`, 'info');
              }}
              className={`relative studio-card rounded-2xl p-4 flex flex-col justify-between group cursor-pointer transition-all ${
                activeVoiceIndex === idx
                  ? 'border-cyan-400 ring-2 ring-cyan-400/35 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
                  : 'hover:border-blue-400/50'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="relative">
                  <img
                    src={voice.avatar}
                    alt={voice.name}
                    className="w-12 h-12 rounded-xl object-cover ring-2 ring-cyan-400/50"
                  />
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-gradient-to-tr from-cyan-500 to-blue-600 text-white rounded-full flex items-center justify-center shadow">
                    <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  {voice.isSaved && onDeleteCustomVoice && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomVoice(voice.id);
                      }}
                      className="p-1 rounded-lg bg-rose-500/15 text-rose-300 hover:text-white border border-rose-400/25"
                      title="Delete cloned voice"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUseInTts({
                        id: voice.id,
                        name: voice.name,
                        gender: voice.gender,
                        language: voice.language,
                        avatar: voice.avatar,
                      });
                    }}
                    className="text-[10px] text-cyan-300 hover:text-white font-semibold flex items-center space-x-0.5 bg-blue-600/25 px-2 py-1 rounded-lg border border-blue-400/30"
                  >
                    <span>TTS</span>
                    <ArrowRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-white truncate">{voice.name}</h4>
                <p className="text-[10px] text-blue-200/75 mt-0.5 truncate">{voice.lang}</p>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              setCloneName(`New Clone ${customVoices.length + 1}`);
              topFormRef.current?.scrollIntoView({ behavior: 'smooth' });
              notify('Ready to configure a new voice clone!', 'info');
            }}
            className="border-2 border-dashed border-blue-400/40 hover:border-cyan-400 rounded-2xl p-6 text-center studio-well cursor-pointer transition-all flex flex-col items-center justify-center space-y-2"
          >
            <div className="w-10 h-10 rounded-full bg-blue-600/30 border border-blue-400/40 text-cyan-300 flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-white">Create New Clone</span>
          </button>
        </div>
      </div>
    </div>
  );
};
