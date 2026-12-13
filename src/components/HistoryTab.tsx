import React, { useState, useEffect } from 'react';
import {
  History as HistoryIcon,
  Search,
  Play,
  Pause,
  Download,
  Share2,
  Bookmark,
  Music,
  Mic,
  FileAudio,
  Globe,
  Sparkles,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Wand2,
  Video,
  Scissors,
  Gauge,
  CheckSquare,
  Square,
  Loader2,
  ScissorsLineDashed,
  Archive,
  AudioLines,
} from 'lucide-react';
import {
  GenerationHistoryItem,
  HistoryCategory,
  DemoToast,
  AudioExportFormat,
} from '../types';
import {
  attachAudioAnalyser,
  autoTrimSilenceFromSource,
  computeNormalizationGain,
  decodeAudioSource,
  downloadWavFile,
  exportHistoryBatchAsZip,
  normalizeAudioSourceToWav,
  playDemoSpeech,
  setLiveNormalizationGain,
  stopDemoAudio,
  triggerBlobDownload,
} from '../utils/audioDemo';
import { ExportVideoModal, type ExportVideoSource } from './ExportVideoModal';
import { WaveformExportModal } from './WaveformExportModal';
import { VisualAudioEditor, type VisualTrimResult } from './VisualAudioEditor';
import {
  AudioVisualizer,
  type VisualizerPattern,
  type VisualizerTheme,
} from './AudioVisualizer';
import { AutoTrimSilencePanel } from './AutoTrimSilencePanel';

interface HistoryTabProps {
  history: GenerationHistoryItem[];
  onAddHistory?: (item: GenerationHistoryItem) => void;
  onUpdateHistoryItem?: (id: string, patch: Partial<GenerationHistoryItem>) => void;
  onPlayHistoryItem: (item: GenerationHistoryItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearHistory: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const CATEGORY_STYLE_MAP: Record<
  HistoryCategory,
  { icon: typeof Mic; gradient: string; waveColor: string; playColor: string }
> = {
  TTS: {
    icon: Mic,
    gradient: 'from-cyan-500 to-blue-600',
    waveColor: 'from-cyan-400 via-blue-400 to-indigo-400',
    playColor: 'from-cyan-500 to-blue-600',
  },
  STT: {
    icon: FileAudio,
    gradient: 'from-emerald-500 to-teal-600',
    waveColor: 'from-emerald-400 via-teal-400 to-cyan-300',
    playColor: 'from-emerald-500 to-teal-500',
  },
  Translation: {
    icon: Globe,
    gradient: 'from-blue-500 to-indigo-600',
    waveColor: 'from-cyan-400 via-blue-500 to-indigo-400',
    playColor: 'from-blue-500 to-indigo-600',
  },
  Cloning: {
    icon: Sparkles,
    gradient: 'from-purple-500 to-fuchsia-600',
    waveColor: 'from-purple-400 via-fuchsia-400 to-pink-400',
    playColor: 'from-purple-500 to-fuchsia-600',
  },
  'Cover Studio': {
    icon: Music,
    gradient: 'from-amber-500 to-orange-600',
    waveColor: 'from-cyan-400 via-blue-400 to-purple-400',
    playColor: 'from-blue-500 to-purple-600',
  },
  'Voice Design': {
    icon: Wand2,
    gradient: 'from-indigo-500 to-purple-600',
    waveColor: 'from-indigo-400 via-purple-400 to-fuchsia-400',
    playColor: 'from-indigo-500 to-purple-600',
  },
};

export const HistoryTab: React.FC<HistoryTabProps> = ({
  history,
  onAddHistory,
  onUpdateHistoryItem,
  onPlayHistoryItem,
  onToggleFavorite,
  onDeleteItem,
  onClearHistory,
  notify,
}) => {
  const [filter, setFilter] = useState<'All' | HistoryCategory>('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [exportSource, setExportSource] = useState<ExportVideoSource | null>(null);
  const [editingItem, setEditingItem] = useState<GenerationHistoryItem | null>(null);
  const [vizPattern, setVizPattern] = useState<VisualizerPattern>('wave');
  const [activeAnalyser, setActiveAnalyser] = useState<AnalyserNode | null>(null);
  const [normalizeEnabled, setNormalizeEnabled] = useState(false);
  const [targetPeakDb, setTargetPeakDb] = useState<number>(-1.0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isNormalizingBatch, setIsNormalizingBatch] = useState(false);
  const [activeNormInfo, setActiveNormInfo] = useState<string | null>(null);
  const [silenceThresholdDb, setSilenceThresholdDb] = useState<number>(-32);
  const [isAutoTrimmingBatch, setIsAutoTrimmingBatch] = useState(false);
  const [autoTrimBatchSummary, setAutoTrimBatchSummary] = useState<string | null>(null);
  const [batchExportFormat, setBatchExportFormat] = useState<AudioExportFormat>('wav');
  const [isBatchExportingZip, setIsBatchExportingZip] = useState(false);
  const [waveformExportItem, setWaveformExportItem] = useState<GenerationHistoryItem | null>(null);
  const activeUrlAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const editorContainerRef = React.useRef<HTMLDivElement | null>(null);
  const perPage = 5;

  const stopUrlAudio = () => {
    if (activeUrlAudioRef.current) {
      try {
        activeUrlAudioRef.current.pause();
        activeUrlAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      activeUrlAudioRef.current = null;
    }
  };

  useEffect(() => {
    if (!normalizeEnabled) {
      setLiveNormalizationGain(false, 1.0);
      setActiveNormInfo(null);
    }
  }, [normalizeEnabled]);

  useEffect(() => {
    return () => {
      stopDemoAudio();
      stopUrlAudio();
      setLiveNormalizationGain(false, 1.0);
    };
  }, []);

  const filteredItems = history.filter((item) => {
    const category = item.category || 'TTS';
    const matchesFilter = filter === 'All' || category === filter;
    const matchesFav = !onlyFavorites || item.favorite;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (item.title || '').toLowerCase().includes(q) ||
      item.text.toLowerCase().includes(q) ||
      item.voiceName.toLowerCase().includes(q) ||
      item.language.toLowerCase().includes(q);
    return matchesFilter && matchesFav && matchesQuery;
  });

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = filteredItems.slice((safePage - 1) * perPage, safePage * perPage);

  const handleTogglePlay = async (item: GenerationHistoryItem) => {
    if (playingId === item.id) {
      stopDemoAudio();
      stopUrlAudio();
      setPlayingId(null);
      setActiveNormInfo(null);
      return;
    }
    stopDemoAudio();
    stopUrlAudio();
    setPlayingId(item.id);
    setActiveNormInfo(null);

    if (item.audioUrl) {
      if (normalizeEnabled) {
        try {
          const decoded = await decodeAudioSource(item.audioUrl);
          const { gainLinear, originalPeakDb, appliedGainDb } = computeNormalizationGain(
            decoded,
            targetPeakDb
          );
          setLiveNormalizationGain(true, gainLinear);
          setActiveNormInfo(
            `Peak ${originalPeakDb.toFixed(1)} dBFS → ${targetPeakDb.toFixed(1)} dBFS (${
              appliedGainDb >= 0 ? `+${appliedGainDb.toFixed(1)}` : appliedGainDb.toFixed(1)
            } dB)`
          );
        } catch {
          setLiveNormalizationGain(true, 1.15);
          setActiveNormInfo(`Target Peak ${targetPeakDb.toFixed(1)} dBFS`);
        }
      } else {
        setLiveNormalizationGain(false, 1.0);
      }

      const audio = new Audio(item.audioUrl);
      activeUrlAudioRef.current = audio;
      setActiveAnalyser(attachAudioAnalyser(audio));
      audio.onended = () => {
        setPlayingId(null);
        setActiveAnalyser(null);
        setActiveNormInfo(null);
      };
      audio.onerror = () => {
        setActiveAnalyser(null);
        playDemoSpeech({
          text: item.text,
          speed: item.speed || 1,
          pitch: item.pitch || 0,
          volume: normalizeEnabled ? 0.96 : 0.85,
          durationSec: item.durationSec || 6,
          onEnded: () => {
            setPlayingId(null);
            setActiveNormInfo(null);
          },
        });
      };
      audio.play().catch(() => {
        setActiveAnalyser(null);
        playDemoSpeech({
          text: item.text,
          speed: item.speed || 1,
          pitch: item.pitch || 0,
          volume: normalizeEnabled ? 0.96 : 0.85,
          durationSec: item.durationSec || 6,
          onEnded: () => {
            setPlayingId(null);
            setActiveNormInfo(null);
          },
        });
      });
      return;
    }

    if (normalizeEnabled) {
      setActiveNormInfo(`Normalized to ${targetPeakDb.toFixed(1)} dBFS target`);
    }
    setActiveAnalyser(null);
    playDemoSpeech({
      text: item.text,
      speed: item.speed || 1,
      pitch: item.pitch || 0,
      volume: normalizeEnabled ? 0.96 : 0.85,
      durationSec: item.durationSec || 6,
      onEnded: () => {
        setPlayingId(null);
        setActiveNormInfo(null);
      },
    });
  };

  const handleDownload = async (item: GenerationHistoryItem) => {
    const slug = (item.title || item.voiceName).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const source = item.audioUrl
      ? item.audioUrl
      : {
          durationSec: item.durationSec || 6,
          speed: item.speed || 1,
          pitch: item.pitch || 0,
          seedText: item.text,
        };

    if (normalizeEnabled) {
      try {
        const res = await normalizeAudioSourceToWav(source, targetPeakDb);
        triggerBlobDownload(res.blob, `${slug}-norm-${item.id.slice(-4)}.wav`);
        notify(
          `Downloaded normalized "${item.title || item.voiceName}" (${res.originalPeakDb.toFixed(
            1
          )} → ${res.targetPeakDb.toFixed(1)} dBFS, ${
            res.appliedGainDb >= 0 ? `+${res.appliedGainDb.toFixed(1)}` : res.appliedGainDb.toFixed(1)
          } dB)!`,
          'success'
        );
        return;
      } catch {
        // fallback below
      }
    }

    if (item.audioUrl) {
      try {
        const res = await fetch(item.audioUrl);
        if (res.ok) {
          const blob = await res.blob();
          triggerBlobDownload(blob, `${slug}-${item.id.slice(-4)}.wav`);
          notify(`Downloaded "${item.title || item.voiceName}" (.wav)!`, 'success');
          return;
        }
      } catch {
        // fallback to synthesized WAV
      }
    }
    downloadWavFile(`${slug}-${item.id.slice(-4)}.wav`, {
      durationSec: item.durationSec || 6,
      speed: item.speed || 1,
      pitch: item.pitch || 0,
      seedText: item.text,
    });
    notify(`Downloaded "${item.title || item.voiceName}" (.wav)!`, 'success');
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const handleNormalizeSelected = async () => {
    const targets =
      selectedIds.length > 0
        ? history.filter((h) => selectedIds.includes(h.id))
        : filteredItems;
    if (targets.length === 0) {
      notify('Select at least one audio clip to normalize.', 'info');
      return;
    }

    setIsNormalizingBatch(true);
    let normalizedCount = 0;
    try {
      for (const item of targets) {
        const source = item.audioUrl
          ? item.audioUrl
          : {
              durationSec: item.durationSec || 6,
              speed: item.speed || 1,
              pitch: item.pitch || 0,
              seedText: item.text,
            };
        const res = await normalizeAudioSourceToWav(source, targetPeakDb);
        const normUrl = URL.createObjectURL(res.blob);
        onUpdateHistoryItem?.(item.id, {
          audioUrl: normUrl,
          badge: `Normalized ${targetPeakDb.toFixed(1)} dBFS`,
        });
        normalizedCount += 1;
      }
      notify(
        `Normalized ${normalizedCount} audio clip(s) to ${targetPeakDb.toFixed(1)} dBFS target peak!`,
        'success'
      );
    } catch {
      notify('Could not normalize one or more clips.', 'error');
    } finally {
      setIsNormalizingBatch(false);
    }
  };

  const handleAutoTrimClips = async (singleItem?: GenerationHistoryItem) => {
    const targets = singleItem
      ? [singleItem]
      : selectedIds.length > 0
      ? history.filter((h) => selectedIds.includes(h.id))
      : filteredItems;

    if (targets.length === 0) {
      notify('Select at least one audio clip to auto-trim silence.', 'info');
      return;
    }

    setIsAutoTrimmingBatch(true);
    let updatedCount = 0;
    let totalSegments = 0;
    let totalSecRemoved = 0;

    try {
      for (const item of targets) {
        const source = item.audioUrl
          ? item.audioUrl
          : {
              durationSec: item.durationSec || 6,
              speed: item.speed || 1,
              pitch: item.pitch || 0,
              seedText: item.text,
            };
        const res = await autoTrimSilenceFromSource(source, silenceThresholdDb, 0.25);
        if (res.segmentsRemoved > 0 && res.removedSeconds >= 0.05) {
          const trimmedUrl = URL.createObjectURL(res.blob);
          const rounded = Math.max(1, Math.round(res.trimmedDurationSec));
          const mins = Math.floor(rounded / 60);
          const secs = rounded % 60;
          onUpdateHistoryItem?.(item.id, {
            audioUrl: trimmedUrl,
            durationSec: res.trimmedDurationSec,
            duration: `${mins}:${secs.toString().padStart(2, '0')}`,
            badge: `Silence Trimmed (-${res.removedSeconds.toFixed(1)}s)`,
          });
          updatedCount += 1;
          totalSegments += res.segmentsRemoved;
          totalSecRemoved += res.removedSeconds;
        }
      }

      if (updatedCount === 0) {
        const msg = `No prolonged silence below ${silenceThresholdDb} dBFS detected in ${targets.length} clip(s).`;
        setAutoTrimBatchSummary(msg);
        notify(`${msg} Raise the amplitude threshold slider to catch softer gaps.`, 'info');
      } else {
        const summary = `Trimmed ${totalSegments} silent segment(s) (-${totalSecRemoved.toFixed(
          1
        )}s total) across ${updatedCount} clip(s).`;
        setAutoTrimBatchSummary(summary);
        notify(summary, 'success');
      }
    } catch {
      notify('Could not auto-trim silence on one or more clips.', 'error');
    } finally {
      setIsAutoTrimmingBatch(false);
    }
  };

  const handleBatchExportZip = async () => {
    const targets =
      selectedIds.length > 0
        ? history.filter((h) => selectedIds.includes(h.id))
        : filteredItems;

    if (targets.length === 0) {
      notify('Select at least one audio clip to export as a ZIP archive.', 'info');
      return;
    }

    setIsBatchExportingZip(true);
    try {
      const res = await exportHistoryBatchAsZip({
        items: targets,
        format: batchExportFormat,
        normalize: normalizeEnabled,
        targetPeakDb,
      });
      triggerBlobDownload(res.blob, res.archiveFilename);
      notify(
        `Exported ${res.count} clip(s) with preserved ID3/RIFF metadata + manifest into ${res.archiveFilename}!`,
        'success'
      );
    } catch {
      notify('Could not build the batch ZIP archive.', 'error');
    } finally {
      setIsBatchExportingZip(false);
    }
  };

  const handleSaveAsNewClip = (result: VisualTrimResult) => {
    if (!onAddHistory) return;
    const base = result.item;
    const rounded = Math.max(1, Math.round(result.durationSec));
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    onAddHistory({
      id: `trim-${Date.now()}`,
      title: result.title,
      category: base.category || 'TTS',
      text: base.text,
      voiceName: base.voiceName,
      voiceAvatar: base.voiceAvatar,
      language: base.language,
      emotion: base.emotion,
      badge: `Trimmed ${result.startSec.toFixed(1)}s–${result.endSec.toFixed(1)}s`,
      speed: base.speed,
      pitch: base.pitch,
      duration: `${mins}:${secs.toString().padStart(2, '0')}`,
      durationSec: result.durationSec,
      audioUrl: result.audioUrl,
      createdAt: 'Just now',
      favorite: false,
    });
    notify(`Saved trimmed clip "${result.title}" (${result.durationSec.toFixed(1)}s) to History!`, 'success');
  };

  const handleOverwriteClip = (result: VisualTrimResult) => {
    if (!onUpdateHistoryItem) return;
    const rounded = Math.max(1, Math.round(result.durationSec));
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    onUpdateHistoryItem(result.item.id, {
      title: result.title,
      badge: `Trimmed ${result.startSec.toFixed(1)}s–${result.endSec.toFixed(1)}s`,
      duration: `${mins}:${secs.toString().padStart(2, '0')}`,
      durationSec: result.durationSec,
      audioUrl: result.audioUrl,
    });
    notify(`Updated "${result.title}" (${result.durationSec.toFixed(1)}s) in History!`, 'success');
  };

  const handleShare = (item: GenerationHistoryItem) => {
    const shareText = `${item.title || item.voiceName} (${item.language}): "${item.text}"`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    notify('Copied audio summary to clipboard!', 'info');
  };

  const favoritesCount = history.filter((i) => i.favorite).length;
  const activePlayingItem = playingId ? history.find((i) => i.id === playingId) ?? null : null;

  const getVisualizerTheme = (cat: HistoryCategory): VisualizerTheme => {
    if (cat === 'STT') return 'emerald';
    if (cat === 'Cover Studio') return 'amber';
    if (cat === 'Cloning' || cat === 'Voice Design') return 'purple';
    return 'cyan';
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Search Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-cyan-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search in history..."
            className="w-full studio-well rounded-2xl pl-11 pr-4 py-3 text-slate-100 placeholder-blue-200/60 text-sm focus:outline-none focus:border-cyan-400"
          />
        </div>

        {history.length > 0 && (
          <button
            onClick={onClearHistory}
            className="px-4 py-2.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-xs font-bold flex items-center space-x-1.5 transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-6">
        <div className="absolute right-0 top-0 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 max-w-lg">
          <div className="flex items-center space-x-3">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <HistoryIcon className="w-8 h-8 text-cyan-300" />
              <span>History</span>
            </h2>
          </div>
          <p className="text-blue-100/90 text-sm">
            Your saved voice generations, transcriptions, translations, clones, and covers (persisted locally).
          </p>
        </div>

        {/* Dynamic Stats Cards */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-gradient-to-br from-purple-600/45 via-indigo-900/80 to-fuchsia-900/60 border border-purple-400/50 px-4 py-3 rounded-2xl text-center shadow-lg shadow-purple-900/40">
            <span className="text-[10px] text-purple-200 font-semibold block uppercase">Total Saved</span>
            <span className="text-xl font-extrabold text-white">{history.length}</span>
          </div>
          <div className="bg-gradient-to-br from-emerald-500/40 via-teal-900/80 to-emerald-950/70 border border-emerald-400/50 px-4 py-3 rounded-2xl text-center shadow-lg shadow-emerald-900/40">
            <span className="text-[10px] text-emerald-200 font-semibold block uppercase">WAV Ready</span>
            <span className="text-xl font-extrabold text-emerald-300">{history.length}</span>
          </div>
          <div className="bg-gradient-to-br from-cyan-500/40 via-blue-900/80 to-indigo-950/70 border border-cyan-400/50 px-4 py-3 rounded-2xl text-center shadow-lg shadow-blue-900/40">
            <span className="text-[10px] text-cyan-200 font-semibold block uppercase">Filtered</span>
            <span className="text-xl font-extrabold text-cyan-300">{filteredItems.length}</span>
          </div>
          <div className="bg-gradient-to-br from-amber-500/40 via-orange-900/80 to-purple-900/60 border border-amber-400/50 px-4 py-3 rounded-2xl text-center shadow-lg shadow-amber-900/40">
            <span className="text-[10px] text-amber-200 font-semibold block uppercase">Favorites</span>
            <span className="text-xl font-extrabold text-amber-300">{favoritesCount}</span>
          </div>
        </div>
      </div>

      {/* Filter Pills & Favorites Toggle */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(['All', 'TTS', 'STT', 'Translation', 'Cloning', 'Cover Studio', 'Voice Design'] as const).map(
            (tab) => (
              <button
                key={tab}
                onClick={() => {
                  setFilter(tab);
                  setCurrentPage(1);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  filter === tab
                    ? 'bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-600 text-white shadow-lg shadow-purple-600/35 border border-purple-300/40'
                    : 'studio-well text-blue-100/80 hover:text-white hover:border-cyan-400/40'
                }`}
              >
                {tab === 'TTS' && '🎙️ '}
                {tab === 'STT' && '🎧 '}
                {tab === 'Translation' && '🌐 '}
                {tab === 'Cloning' && '🧬 '}
                {tab === 'Cover Studio' && '🎵 '}
                {tab === 'Voice Design' && '✨ '}
                {tab}
              </button>
            )
          )}
        </div>

        <button
          onClick={() => {
            setOnlyFavorites(!onlyFavorites);
            setCurrentPage(1);
          }}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            onlyFavorites
              ? 'bg-amber-500/25 border border-amber-400/50 text-amber-200'
              : 'studio-well text-blue-100 hover:border-cyan-400/50'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-amber-300 text-amber-300' : 'text-amber-300'}`} />
          <span>{onlyFavorites ? 'Showing Favorites' : 'Favorites Filter'}</span>
        </button>
      </div>

      {/* Audio Peak Normalization Control Bar */}
      <div className="studio-card rounded-2xl p-4 border border-blue-400/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              normalizeEnabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-[#0b1b4f] border-blue-400/30 text-cyan-300'
            }`}
          >
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-xs font-extrabold text-white">Audio Normalization</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  normalizeEnabled
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45'
                    : 'bg-blue-500/15 text-blue-200/80 border-blue-400/25'
                }`}
              >
                {normalizeEnabled
                  ? `Active • Target ${targetPeakDb.toFixed(1)} dBFS`
                  : 'Off (Original Levels)'}
              </span>
            </div>
            <p className="text-[11px] text-blue-200/75 mt-0.5">
              Automatically scales selected or played clip peaks to a consistent broadcast peak level.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Target Peak Presets */}
          <div className="flex items-center space-x-1 bg-[#071133] border border-blue-400/30 rounded-xl p-1">
            {[
              { val: -3.0, label: '-3 dBFS' },
              { val: -1.0, label: '-1 dBFS (Std)' },
              { val: -0.3, label: '-0.3 dBFS' },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => setTargetPeakDb(preset.val)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                  targetPeakDb === preset.val
                    ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={normalizeEnabled}
            aria-label="Toggle audio normalization"
            onClick={() => {
              const next = !normalizeEnabled;
              setNormalizeEnabled(next);
              notify(
                next
                  ? `Audio normalization enabled (Target peak ${targetPeakDb.toFixed(1)} dBFS).`
                  : 'Audio normalization disabled.',
                'info'
              );
            }}
            className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
              normalizeEnabled
                ? 'bg-gradient-to-r from-emerald-400 to-cyan-500'
                : 'bg-slate-700'
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                normalizeEnabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>

          {/* Selection + Batch Apply */}
          <div className="flex items-center space-x-2 pl-2 border-l border-blue-400/20">
            <button
              type="button"
              onClick={() => {
                if (selectedIds.length === paginatedItems.length && paginatedItems.length > 0) {
                  setSelectedIds([]);
                } else {
                  setSelectedIds(paginatedItems.map((i) => i.id));
                }
              }}
              className="px-2.5 py-1.5 rounded-xl studio-well hover:border-cyan-400/50 text-[11px] font-semibold text-blue-100"
            >
              {selectedIds.length > 0 ? `Clear (${selectedIds.length})` : 'Select Page'}
            </button>
            <button
              type="button"
              disabled={isNormalizingBatch || history.length === 0}
              onClick={() => void handleNormalizeSelected()}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 disabled:opacity-45 border border-emerald-400/45 text-emerald-100 text-[11px] font-bold flex items-center space-x-1.5 transition-all"
            >
              {isNormalizingBatch ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Gauge className="w-3.5 h-3.5" />
              )}
              <span>
                {selectedIds.length > 0
                  ? `Normalize Selected (${selectedIds.length})`
                  : 'Normalize Visible'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Auto-Trim Silence Control Bar */}
      <AutoTrimSilencePanel
        thresholdDb={silenceThresholdDb}
        onThresholdChange={setSilenceThresholdDb}
        onRunAutoTrim={() => void handleAutoTrimClips()}
        isProcessing={isAutoTrimmingBatch}
        disabled={history.length === 0}
        actionLabel={
          selectedIds.length > 0
            ? `Auto-Trim Selected (${selectedIds.length})`
            : 'Auto-Trim Visible'
        }
        description="Detects and removes prolonged silent segments below your chosen amplitude threshold."
        lastSummary={autoTrimBatchSummary}
      />

      {/* Batch Export ZIP Archive Bar */}
      <div className="studio-card rounded-2xl p-4 border border-blue-400/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-300 flex items-center justify-center shrink-0">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-xs font-extrabold text-white">Batch Export (ZIP Archive)</span>
              <span className="text-[11px] font-mono tabular-nums text-cyan-300">
                {selectedIds.length > 0
                  ? `${selectedIds.length} clip(s) selected`
                  : `${filteredItems.length} filtered clip(s)`}
              </span>
            </div>
            <p className="text-[11px] text-blue-200/75 mt-0.5">
              Packages selected clips into a single ZIP with embedded ID3v2.3 / RIFF INFO tags, manifest.json, and metadata.csv.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              disabled={filteredItems.length === 0}
              onClick={() => {
                if (selectedIds.length === filteredItems.length && filteredItems.length > 0) {
                  setSelectedIds([]);
                } else {
                  setSelectedIds(filteredItems.map((i) => i.id));
                }
              }}
              className="px-2.5 py-1.5 rounded-xl studio-well hover:border-cyan-400/50 disabled:opacity-45 text-[11px] font-semibold text-blue-100 whitespace-nowrap"
            >
              {selectedIds.length === filteredItems.length && filteredItems.length > 0
                ? 'Deselect All'
                : `Select All (${filteredItems.length})`}
            </button>
          </div>

          <div
            role="group"
            aria-label="Batch export format"
            className="flex items-center space-x-1 bg-[#071133] border border-blue-400/30 rounded-xl p-1"
          >
            {(['wav', 'mp3', 'aac'] as AudioExportFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setBatchExportFormat(fmt)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${
                  batchExportFormat === fmt
                    ? 'bg-gradient-to-r from-purple-500 to-cyan-500 text-white shadow'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isBatchExportingZip || (selectedIds.length === 0 && filteredItems.length === 0)}
            onClick={() => void handleBatchExportZip()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-cyan-600 hover:brightness-110 disabled:opacity-45 text-white text-xs font-bold flex items-center space-x-1.5 shadow-lg transition-all whitespace-nowrap shrink-0"
          >
            {isBatchExportingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
            <span>
              {isBatchExportingZip
                ? 'Archiving ZIP...'
                : selectedIds.length > 0
                ? `Batch Export ZIP (${selectedIds.length})`
                : `Batch Export ZIP (${filteredItems.length})`}
            </span>
          </button>

          <button
            type="button"
            disabled={filteredItems.length === 0}
            onClick={() => {
              const target =
                (selectedIds.length > 0
                  ? history.find((h) => h.id === selectedIds[0])
                  : filteredItems[0]) ?? null;
              if (target) setWaveformExportItem(target);
            }}
            className="px-3.5 py-2 rounded-xl studio-well hover:border-cyan-400/50 disabled:opacity-45 text-cyan-200 text-xs font-semibold flex items-center space-x-1.5 transition-all whitespace-nowrap shrink-0"
            title="Generate PNG or SVG waveform visualization image for selected clip"
          >
            <AudioLines className="w-3.5 h-3.5" />
            <span>Waveform PNG/SVG</span>
          </button>
        </div>
      </div>

      {/* Live Active Audio Visualizer Deck */}
      {activePlayingItem && (
        <div className="studio-card rounded-3xl p-5 border border-cyan-400/50 shadow-[0_10px_30px_rgba(34,211,238,0.18)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3 min-w-0">
              <button
                type="button"
                onClick={() => void handleTogglePlay(activePlayingItem)}
                className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 text-white flex items-center justify-center shadow-lg shrink-0"
                aria-label="Pause playback"
              >
                <Pause className="w-4 h-4 fill-white" />
              </button>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  Now Playing: {activePlayingItem.title || activePlayingItem.voiceName}
                </p>
                <p className="text-[11px] text-cyan-200/80 truncate">
                  {activePlayingItem.voiceName} • {activePlayingItem.language} •{' '}
                  {activePlayingItem.emotion}
                  {activeNormInfo ? ` • ${activeNormInfo}` : ''}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-cyan-300 shrink-0">
              {activePlayingItem.duration}
            </span>
          </div>

          <div className="studio-well rounded-2xl p-4">
            <AudioVisualizer
              isPlaying
              pattern={vizPattern}
              onPatternChange={setVizPattern}
              showPatternSelector
              analyser={activeAnalyser}
              accentTheme={getVisualizerTheme(activePlayingItem.category || 'TTS')}
              height={88}
              speed={activePlayingItem.speed || 1}
              pitch={activePlayingItem.pitch || 0}
            />
          </div>
        </div>
      )}

      {/* Inline Visual Audio Editor */}
      {editingItem && (
        <div ref={editorContainerRef}>
          <VisualAudioEditor
            item={editingItem}
            onClose={() => setEditingItem(null)}
            onSaveAsNewClip={onAddHistory ? handleSaveAsNewClip : undefined}
            onOverwriteClip={onUpdateHistoryItem ? handleOverwriteClip : undefined}
            notify={notify}
          />
        </div>
      )}

      {/* History Items List */}
      {paginatedItems.length === 0 ? (
        <div className="studio-card rounded-3xl p-12 text-center space-y-3">
          <p className="text-base font-bold text-white">No history records found</p>
          <p className="text-xs text-blue-200/75 max-w-md mx-auto">
            Generate speech, transcribe audio, clone a voice, or translate text to see your saved studio items here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedItems.map((item) => {
            const category = item.category || 'TTS';
            const styleCfg = CATEGORY_STYLE_MAP[category] || CATEGORY_STYLE_MAP.TTS;
            const Icon = styleCfg.icon;
            const isPlaying = playingId === item.id;
            const isSelected = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`studio-card rounded-3xl p-5 flex flex-col md:flex-row items-center justify-between gap-4 transition-all ${
                  isSelected
                    ? 'border-emerald-400/65 shadow-[0_0_24px_rgba(16,185,129,0.16)]'
                    : 'hover:border-cyan-400/50'
                }`}
              >
                {/* Left Info */}
                <div className="flex items-center space-x-3.5 w-full md:w-auto min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleSelectItem(item.id)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 transition-all ${
                      isSelected
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                        : 'bg-[#08153d] border-blue-400/25 text-blue-200/60 hover:text-white'
                    }`}
                    aria-label={isSelected ? 'Deselect clip' : 'Select clip for normalization'}
                    title="Select clip for normalization"
                  >
                    {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                  </button>
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${styleCfg.gradient} flex items-center justify-center shadow-lg shrink-0`}
                  >
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <button
                        onClick={() => onPlayHistoryItem(item)}
                        className="text-sm font-bold text-white hover:text-cyan-300 transition-colors text-left"
                      >
                        {item.title || `${item.voiceName} (${item.language})`}
                      </button>
                      <span className="text-[10px] bg-blue-500/20 text-cyan-200 px-2 py-0.5 rounded border border-cyan-400/35 font-mono">
                        {category}
                      </span>
                    </div>
                    <p className="text-xs text-blue-100/90 font-medium mt-0.5 line-clamp-1">{item.text}</p>
                    <p className="text-[10px] text-blue-200/65 mt-1">
                      {item.createdAt} • {item.voiceName}
                    </p>
                  </div>
                </div>

                {/* Center Waveform Player */}
                <div className="flex items-center space-x-3 w-full md:w-auto justify-center studio-well px-4 py-2.5 rounded-2xl shrink-0">
                  <button
                    onClick={() => void handleTogglePlay(item)}
                    className={`w-9 h-9 rounded-xl bg-gradient-to-r ${styleCfg.playColor} text-white flex items-center justify-center shadow-md`}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-white" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                    )}
                  </button>
                  <div className="w-32 sm:w-40">
                    <AudioVisualizer
                      isPlaying={isPlaying}
                      pattern={vizPattern}
                      analyser={isPlaying ? activeAnalyser : null}
                      accentTheme={getVisualizerTheme(category)}
                      height={32}
                      compact
                      speed={item.speed || 1}
                      pitch={item.pitch || 0}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-cyan-200">{item.duration}</span>
                </div>

                {/* Right Badge & Actions */}
                <div className="flex items-center space-x-3 w-full md:w-auto justify-between md:justify-end shrink-0">
                  <span className="text-[11px] text-blue-100 studio-well px-3 py-1 rounded-xl hidden xl:inline-block">
                    {item.badge || `${item.language} • ${item.emotion}`}
                  </span>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => void handleDownload(item)}
                      className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#112259] hover:bg-[#172d73] text-blue-100 text-xs font-semibold border border-blue-400/35 transition-all"
                    >
                      <Download className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Download</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopDemoAudio();
                        stopUrlAudio();
                        setPlayingId(null);
                        setEditingItem(item);
                        window.setTimeout(() => {
                          editorContainerRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'nearest',
                          });
                        }, 60);
                      }}
                      className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                        editingItem?.id === item.id
                          ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-cyan-300 shadow'
                          : 'bg-gradient-to-r from-cyan-600/30 to-blue-600/30 hover:from-cyan-500/45 hover:to-blue-500/45 text-cyan-100 border-cyan-400/45'
                      }`}
                      title="Open Visual Audio Editor to trim start & end"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Trim Audio</span>
                    </button>

                    <button
                      type="button"
                      disabled={isAutoTrimmingBatch}
                      onClick={() => void handleAutoTrimClips(item)}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-45 text-amber-100 text-xs font-semibold border border-amber-400/45 transition-all"
                      title={`Auto-trim silence below ${silenceThresholdDb} dBFS`}
                    >
                      <ScissorsLineDashed className="w-3.5 h-3.5 text-amber-300" />
                      <span className="hidden sm:inline">Auto-Trim</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWaveformExportItem(item)}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-100 text-xs font-semibold border border-cyan-400/45 transition-all"
                      title="Generate PNG or SVG Waveform Image for video editing"
                    >
                      <AudioLines className="w-3.5 h-3.5 text-cyan-300" />
                      <span className="hidden sm:inline">Waveform</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExportSource({
                          title: item.title || `${item.voiceName} (${item.language})`,
                          subtitle: item.badge || item.category || 'Voice Studio Clip',
                          text: item.text,
                          language: item.language,
                          voiceName: item.voiceName,
                          durationSec: item.durationSec || 6,
                        })
                      }
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600/35 to-purple-600/35 hover:from-indigo-500/50 hover:to-purple-500/50 text-purple-100 text-xs font-semibold border border-purple-400/45 transition-all"
                      title="Export to Video"
                    >
                      <Video className="w-3.5 h-3.5 text-cyan-300" />
                      <span className="hidden sm:inline">Export Video</span>
                    </button>

                    <button
                      onClick={() => handleShare(item)}
                      className="p-2 rounded-xl bg-[#112259] hover:bg-[#172d73] text-blue-100 border border-blue-400/35 transition-all"
                      title="Copy Summary"
                    >
                      <Share2 className="w-4 h-4 text-cyan-300" />
                    </button>

                    <button
                      onClick={() => onToggleFavorite(item.id)}
                      className="p-2 rounded-xl bg-[#112259] hover:bg-[#172d73] text-blue-100 border border-blue-400/35 transition-all"
                      title="Toggle Favorite"
                    >
                      <Bookmark
                        className={`w-4 h-4 text-amber-300 ${item.favorite ? 'fill-amber-300' : ''}`}
                      />
                    </button>

                    <button
                      onClick={() => onDeleteItem(item.id)}
                      className="p-2 rounded-xl bg-[#112259] hover:bg-rose-600/35 text-blue-200 hover:text-rose-200 border border-blue-400/35 transition-all"
                      title="Delete Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between pt-4 text-xs text-blue-200/80">
        <span>
          Showing {paginatedItems.length === 0 ? 0 : (safePage - 1) * perPage + 1} –{' '}
          {(safePage - 1) * perPage + paginatedItems.length} of {filteredItems.length} results
        </span>

        <div className="flex items-center space-x-2 mt-3 sm:mt-0">
          <button
            onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="w-8 h-8 rounded-xl studio-well flex items-center justify-center text-blue-200 hover:text-white disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: totalPages }).map((_, idx) => {
            const p = idx + 1;
            return (
              <button
                key={p}
                onClick={() => setCurrentPage(p)}
                className={`w-8 h-8 rounded-xl font-bold transition-all ${
                  p === safePage
                    ? 'bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-600 text-white shadow-md shadow-purple-600/35'
                    : 'studio-well text-blue-200 hover:text-white'
                }`}
              >
                {p}
              </button>
            );
          })}
          <button
            onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            className="w-8 h-8 rounded-xl studio-well flex items-center justify-center text-blue-200 hover:text-white disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="flex items-center space-x-2 pl-4 border-l border-blue-400/25">
            <span>Go to page:</span>
            <input
              type="number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              min={1}
              max={totalPages}
              className="w-12 studio-well rounded-lg p-1 text-center text-white"
            />
            <button
              onClick={() => {
                const target = Math.max(1, Math.min(totalPages, parseInt(pageInput, 10) || 1));
                setCurrentPage(target);
              }}
              className="px-3 py-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white rounded-lg font-semibold"
            >
              Go
            </button>
          </div>
        </div>
      </div>

      <ExportVideoModal
        source={exportSource}
        onClose={() => setExportSource(null)}
        notify={notify}
      />

      <WaveformExportModal
        item={waveformExportItem}
        onClose={() => setWaveformExportItem(null)}
        notify={notify}
      />
    </div>
  );
};
