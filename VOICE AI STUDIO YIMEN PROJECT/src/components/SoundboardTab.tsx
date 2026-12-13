import React, { useState, useEffect, useRef } from 'react';
import { Volume2, Play, Plus, Trash2, Music, Sparkles, Radio, CheckCircle2, Sliders } from 'lucide-react';
import { GenerationHistoryItem } from '../types';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';

interface SoundboardTabProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

interface SoundItem {
  id: string;
  title: string;
  category: string;
  emoji: string;
  textToSynth: string;
  voiceName: string;
}

const INITIAL_SOUNDS: SoundItem[] = [
  {
    id: 'sb-1',
    title: 'Applause & Cheers',
    category: 'Reactions',
    emoji: '👏',
    textToSynth: 'Fantastic job! The audience erupts in roaring applause and enthusiastic cheers.',
    voiceName: 'Puck',
  },
  {
    id: 'sb-2',
    title: 'Success Chime',
    category: 'UI & Alerts',
    emoji: '🔔',
    textToSynth: 'Task completed successfully! All neural speech generation parameters are verified.',
    voiceName: 'Kore',
  },
  {
    id: 'sb-3',
    title: 'Drum Roll',
    category: 'Transitions',
    emoji: '🥁',
    textToSynth: 'And now, for the grand finale announcement...',
    voiceName: 'Marcus',
  },
  {
    id: 'sb-4',
    title: 'Cinematic Boom',
    category: 'Trailers',
    emoji: '💥',
    textToSynth: 'In a world where every voice echoes across infinite dimensions.',
    voiceName: 'Fenrir',
  },
  {
    id: 'sb-5',
    title: 'Friendly Greeting',
    category: 'Podcasts',
    emoji: '👋',
    textToSynth: 'Hello everyone and welcome back to today’s exclusive audio broadcast!',
    voiceName: 'Selam',
  },
  {
    id: 'sb-6',
    title: 'Ambient Notification',
    category: 'UI & Alerts',
    emoji: '✨',
    textToSynth: 'New voice AI update downloaded and ready for offline synthesis.',
    voiceName: 'Zephyr',
  },
];

export const SoundboardTab: React.FC<SoundboardTabProps> = ({
  onAddHistory,
  notify,
}) => {
  const [sounds, setSounds] = useState<SoundItem[]>(() =>
    loadFromStorage<SoundItem[]>('vstudio_soundboard_items', INITIAL_SOUNDS)
  );

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Custom Snippets');
  const [newEmoji, setNewEmoji] = useState('🎵');
  const [newText, setNewText] = useState('');
  const [newVoice, setNewVoice] = useState('Kore');

  const [activeSoundId, setActiveSoundId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    saveToStorage('vstudio_soundboard_items', sounds);
  }, [sounds]);

  const handleTriggerSound = async (sound: SoundItem) => {
    setActiveSoundId(sound.id);
    setIsPlaying(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sound.textToSynth,
          voiceName: sound.voiceName,
          language: 'English',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sound effect synthesis failed.');

      const src = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.onended = () => {
        setIsPlaying(false);
        setActiveSoundId(null);
      };
      await audio.play();

      onAddHistory({
        id: `sb-gen-${Date.now()}`,
        text: sound.textToSynth,
        voiceName: sound.voiceName,
        voiceAvatar: sound.emoji,
        language: 'English',
        emotion: 'Dynamic',
        speed: 1.0,
        pitch: 0,
        duration: '0:05',
        createdAt: 'Just now',
        audioUrl: src,
        favorite: true,
        category: 'TTS',
        title: `Soundboard: ${sound.title}`,
      });
    } catch (err: any) {
      notify(err.message || 'Failed to trigger sound snippet.', 'error');
      setIsPlaying(false);
      setActiveSoundId(null);
    }
  };

  const handleAddCustomSound = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newText.trim()) {
      notify('Please enter a title and text script for the sound snippet.', 'error');
      return;
    }

    const item: SoundItem = {
      id: `custom-sb-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory.trim(),
      emoji: newEmoji.trim() || '🎵',
      textToSynth: newText.trim(),
      voiceName: newVoice,
    };

    setSounds([item, ...sounds]);
    setNewTitle('');
    setNewText('');
    notify('Custom sound snippet added to soundboard!');
  };

  const handleDeleteSound = (id: string) => {
    setSounds(sounds.filter((s) => s.id !== id));
    notify('Removed sound snippet from soundboard.', 'info');
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto px-4 sm:px-6">
      {/* Banner */}
      <div className="studio-banner rounded-3xl p-6 sm:p-8 relative overflow-hidden text-white">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold mb-3">
              <Music className="w-3.5 h-3.5 text-cyan-400" />
              <span>Instant Soundboard &amp; FX Trigger</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
              Studio Soundboard &amp; Audio Snippets
            </h2>
            <p className="text-sm sm:text-base text-blue-100/80 max-w-2xl leading-relaxed">
              Trigger frequent voice tags, reactions, transitions, and sound effects instantly during live voiceover and podcast production.
            </p>
          </div>
        </div>
      </div>

      {/* Add Custom Sound Form */}
      <div className="studio-card rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
          <Plus className="w-4 h-4 text-cyan-400" />
          <span>Create Custom Sound Snippet</span>
        </h3>

        <form onSubmit={handleAddCustomSound} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-blue-200 mb-1">Snippet Title</label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Intro Stinger"
              className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-blue-200 mb-1">Category</label>
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="e.g. Intros"
              className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-blue-200 mb-1">Voice Profile</label>
            <select
              value={newVoice}
              onChange={(e) => setNewVoice(e.target.value)}
              className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3 py-2 text-xs font-semibold text-white outline-none cursor-pointer"
            >
              <option value="Puck">Puck</option>
              <option value="Kore">Kore</option>
              <option value="Marcus">Marcus</option>
              <option value="Fenrir">Fenrir</option>
              <option value="Zephyr">Zephyr</option>
              <option value="Selam">Selam</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-blue-200 mb-1">Emoji / Icon</label>
            <input
              type="text"
              value={newEmoji}
              onChange={(e) => setNewEmoji(e.target.value)}
              maxLength={4}
              className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3.5 py-2 text-sm text-white text-center focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-blue-200 mb-1">Spoken Text / Script</label>
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Text synthesized instantly when soundboard button is clicked..."
              className="w-full bg-[#050a22] border border-blue-400/30 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-xs rounded-xl shadow-md hover:brightness-110 flex items-center justify-center space-x-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add to Board</span>
            </button>
          </div>
        </form>
      </div>

      {/* Soundboard Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {sounds.map((sound) => {
          const isTriggered = isPlaying && activeSoundId === sound.id;
          return (
            <div
              key={sound.id}
              className={`studio-card rounded-2xl p-5 border transition-all relative overflow-hidden flex flex-col justify-between space-y-4 group ${
                isTriggered
                  ? 'border-cyan-400 shadow-[0_0_30px_rgba(6,182,212,0.4)] bg-gradient-to-br from-[#122c6e] to-[#0a184a]'
                  : 'border-blue-400/25 hover:border-cyan-400/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-cyan-400/30 flex items-center justify-center text-2xl shadow-inner shrink-0 group-hover:scale-105 transition-transform">
                    {sound.emoji}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white tracking-tight">{sound.title}</h4>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-600/30 border border-blue-400/30 text-cyan-200 font-semibold">
                      {sound.category}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteSound(sound.id)}
                  className="text-slate-400 hover:text-rose-400 p-1 transition-colors"
                  title="Remove sound"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-300 italic line-clamp-2 bg-[#050a22]/60 p-2.5 rounded-xl border border-blue-400/15">
                "{sound.textToSynth}"
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-blue-400/20">
                <span className="text-[11px] text-blue-200 font-semibold">
                  Voice: <span className="text-cyan-300">{sound.voiceName}</span>
                </span>

                <button
                  type="button"
                  onClick={() => handleTriggerSound(sound)}
                  disabled={isTriggered}
                  className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center space-x-2 shadow-md transition-all ${
                    isTriggered
                      ? 'bg-cyan-500 text-slate-950 animate-pulse'
                      : 'bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 text-white hover:brightness-110'
                  }`}
                >
                  <Play className={`w-3.5 h-3.5 fill-current ${isTriggered ? 'animate-bounce' : ''}`} />
                  <span>{isTriggered ? 'Playing...' : 'Trigger'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
