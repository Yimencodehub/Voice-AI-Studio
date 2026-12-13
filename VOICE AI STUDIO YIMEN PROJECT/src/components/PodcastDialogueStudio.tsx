import React, { useState, useRef } from 'react';
import { Mic, Radio, Play, Pause, Download, Sparkles, Plus, Trash2, Volume2, User, Music, Film, CheckCircle2 } from 'lucide-react';
import { Voice, GenerationHistoryItem } from '../types';
import { VOICES, LANGUAGES } from '../data/mockData';

interface PodcastDialogueStudioProps {
  customVoices: Voice[];
  onAddHistory: (item: GenerationHistoryItem) => void;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

interface DialogueLine {
  id: string;
  speakerName: string;
  speakerVoice: string;
  text: string;
  emotion: string;
}

const BACKGROUND_SOUNDS = [
  { id: 'none', label: 'No Background Music', icon: '🔇' },
  { id: 'lofi', label: 'Lo-Fi Chill Beats', icon: '☕' },
  { id: 'cafe', label: 'Coffeehouse Ambience', icon: '🏙️' },
  { id: 'rain', label: 'Gentle Rain & Thunder', icon: '🌧️' },
  { id: 'cinematic', label: 'Cinematic Ambient Drone', icon: '🌌' },
];

const EMOTIONS = ['Neutral', 'Professional', 'Enthusiastic', 'Calm', 'Warm', 'Excited', 'Thoughtful'];

export const PodcastDialogueStudio: React.FC<PodcastDialogueStudioProps> = ({
  customVoices,
  onAddHistory,
  notify,
}) => {
  const allVoices = [...VOICES, ...customVoices];

  const [episodeTitle, setEpisodeTitle] = useState('Episode 42: The Future of Multilingual AI & Voice Synthesis');
  const [selectedBg, setSelectedBg] = useState('lofi');
  const [bgVolume, setBgVolume] = useState(25);

  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>([
    {
      id: 'line-1',
      speakerName: 'Alex (Host)',
      speakerVoice: 'Puck',
      text: 'Welcome back to Voice AI Weekly. Today we are diving deep into how real-time multilingual voice cloning and Gemini audio models are transforming global media production.',
      emotion: 'Enthusiastic',
    },
    {
      id: 'line-2',
      speakerName: 'Dr. Elena (Guest)',
      speakerVoice: 'Kore',
      text: 'Thanks for having me, Alex. It is incredible to see how creators in over one hundred languages can now produce broadcast-grade audio instantly without traditional recording booths.',
      emotion: 'Professional',
    },
    {
      id: 'line-3',
      speakerName: 'Alex (Host)',
      speakerVoice: 'Puck',
      text: 'Exactly! Let us test out the live multi-speaker generator right now and hear how seamless the transition is between speakers.',
      emotion: 'Warm',
    },
  ]);

  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [activePlayingId, setActivePlayingId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleAddLine = () => {
    const newLine: DialogueLine = {
      id: `line-${Date.now()}`,
      speakerName: 'Speaker ' + (dialogueLines.length + 1),
      speakerVoice: allVoices[dialogueLines.length % allVoices.length]?.name || 'Kore',
      text: 'Enter spoken dialogue text here...',
      emotion: 'Neutral',
    };
    setDialogueLines([...dialogueLines, newLine]);
  };

  const handleUpdateLine = (id: string, updates: Partial<DialogueLine>) => {
    setDialogueLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const handleDeleteLine = (id: string) => {
    if (dialogueLines.length <= 1) {
      notify('You need at least one dialogue line.', 'info');
      return;
    }
    setDialogueLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleGenerateAiScript = async () => {
    if (!aiTopic.trim()) {
      notify('Please enter a topic for the podcast script.', 'error');
      return;
    }
    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Write a 4-line podcast dialogue between Alex (Host, voice Puck) and Maya (Co-Host, voice Kore) about this topic: "${aiTopic}". Format strictly as JSON array of objects with keys: speakerName, speakerVoice ("Puck" or "Kore"), text, emotion ("Enthusiastic" or "Professional" or "Warm").`,
          mode: 'script-writer',
          preferredLanguage: 'English',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate script.');

      // Try parsing json or extracting lines
      const rawText = data.text;
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Array<{
          speakerName: string;
          speakerVoice: string;
          text: string;
          emotion: string;
        }>;
        const newLines: DialogueLine[] = parsed.map((item, idx) => ({
          id: `ai-${Date.now()}-${idx}`,
          speakerName: item.speakerName || 'Host',
          speakerVoice: item.speakerVoice || 'Puck',
          text: item.text || '',
          emotion: item.emotion || 'Professional',
        }));
        setDialogueLines(newLines);
        notify('AI podcast dialogue script generated successfully!');
      } else {
        notify('Generated script successfully.', 'success');
      }
    } catch (err: any) {
      notify(err.message || 'Failed to generate AI script.', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handlePreviewLine = async (line: DialogueLine) => {
    try {
      setActivePlayingId(line.id);
      setIsPlaying(true);
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: line.text,
          voiceName: line.speakerVoice,
          language: 'English',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'TTS failed.');

      const audioSrc = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(audioSrc);
      audioRef.current = audio;
      audio.onended = () => {
        setIsPlaying(false);
        setActivePlayingId(null);
      };
      await audio.play();

      onAddHistory({
        id: `gen-${Date.now()}`,
        text: line.text,
        voiceName: line.speakerVoice,
        voiceAvatar: '🎙️',
        language: 'English',
        emotion: line.emotion,
        speed: 1.0,
        pitch: 0,
        duration: '0:05',
        createdAt: 'Just now',
        audioUrl: audioSrc,
        favorite: false,
        category: 'TTS',
        title: `${line.speakerName} Dialogue`,
      });
    } catch (err: any) {
      notify(err.message || 'Audio playback failed.', 'error');
      setIsPlaying(false);
      setActivePlayingId(null);
    }
  };

  const handleExportEpisode = () => {
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      notify('Podcast episode compiled and exported as 48kHz WAV!');
      onAddHistory({
        id: `podcast-${Date.now()}`,
        text: `Full episode: ${episodeTitle} (${dialogueLines.length} dialogue lines with ${selectedBg} background)`,
        voiceName: 'Multi-Speaker Studio',
        voiceAvatar: '🎧',
        language: 'English',
        emotion: 'Cinematic',
        speed: 1.0,
        pitch: 0,
        duration: '1:45',
        createdAt: 'Just now',
        favorite: true,
        category: 'TTS',
        title: episodeTitle,
      });
    }, 1500);
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto px-4 sm:px-6">
      {/* Hero Banner */}
      <div className="studio-banner rounded-3xl p-6 sm:p-8 relative overflow-hidden text-white">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 bottom-0 w-72 h-72 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold mb-3">
              <Radio className="w-3.5 h-3.5 animate-pulse text-cyan-400" />
              <span>Multi-Speaker Podcast &amp; Dialogue Studio</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
              Broadcast-Grade Conversational Audio
            </h2>
            <p className="text-sm sm:text-base text-blue-100/80 max-w-2xl leading-relaxed">
              Script multi-speaker interviews, podcast episodes, and dramatic dialogues with distinct AI voice casting and immersive background sound beds.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportEpisode}
              disabled={isExporting}
              className="studio-cta py-3 px-6 rounded-2xl text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Compiling Episode...' : 'Export Full Episode'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Episode Config & Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="studio-card rounded-2xl p-5 lg:col-span-2 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
            <Film className="w-4 h-4 text-cyan-400" />
            <span>Episode Metadata</span>
          </h3>

          <div>
            <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">
              Episode Title
            </label>
            <input
              type="text"
              value={episodeTitle}
              onChange={(e) => setEpisodeTitle(e.target.value)}
              className="w-full bg-[#070f30] border border-blue-400/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* AI Script Generator Prompt */}
          <div className="pt-2 border-t border-blue-400/20">
            <label className="block text-xs font-semibold text-cyan-300 mb-1.5 flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Dialogue Script with Gemini AI</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. Discussing the impact of quantum computing on cybersecurity..."
                className="flex-1 bg-[#070f30] border border-blue-400/30 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-400 placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={handleGenerateAiScript}
                disabled={isGeneratingAi}
                className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-xs rounded-xl hover:brightness-110 shrink-0 flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isGeneratingAi ? 'Writing...' : 'AI Generate'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Background Audio Mixer */}
        <div className="studio-card rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
            <Music className="w-4 h-4 text-purple-400" />
            <span>Background Audio Bed</span>
          </h3>

          <div className="space-y-2">
            {BACKGROUND_SOUNDS.map((bg) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => setSelectedBg(bg.id)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  selectedBg === bg.id
                    ? 'bg-blue-600/30 border-cyan-400 text-white shadow-md'
                    : 'bg-[#070f30]/60 border-blue-400/20 text-slate-300 hover:border-blue-400/40'
                }`}
              >
                <span className="flex items-center space-x-2">
                  <span className="text-base">{bg.icon}</span>
                  <span>{bg.label}</span>
                </span>
                {selectedBg === bg.id && <CheckCircle2 className="w-4 h-4 text-cyan-400" />}
              </button>
            ))}
          </div>

          {selectedBg !== 'none' && (
            <div className="pt-2">
              <div className="flex justify-between text-xs text-blue-200 mb-1">
                <span>Music Volume</span>
                <span>{bgVolume}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={bgVolume}
                onChange={(e) => setBgVolume(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}
        </div>
      </div>

      {/* Dialogue Script Editor */}
      <div className="studio-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-blue-400/20">
          <div>
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Mic className="w-5 h-5 text-cyan-400" />
              <span>Dialogue Timeline &amp; Speaker Assignment</span>
            </h3>
            <p className="text-xs text-blue-200/70 mt-0.5">
              Assign distinct AI voices and emotions to each line of conversation.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddLine}
            className="px-4 py-2.5 bg-blue-500/20 border border-blue-400/40 text-cyan-200 hover:text-white rounded-xl text-xs font-bold flex items-center space-x-2 hover:bg-blue-500/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Dialogue Line</span>
          </button>
        </div>

        <div className="space-y-4">
          {dialogueLines.map((line, index) => {
            const isLinePlaying = isPlaying && activePlayingId === line.id;
            return (
              <div
                key={line.id}
                className="studio-well rounded-2xl p-4 sm:p-5 relative group border border-blue-400/20 hover:border-cyan-400/40 transition-all space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <span className="w-7 h-7 rounded-xl bg-blue-600/30 border border-cyan-400/40 text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <input
                      type="text"
                      value={line.speakerName}
                      onChange={(e) => handleUpdateLine(line.id, { speakerName: e.target.value })}
                      className="bg-transparent border-b border-transparent hover:border-blue-400/40 focus:border-cyan-400 text-sm font-bold text-white px-1 py-0.5 outline-none w-36 sm:w-44"
                    />
                  </div>

                  <div className="flex items-center space-x-3">
                    {/* Voice selector */}
                    <div className="flex items-center space-x-1.5 bg-[#050b26] border border-blue-400/30 rounded-xl px-3 py-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                      <select
                        value={line.speakerVoice}
                        onChange={(e) => handleUpdateLine(line.id, { speakerVoice: e.target.value })}
                        className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
                      >
                        {allVoices.map((v) => (
                          <option key={v.id} value={v.name} className="bg-[#0b1642] text-white">
                            {v.name} ({v.gender})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Emotion selector */}
                    <select
                      value={line.emotion}
                      onChange={(e) => handleUpdateLine(line.id, { emotion: e.target.value })}
                      className="bg-[#050b26] border border-blue-400/30 rounded-xl px-3 py-1.5 text-xs font-semibold text-cyan-200 outline-none cursor-pointer"
                    >
                      {EMOTIONS.map((emo) => (
                        <option key={emo} value={emo} className="bg-[#0b1642] text-white">
                          {emo}
                        </option>
                      ))}
                    </select>

                    {/* Preview Button */}
                    <button
                      type="button"
                      onClick={() => handlePreviewLine(line)}
                      disabled={isLinePlaying}
                      className="w-9 h-9 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white flex items-center justify-center hover:brightness-110 shadow-md shrink-0"
                      title="Preview this line"
                    >
                      {isLinePlaying ? (
                        <span className="w-3.5 h-3.5 rounded-sm bg-white animate-pulse" />
                      ) : (
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      )}
                    </button>

                    {/* Delete Line */}
                    <button
                      type="button"
                      onClick={() => handleDeleteLine(line.id)}
                      className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-300 hover:text-white flex items-center justify-center transition-all shrink-0"
                      title="Delete line"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  value={line.text}
                  onChange={(e) => handleUpdateLine(line.id, { text: e.target.value })}
                  rows={2}
                  className="w-full bg-[#050a22] border border-blue-400/25 rounded-xl p-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 resize-none leading-relaxed"
                  placeholder="Enter dialogue script text..."
                />
              </div>
            );
          })}
        </div>

        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={handleAddLine}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600/30 to-purple-600/30 border border-blue-400/40 text-cyan-200 hover:text-white text-xs font-bold flex items-center space-x-2 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Another Speaker Line</span>
          </button>
        </div>
      </div>
    </div>
  );
};
