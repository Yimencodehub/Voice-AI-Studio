import React from 'react';
import {
  Home,
  Rocket,
  AudioWaveform,
  Mic,
  SlidersHorizontal,
  Dna,
  Languages,
  Music2,
  History as HistoryIcon,
  Settings,
  Headset,
  Crown,
  ChevronRight,
  X,
  Bot,
  Radio,
  ArrowRightLeft,
  LayoutGrid,
  BookOpen,
  Headphones,
  Layers,
  Tags,
} from 'lucide-react';
import { TabType } from '../types';

interface SidebarProps {
  currentTab: TabType;
  setCurrentTab: (tab: TabType) => void;
  onOpenUpgrade: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

interface SidebarNavItem {
  id: TabType;
  label: string;
  section: 'Overview' | 'Voice AI Studio' | 'Workspace';
  icon: typeof Home;
  iconBoxClass: string;
  activeGradient: string;
  activeGlow: string;
}

const NAV_ITEMS: SidebarNavItem[] = [
  {
    id: 'home',
    label: 'Home',
    section: 'Overview',
    icon: Home,
    iconBoxClass: 'bg-sky-500/20 border-sky-400/35 text-sky-300 group-hover:bg-sky-500/30 group-hover:text-sky-200',
    activeGradient: 'from-sky-500 via-blue-600 to-indigo-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(14,165,233,0.45)]',
  },
  {
    id: 'ai-projects',
    label: 'AI Project',
    section: 'Overview',
    icon: Rocket,
    iconBoxClass: 'bg-blue-500/20 border-blue-400/35 text-cyan-300 group-hover:bg-blue-500/30 group-hover:text-cyan-200',
    activeGradient: 'from-blue-600 via-indigo-600 to-purple-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(79,70,229,0.5)]',
  },
  {
    id: 'ai-chat',
    label: 'AI Chat',
    section: 'Overview',
    icon: Bot,
    iconBoxClass: 'bg-cyan-500/20 border-cyan-400/35 text-cyan-300 group-hover:bg-cyan-500/30 group-hover:text-cyan-200',
    activeGradient: 'from-cyan-500 via-indigo-600 to-purple-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(56,189,248,0.48)]',
  },
  {
    id: 'podcast',
    label: 'Podcast Studio',
    section: 'Voice AI Studio',
    icon: Radio,
    iconBoxClass: 'bg-purple-500/20 border-purple-400/35 text-purple-300 group-hover:bg-purple-500/30 group-hover:text-purple-200',
    activeGradient: 'from-purple-600 via-indigo-600 to-pink-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(168,85,247,0.48)]',
  },
  {
    id: 'tts',
    label: 'Text-to-Speech',
    section: 'Voice AI Studio',
    icon: AudioWaveform,
    iconBoxClass: 'bg-cyan-500/20 border-cyan-400/35 text-cyan-300 group-hover:bg-cyan-500/30 group-hover:text-cyan-200',
    activeGradient: 'from-cyan-500 via-blue-600 to-indigo-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(6,182,212,0.45)]',
  },
  {
    id: 'stt',
    label: 'Speech-to-Text',
    section: 'Voice AI Studio',
    icon: Mic,
    iconBoxClass: 'bg-emerald-500/20 border-emerald-400/35 text-emerald-300 group-hover:bg-emerald-500/30 group-hover:text-emerald-200',
    activeGradient: 'from-emerald-500 via-teal-600 to-cyan-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(16,185,129,0.42)]',
  },
  {
    id: 'voice-design',
    label: 'Voice Design',
    section: 'Voice AI Studio',
    icon: SlidersHorizontal,
    iconBoxClass: 'bg-violet-500/20 border-violet-400/35 text-violet-300 group-hover:bg-violet-500/30 group-hover:text-violet-200',
    activeGradient: 'from-violet-600 via-purple-600 to-indigo-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(139,92,246,0.48)]',
  },
  {
    id: 'cloning',
    label: 'Voice Cloning',
    section: 'Voice AI Studio',
    icon: Dna,
    iconBoxClass: 'bg-fuchsia-500/20 border-fuchsia-400/35 text-fuchsia-300 group-hover:bg-fuchsia-500/30 group-hover:text-fuchsia-200',
    activeGradient: 'from-purple-600 via-fuchsia-600 to-pink-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(192,38,211,0.45)]',
  },
  {
    id: 'translation',
    label: 'Voice Translation',
    section: 'Voice AI Studio',
    icon: Languages,
    iconBoxClass: 'bg-green-500/20 border-green-400/35 text-green-300 group-hover:bg-green-500/30 group-hover:text-green-200',
    activeGradient: 'from-green-500 via-emerald-600 to-teal-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(34,197,94,0.42)]',
  },
  {
    id: 'voiceover',
    label: 'Voice Cover Studio',
    section: 'Voice AI Studio',
    icon: Music2,
    iconBoxClass: 'bg-orange-500/20 border-orange-400/35 text-orange-300 group-hover:bg-orange-500/30 group-hover:text-orange-200',
    activeGradient: 'from-amber-500 via-orange-600 to-rose-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(249,115,22,0.45)]',
  },
  {
    id: 'voice-comparison',
    label: 'Voice Comparison',
    section: 'Voice AI Studio',
    icon: ArrowRightLeft,
    iconBoxClass: 'bg-cyan-500/20 border-cyan-400/35 text-cyan-300 group-hover:bg-cyan-500/30 group-hover:text-cyan-200',
    activeGradient: 'from-cyan-500 via-blue-600 to-teal-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(6,182,212,0.45)]',
  },
  {
    id: 'soundboard',
    label: 'Soundboard FX',
    section: 'Voice AI Studio',
    icon: LayoutGrid,
    iconBoxClass: 'bg-pink-500/20 border-pink-400/35 text-pink-300 group-hover:bg-pink-500/30 group-hover:text-pink-200',
    activeGradient: 'from-pink-500 via-purple-600 to-rose-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(236,72,153,0.45)]',
  },
  {
    id: 'dictionary',
    label: 'Dictionary & Translator',
    section: 'Voice AI Studio',
    icon: BookOpen,
    iconBoxClass: 'bg-amber-500/20 border-amber-400/35 text-amber-300 group-hover:bg-amber-500/30 group-hover:text-amber-200',
    activeGradient: 'from-amber-500 via-orange-600 to-yellow-500',
    activeGlow: 'shadow-[0_8px_24px_rgba(245,158,11,0.45)]',
  },
  {
    id: 'voice-reader',
    label: 'Voice Reader',
    section: 'Voice AI Studio',
    icon: Headphones,
    iconBoxClass: 'bg-sky-500/20 border-sky-400/35 text-sky-300 group-hover:bg-sky-500/30 group-hover:text-sky-200',
    activeGradient: 'from-sky-500 via-cyan-600 to-blue-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(14,165,233,0.45)]',
  },
  {
    id: 'batch-processing',
    label: 'Batch Processing',
    section: 'Voice AI Studio',
    icon: Layers,
    iconBoxClass: 'bg-indigo-500/20 border-indigo-400/35 text-indigo-300 group-hover:bg-indigo-500/30 group-hover:text-indigo-200',
    activeGradient: 'from-indigo-500 via-blue-600 to-purple-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(99,102,241,0.48)]',
  },
  {
    id: 'audio-metadata',
    label: 'Audio Metadata',
    section: 'Voice AI Studio',
    icon: Tags,
    iconBoxClass: 'bg-cyan-500/20 border-cyan-400/35 text-cyan-300 group-hover:bg-cyan-500/30 group-hover:text-cyan-200',
    activeGradient: 'from-cyan-500 via-teal-500 to-indigo-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(6,182,212,0.48)]',
  },
  {
    id: 'history',
    label: 'History',
    section: 'Workspace',
    icon: HistoryIcon,
    iconBoxClass: 'bg-indigo-500/20 border-indigo-400/35 text-indigo-300 group-hover:bg-indigo-500/30 group-hover:text-indigo-200',
    activeGradient: 'from-indigo-500 via-blue-600 to-violet-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(99,102,241,0.45)]',
  },
  {
    id: 'settings',
    label: 'Settings',
    section: 'Workspace',
    icon: Settings,
    iconBoxClass: 'bg-teal-500/20 border-teal-400/35 text-teal-300 group-hover:bg-teal-500/30 group-hover:text-teal-200',
    activeGradient: 'from-teal-500 via-cyan-600 to-blue-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(20,184,166,0.42)]',
  },
  {
    id: 'help-support',
    label: 'Help & Support',
    section: 'Workspace',
    icon: Headset,
    iconBoxClass: 'bg-amber-500/20 border-amber-400/35 text-amber-300 group-hover:bg-amber-500/30 group-hover:text-amber-200',
    activeGradient: 'from-orange-500 via-amber-500 to-purple-600',
    activeGlow: 'shadow-[0_8px_24px_rgba(245,158,11,0.42)]',
  },
];

const SECTIONS: Array<SidebarNavItem['section']> = ['Overview', 'Voice AI Studio', 'Workspace'];

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenUpgrade,
  isOpen = false,
  onClose,
}) => {
  const handleSelect = (tab: TabType) => {
    setCurrentTab(tab);
    onClose?.();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[#03071d]/75 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 studio-sidebar border-r border-blue-400/20 flex flex-col shrink-0 select-none h-screen transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-blue-400/15 flex items-center justify-between gap-2 bg-gradient-to-r from-blue-600/10 via-transparent to-purple-600/10">
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center space-x-3 text-left group min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-2xl p-1 -m-1"
          >
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 p-[1.5px] shadow-[0_6px_22px_rgba(56,189,248,0.45)] shrink-0 group-hover:scale-105 transition-transform">
              <div className="w-full h-full rounded-[14px] bg-gradient-to-br from-[#0d276b] via-[#13328a] to-[#3b1578] flex items-center justify-center relative overflow-hidden">
                <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
                  <rect x="4" y="10" width="2.8" height="8" rx="1.4" fill="#67e8f9" />
                  <rect x="9" y="6" width="2.8" height="16" rx="1.4" fill="#ffffff" />
                  <rect x="14" y="4" width="2.8" height="20" rx="1.4" fill="#38bdf8" />
                  <rect x="19" y="8" width="2.8" height="12" rx="1.4" fill="#c084fc" />
                  <rect x="24" y="11" width="2.4" height="6" rx="1.2" fill="#fb923c" />
                </svg>
              </div>
            </div>
            <div className="min-w-0">
              <h1 className="text-white font-extrabold text-[17px] tracking-tight leading-tight truncate">
                Voice{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-300 to-purple-300">
                  AI
                </span>{' '}
                Studio
              </h1>
              <p className="text-[11px] text-cyan-200/75 font-medium tracking-wide truncate mt-0.5">
                Speak · Translate · Create
              </p>
            </div>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-100 hover:text-white flex items-center justify-center shrink-0"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Nav List */}
        <nav
          aria-label="Sidebar Navigation"
          className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4 custom-scrollbar"
        >
          {SECTIONS.map((sectionName, sectionIdx) => {
            const items = NAV_ITEMS.filter((i) => i.section === sectionName);
            return (
              <div
                key={sectionName}
                className={sectionIdx > 0 ? 'pt-3 border-t border-blue-400/15 space-y-1.5' : 'space-y-1.5'}
              >
                <div className="px-2.5 pb-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wide text-blue-200/60">
                    {sectionName}
                  </span>
                </div>

                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    currentTab === item.id ||
                    (item.id === 'ai-projects' && currentTab === 'projects');

                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-nav-id={item.id}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelect(item.id)}
                      className={`sidebar-nav-item w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-semibold border group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        isActive
                          ? `sidebar-nav-item--active bg-gradient-to-r ${item.activeGradient} text-white border-white/25 ${item.activeGlow}`
                          : 'bg-transparent border-transparent text-slate-100/90 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all duration-200 ${
                            isActive
                              ? 'bg-white/20 border-white/30 text-white shadow-inner scale-105'
                              : item.iconBoxClass
                          }`}
                        >
                          <Icon className="w-[17px] h-[17px] stroke-[2.2]" />
                        </div>
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </div>

                      {isActive ? (
                        <ChevronRight className="w-4 h-4 text-white/90 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-cyan-300/0 group-hover:text-cyan-300/75 transition-all shrink-0 -translate-x-1 group-hover:translate-x-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Upgrade to Pro Card */}
        <div className="p-4 m-3.5 rounded-2xl bg-gradient-to-br from-[#161c5c]/95 via-[#1c1350]/95 to-[#0e1948]/95 border border-purple-400/35 relative overflow-hidden shadow-[0_10px_28px_rgba(76,29,149,0.4)]">
          <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-fuchsia-500/25 rounded-full blur-xl pointer-events-none" />
          <div className="absolute -left-6 -top-6 w-20 h-20 bg-cyan-500/15 rounded-full blur-xl pointer-events-none" />

          <div className="flex items-center space-x-3 mb-3 relative z-10">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-md shadow-orange-500/40 shrink-0">
              <Crown className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-extrabold text-white tracking-wide">Upgrade to Pro</h4>
              <p className="text-[11px] text-blue-100/75 truncate">Ultra voices &amp; 48kHz exports</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose?.();
              onOpenUpgrade();
            }}
            className="relative z-10 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 text-white text-xs font-bold shadow-[0_6px_18px_rgba(59,130,246,0.45)] hover:brightness-110 transition-all transform active:scale-[0.98] flex items-center justify-center space-x-1.5 whitespace-nowrap"
          >
            <span>Go Pro</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </>
  );
};
