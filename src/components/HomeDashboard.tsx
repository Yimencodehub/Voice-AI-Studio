import React, { useState, useEffect } from 'react';
import {
  Mic,
  FileAudio,
  Languages,
  Wand2,
  Sparkles,
  ArrowRight,
  Play,
  Pause,
  Download,
  Globe,
  Users,
  Star,
  Volume2,
  Search,
  X,
  Bot,
  BookOpen,
  Headphones,
  Layers,
} from 'lucide-react';
import { TabType, GenerationHistoryItem, DemoToast, AudioExportFormat } from '../types';
import { LANGUAGES } from '../data/mockData';
import {
  downloadAudioInPreferredFormat,
  playDemoSpeech,
  stopDemoAudio,
} from '../utils/audioDemo';

interface HomeDashboardProps {
  setCurrentTab: (tab: TabType) => void;
  history: GenerationHistoryItem[];
  preferredFormat?: AudioExportFormat;
  onPlayHistoryItem: (item: GenerationHistoryItem) => void;
  onOpenTtsWithLanguage?: (langName: string) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  setCurrentTab,
  history,
  preferredFormat = 'wav',
  onPlayHistoryItem,
  onOpenTtsWithLanguage,
  notify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [showAllLanguages, setShowAllLanguages] = useState(false);
  const [langSearchQuery, setLangSearchQuery] = useState('');

  useEffect(() => {
    return () => {
      stopDemoAudio();
    };
  }, []);

  const featureCards = [
    {
      id: 'tts',
      title: 'Text-to-Speech',
      desc: 'Turn text into speech',
      icon: Mic,
      gradient: 'from-blue-500 via-blue-600 to-cyan-600',
      border: 'border-cyan-300/45 shadow-[0_10px_28px_rgba(37,99,235,0.4)]',
    },
    {
      id: 'stt',
      title: 'Speech-to-Text',
      desc: 'Convert speech to text',
      icon: FileAudio,
      gradient: 'from-emerald-400 via-teal-500 to-cyan-600',
      border: 'border-emerald-300/45 shadow-[0_10px_28px_rgba(16,185,129,0.38)]',
    },
    {
      id: 'translation',
      title: 'Voice Translation',
      desc: 'Translate any language',
      icon: Languages,
      gradient: 'from-indigo-500 via-purple-600 to-fuchsia-600',
      border: 'border-purple-300/45 shadow-[0_10px_28px_rgba(147,51,234,0.4)]',
    },
    {
      id: 'voice-design',
      title: 'Voice Design',
      desc: 'Create custom voices',
      icon: Wand2,
      gradient: 'from-amber-400 via-orange-500 to-orange-600',
      border: 'border-amber-300/45 shadow-[0_10px_28px_rgba(245,158,11,0.4)]',
    },
    {
      id: 'cloning',
      title: 'Voice Cloning',
      desc: 'Clone your voice',
      icon: Sparkles,
      gradient: 'from-emerald-500 via-teal-500 to-blue-600',
      border: 'border-teal-300/45 shadow-[0_10px_28px_rgba(20,184,166,0.38)]',
    },
  ];

  const stats = [
    {
      label: 'Voices Generated',
      value: `${12 + history.length}+`,
      icon: Volume2,
      color: 'text-purple-300',
      iconBg: 'bg-purple-500/20 border border-purple-400/35',
    },
    {
      label: 'Languages Supported',
      value: `${LANGUAGES.length}+`,
      icon: Globe,
      color: 'text-emerald-300',
      iconBg: 'bg-emerald-500/20 border border-emerald-400/35',
    },
    {
      label: 'Happy Users',
      value: '50K+',
      icon: Users,
      color: 'text-cyan-300',
      iconBg: 'bg-blue-500/20 border border-cyan-400/35',
    },
    {
      label: 'Satisfaction Rate',
      value: '99.9%',
      icon: Star,
      color: 'text-amber-300',
      iconBg: 'bg-amber-500/20 border border-amber-400/35',
    },
  ];

  const languagesGrid = [
    { name: 'English', flag: '🇬🇧' },
    { name: 'Amharic', flag: '🇪🇹' },
    { name: 'Oromo', flag: '🇪🇹' },
    { name: 'Tigrinya', flag: '🇪🇹' },
    { name: 'Arabic', flag: '🇸🇦' },
    { name: 'French', flag: '🇫🇷' },
    { name: 'Spanish', flag: '🇪🇸' },
    { name: 'Chinese', flag: '🇨🇳' },
  ];

  const extraSearchCards = [
    {
      id: 'voiceover',
      title: 'Voice Cover Studio',
      desc: 'Create AI song covers & mixes',
      icon: Volume2,
      gradient: 'from-amber-500 via-orange-600 to-rose-600',
      border: 'border-orange-300/45 shadow-[0_10px_28px_rgba(249,115,22,0.38)]',
    },
    {
      id: 'ai-projects',
      title: 'AI Project',
      desc: 'Launch & manage AI projects',
      icon: Sparkles,
      gradient: 'from-blue-600 via-indigo-600 to-purple-600',
      border: 'border-indigo-300/45 shadow-[0_10px_28px_rgba(79,70,229,0.4)]',
    },
    {
      id: 'ai-chat',
      title: 'AI Chat',
      desc: 'Chat with multilingual Gemini AI',
      icon: Bot,
      gradient: 'from-cyan-500 via-indigo-600 to-purple-600',
      border: 'border-cyan-300/45 shadow-[0_10px_28px_rgba(56,189,248,0.42)]',
    },
    {
      id: 'dictionary',
      title: 'Dictionary & Translator',
      desc: 'Translate words & definitions',
      icon: BookOpen,
      gradient: 'from-amber-500 via-orange-600 to-yellow-500',
      border: 'border-amber-300/45 shadow-[0_10px_28px_rgba(245,158,11,0.42)]',
    },
    {
      id: 'voice-reader',
      title: 'Voice Reader',
      desc: 'Read converted languages aloud',
      icon: Headphones,
      gradient: 'from-sky-500 via-cyan-600 to-blue-600',
      border: 'border-sky-300/45 shadow-[0_10px_28px_rgba(14,165,233,0.42)]',
    },
    {
      id: 'batch-processing',
      title: 'Batch Processing',
      desc: 'Bulk voice, translate & convert',
      icon: Layers,
      gradient: 'from-indigo-500 via-blue-600 to-purple-600',
      border: 'border-indigo-300/45 shadow-[0_10px_28px_rgba(99,102,241,0.42)]',
    },
    {
      id: 'history',
      title: 'History',
      desc: 'Replay & export saved audio',
      icon: Volume2,
      gradient: 'from-indigo-500 via-blue-600 to-cyan-600',
      border: 'border-cyan-300/45 shadow-[0_10px_28px_rgba(59,130,246,0.38)]',
    },
    {
      id: 'settings',
      title: 'Settings',
      desc: 'Theme, language & audio prefs',
      icon: Globe,
      gradient: 'from-teal-500 via-cyan-600 to-blue-600',
      border: 'border-teal-300/45 shadow-[0_10px_28px_rgba(20,184,166,0.38)]',
    },
    {
      id: 'help-support',
      title: 'Help & Support',
      desc: 'FAQs, assistant & tickets',
      icon: Users,
      gradient: 'from-orange-500 via-amber-500 to-purple-600',
      border: 'border-amber-300/45 shadow-[0_10px_28px_rgba(245,158,11,0.38)]',
    },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const searchableCards = normalizedQuery ? [...featureCards, ...extraSearchCards] : featureCards;
  const filteredCards = searchableCards.filter(
    (c) =>
      !normalizedQuery ||
      c.title.toLowerCase().includes(normalizedQuery) ||
      c.desc.toLowerCase().includes(normalizedQuery)
  );

  const recentItems = history.slice(0, 2);

  const handleTogglePlayRecent = (item: GenerationHistoryItem) => {
    if (playingId === item.id) {
      stopDemoAudio();
      setPlayingId(null);
      return;
    }
    setPlayingId(item.id);
    playDemoSpeech({
      text: item.text,
      speed: item.speed || 1,
      pitch: item.pitch || 0,
      durationSec: item.durationSec || 5,
      onEnded: () => setPlayingId(null),
    });
  };

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto pb-24">
      {/* Top Search Bar Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-cyan-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search features..."
            className="w-full studio-well rounded-2xl pl-11 pr-9 py-3 text-slate-100 placeholder-blue-200/50 text-sm focus:outline-none focus:border-cyan-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-3.5 text-blue-200 hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Hero Banner */}
      <div className="relative rounded-3xl studio-banner p-7 md:p-9 overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-6">
        <div className="absolute right-0 top-0 w-96 h-96 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute left-12 bottom-0 w-72 h-72 bg-fuchsia-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 min-w-0 flex-1 space-y-4">
          <h3 className="text-sm font-semibold text-cyan-300 uppercase tracking-widest">Welcome to</h3>
          <h1 className="text-3xl md:text-4xl xl:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Professional Multilingual{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-300 to-fuchsia-300">
              Voice AI Studio
            </span>
          </h1>
          <p className="text-blue-100/90 text-sm md:text-base leading-relaxed max-w-lg">
            Turn text into natural speech, translate voices, and bring your ideas to life in Demo Mode.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setCurrentTab('tts')}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-600 text-white font-bold text-xs shadow-[0_8px_24px_rgba(147,51,234,0.5)] hover:brightness-110 transition-all flex items-center space-x-2"
            >
              <span>Explore Features</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentTab('ai-chat')}
              className="px-5 py-3 rounded-2xl bg-[#0d1f59]/90 border border-cyan-400/50 text-cyan-200 hover:text-white hover:border-cyan-300 font-bold text-xs shadow-lg transition-all flex items-center space-x-2"
            >
              <Bot className="w-4 h-4 text-cyan-300" />
              <span>Open AI Chat</span>
            </button>
          </div>
        </div>

        {/* Right Wide Studio Recording Photo & Language Pills */}
        <div className="relative z-10 w-full lg:w-[350px] xl:w-[410px] shrink-0 flex flex-col items-center gap-3.5">
          <div className="relative w-full bg-gradient-to-tr from-cyan-500/40 via-blue-600/40 to-purple-600/40 rounded-3xl p-1 shadow-[0_0_36px_rgba(34,211,238,0.28)]">
            <img
              src="/assets/aistudio/image_d4a0d872.png"
              alt="Voice actor recording into a studio microphone with headphones"
              referrerPolicy="no-referrer"
              className="w-full h-52 sm:h-60 rounded-3xl object-cover object-[center_35%] shadow-2xl ring-2 ring-cyan-400/55"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <div className="bg-[#0d1f59]/90 border border-cyan-400/40 px-3 py-2 rounded-2xl shadow-xl flex items-center justify-center space-x-2 text-xs font-bold text-white whitespace-nowrap">
              <span>🇬🇧</span>
              <span>Hello (English)</span>
            </div>
            <div className="bg-[#0d1f59]/90 border border-emerald-400/40 px-3 py-2 rounded-2xl shadow-xl flex items-center justify-center space-x-2 text-xs font-bold text-white whitespace-nowrap">
              <span>🇪🇹</span>
              <span>ሰላም (Amharic)</span>
            </div>
            <div className="bg-[#0d1f59]/90 border border-purple-400/40 px-3 py-2 rounded-2xl shadow-xl flex items-center justify-center space-x-2 text-xs font-bold text-white whitespace-nowrap">
              <span>🇪🇹</span>
              <span>ሰላም (Oromo)</span>
            </div>
            <div className="bg-[#0d1f59]/90 border border-blue-400/40 px-3 py-2 rounded-2xl shadow-xl flex items-center justify-center space-x-2 text-xs font-bold text-white whitespace-nowrap">
              <span>🇫🇷</span>
              <span>Bonjour (French)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5 Colored Feature Cards Row */}
      {filteredCards.length === 0 ? (
        <div className="studio-card rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-white">No features match &ldquo;{searchQuery}&rdquo;</p>
          <button
            onClick={() => setSearchQuery('')}
            className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-semibold"
          >
            Show All Features
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {filteredCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                onClick={() => setCurrentTab(card.id as TabType)}
                className={`bg-gradient-to-br ${card.gradient} border ${card.border} rounded-3xl p-6 shadow-xl cursor-pointer hover:scale-[1.03] transition-all duration-300 flex flex-col justify-between group`}
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shadow-md">
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                    <ArrowRight className="w-4 h-4 text-white" />
                  </div>
                </div>
                <div>
                  <h3 className="text-white font-extrabold text-base mb-1">{card.title}</h3>
                  <p className="text-xs text-white/80 font-medium">{card.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((st, i) => {
          const Icon = st.icon;
          return (
            <div key={i} className="studio-card rounded-3xl p-6 flex items-center space-x-4">
              <div className={`w-12 h-12 rounded-2xl ${st.iconBg} flex items-center justify-center shadow`}>
                <Icon className={`w-6 h-6 ${st.color}`} />
              </div>
              <div>
                <h4 className="text-2xl font-extrabold text-white">{st.value}</h4>
                <p className="text-xs text-blue-200/75 font-medium">{st.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Projects / Activity */}
        <div className="lg:col-span-7 studio-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-blue-500/20">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <span>🕒 Recent Generations</span>
            </h3>
            <button
              onClick={() => setCurrentTab('history')}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200"
            >
              View All →
            </button>
          </div>

          {recentItems.length === 0 ? (
            <div className="studio-well rounded-2xl p-6 text-center space-y-2">
              <p className="text-xs text-blue-200/80">No recent generations yet.</p>
              <button
                onClick={() => setCurrentTab('tts')}
                className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-semibold"
              >
                Create First Speech
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentItems.map((item) => {
                const isPlaying = playingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="studio-well rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <button
                        onClick={() => handleTogglePlayRecent(item)}
                        className="w-11 h-11 rounded-xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/35 shrink-0"
                        title={isPlaying ? 'Pause' : 'Play'}
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 fill-white" />
                        ) : (
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <button
                          onClick={() => onPlayHistoryItem(item)}
                          className="text-sm font-bold text-white hover:text-cyan-300 transition-colors truncate block text-left"
                        >
                          {item.title || item.voiceName}
                        </button>
                        <p className="text-xs text-blue-200/70 truncate">
                          {item.createdAt} • {item.language} • {item.duration}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        const base = (item.title || item.voiceName)
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-');
                        try {
                          const res = await downloadAudioInPreferredFormat({
                            source: item.audioUrl || {
                              durationSec: item.durationSec || 5,
                              speed: item.speed || 1,
                              pitch: item.pitch || 0,
                              seedText: item.text,
                            },
                            baseFilename: base,
                            format: preferredFormat,
                            metadata: item.metadata,
                          });
                          notify(
                            `Downloaded ${res.filename} (${res.ext.toUpperCase()})!`,
                            'success'
                          );
                        } catch {
                          notify('Could not export audio.', 'error');
                        }
                      }}
                      className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 text-blue-100 text-xs font-semibold border border-blue-400/35 transition-all shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 text-cyan-300" />
                      <span>{preferredFormat.toUpperCase()}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Supported Languages */}
        <div className="lg:col-span-5 studio-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-blue-500/20">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <span>🌍 Supported Languages</span>
            </h3>
            <button
              onClick={() => setShowAllLanguages(true)}
              className="text-xs font-semibold text-cyan-300 cursor-pointer hover:underline"
            >
              View All →
            </button>
          </div>

          <div className="grid grid-cols-4 gap-3 text-center">
            {languagesGrid.map((lang, idx) => (
              <button
                key={idx}
                onClick={() => {
                  if (onOpenTtsWithLanguage) {
                    onOpenTtsWithLanguage(lang.name);
                    notify(`Opened Text-to-Speech Studio (${lang.name}).`, 'info');
                  } else {
                    setCurrentTab('tts');
                  }
                }}
                className="studio-well p-3 rounded-2xl flex flex-col items-center space-y-1.5 hover:border-cyan-400/60 transition-all"
              >
                <span className="text-2xl">{lang.flag}</span>
                <span className="text-[11px] font-semibold text-slate-100 truncate w-full">
                  {lang.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Supported Languages Modal */}
      {showAllLanguages && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4">
            <button
              onClick={() => {
                setShowAllLanguages(false);
                setLangSearchQuery('');
              }}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-extrabold text-white">All Available World Languages</h3>
              <p className="text-xs text-blue-200/75 mt-0.5">
                Search across {LANGUAGES.length} supported languages
              </p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-300 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={langSearchQuery}
                onChange={(e) => setLangSearchQuery(e.target.value)}
                placeholder="Search world languages (e.g. Amharic, Oromo, French, sw)..."
                className="w-full studio-well rounded-xl pl-10 pr-8 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
              />
              {langSearchQuery && (
                <button
                  onClick={() => setLangSearchQuery('')}
                  className="absolute right-3 top-2.5 text-blue-200 hover:text-white"
                  aria-label="Clear language filter"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {(() => {
              const q = langSearchQuery.trim().toLowerCase();
              const filtered = LANGUAGES.filter(
                (lang) =>
                  !q ||
                  lang.name.toLowerCase().includes(q) ||
                  lang.code.toLowerCase().includes(q)
              );
              return filtered.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-xs font-bold text-white">No language matches &ldquo;{langSearchQuery}&rdquo;</p>
                  <button
                    onClick={() => setLangSearchQuery('')}
                    className="px-3.5 py-1.5 rounded-xl studio-cta text-white text-xs font-semibold"
                  >
                    Show All {LANGUAGES.length} Languages
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                  {filtered.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setShowAllLanguages(false);
                        setLangSearchQuery('');
                        notify(`Opened Text-to-Speech Studio (${lang.name}).`, 'info');
                        if (onOpenTtsWithLanguage) {
                          onOpenTtsWithLanguage(lang.name);
                        } else {
                          setCurrentTab('tts');
                        }
                      }}
                      className="studio-well p-3 rounded-2xl flex items-center justify-between space-x-2 text-left hover:border-cyan-400/60 transition-all"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span className="text-xl shrink-0">{lang.flag}</span>
                        <span className="text-xs font-semibold text-white truncate">{lang.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-cyan-300/75 uppercase shrink-0">
                        {lang.code}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
