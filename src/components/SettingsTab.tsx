import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  Search,
  User,
  Lock,
  Globe,
  Moon,
  Sun,
  Volume2,
  Sliders,
  ShieldCheck,
  RefreshCw,
  HelpCircle,
  Mail,
  Check,
  ChevronRight,
  Cpu,
  Sparkles,
  X,
  FileAudio,
  Download,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { LANGUAGES, VOICES } from '../data/mockData';
import { AppSettings, AudioExportFormat, DemoToast, GenerationHistoryItem, Voice } from '../types';
import {
  downloadAudioInPreferredFormat,
  downloadJsonFile,
  playTestChime,
} from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface SettingsTabProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearHistory: () => void;
  historyCount: number;
  customVoicesCount: number;
  customVoices?: Voice[];
  onAddCustomVoice?: (voice: Voice) => void;
  history?: GenerationHistoryItem[];
  onOpenHelpSupport?: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  onUpdateSettings,
  onClearHistory,
  historyCount,
  customVoicesCount,
  customVoices = [],
  onAddCustomVoice,
  history = [],
  onOpenHelpSupport,
  notify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDialog, setActiveDialog] = useState<'profile' | 'password' | 'privacy' | 'about' | null>(
    null
  );
  const [profileNameDraft, setProfileNameDraft] = useState(settings.profileName);
  const [profileEmailDraft, setProfileEmailDraft] = useState(settings.profileEmail);

  const q = searchQuery.trim().toLowerCase();
  const matches = (keywords: string) => !q || keywords.toLowerCase().includes(q);

  const voiceCounts: Record<string, number> = {};
  history.forEach((item) => {
    const v = item.voiceName || 'Default Voice';
    voiceCounts[v] = (voiceCounts[v] || 0) + 1;
  });
  const voiceChartData = Object.keys(voiceCounts)
    .map((name) => ({ name, count: voiceCounts[name] }))
    .sort((a, b) => b.count - a.count);

  const finalVoiceChartData =
    voiceChartData.length > 0
      ? voiceChartData
      : [
          { name: 'Selam', count: 8 },
          { name: 'Marcus', count: 6 },
          { name: 'Elena', count: 5 },
          { name: 'Abebe', count: 4 },
          { name: 'Zuri', count: 3 },
        ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Search Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-cyan-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search settings..."
            className="w-full studio-well rounded-2xl pl-11 pr-9 py-3 text-slate-100 placeholder-blue-200/60 text-sm focus:outline-none focus:border-cyan-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-3.5 text-blue-200 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 mb-4 md:mb-0">
          <div className="flex items-center space-x-3">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <SettingsIcon className="w-8 h-8 text-cyan-300" />
              <span>Settings</span>
            </h2>
          </div>
          <p className="text-blue-100/90 text-sm">
            Customize your Voice AI Studio preferences (saved automatically to LocalStorage)
          </p>
        </div>

        <div className="relative z-10 text-right hidden sm:block">
          <span className="text-sm font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-purple-300 italic">
            Smarter Settings,
            <br />
            Better Experience!
          </span>
        </div>
      </div>

      {/* Grid of Settings Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Account Settings */}
        {matches('account profile password plan') && (
          <div className="lg:col-span-6 studio-card rounded-3xl p-6 space-y-6">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <User className="w-5 h-5 text-cyan-400" />
              <span>Account Settings</span>
            </h3>

            <div className="flex items-center space-x-4 p-4 studio-well rounded-2xl">
              <img
                src="/assets/aistudio/image_af940a7f.png"
                alt={settings.profileName}
                className="w-14 h-14 rounded-2xl object-cover ring-2 ring-cyan-400/60 shadow-md"
              />
              <div className="flex-1 truncate">
                <div className="flex items-center space-x-2">
                  <h4 className="text-sm font-bold text-white">{settings.profileName}</h4>
                  <span className="text-[10px] bg-blue-500/25 text-cyan-200 px-2 py-0.5 rounded font-semibold border border-cyan-400/40">
                    {settings.planTier}
                  </span>
                </div>
                <p className="text-xs text-blue-200/75 truncate mt-0.5">{settings.profileEmail}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs font-semibold">
              <button
                onClick={() => {
                  setProfileNameDraft(settings.profileName);
                  setProfileEmailDraft(settings.profileEmail);
                  setActiveDialog('profile');
                }}
                className="w-full flex items-center justify-between p-3.5 studio-well hover:border-cyan-400/50 rounded-2xl transition-all text-slate-100"
              >
                <span className="flex items-center space-x-2.5">
                  <User className="w-4 h-4 text-cyan-400" />
                  <span>Edit Profile</span>
                </span>
                <ChevronRight className="w-4 h-4 text-blue-300" />
              </button>
              <button
                onClick={() => setActiveDialog('password')}
                className="w-full flex items-center justify-between p-3.5 studio-well hover:border-cyan-400/50 rounded-2xl transition-all text-slate-100"
              >
                <span className="flex items-center space-x-2.5">
                  <Lock className="w-4 h-4 text-purple-400" />
                  <span>Change Password</span>
                </span>
                <ChevronRight className="w-4 h-4 text-blue-300" />
              </button>
              <button
                onClick={() =>
                  notify(
                    `Demo Workspace: ${historyCount} history items & ${customVoicesCount} custom voices stored locally.`,
                    'info'
                  )
                }
                className="w-full flex items-center justify-between p-3.5 studio-well hover:border-cyan-400/50 rounded-2xl transition-all text-slate-100"
              >
                <span className="flex items-center space-x-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Workspace Storage Summary</span>
                </span>
                <ChevronRight className="w-4 h-4 text-blue-300" />
              </button>
            </div>
          </div>
        )}

        {/* Application Preferences */}
        {matches('application preferences language theme voice') && (
          <div className="lg:col-span-6 studio-card rounded-3xl p-6 space-y-6">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Globe className="w-5 h-5 text-purple-400" />
              <span>Application Preferences</span>
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 studio-well rounded-2xl gap-4">
                <span className="text-xs font-semibold text-blue-100">Language / ቋንቋ</span>
                <SearchableLanguageSelect
                  selected={
                    LANGUAGES.find((l) => l.code === settings.languageCode) ??
                    LANGUAGES.find((l) => l.code === 'en') ??
                    LANGUAGES[0]
                  }
                  onSelect={(picked) => {
                    onUpdateSettings({ languageCode: picked.code });
                    notify(`UI language saved: ${picked.name}`, 'success');
                  }}
                  compact
                  alignRight
                  placeholder="Search world languages..."
                />
              </div>

              <div className="flex items-center justify-between p-3.5 studio-well rounded-2xl">
                <span className="text-xs font-semibold text-blue-100">Theme</span>
                <div className="flex items-center space-x-1 bg-[#10205a] p-1 rounded-xl border border-blue-400/35">
                  <button
                    onClick={() => {
                      onUpdateSettings({ themeMode: 'sun' });
                      notify('Bright studio contrast enabled.', 'info');
                    }}
                    className={`p-2 rounded-lg transition-all ${
                      settings.themeMode === 'sun'
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow'
                        : 'text-blue-200/75'
                    }`}
                    title="Bright Mode"
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      onUpdateSettings({ themeMode: 'moon' });
                      notify('Deep Navy theme enabled.', 'info');
                    }}
                    className={`p-2 rounded-lg transition-all ${
                      settings.themeMode === 'moon'
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow'
                        : 'text-blue-200/75'
                    }`}
                    title="Deep Navy"
                  >
                    <Moon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      onUpdateSettings({ themeMode: 'purple' });
                      notify('Cosmic Purple accent theme enabled.', 'info');
                    }}
                    className={`p-2 rounded-lg transition-all ${
                      settings.themeMode === 'purple'
                        ? 'bg-gradient-to-r from-purple-500 to-fuchsia-600 text-white shadow'
                        : 'text-blue-200/75'
                    }`}
                    title="Cosmic Purple"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between p-3.5 studio-well rounded-2xl">
                <span className="text-xs font-semibold text-blue-100">Default Voice</span>
                <select
                  value={settings.defaultVoice}
                  onChange={(e) => {
                    onUpdateSettings({ defaultVoice: e.target.value });
                    notify(`Default voice set to ${e.target.value}.`, 'success');
                  }}
                  className="bg-[#10205a] text-white text-xs font-semibold px-3 py-1.5 rounded-xl border border-blue-400/35 focus:outline-none focus:border-cyan-400 max-w-[190px]"
                >
                  {[...customVoices, ...VOICES].map((v) => (
                    <option key={v.id} value={v.name} className="bg-[#0a1642]">
                      {v.name} ({v.language.split(' ')[0]})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Audio Settings */}
        {matches('audio volume speed pitch test sound') && (
          <div className="lg:col-span-6 studio-card rounded-3xl p-6 space-y-6">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Volume2 className="w-5 h-5 text-cyan-400" />
              <span>Audio Settings</span>
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-blue-100 mb-2">
                  <span>Output Volume</span>
                  <span className="text-cyan-300 font-mono">{settings.outputVolume}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.outputVolume}
                  onChange={(e) => onUpdateSettings({ outputVolume: parseInt(e.target.value, 10) })}
                  className="w-full cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-blue-100 mb-2">
                  <span>Default Voice Speed</span>
                  <span className="text-blue-300 font-mono">{settings.voiceSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={settings.voiceSpeed}
                  onChange={(e) => onUpdateSettings({ voiceSpeed: parseFloat(e.target.value) })}
                  className="w-full cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-blue-100 mb-2">
                  <span>Default Pitch</span>
                  <span className="text-purple-300 font-mono">
                    {settings.pitch > 0 ? `+${settings.pitch}` : settings.pitch}
                  </span>
                </div>
                <input
                  type="range"
                  min="-5"
                  max="5"
                  value={settings.pitch}
                  onChange={(e) => onUpdateSettings({ pitch: parseInt(e.target.value, 10) })}
                  className="w-full cursor-pointer"
                />
              </div>

              <button
                onClick={() => {
                  playTestChime(settings.outputVolume, settings.pitch);
                  notify('Played Web Audio studio test chime!', 'success');
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-500/20 to-blue-600/30 hover:from-cyan-500/30 hover:to-blue-600/45 text-white text-xs font-semibold border border-cyan-400/40 transition-all flex items-center justify-center space-x-2"
              >
                <Volume2 className="w-4 h-4 text-cyan-300" />
                <span>Test Sound</span>
              </button>
            </div>
          </div>
        )}

        {/* Global Audio Export Format Module */}
        {matches('audio export format mp3 wav flac ogg codec lossless download global') && (
          <div className="lg:col-span-6 studio-card rounded-3xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center space-x-2">
                  <FileAudio className="w-5 h-5 text-cyan-400" />
                  <span>Global Audio Export Format</span>
                </h3>
                <p className="text-xs text-blue-200/75 mt-1">
                  Applied globally to all generated speech, translations, clones, voiceovers, and history downloads.
                </p>
              </div>
              <span className="text-xs font-mono font-bold uppercase text-cyan-300 shrink-0">
                {(settings.preferredExportFormat || 'wav').toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'mp3',
                    label: 'MP3',
                    spec: 'MPEG Layer III · 192 kbps',
                    detail: 'Compact & universally compatible with embedded ID3v2.3 tags',
                  },
                  {
                    id: 'wav',
                    label: 'WAV',
                    spec: 'Linear PCM · 16-bit Lossless',
                    detail: 'Uncompressed studio master with RIFF INFO & ID3 metadata',
                  },
                  {
                    id: 'flac',
                    label: 'FLAC',
                    spec: 'Free Lossless Audio Codec',
                    detail: 'Archival bit-perfect lossless audio stream with CRC integrity',
                  },
                  {
                    id: 'ogg',
                    label: 'OGG',
                    spec: 'Ogg Opus · 128 kbps',
                    detail: 'High-efficiency open container ideal for web & game engines',
                  },
                ] as Array<{ id: AudioExportFormat; label: string; spec: string; detail: string }>
              ).map((fmt) => {
                const isSelected = (settings.preferredExportFormat || 'wav') === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ preferredExportFormat: fmt.id });
                      notify(
                        `Global export format set to ${fmt.label} across all studios.`,
                        'success'
                      );
                    }}
                    className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between space-y-2 ${
                      isSelected
                        ? 'bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-purple-600/20 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                        : 'studio-well hover:border-cyan-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-white tracking-wide">
                        {fmt.label}
                      </span>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-cyan-500 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-mono text-cyan-300">{fmt.spec}</p>
                      <p className="text-[11px] text-blue-200/75 mt-1 leading-snug">{fmt.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-blue-200/75">
                Active default:{' '}
                <strong className="text-white uppercase">
                  {settings.preferredExportFormat || 'wav'}
                </strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  const fmt = settings.preferredExportFormat || 'wav';
                  try {
                    const res = await downloadAudioInPreferredFormat({
                      source: {
                        durationSec: 2.5,
                        speed: settings.voiceSpeed,
                        pitch: settings.pitch,
                        volume: settings.outputVolume / 100,
                        seedText: `Voice AI Studio sample export in ${fmt}`,
                      },
                      baseFilename: `voice-ai-sample-${fmt}`,
                      format: fmt,
                    });
                    notify(
                      res.usedFallback
                        ? `Native ${fmt.toUpperCase()} encoder unavailable here; exported as ${res.filename}.`
                        : `Exported sample audio as ${res.filename}!`,
                      res.usedFallback ? 'info' : 'success'
                    );
                  } catch {
                    notify('Could not export test sample.', 'error');
                  }
                }}
                className="px-3.5 py-2 rounded-xl studio-well hover:border-cyan-400/60 text-cyan-200 text-xs font-semibold flex items-center space-x-1.5 transition-all whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Test Export ({(settings.preferredExportFormat || 'wav').toUpperCase()})</span>
              </button>
            </div>
          </div>
        )}

        {/* Advanced Settings */}
        {matches('advanced quality auto save offline notifications gpu') && (
          <div className="lg:col-span-6 studio-card rounded-3xl p-6 space-y-6">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Sliders className="w-5 h-5 text-amber-400" />
              <span>Advanced Settings</span>
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-xs font-semibold text-blue-100">Enable High Quality Audio</span>
                <button
                  onClick={() => onUpdateSettings({ highQuality: !settings.highQuality })}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-all ${
                    settings.highQuality
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-600 shadow-md shadow-cyan-500/30'
                      : 'bg-blue-950 border border-blue-400/30'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      settings.highQuality ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-xs font-semibold text-blue-100">Auto Save Results to History</span>
                <button
                  onClick={() => onUpdateSettings({ autoSave: !settings.autoSave })}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-all ${
                    settings.autoSave
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-600 shadow-md shadow-cyan-500/30'
                      : 'bg-blue-950 border border-blue-400/30'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      settings.autoSave ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-xs font-semibold text-blue-100">Enable Offline Demo Mode</span>
                <button
                  onClick={() => onUpdateSettings({ offlineMode: !settings.offlineMode })}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-all ${
                    settings.offlineMode
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-600 shadow-md shadow-cyan-500/30'
                      : 'bg-blue-950 border border-blue-400/30'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      settings.offlineMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-xs font-semibold text-blue-100">Show Notifications</span>
                <button
                  onClick={() => onUpdateSettings({ notifications: !settings.notifications })}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-all ${
                    settings.notifications
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-600 shadow-md shadow-cyan-500/30'
                      : 'bg-blue-950 border border-blue-400/30'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      settings.notifications ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="bg-gradient-to-br from-emerald-900/75 via-teal-900/65 to-blue-950/85 border border-emerald-400/45 rounded-2xl p-4 flex items-center justify-between shadow-lg shadow-emerald-950/40">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                    <Cpu className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Local Web Audio Engine</h4>
                    <p className="text-[10px] text-emerald-200/80">Hardware-accelerated browser audio</p>
                  </div>
                </div>
                <span className="text-[10px] bg-emerald-500/25 text-emerald-200 px-2.5 py-1 rounded-full font-semibold border border-emerald-400/45 flex items-center space-x-1">
                  <Check className="w-3 h-3 text-emerald-300" />
                  <span>Active</span>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Data & Privacy */}
        {matches('data privacy clear history export policy') && (
          <div className="lg:col-span-4 studio-card rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Data &amp; Privacy</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Clear History ({historyCount})</span>
                <button
                  onClick={onClearHistory}
                  className="px-3 py-1.5 rounded-xl bg-[#13286b] hover:bg-rose-600/40 border border-blue-400/35 text-white font-semibold"
                >
                  Clear
                </button>
              </div>
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Export Workspace JSON</span>
                <button
                  onClick={() => {
                    downloadJsonFile('voice-ai-studio-backup.json', {
                      exportedAt: new Date().toISOString(),
                      settings,
                      historyCount,
                      customVoicesCount,
                      customVoices,
                      history,
                    });
                    notify('Exported full workspace backup JSON!', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#13286b] hover:bg-[#19358c] border border-blue-400/35 text-white font-semibold"
                >
                  Export
                </button>
              </div>
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Export Custom Voices ({customVoices.length})</span>
                <button
                  onClick={() => {
                    downloadJsonFile('voice-ai-custom-voices.json', customVoices);
                    notify('Exported custom voices JSON for cross-device sync!', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#13286b] hover:bg-[#19358c] border border-blue-400/35 text-white font-semibold"
                >
                  Export
                </button>
              </div>
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Import Custom Voices</span>
                <label className="px-3 py-1.5 rounded-xl bg-[#13286b] hover:bg-[#19358c] border border-blue-400/35 text-white font-semibold cursor-pointer">
                  <span>Import</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        try {
                          const parsed = JSON.parse(ev.target?.result as string);
                          if (Array.isArray(parsed)) {
                            parsed.forEach((v) => {
                              if (v && v.id && v.name) {
                                onAddCustomVoice?.(v);
                              }
                            });
                            notify(`Successfully imported ${parsed.length} custom voice(s)!`, 'success');
                          } else {
                            notify('Invalid custom voices JSON format.', 'error');
                          }
                        } catch {
                          notify('Could not parse imported JSON file.', 'error');
                        }
                        e.target.value = '';
                      };
                      reader.readAsText(file);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Privacy Policy</span>
                <button
                  onClick={() => setActiveDialog('privacy')}
                  className="px-3 py-1.5 rounded-xl bg-[#13286b] hover:bg-[#19358c] border border-blue-400/35 text-white font-semibold"
                >
                  View
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Update & About */}
        {matches('update version about') && (
          <div className="lg:col-span-4 studio-card rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <RefreshCw className="w-5 h-5 text-cyan-400" />
              <span>Update &amp; About</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Current Version</span>
                <span className="text-emerald-300 font-bold bg-emerald-500/20 border border-emerald-400/35 px-2.5 py-0.5 rounded-lg">
                  v1.2.0 Demo
                </span>
              </div>
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">Check for Updates</span>
                <button
                  onClick={() => notify('You are running the latest Demo release (v1.2.0).', 'info')}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-semibold shadow-md shadow-blue-500/30"
                >
                  Check Now
                </button>
              </div>
              <div className="flex items-center justify-between p-3 studio-well rounded-2xl">
                <span className="text-blue-100 font-medium">About Voice AI Studio</span>
                <button
                  onClick={() => setActiveDialog('about')}
                  className="px-3 py-1.5 rounded-xl bg-[#13286b] hover:bg-[#19358c] border border-blue-400/35 text-white font-semibold"
                >
                  View
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Help & Support */}
        {matches('help support guide faq') && (
          <div className="lg:col-span-4 studio-card rounded-3xl p-6 space-y-4 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center space-x-2 mb-3">
                <HelpCircle className="w-5 h-5 text-purple-400" />
                <span>Help &amp; Support</span>
              </h3>
              <p className="text-xs text-blue-200/80 mb-4">Get help and support for any issue.</p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => onOpenHelpSupport?.()}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-600 hover:brightness-110 text-white font-bold text-xs shadow-lg shadow-purple-600/35 flex items-center justify-center space-x-2 transition-all"
              >
                <Mail className="w-4 h-4" />
                <span>Contact Support</span>
              </button>
              <div className="flex items-center justify-center space-x-4 text-xs text-blue-200/80 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenHelpSupport?.()}
                  className="cursor-pointer hover:text-cyan-300 transition-colors"
                >
                  📖 User Guide
                </button>
                <span>|</span>
                <button
                  type="button"
                  onClick={() => onOpenHelpSupport?.()}
                  className="cursor-pointer hover:text-cyan-300 transition-colors"
                >
                  ❓ FAQ
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Voice Usage Analytics Chart using Recharts */}
      {matches('voice usage analytics chart frequency recharts') && (
        <div className="studio-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Volume2 className="w-5 h-5 text-cyan-400" />
              <span>Voice Usage Frequency Analytics</span>
            </h3>
            <span className="text-xs text-cyan-300 font-semibold">
              Powered by Recharts ({history.length} history items)
            </span>
          </div>
          <p className="text-xs text-blue-200/75">
            Breakdown of which voices are used most frequently in your generation history.
          </p>
          <div className="w-full h-72 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={finalVoiceChartData} margin={{ top: 10, right: 20, left: -20, bottom: 25 }}>
                <XAxis
                  dataKey="name"
                  stroke="#93c5fd"
                  tick={{ fill: '#93c5fd', fontSize: 11 }}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis stroke="#93c5fd" tick={{ fill: '#93c5fd', fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#071033',
                    borderColor: '#38bdf8',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="url(#colorVoiceBar)" radius={[8, 8, 0, 0]} />
                <defs>
                  <linearGradient id="colorVoiceBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.95} />
                    <stop offset="95%" stopColor="#9333ea" stopOpacity={0.85} />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Inline Settings Dialogs */}
      {activeDialog && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              onClick={() => setActiveDialog(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            {activeDialog === 'profile' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateSettings({
                    profileName: profileNameDraft.trim() || settings.profileName,
                    profileEmail: profileEmailDraft.trim() || settings.profileEmail,
                  });
                  setActiveDialog(null);
                  notify('Profile saved to LocalStorage!', 'success');
                }}
                className="space-y-4"
              >
                <h3 className="text-lg font-extrabold text-white">Edit Profile</h3>
                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Display Name</label>
                  <input
                    type="text"
                    required
                    value={profileNameDraft}
                    onChange={(e) => setProfileNameDraft(e.target.value)}
                    className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    value={profileEmailDraft}
                    onChange={(e) => setProfileEmailDraft(e.target.value)}
                    className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white"
                  />
                </div>
                <button type="submit" className="w-full py-3 rounded-xl studio-cta text-white text-xs font-bold">
                  Save Profile
                </button>
              </form>
            )}

            {activeDialog === 'password' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setActiveDialog(null);
                  notify('Password preference updated (Demo Mode).', 'success');
                }}
                className="space-y-4"
              >
                <h3 className="text-lg font-extrabold text-white">Change Password (Demo)</h3>
                <p className="text-xs text-blue-200/80">
                  Demo Mode uses local browser storage without server authentication.
                </p>
                <input
                  type="password"
                  required
                  placeholder="New demo password"
                  className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
                <button type="submit" className="w-full py-3 rounded-xl studio-cta text-white text-xs font-bold">
                  Update Password
                </button>
              </form>
            )}

            {activeDialog === 'privacy' && (
              <div className="space-y-3">
                <h3 className="text-lg font-extrabold text-white">Privacy &amp; Local Data</h3>
                <p className="text-xs text-blue-100/90 leading-relaxed">
                  In Demo Mode, your scripts, projects, custom voices, history, and preferences are stored exclusively in your browser&apos;s LocalStorage. No audio samples or personal data are transmitted to external servers.
                </p>
              </div>
            )}

            {activeDialog === 'about' && (
              <div className="space-y-3">
                <h3 className="text-lg font-extrabold text-white">Voice AI Studio v1.2.0</h3>
                <p className="text-xs text-blue-100/90 leading-relaxed">
                  Interactive Multilingual Voice AI Studio Demo supporting Text-to-Speech, Speech-to-Text, Voice Design, Voice Cloning workflows, Voice Translation, and Voice Cover Studio.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
