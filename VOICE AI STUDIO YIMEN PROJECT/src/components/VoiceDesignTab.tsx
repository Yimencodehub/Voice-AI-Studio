import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Wand2,
  Mic,
  Play,
  Pause,
  Download,
  Share2,
  Trash2,
  Check,
  Volume2,
  Headphones,
  Lightbulb,
  Bookmark,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, Voice, GenerationHistoryItem, DemoToast } from '../types';
import { downloadWavFile, playDemoSpeech, stopDemoAudio } from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface VoiceDesignTabProps {
  onAddCustomVoice: (voice: Voice) => void;
  onDeleteCustomVoice: (voiceId: string) => void;
  customVoices: Voice[];
  onAddHistory: (item: GenerationHistoryItem) => void;
  onUseInTts: (voice: Voice) => void;
  onSwitchToCloning: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

export const VoiceDesignTab: React.FC<VoiceDesignTabProps> = ({
  onAddCustomVoice,
  onDeleteCustomVoice,
  customVoices,
  onAddHistory,
  onUseInTts,
  onSwitchToCloning,
  notify,
}) => {
  const [subTab, setSubTab] = useState<'design' | 'clone' | 'library'>('design');
  const [text, setText] = useState(
    'Welcome to our Professional Multilingual Voice AI Studio. Create amazing custom voices in Demo Mode!'
  );
  const [selectedVoicePreset, setSelectedVoicePreset] = useState(0);
  const [voiceStyle, setVoiceStyle] = useState('Friendly');
  const [selectedLang, setSelectedLang] = useState<Language>(
    () => LANGUAGES.find((l) => l.code === 'en') ?? LANGUAGES[0]
  );
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(0);
  const [volume, setVolume] = useState(100);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(7);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const timerRef = useRef<number | null>(null);

  const voicePresets = [
    {
      name: 'Female (Natural)',
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
      freq: 225,
    },
    {
      name: 'Male (Professional)',
      avatar:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
      freq: 140,
    },
    {
      name: 'Female (Calm)',
      avatar:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
      freq: 210,
    },
    {
      name: 'Male (Enthusiastic)',
      avatar:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
      freq: 160,
    },
    {
      name: 'AI Robot (Futuristic)',
      avatar:
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&q=80',
      freq: 260,
    },
  ];

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 0.1;
        });
      }, 100);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, duration]);

  useEffect(() => {
    return () => {
      stopDemoAudio();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const triggerPreviewPlay = (dur: number) => {
    const preset = voicePresets[selectedVoicePreset];
    setIsPlaying(true);
    setCurrentTime(0);
    playDemoSpeech({
      text,
      langCode: selectedLang.code,
      speed,
      pitch: Math.round(pitch / 2),
      volume: Math.min(1, volume / 100),
      baseFreq: preset.freq,
      durationSec: dur,
      onEnded: () => {
        setIsPlaying(false);
        setCurrentTime(0);
      },
    });
  };

  const handleGenerate = () => {
    if (!text.trim()) {
      setErrorMsg('Please enter preview text before generating your custom voice.');
      notify('Enter preview text first.', 'error');
      return;
    }
    setErrorMsg('');
    stopDemoAudio();
    setIsGenerating(true);
    setIsPlaying(false);

    const estDur = Math.max(3, Math.min(10, Math.round(text.length / 18 / speed)));
    setDuration(estDur);

    window.setTimeout(() => {
      setIsGenerating(false);
      const preset = voicePresets[selectedVoicePreset];
      onAddHistory({
        id: 'design-' + Date.now(),
        title: `Voice Design (${preset.name})`,
        category: 'Voice Design',
        text: text.slice(0, 110) + (text.length > 110 ? '...' : ''),
        voiceName: preset.name,
        voiceAvatar: preset.avatar,
        language: selectedLang.name,
        emotion: voiceStyle,
        badge: `${selectedLang.name.split(' ')[0]} • ${voiceStyle}`,
        speed,
        pitch: Math.round(pitch / 2),
        duration: `0:0${estDur}`,
        durationSec: estDur,
        createdAt: 'Just now',
        favorite: false,
      });
      notify('Custom voice preview generated (Demo Mode).', 'success');
      triggerPreviewPlay(estDur);
    }, 900);
  };

  const handleSaveVoice = () => {
    const preset = voicePresets[selectedVoicePreset];
    const newVoice: Voice = {
      id: 'designed-' + Date.now(),
      name: `${voiceStyle} ${preset.name.split(' ')[0]}`,
      gender: selectedVoicePreset % 2 === 0 ? 'Female' : 'Male',
      language: selectedLang.name,
      avatar: preset.avatar,
      badge: 'Designed',
      style: voiceStyle,
      isCustom: true,
      createdAt: 'Just now',
    };
    onAddCustomVoice(newVoice);
    setSavedSuccess(true);
    notify(`Saved "${newVoice.name}" to your Voice Library!`, 'success');
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleDownload = () => {
    if (!text.trim()) {
      notify('Enter text first to download preview.', 'error');
      return;
    }
    const preset = voicePresets[selectedVoicePreset];
    downloadWavFile(`voice-design-${voiceStyle.toLowerCase()}.wav`, {
      durationSec: duration,
      baseFreq: preset.freq,
      speed,
      pitch: Math.round(pitch / 2),
      volume: Math.min(1, volume / 100),
      seedText: text,
    });
    notify('Downloaded custom voice preview (.wav)!', 'success');
  };

  const handleShare = () => {
    const summary = `Voice Design Preset (${voicePresets[selectedVoicePreset].name} • ${voiceStyle} • ${selectedLang.name})`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    notify('Voice preset details copied to clipboard!', 'info');
  };

  const formatClock = (sec: number) => {
    const w = Math.floor(sec);
    return `0:${w.toString().padStart(2, '0')}`;
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 mb-6 md:mb-0">
          <div className="flex items-center space-x-3">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <Sparkles className="w-8 h-8 text-cyan-300" />
              <span>Voice Design &amp; Library</span>
            </h2>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
              Demo Mode
            </span>
          </div>
          <p className="text-blue-100/90 text-sm">
            Create custom voice profiles with speed, pitch, and style controls, or manage your saved voices.
          </p>
        </div>

        {/* Sub-tabs pills */}
        <div className="relative z-10 flex space-x-2 bg-[#0a1642]/90 p-1.5 rounded-2xl border border-blue-400/35 shadow-xl">
          <button
            onClick={() => setSubTab('design')}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
              subTab === 'design'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-blue-500/35'
                : 'text-blue-200/75 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Design Voice</span>
          </button>
          <button
            onClick={() => onSwitchToCloning()}
            className="py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 text-blue-200/75 hover:text-white hover:bg-purple-600/30"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Clone Voice</span>
          </button>
          <button
            onClick={() => setSubTab('library')}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
              subTab === 'library'
                ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/35'
                : 'text-blue-200/75 hover:text-white'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Voice Library ({customVoices.length})</span>
          </button>
        </div>
      </div>

      {subTab === 'library' ? (
        <div className="studio-card rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-blue-400/20">
            <div>
              <h3 className="text-lg font-bold text-white">Your Custom &amp; Cloned Voices</h3>
              <p className="text-xs text-blue-200/75">
                Voices saved here persist in LocalStorage and appear inside Text-to-Speech &amp; Voice Cover Studio.
              </p>
            </div>
            <button
              onClick={() => setSubTab('design')}
              className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-bold"
            >
              + Design New Voice
            </button>
          </div>

          {customVoices.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <p className="text-sm font-bold text-white">No custom voices saved yet</p>
              <p className="text-xs text-blue-200/75 max-w-md mx-auto">
                Configure a voice in Design Voice and click &ldquo;Save Voice&rdquo;, or create one in Voice Cloning.
              </p>
              <button
                onClick={() => setSubTab('design')}
                className="px-5 py-2.5 rounded-xl studio-cta text-white text-xs font-bold"
              >
                Design Your First Voice
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {customVoices.map((voice) => (
                <div key={voice.id} className="studio-well rounded-2xl p-4 flex flex-col justify-between space-y-4">
                  <div className="flex items-center space-x-3">
                    <img
                      src={voice.avatar}
                      alt={voice.name}
                      className="w-12 h-12 rounded-xl object-cover ring-2 ring-cyan-400/60"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-sm font-bold text-white truncate">{voice.name}</h4>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/40">
                          {voice.badge || 'Custom'}
                        </span>
                      </div>
                      <p className="text-xs text-blue-200/75 truncate">
                        {voice.language} • {voice.gender}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-blue-400/15">
                    <button
                      onClick={() =>
                        playDemoSpeech({
                          text: `Hello, this is ${voice.name} in ${voice.language}.`,
                          baseFreq: voice.gender === 'Male' ? 145 : 220,
                          durationSec: 4,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/45 text-cyan-200 text-xs font-semibold flex items-center space-x-1"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Preview</span>
                    </button>
                    <button
                      onClick={() => onUseInTts(voice)}
                      className="px-3 py-1.5 rounded-xl studio-cta text-white text-xs font-semibold flex items-center space-x-1"
                    >
                      <span>Use in TTS</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onDeleteCustomVoice(voice.id)}
                      className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300"
                      title="Delete voice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1 */}
            <div className="studio-card rounded-3xl p-6 relative">
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-bold text-white flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold">
                    1
                  </span>
                  <span>Enter Your Text</span>
                </label>
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setText('')}
                    className="text-blue-200/75 hover:text-white transition-colors"
                    title="Clear"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-cyan-200 bg-blue-600/30 px-2.5 py-1 rounded-full border border-blue-400/35">
                    {text.length} / 1000
                  </span>
                </div>
              </div>
              <textarea
                value={text}
                onChange={(e) => {
                  setText(e.target.value.slice(0, 1000));
                  if (errorMsg) setErrorMsg('');
                }}
                rows={4}
                placeholder="Enter text to preview your custom designed voice..."
                className="w-full studio-well rounded-2xl p-4 text-slate-100 text-sm focus:outline-none focus:border-cyan-400 resize-none custom-scrollbar"
              />
              {errorMsg && (
                <div className="mt-3 flex items-center space-x-2 text-xs text-rose-300 bg-rose-500/15 border border-rose-400/35 px-3 py-2 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            {/* Step 2 */}
            <div className="studio-card rounded-3xl p-6 space-y-5">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-blue-500 to-purple-600 text-white flex items-center justify-center text-xs font-bold">
                  2
                </span>
                <span>Choose a Voice &amp; Style</span>
              </label>

              <div className="grid grid-cols-5 gap-3">
                {voicePresets.map((vp, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedVoicePreset(idx)}
                    className={`flex flex-col items-center p-3 rounded-2xl border transition-all ${
                      selectedVoicePreset === idx
                        ? 'bg-gradient-to-b from-blue-600/40 to-purple-600/30 border-cyan-400 shadow-[0_0_20px_rgba(56,189,248,0.3)]'
                        : 'studio-well hover:border-blue-400/50'
                    }`}
                  >
                    <img
                      src={vp.avatar}
                      alt={vp.name}
                      className="w-12 h-12 rounded-xl object-cover mb-2 ring-2 ring-cyan-400/60"
                    />
                    <span className="text-[11px] font-semibold text-white text-center leading-tight truncate w-full">
                      {vp.name.split(' ')[0]}
                    </span>
                    <span className="text-[9px] text-blue-200/75 text-center truncate w-full">
                      {vp.name.split(' ')[1]}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                    Voice Style
                  </label>
                  <select
                    value={voiceStyle}
                    onChange={(e) => setVoiceStyle(e.target.value)}
                    className="w-full studio-well rounded-2xl p-3 text-xs text-white font-medium focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Friendly" className="bg-[#0a1642]">
                      😊 Friendly
                    </option>
                    <option value="Professional" className="bg-[#0a1642]">
                      🎙️ Professional
                    </option>
                    <option value="Energetic" className="bg-[#0a1642]">
                      ⚡ Energetic
                    </option>
                    <option value="Calm" className="bg-[#0a1642]">
                      🌿 Calm
                    </option>
                  </select>
                </div>

                {/* Searchable World Language Dropdown */}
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
              </div>
            </div>

            {/* Step 3 */}
            <div className="studio-card rounded-3xl p-6 space-y-4">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-purple-500 to-fuchsia-600 text-white flex items-center justify-center text-xs font-bold">
                  3
                </span>
                <span>Customize Your Voice</span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-200 mb-2">
                    <span>Speed</span>
                    <span className="text-cyan-300 font-mono">{speed.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-200 mb-2">
                    <span>Pitch</span>
                    <span className="text-purple-300 font-mono">{pitch > 0 ? `+${pitch}` : pitch}%</span>
                  </div>
                  <input
                    type="range"
                    min="-10"
                    max="10"
                    step="1"
                    value={pitch}
                    onChange={(e) => setPitch(parseInt(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-200 mb-2">
                    <span>Volume</span>
                    <span className="text-emerald-300 font-mono">{volume}%</span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="150"
                    step="5"
                    value={volume}
                    onChange={(e) => setVolume(parseInt(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full py-4 rounded-2xl studio-cta text-white font-bold text-base transition-all flex items-center justify-center space-x-2"
            >
              {isGenerating ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Designing Demo Voice...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>Generate Voice</span>
                </>
              )}
            </button>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="studio-card rounded-3xl p-6 relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => {
                    if (isPlaying) {
                      stopDemoAudio();
                      setIsPlaying(false);
                    } else {
                      triggerPreviewPlay(duration);
                    }
                  }}
                  className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/40"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-white" />
                  ) : (
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  )}
                </button>
                <span className="text-xs font-mono text-cyan-300">
                  {formatClock(currentTime)} / {formatClock(duration)}
                </span>
                <Volume2 className="w-5 h-5 text-blue-200" />
                <button onClick={handleDownload} title="Download WAV" className="text-blue-200 hover:text-white">
                  <Download className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-center space-x-1.5 h-14 my-3">
                {Array.from({ length: 26 }).map((_, i) => {
                  const active = i / 26 <= currentTime / duration;
                  const h = isPlaying
                    ? 16 + Math.abs(Math.sin(i * 0.9 + currentTime * 7)) * 34
                    : Math.sin(i * 0.4) * 20 + 24;
                  return (
                    <div
                      key={i}
                      className={`w-1.5 rounded-full transition-all duration-150 ${
                        active
                          ? 'bg-gradient-to-t from-cyan-400 via-blue-500 to-fuchsia-400'
                          : 'bg-gradient-to-t from-blue-600/60 via-indigo-500/50 to-purple-500/60'
                      }`}
                      style={{ height: `${h}px` }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="bg-gradient-to-b from-[#11256a]/90 via-[#0b1746]/95 to-[#1b114d]/90 border border-cyan-400/40 rounded-3xl p-6 shadow-[0_12px_36px_rgba(37,99,235,0.35)] relative overflow-hidden text-center space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <h4 className="text-white font-bold text-sm">Your Custom Voice</h4>
                </div>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full font-semibold border border-emerald-400/40">
                  Demo Ready
                </span>
              </div>

              <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-cyan-400/30 blur-xl animate-pulse" />
                <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-cyan-400 via-blue-600 to-purple-600 flex items-center justify-center shadow-[0_0_32px_rgba(56,189,248,0.5)] relative z-10 ring-4 ring-cyan-300/40">
                  <Mic className="w-10 h-10 text-white" />
                </div>
              </div>

              <div>
                <h3 className="text-white font-extrabold text-base">
                  {voiceStyle} {voicePresets[selectedVoicePreset].name}
                </h3>
                <p className="text-xs text-cyan-200/80 mt-0.5">
                  {selectedLang.name} • Speed {speed.toFixed(1)}x • Pitch {pitch > 0 ? `+${pitch}` : pitch}%
                </p>
              </div>

              {savedSuccess && (
                <div className="p-3 bg-emerald-500/20 border border-emerald-400/40 rounded-xl text-emerald-300 text-xs font-semibold">
                  Voice successfully saved to your library!
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2">
                <button
                  onClick={handleDownload}
                  className="py-2.5 px-2 rounded-xl bg-[#112259] hover:bg-[#172d73] text-blue-100 text-xs font-semibold border border-blue-400/35 flex flex-col items-center justify-center space-y-1 transition-all"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Download WAV</span>
                </button>
                <button
                  onClick={handleShare}
                  className="py-2.5 px-2 rounded-xl bg-[#112259] hover:bg-[#172d73] text-blue-100 text-xs font-semibold border border-blue-400/35 flex flex-col items-center justify-center space-y-1 transition-all"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-300" />
                  <span>Share</span>
                </button>
                <button
                  onClick={handleSaveVoice}
                  className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110 text-white text-xs font-semibold flex flex-col items-center justify-center space-y-1 transition-all shadow-md shadow-purple-600/35"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save Voice</span>
                </button>
              </div>
            </div>

            <div className="studio-banner rounded-3xl p-6 flex items-center justify-between">
              <div className="space-y-3">
                <div className="flex items-center space-x-2 text-amber-300 font-bold text-sm">
                  <Lightbulb className="w-4 h-4 fill-amber-300" />
                  <span>Popular Use Cases</span>
                </div>
                <div className="space-y-1.5 text-xs text-blue-100">
                  <div className="flex items-center space-x-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>YouTube Videos &amp; Podcasts</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Audiobooks &amp; E-Learning</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Business Presentations</span>
                  </div>
                </div>
              </div>

              <div className="hidden sm:block">
                <Headphones className="w-20 h-20 text-cyan-300" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
