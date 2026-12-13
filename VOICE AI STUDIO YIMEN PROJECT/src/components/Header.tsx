import React, { useState, useRef, useEffect } from 'react';
import {
  Sun,
  Moon,
  Bell,
  Sparkles,
  Settings,
  Crown,
  Menu,
  Download,
  FileJson,
  FileSpreadsheet,
  ChevronDown,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { AppSettings, DemoToast, GenerationHistoryItem } from '../types';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';
import { exportHistoryAsCsv, exportHistoryAsJson } from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface HeaderProps {
  settings: AppSettings;
  history?: GenerationHistoryItem[];
  remainingCredits?: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenUpgrade: () => void;
  onOpenSettings: () => void;
  onOpenMobileMenu?: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const UI_SUBTITLES: Record<string, string> = {
  en: 'Turn your text into natural, human-like speech with neural precision',
  am: 'ጽሁፍዎን በተፈጥሮአዊ እና በሰው ድምፅ መሰል ንግግር ይቀይሩ',
  es: 'Convierte tu texto en voz natural con precisión neuronal multilingüe',
  fr: 'Transformez votre texte en une voix naturelle et expressive',
};

export const Header: React.FC<HeaderProps> = ({
  settings,
  history = [],
  remainingCredits = 9450,
  onUpdateSettings,
  onOpenUpgrade,
  onOpenSettings,
  onOpenMobileMenu,
  notify,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.NOTIFICATIONS_READ, false)
  );
  const actionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
        setShowProfileMenu(false);
        setShowExportMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const selectedLang =
    LANGUAGES.find((l) => l.code === settings.languageCode) ??
    LANGUAGES.find((l) => l.code === 'en') ??
    LANGUAGES[0];
  const isDark = settings.themeMode !== 'sun';
  const unreadCount = notificationsRead ? 0 : 2;

  const markAllRead = () => {
    setNotificationsRead(true);
    saveToStorage(STORAGE_KEYS.NOTIFICATIONS_READ, true);
    notify('All notifications marked as read.', 'info');
  };

  return (
    <header className="h-20 studio-header backdrop-blur-md px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
      {/* Page Context / Breadcrumb */}
      <div className="flex items-center space-x-3 min-w-0 pr-4">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden w-10 h-10 rounded-xl bg-[#0c1a4b]/90 border border-blue-400/35 flex items-center justify-center text-cyan-300 hover:text-white hover:border-cyan-400/60 shrink-0 transition-all"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex items-center space-x-2.5 flex-wrap">
            <h2 className="text-white text-base sm:text-lg md:text-xl font-bold tracking-tight truncate">
              Professional Multilingual Voice AI Studio
            </h2>
          <span
            title="Running locally in Demo Mode using browser Web Speech/Web Audio synthesis & LocalStorage. External AI cloud voices/cloning require an API key."
            className="inline-flex items-center space-x-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/45 shrink-0"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
            <span>Demo Mode</span>
          </span>
        </div>
        <p className="text-xs text-blue-200/75 font-medium truncate">
          {UI_SUBTITLES[selectedLang.code] ?? UI_SUBTITLES.en}
        </p>
        </div>
      </div>

      {/* Right Actions */}
      <div ref={actionsRef} className="flex items-center space-x-2.5 md:space-x-3 shrink-0">
        {/* Global History Export Button (JSON / CSV) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowExportMenu((v) => !v);
              setShowNotifications(false);
              setShowProfileMenu(false);
            }}
            className="h-10 px-3 rounded-xl bg-[#0c1a4b]/90 border border-cyan-400/35 hover:border-cyan-300/70 text-cyan-200 hover:text-white text-xs font-semibold flex items-center space-x-1.5 transition-all whitespace-nowrap shrink-0"
            title="Export entire generation history as JSON or CSV"
            aria-label="Export History"
          >
            <Download className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="hidden sm:inline">Export History</span>
            <ChevronDown className="w-3.5 h-3.5 text-cyan-300/80 shrink-0" />
          </button>

          {showExportMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-[#0a1642] border border-blue-400/35 rounded-2xl shadow-2xl p-2.5 z-50 space-y-1.5">
              <div className="px-2.5 py-1.5 border-b border-blue-400/20 flex items-center justify-between">
                <span className="text-xs font-bold text-white">Export Full History</span>
                <span className="text-[11px] font-mono tabular-nums text-cyan-300">
                  {history.length} items
                </span>
              </div>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={() => {
                  const fname = exportHistoryAsJson(history);
                  setShowExportMenu(false);
                  notify(`Exported ${history.length} history item(s) to ${fname}.`, 'success');
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs text-slate-100 hover:bg-blue-500/20 disabled:opacity-45 transition-colors text-left"
              >
                <span className="flex items-center space-x-2.5">
                  <FileJson className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>
                    <span className="font-semibold block">Download JSON</span>
                    <span className="text-[10px] text-blue-200/70 block">Structured archive &amp; metadata</span>
                  </span>
                </span>
                <span className="text-[10px] font-mono text-cyan-300">.json</span>
              </button>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={() => {
                  const fname = exportHistoryAsCsv(history);
                  setShowExportMenu(false);
                  notify(`Exported ${history.length} history item(s) to ${fname}.`, 'success');
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs text-slate-100 hover:bg-blue-500/20 disabled:opacity-45 transition-colors text-left"
              >
                <span className="flex items-center space-x-2.5">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>
                    <span className="font-semibold block">Download CSV</span>
                    <span className="text-[10px] text-blue-200/70 block">Spreadsheet &amp; Excel UTF-8</span>
                  </span>
                </span>
                <span className="text-[10px] font-mono text-emerald-300">.csv</span>
              </button>
            </div>
          )}
        </div>

        {/* Searchable World Language Selector */}
        <SearchableLanguageSelect
          selected={selectedLang}
          onSelect={(lang) => {
            onUpdateSettings({ languageCode: lang.code });
            setShowNotifications(false);
            setShowProfileMenu(false);
            setShowExportMenu(false);
            notify(`Workspace language switched to ${lang.name}.`, 'info');
          }}
          compact
          alignRight
          placeholder="Search world languages..."
        />

        {/* Theme Toggle */}
        <button
          onClick={() => {
            const nextTheme = settings.themeMode === 'moon' ? 'sun' : settings.themeMode === 'sun' ? 'purple' : 'moon';
            onUpdateSettings({ themeMode: nextTheme });
            notify(`Theme switched to ${nextTheme === 'sun' ? 'Bright' : nextTheme === 'purple' ? 'Cosmic Purple' : 'Deep Navy'}.`, 'info');
          }}
          className="w-10 h-10 rounded-xl bg-[#0c1a4b]/90 border border-blue-400/30 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-all"
          title="Cycle Studio Theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-300" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfileMenu(false);
            }}
            className="w-10 h-10 rounded-xl bg-[#0c1a4b]/90 border border-blue-400/30 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-all relative"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4 text-blue-200" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-[#0a1642] border border-blue-400/35 rounded-2xl shadow-2xl p-4 z-50">
              <div className="flex items-center justify-between pb-3 border-b border-blue-400/25 mb-3">
                <h4 className="text-sm font-bold text-white flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <span>Notifications</span>
                </h4>
                {unreadCount > 0 ? (
                  <button
                    onClick={markAllRead}
                    className="text-[10px] bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 px-2.5 py-0.5 rounded-full font-semibold border border-cyan-400/30 transition-colors"
                  >
                    Mark {unreadCount} Read
                  </button>
                ) : (
                  <span className="text-[10px] text-emerald-300 font-semibold">All Caught Up</span>
                )}
              </div>
              <div className="space-y-2.5 text-xs">
                <div className={`p-2.5 studio-well rounded-xl ${notificationsRead ? 'opacity-70' : ''}`}>
                  <p className="font-semibold text-white">Interactive Demo Mode Active</p>
                  <p className="text-blue-200/80 mt-0.5">
                    Projects, custom voices, and audio history persist locally in your browser.
                  </p>
                  <span className="text-[10px] text-cyan-300/75 mt-1 block">Just now</span>
                </div>
                <div className={`p-2.5 studio-well rounded-xl ${notificationsRead ? 'opacity-70' : ''}`}>
                  <p className="font-semibold text-white">Amharic &amp; Multilingual Voices Ready</p>
                  <p className="text-blue-200/80 mt-0.5">
                    Play &amp; download synthesized WAV audio across all studios.
                  </p>
                  <span className="text-[10px] text-cyan-300/75 mt-1 block">Today</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="relative pl-3 border-l border-blue-400/25">
          <button
            onClick={() => {
              setShowProfileMenu(!showProfileMenu);
              setShowNotifications(false);
            }}
            className="flex items-center space-x-3 text-left group"
          >
            <div className="relative">
              <img
                src="/assets/aistudio/image_af940a7f.png"
                alt={settings.profileName}
                className="w-10 h-10 rounded-xl object-cover ring-2 ring-cyan-400/60 shadow-md"
              />
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#08123a]" />
            </div>
            <div className="hidden md:block text-left">
              <div className="flex items-center space-x-1.5">
                <span className="text-sm font-bold text-white group-hover:text-cyan-200 transition-colors">
                  {settings.profileName.split(' ')[0]}
                </span>
                <span className="text-[10px] bg-gradient-to-r from-indigo-500/35 to-purple-500/35 text-purple-200 px-1.5 py-0.5 rounded font-semibold border border-purple-400/40">
                  {settings.planTier === 'PRO Demo' ? 'PRO' : 'DEMO'}
                </span>
              </div>
              <p className="text-xs text-cyan-200/80 tabular-nums">
                {settings.planTier === 'PRO Demo'
                  ? 'Unlimited (Demo)'
                  : `${remainingCredits.toLocaleString()} / 10k left`}
              </p>
            </div>
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-[#0a1642] border border-blue-400/35 rounded-2xl shadow-2xl p-2 z-50 space-y-1">
              <div className="px-3 py-2 border-b border-blue-400/20">
                <p className="text-xs font-bold text-white truncate">{settings.profileName}</p>
                <p className="text-[11px] text-blue-200/70 truncate">{settings.profileEmail}</p>
              </div>
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  onOpenSettings();
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs text-slate-200 hover:bg-blue-500/20 transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-cyan-300" />
                <span>Workspace Settings</span>
              </button>
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  onOpenUpgrade();
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs text-amber-200 hover:bg-purple-500/25 transition-colors"
              >
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                <span>{settings.planTier === 'PRO Demo' ? 'PRO Demo Active' : 'Unlock PRO Demo'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
