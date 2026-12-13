/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { HomeDashboard } from './components/HomeDashboard';
import { AIProjectsTab } from './components/AIProjectsTab';
import { AIChatTab } from './components/AIChatTab';
import { TextToSpeechStudio } from './components/TextToSpeechStudio';
import { SpeechToTextTab } from './components/SpeechToTextTab';
import { VoiceTranslationTab } from './components/VoiceTranslationTab';
import { VoiceDesignTab } from './components/VoiceDesignTab';
import { VoiceCloningTab } from './components/VoiceCloningTab';
import { VoiceoverStudioTab } from './components/VoiceoverStudioTab';
import { PodcastDialogueStudio } from './components/PodcastDialogueStudio';
import { VoiceComparisonTab } from './components/VoiceComparisonTab';
import { SoundboardTab } from './components/SoundboardTab';
import { SmartVoiceDictionaryTab } from './components/SmartVoiceDictionaryTab';
import { VoiceReaderTab, type VoiceReaderPrefill } from './components/VoiceReaderTab';
import { BatchProcessingTab } from './components/BatchProcessingTab';
import { AudioMetadataTab } from './components/AudioMetadataTab';
import { ProjectsTab } from './components/ProjectsTab';
import { HistoryTab } from './components/HistoryTab';
import { SettingsTab } from './components/SettingsTab';
import { HelpSupportTab } from './components/HelpSupportTab';
import { UpgradeModal } from './components/UpgradeModal';
import {
  TabType,
  GenerationHistoryItem,
  Voice,
  AppSettings,
  DemoToast,
} from './types';
import { INITIAL_HISTORY, DEFAULT_SETTINGS, LANGUAGES } from './data/mockData';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from './utils/storage';

export interface TtsPrefill {
  text: string;
  voiceName?: string;
  language?: string;
  speed?: number;
  pitch?: number;
}

export interface TranslationPrefill {
  text: string;
  sourceCode?: string;
}

const VALID_TABS: ReadonlySet<TabType> = new Set<TabType>([
  'home',
  'ai-projects',
  'ai-chat',
  'podcast',
  'tts',
  'stt',
  'translation',
  'voice-design',
  'cloning',
  'voiceover',
  'voice-comparison',
  'soundboard',
  'dictionary',
  'voice-reader',
  'batch-processing',
  'audio-metadata',
  'projects',
  'history',
  'settings',
  'help-support',
]);

function parseTabFromHash(): TabType | null {
  if (typeof window === 'undefined') return null;
  const cleaned = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim() as TabType;
  return VALID_TABS.has(cleaned) ? cleaned : null;
}

export default function App() {
  const [currentTab, setCurrentTabState] = useState<TabType>(() => parseTabFromHash() ?? 'ai-projects');
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  const setCurrentTab = useCallback((tab: TabType) => {
    const safeTab = VALID_TABS.has(tab) ? tab : 'ai-projects';
    setCurrentTabState(safeTab);
    if (typeof window !== 'undefined') {
      const targetHash = `#/${safeTab}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const next = parseTabFromHash();
      if (next) {
        setCurrentTabState(next);
        mainScrollRef.current?.scrollTo({ top: 0 });
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const [history, setHistory] = useState<GenerationHistoryItem[]>(() =>
    loadFromStorage<GenerationHistoryItem[]>(STORAGE_KEYS.HISTORY, INITIAL_HISTORY)
  );
  const [customVoices, setCustomVoices] = useState<Voice[]>(() =>
    loadFromStorage<Voice[]>(STORAGE_KEYS.CUSTOM_VOICES, [])
  );
  const [settings, setSettings] = useState<AppSettings>(() => {
    const stored = loadFromStorage<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {});
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      profileEmail:
        !stored.profileEmail || stored.profileEmail === 'yimen@example.com'
          ? DEFAULT_SETTINGS.profileEmail
          : stored.profileEmail,
    };
  });

  const [upgradeModalOpen, setUpgradeModalOpen] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<DemoToast[]>([]);
  const [ttsPrefill, setTtsPrefill] = useState<TtsPrefill | null>(null);
  const [translationPrefill, setTranslationPrefill] = useState<TranslationPrefill | null>(null);
  const [voiceReaderPrefill, setVoiceReaderPrefill] = useState<VoiceReaderPrefill | null>(null);

  // Sync to localStorage
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.HISTORY, history);
  }, [history]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.CUSTOM_VOICES, customVoices);
  }, [customVoices]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SETTINGS, settings);
  }, [settings]);

  const notify = useCallback(
    (message: string, type: DemoToast['type'] = 'success') => {
      if (!settings.notifications && type !== 'error') return;
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [settings.notifications]
  );

  const handleAddHistory = useCallback(
    (item: GenerationHistoryItem) => {
      if (!settings.autoSave) return;
      setHistory((prev) => [item, ...prev]);
    },
    [settings.autoSave]
  );

  const extraCharsUsed = Math.max(0, history.length - INITIAL_HISTORY.length) * 45;
  const remainingCredits = Math.max(0, 9450 - extraCharsUsed);

  const handleToggleFavorite = useCallback((id: string) => {
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item))
    );
  }, []);

  const handleDeleteHistoryItem = useCallback(
    (id: string) => {
      setHistory((prev) => prev.filter((item) => item.id !== id));
      notify('Removed item from history.', 'info');
    },
    [notify]
  );

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    notify('Generation history cleared.', 'info');
  }, [notify]);

  const handleUpdateHistoryItem = useCallback((id: string, patch: Partial<GenerationHistoryItem>) => {
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }, []);

  const handleUpdateMultipleHistoryItems = useCallback(
    (updater: (items: GenerationHistoryItem[]) => GenerationHistoryItem[]) => {
      setHistory((prev) => updater(prev));
    },
    []
  );

  const handleAddCustomVoice = useCallback(
    (voice: Voice) => {
      setCustomVoices((prev) => [voice, ...prev.filter((v) => v.id !== voice.id)]);
    },
    []
  );

  const handleDeleteCustomVoice = useCallback(
    (voiceId: string) => {
      setCustomVoices((prev) => prev.filter((v) => v.id !== voiceId));
      notify('Removed custom voice from library.', 'info');
    },
    [notify]
  );

  const handlePlayHistoryItem = useCallback((item: GenerationHistoryItem) => {
    setTtsPrefill({
      text: item.text,
      voiceName: item.voiceName,
      language: item.language,
      speed: item.speed,
      pitch: item.pitch,
    });
    setCurrentTab('tts');
  }, []);

  const handleSendToTranslation = useCallback(
    (text: string, sourceCode?: string) => {
      setTranslationPrefill({ text, sourceCode });
      setCurrentTab('translation');
      notify('Transcript loaded into Voice Translation.', 'info');
    },
    [notify]
  );

  const handleOpenTtsWithLanguage = useCallback(
    (langName: string) => {
      setTtsPrefill({
        text: '',
        language: langName,
      });
      setCurrentTab('tts');
    },
    [setCurrentTab]
  );

  const handleSendToVoiceReader = useCallback(
    (text: string, languageCode?: string, sourceText?: string) => {
      setVoiceReaderPrefill({ text, languageCode, sourceText });
      setCurrentTab('voice-reader');
      notify('Loaded converted text into Voice Reader.', 'info');
    },
    [notify, setCurrentTab]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const themeClass =
    settings.themeMode === 'sun'
      ? 'brightness-110 saturate-110'
      : settings.themeMode === 'purple'
      ? 'hue-rotate-[12deg] saturate-125'
      : '';

  const currentUiLang =
    LANGUAGES.find((l) => l.code === settings.languageCode) ??
    LANGUAGES.find((l) => l.code === 'en') ??
    LANGUAGES[0];

  return (
    <div
      className={`min-h-screen studio-canvas text-slate-100 flex font-sans selection:bg-blue-500 selection:text-white ${themeClass}`}
    >
      {/* Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenUpgrade={() => setUpgradeModalOpen(true)}
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />

      {/* Main Content Area */}
      <div
        ref={mainScrollRef}
        className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto custom-scrollbar"
      >
        <Header
          settings={settings}
          remainingCredits={remainingCredits}
          onUpdateSettings={updateSettings}
          onOpenUpgrade={() => setUpgradeModalOpen(true)}
          onOpenSettings={() => setCurrentTab('settings')}
          onOpenMobileMenu={() => setMobileNavOpen(true)}
          notify={notify}
        />

        <main className="flex-1">
          {currentTab === 'home' && (
            <HomeDashboard
              setCurrentTab={setCurrentTab}
              history={history}
              onPlayHistoryItem={handlePlayHistoryItem}
              onOpenTtsWithLanguage={handleOpenTtsWithLanguage}
              notify={notify}
            />
          )}
          {currentTab === 'ai-projects' && (
            <AIProjectsTab setCurrentTab={setCurrentTab} notify={notify} />
          )}
          {currentTab === 'ai-chat' && (
            <AIChatTab
              defaultLanguageName={currentUiLang.name}
              onSendToTts={(text, language) => {
                setTtsPrefill({
                  text,
                  language: language || currentUiLang.name,
                });
                setCurrentTab('tts');
                notify('Reply loaded into Text-to-Speech Studio!', 'info');
              }}
              onSendToTranslation={(text) => handleSendToTranslation(text)}
              notify={notify}
            />
          )}
          {currentTab === 'tts' && (
            <TextToSpeechStudio
              onAddHistory={handleAddHistory}
              customVoices={customVoices}
              settings={settings}
              prefill={ttsPrefill}
              onClearPrefill={() => setTtsPrefill(null)}
              notify={notify}
            />
          )}
          {currentTab === 'stt' && (
            <SpeechToTextTab
              onAddHistory={handleAddHistory}
              onSendToTranslation={handleSendToTranslation}
              defaultLangCode={currentUiLang.code}
              notify={notify}
            />
          )}
          {currentTab === 'translation' && (
            <VoiceTranslationTab
              onAddHistory={handleAddHistory}
              prefill={translationPrefill}
              onClearPrefill={() => setTranslationPrefill(null)}
              onSendToVoiceReader={handleSendToVoiceReader}
              notify={notify}
            />
          )}
          {currentTab === 'voice-design' && (
            <VoiceDesignTab
              onAddCustomVoice={handleAddCustomVoice}
              onDeleteCustomVoice={handleDeleteCustomVoice}
              customVoices={customVoices}
              onAddHistory={handleAddHistory}
              onUseInTts={(voice) => {
                setTtsPrefill({
                  text: `Hello! Testing my custom voice ${voice.name} inside Text-to-Speech Studio.`,
                  voiceName: voice.name,
                  language: voice.language,
                });
                setCurrentTab('tts');
              }}
              onSwitchToCloning={() => setCurrentTab('cloning')}
              notify={notify}
            />
          )}
          {currentTab === 'cloning' && (
            <VoiceCloningTab
              onAddCustomVoice={handleAddCustomVoice}
              onDeleteCustomVoice={handleDeleteCustomVoice}
              customVoices={customVoices}
              onAddHistory={handleAddHistory}
              onUseInTts={(voice) => {
                setTtsPrefill({
                  text: `Hello! This is my cloned voice ${voice.name}.`,
                  voiceName: voice.name,
                  language: voice.language,
                });
                setCurrentTab('tts');
              }}
              notify={notify}
            />
          )}
          {currentTab === 'podcast' && (
            <PodcastDialogueStudio
              customVoices={customVoices}
              onAddHistory={handleAddHistory}
              notify={notify}
            />
          )}
          {currentTab === 'voiceover' && (
            <VoiceoverStudioTab
              customVoices={customVoices}
              onAddHistory={handleAddHistory}
              notify={notify}
            />
          )}
          {currentTab === 'voice-comparison' && (
            <VoiceComparisonTab
              customVoices={customVoices}
              onAddHistory={handleAddHistory}
              notify={notify}
            />
          )}
          {currentTab === 'soundboard' && (
            <SoundboardTab
              onAddHistory={handleAddHistory}
              notify={notify}
            />
          )}
          {currentTab === 'dictionary' && (
            <SmartVoiceDictionaryTab
              onAddHistory={handleAddHistory}
              onSendToVoiceReader={handleSendToVoiceReader}
              notify={notify}
            />
          )}
          {currentTab === 'voice-reader' && (
            <VoiceReaderTab
              onAddHistory={handleAddHistory}
              prefill={voiceReaderPrefill}
              onClearPrefill={() => setVoiceReaderPrefill(null)}
              onOpenDictionary={() => setCurrentTab('dictionary')}
              notify={notify}
            />
          )}
          {currentTab === 'batch-processing' && (
            <BatchProcessingTab
              onAddHistory={handleAddHistory}
              notify={notify}
            />
          )}
          {currentTab === 'audio-metadata' && (
            <AudioMetadataTab
              history={history}
              onUpdateHistoryItem={handleUpdateHistoryItem}
              onUpdateMultipleHistoryItems={handleUpdateMultipleHistoryItems}
              notify={notify}
            />
          )}
          {currentTab === 'projects' && (
            <ProjectsTab
              setCurrentTab={setCurrentTab}
              history={history}
              onOpenScriptInTts={(text, voiceName, language) => {
                setTtsPrefill({ text, voiceName, language });
                setCurrentTab('tts');
              }}
              notify={notify}
            />
          )}
          {currentTab === 'history' && (
            <HistoryTab
              history={history}
              onAddHistory={handleAddHistory}
              onUpdateHistoryItem={handleUpdateHistoryItem}
              onPlayHistoryItem={handlePlayHistoryItem}
              onToggleFavorite={handleToggleFavorite}
              onDeleteItem={handleDeleteHistoryItem}
              onClearHistory={handleClearHistory}
              notify={notify}
            />
          )}
          {currentTab === 'settings' && (
            <SettingsTab
              settings={settings}
              onUpdateSettings={updateSettings}
              onClearHistory={handleClearHistory}
              historyCount={history.length}
              customVoicesCount={customVoices.length}
              customVoices={customVoices}
              onAddCustomVoice={(v) => setCustomVoices((prev) => [v, ...prev])}
              history={history}
              onOpenHelpSupport={() => setCurrentTab('help-support')}
              notify={notify}
            />
          )}
          {currentTab === 'help-support' && (
            <HelpSupportTab
              setCurrentTab={setCurrentTab}
              onOpenUpgrade={() => setUpgradeModalOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Upgrade Pro Modal */}
      <UpgradeModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        currentTier={settings.planTier}
        onActivatePro={() => {
          updateSettings({ planTier: 'PRO Demo' });
          notify('PRO Demo features unlocked locally in this browser!', 'success');
          setUpgradeModalOpen(false);
        }}
      />

      {/* Global Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col space-y-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md text-xs font-semibold transition-all ${
                toast.type === 'error'
                  ? 'bg-rose-950/95 border-rose-400/50 text-rose-100'
                  : toast.type === 'info'
                  ? 'bg-[#0b1f5e]/95 border-cyan-400/50 text-cyan-100'
                  : 'bg-emerald-950/95 border-emerald-400/50 text-emerald-100'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                {toast.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                ) : toast.type === 'info' ? (
                  <Info className="w-4 h-4 text-cyan-300 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-white/60 hover:text-white shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
