import React, { useState, useRef } from 'react';
import { Sliders, Play, Volume2, Sparkles, CheckCircle2, ArrowRightLeft, RefreshCw } from 'lucide-react';
import { Voice, GenerationHistoryItem } from '../types';
import { VOICES, EMOTIONS } from '../data/mockData';

interface VoiceComparisonTabProps {
  customVoices: Voice[];
  onAddHistory: (item: GenerationHistoryItem) => void;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const PRESET_SENTENCES = [
  "Welcome to Voice AI Studio. Experience next-generation neural text to speech with ultra-realistic human inflection.",
  "Breaking news: Global markets surged today following breakthrough discoveries in quantum renewable energy.",
  "ሰላም ወይ እኛ የመብቱህ በጣም ደስ ብሎኛል! ይህ የ AI የይምድ መመሪያ እስታራም ቲትናቸው ነው...",
  "Le succès n'est pas final, l'échec n'est pas fatal : c'est le courage de continuer qui compte.",
  "El futuro pertenece a aquellos que creen en la belleza de sus sueños y trabajan para realizarlos.",
];

export const VoiceComparisonTab: React.FC<VoiceComparisonTabProps> = ({
  customVoices,
  onAddHistory,
  notify,
}) => {
  const allVoices = [...VOICES, ...customVoices];

  const [voiceA, setVoiceA] = useState<string>(allVoices[0]?.name || 'Selam');
  const [voiceB, setVoiceB] = useState<string>(allVoices[1]?.name || 'Marcus');
  const [testText, setTestText] = useState<string>(PRESET_SENTENCES[0]);
  const [emotion, setEmotion] = useState<string>('Professional');

  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);
  const [audioSrcA, setAudioSrcA] = useState<string | null>(null);
  const [audioSrcB, setAudioSrcB] = useState<string | null>(null);

  const audioRefA = useRef<HTMLAudioElement | null>(null);
  const audioRefB = useRef<HTMLAudioElement | null>(null);

  const handleGenerateSide = async (side: 'A' | 'B') => {
    const targetVoice = side === 'A' ? voiceA : voiceB;
    const setLoading = side === 'A' ? setLoadingA : setLoadingB;
    const setAudioSrc = side === 'A' ? setAudioSrcA : setAudioSrcB;
    const audioRef = side === 'A' ? audioRefA : audioRefB;

    if (!testText.trim()) {
      notify('Please enter test text to compare.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: testText,
          voiceName: targetVoice,
          language: 'Auto-Detect',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'TTS generation failed.');

      const src = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setAudioSrc(src);

      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(src);
      if (side === 'A') audioRefA.current = audio;
      else audioRefB.current = audio;

      await audio.play();
      notify(`Generated sample with ${targetVoice} (${side})!`, 'success');

      onAddHistory({
        id: `comp-${side}-${Date.now()}`,
        text: testText,
        voiceName: targetVoice,
        voiceAvatar: '🎙️',
        language: 'Auto',
        emotion: emotion,
        speed: 1.0,
        pitch: 0,
        duration: '0:06',
        createdAt: 'Just now',
        audioUrl: src,
        favorite: false,
        category: 'TTS',
        title: `Comparison [Voice ${side}: ${targetVoice}]`,
      });
    } catch (err: any) {
      notify(err.message || 'Voice comparison generation failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateBoth = () => {
    handleGenerateSide('A');
    handleGenerateSide('B');
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto px-4 sm:px-6">
      {/* Banner */}
      <div className="studio-banner rounded-3xl p-6 sm:p-8 relative overflow-hidden text-white">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold mb-3">
              <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-400" />
              <span>Voice Comparison Studio</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
              Side-by-Side Tone &amp; Style Evaluation
            </h2>
            <p className="text-sm sm:text-base text-blue-100/80 max-w-2xl leading-relaxed">
              Generate an identical test sentence across two different voices simultaneously to evaluate cadence, accent, and emotional nuance.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateBoth}
            disabled={loadingA || loadingB}
            className="studio-cta py-3 px-6 rounded-2xl text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg disabled:opacity-50 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Both Voices</span>
          </button>
        </div>
      </div>

      {/* Test Text Configuration */}
      <div className="studio-card rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <span>Shared Test Sentence &amp; Emotion</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-3 space-y-2">
            <label className="block text-xs font-semibold text-blue-200">
              Test Script (Spoken Identically)
            </label>
            <textarea
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              rows={3}
              className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-400 resize-none leading-relaxed"
              placeholder="Enter comparison text..."
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-blue-200 mb-1">
                Emotion Profile
              </label>
              <select
                value={emotion}
                onChange={(e) => setEmotion(e.target.value)}
                className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3 py-2.5 text-xs font-semibold text-cyan-200 outline-none cursor-pointer"
              >
                {EMOTIONS.map((emo) => (
                  <option key={emo.id} value={emo.name} className="bg-[#0b1642] text-white">
                    {emo.icon} {emo.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-200 mb-1">
                Presets
              </label>
              <select
                onChange={(e) => {
                  if (e.target.value) setTestText(e.target.value);
                }}
                defaultValue=""
                className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-200 outline-none cursor-pointer truncate"
              >
                <option value="" disabled>Choose preset sentence...</option>
                {PRESET_SENTENCES.map((preset, idx) => (
                  <option key={idx} value={preset} className="bg-[#0b1642] text-white truncate">
                    Preset {idx + 1}: {preset.slice(0, 32)}...
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Voice A Card */}
        <div className="studio-card rounded-3xl p-6 space-y-5 border border-cyan-500/30">
          <div className="flex items-center justify-between pb-4 border-b border-blue-400/25">
            <div className="flex items-center space-x-3">
              <span className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-extrabold text-xs flex items-center justify-center">
                A
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">Voice A Selection</h4>
                <p className="text-[11px] text-cyan-200/75">Left Comparison Panel</p>
              </div>
            </div>

            <select
              value={voiceA}
              onChange={(e) => setVoiceA(e.target.value)}
              className="bg-[#050b26] border border-cyan-400/40 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
            >
              {allVoices.map((v) => (
                <option key={`a-${v.id}`} value={v.name} className="bg-[#0b1642] text-white">
                  {v.name} ({v.language})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#070f30]/80 rounded-2xl p-4 border border-blue-400/20 space-y-3">
            <p className="text-xs text-slate-300 italic line-clamp-3">"{testText}"</p>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => handleGenerateSide('A')}
                disabled={loadingA}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-xs flex items-center space-x-2 shadow-md hover:brightness-110 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>{loadingA ? 'Generating A...' : `Synthesize (${voiceA})`}</span>
              </button>

              {audioSrcA && (
                <div className="flex items-center space-x-2 text-xs text-cyan-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Ready</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Voice B Card */}
        <div className="studio-card rounded-3xl p-6 space-y-5 border border-purple-500/30">
          <div className="flex items-center justify-between pb-4 border-b border-blue-400/25">
            <div className="flex items-center space-x-3">
              <span className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-300 font-extrabold text-xs flex items-center justify-center">
                B
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">Voice B Selection</h4>
                <p className="text-[11px] text-purple-200/75">Right Comparison Panel</p>
              </div>
            </div>

            <select
              value={voiceB}
              onChange={(e) => setVoiceB(e.target.value)}
              className="bg-[#050b26] border border-purple-400/40 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
            >
              {allVoices.map((v) => (
                <option key={`b-${v.id}`} value={v.name} className="bg-[#0b1642] text-white">
                  {v.name} ({v.language})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#070f30]/80 rounded-2xl p-4 border border-blue-400/20 space-y-3">
            <p className="text-xs text-slate-300 italic line-clamp-3">"{testText}"</p>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => handleGenerateSide('B')}
                disabled={loadingB}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-xs flex items-center space-x-2 shadow-md hover:brightness-110 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>{loadingB ? 'Generating B...' : `Synthesize (${voiceB})`}</span>
              </button>

              {audioSrcB && (
                <div className="flex items-center space-x-2 text-xs text-purple-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Ready</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
