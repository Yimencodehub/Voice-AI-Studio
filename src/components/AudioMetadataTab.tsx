import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Tags,
  Search,
  Play,
  Pause,
  Save,
  Download,
  FileJson,
  Plus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Music2,
  Disc3,
  User,
  Calendar,
  Hash,
  MessageSquare,
  Sparkles,
  Layers,
  Binary,
} from 'lucide-react';
import {
  AudioMetadata,
  AudioMetadataCustomTag,
  DemoToast,
  GenerationHistoryItem,
  HistoryCategory,
} from '../types';
import {
  buildId3v23TagBytes,
  downloadJsonFile,
  embedWavMetadata,
  playDemoSpeech,
  stopDemoAudio,
} from '../utils/audioDemo';

interface AudioMetadataTabProps {
  history: GenerationHistoryItem[];
  onUpdateHistoryItem: (id: string, patch: Partial<GenerationHistoryItem>) => void;
  onUpdateMultipleHistoryItems: (
    updater: (items: GenerationHistoryItem[]) => GenerationHistoryItem[]
  ) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const GENRE_PRESETS = [
  'Voiceover',
  'Podcast',
  'Audiobook',
  'Translation',
  'Music Cover',
  'Spoken Word',
  'Narration',
  'Sound Effect',
];

function defaultGenreForCategory(category?: HistoryCategory): string {
  switch (category) {
    case 'Translation':
      return 'Translation';
    case 'Cover Studio':
      return 'Music Cover';
    case 'Cloning':
      return 'Voiceover';
    case 'Voice Design':
      return 'Narration';
    case 'STT':
      return 'Spoken Word';
    default:
      return 'Voiceover';
  }
}

function buildDefaultMetadata(item: GenerationHistoryItem, trackIdx: number): AudioMetadata {
  if (item.metadata) {
    return {
      ...item.metadata,
      customTags: item.metadata.customTags ? [...item.metadata.customTags] : [],
    };
  }
  const cleanSnippet = item.text.replace(/\s+/g, ' ').trim();
  const fallbackTitle =
    item.title?.trim() ||
    (cleanSnippet.length > 48 ? `${cleanSnippet.slice(0, 48)}...` : cleanSnippet) ||
    'Generated Voice Track';

  return {
    title: fallbackTitle,
    artist: item.voiceName || 'Voice AI Studio',
    album: `${item.category || 'TTS'} Studio Collection`,
    genre: defaultGenreForCategory(item.category),
    year: String(new Date().getFullYear()),
    trackNumber: String(trackIdx + 1),
    comment: cleanSnippet.slice(0, 140),
    id3Version: 'ID3v2.3',
    customTags: [
      { key: 'LANGUAGE', value: item.language || 'English' },
      { key: 'EMOTION', value: item.emotion || 'Neutral' },
    ],
  };
}

export const AudioMetadataTab: React.FC<AudioMetadataTabProps> = ({
  history,
  onUpdateHistoryItem,
  onUpdateMultipleHistoryItems,
  notify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | HistoryCategory>('All');
  const [tagStatusFilter, setTagStatusFilter] = useState<'all' | 'tagged' | 'untagged'>('all');
  const [selectedId, setSelectedId] = useState<string>(() => history[0]?.id ?? '');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [exportingWav, setExportingWav] = useState(false);

  const [newTagKey, setNewTagKey] = useState('');
  const [newTagValue, setNewTagValue] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreviewAudio = () => {
    stopDemoAudio();
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    return () => {
      stopPreviewAudio();
    };
  }, []);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      const cat = item.category || 'TTS';
      if (categoryFilter !== 'All' && cat !== categoryFilter) return false;
      const isTagged = Boolean(item.metadata);
      if (tagStatusFilter === 'tagged' && !isTagged) return false;
      if (tagStatusFilter === 'untagged' && isTagged) return false;
      if (!q) return true;
      return (
        (item.metadata?.title || item.title || '').toLowerCase().includes(q) ||
        (item.metadata?.artist || item.voiceName).toLowerCase().includes(q) ||
        (item.metadata?.genre || '').toLowerCase().includes(q) ||
        item.text.toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q)
      );
    });
  }, [history, searchQuery, categoryFilter, tagStatusFilter]);

  // Keep selectedId valid if items change or filter updates
  const selectedIndex = useMemo(() => {
    const idx = history.findIndex((h) => h.id === selectedId);
    if (idx >= 0) return idx;
    return history.length > 0 ? 0 : -1;
  }, [history, selectedId]);

  const selectedItem = selectedIndex >= 0 ? history[selectedIndex] : null;

  const [draft, setDraft] = useState<AudioMetadata>(() =>
    selectedItem
      ? buildDefaultMetadata(selectedItem, Math.max(0, selectedIndex))
      : {
          title: '',
          artist: '',
          album: '',
          genre: 'Voiceover',
          year: String(new Date().getFullYear()),
          trackNumber: '1',
          comment: '',
          id3Version: 'ID3v2.3',
          customTags: [],
        }
  );

  // Sync draft form whenever user selects a different history item
  useEffect(() => {
    if (selectedItem) {
      setDraft(buildDefaultMetadata(selectedItem, Math.max(0, selectedIndex)));
      if (selectedItem.id !== selectedId) {
        setSelectedId(selectedItem.id);
      }
    }
  }, [selectedItem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const id3Preview = useMemo(() => buildId3v23TagBytes(draft), [draft]);

  const taggedCount = useMemo(() => history.filter((h) => Boolean(h.metadata)).length, [history]);

  const isDirty = useMemo(() => {
    if (!selectedItem) return false;
    const baseline = buildDefaultMetadata(selectedItem, Math.max(0, selectedIndex));
    return JSON.stringify(draft) !== JSON.stringify(baseline);
  }, [draft, selectedItem, selectedIndex]);

  const handleTogglePlay = (item: GenerationHistoryItem) => {
    if (playingId === item.id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    setPlayingId(item.id);

    if (item.audioUrl) {
      const audio = new Audio(item.audioUrl);
      audioRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => {
        playDemoSpeech({
          text: item.text,
          speed: item.speed,
          pitch: item.pitch,
          onEnded: () => setPlayingId(null),
        });
      };
      audio.play().catch(() => {
        playDemoSpeech({
          text: item.text,
          speed: item.speed,
          pitch: item.pitch,
          onEnded: () => setPlayingId(null),
        });
      });
    } else {
      playDemoSpeech({
        text: item.text,
        speed: item.speed,
        pitch: item.pitch,
        onEnded: () => setPlayingId(null),
      });
    }
  };

  const handleSaveMetadata = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedItem) return;
    const cleanTitle = draft.title.trim() || 'Untitled Voice Track';
    const cleanMeta: AudioMetadata = {
      ...draft,
      title: cleanTitle,
      artist: draft.artist.trim() || selectedItem.voiceName || 'Voice AI Studio',
      album: draft.album.trim() || 'Voice AI Studio',
      genre: draft.genre.trim() || 'Voiceover',
      year: draft.year.trim(),
      trackNumber: draft.trackNumber.trim(),
      comment: draft.comment.trim(),
      id3Version: 'ID3v2.3',
      customTags: (draft.customTags ?? []).filter((t) => t.key.trim() && t.value.trim()),
      updatedAt: new Date().toISOString(),
    };
    setDraft(cleanMeta);
    onUpdateHistoryItem(selectedItem.id, {
      title: cleanTitle,
      metadata: cleanMeta,
    });
    notify(`Saved ID3v2.3 metadata for "${cleanTitle}".`, 'success');
  };

  const handleResetToOriginal = () => {
    if (!selectedItem) return;
    const fresh = buildDefaultMetadata(
      { ...selectedItem, metadata: undefined },
      Math.max(0, selectedIndex)
    );
    setDraft(fresh);
    notify('Reset editor fields to track defaults.', 'info');
  };

  const handleBatchApplyUntagged = () => {
    let updatedCount = 0;
    onUpdateMultipleHistoryItems((items) =>
      items.map((item, idx) => {
        if (item.metadata) return item;
        updatedCount += 1;
        const base = buildDefaultMetadata(item, idx);
        return {
          ...item,
          title: base.title,
          metadata: {
            ...base,
            artist: draft.artist.trim() || base.artist,
            album: draft.album.trim() || base.album,
            genre: draft.genre.trim() || base.genre,
            year: draft.year.trim() || base.year,
            updatedAt: new Date().toISOString(),
          },
        };
      })
    );
    if (updatedCount === 0) {
      notify('All history tracks already have saved ID3 tags.', 'info');
    } else {
      notify(`Applied default ID3 metadata to ${updatedCount} untagged track(s).`, 'success');
    }
  };

  const handleAddCustomTag = () => {
    const k = newTagKey.trim().toUpperCase().replace(/\s+/g, '_');
    const v = newTagValue.trim();
    if (!k || !v) {
      notify('Enter both a tag key and value.', 'error');
      return;
    }
    const existing = draft.customTags ?? [];
    const next: AudioMetadataCustomTag[] = [
      ...existing.filter((t) => t.key.toUpperCase() !== k),
      { key: k, value: v },
    ];
    setDraft((prev) => ({ ...prev, customTags: next }));
    setNewTagKey('');
    setNewTagValue('');
  };

  const handleDownloadTaggedWav = async () => {
    if (!selectedItem) return;
    setExportingWav(true);
    try {
      const source =
        selectedItem.audioUrl && selectedItem.audioUrl.length > 0
          ? selectedItem.audioUrl
          : {
              durationSec: selectedItem.durationSec ?? 4,
              speed: selectedItem.speed,
              pitch: selectedItem.pitch,
              seedText: selectedItem.text,
            };

      const { blob, id3SizeBytes, frameCount } = await embedWavMetadata(source, draft);
      const slug = (draft.title || 'voice-track')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'voice-track';

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-id3-tagged.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      notify(
        `Downloaded "${slug}-id3-tagged.wav" (${frameCount} ID3v2.3 frames, ${id3SizeBytes} bytes + RIFF INFO)!`,
        'success'
      );
    } catch {
      notify('Could not embed tags into audio stream—try saving metadata first.', 'error');
    } finally {
      setExportingWav(false);
    }
  };

  const handleExportMetadataJson = () => {
    if (!selectedItem) return;
    const slug = (draft.title || 'voice-track')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'voice-track';
    downloadJsonFile(`${slug}-id3-metadata.json`, {
      trackId: selectedItem.id,
      duration: selectedItem.duration,
      language: selectedItem.language,
      standard: 'ID3v2.3 + RIFF LIST/INFO',
      metadata: draft,
      frames: id3Preview.frames,
    });
    notify(`Exported ID3 metadata JSON for "${draft.title}".`, 'success');
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 pb-20">
      {/* Header Banner */}
      <div className="studio-banner rounded-3xl p-6 md:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-[0_6px_20px_rgba(56,189,248,0.45)] shrink-0">
              <Tags className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-white tracking-tight">
                Audio Metadata &amp; ID3 Tag Editor
              </h2>
              <p className="text-xs text-blue-200/85">
                Edit ID3v2.3 frames, artist names, titles, genres, and export tagged WAV audio from your generation history.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="studio-well rounded-2xl px-4 py-2.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-blue-200/70 font-bold">History Tracks</div>
            <div className="text-base font-extrabold text-white">{history.length}</div>
          </div>
          <div className="studio-well rounded-2xl px-4 py-2.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-cyan-200/80 font-bold">ID3 Tagged</div>
            <div className="text-base font-extrabold text-cyan-300">{taggedCount}</div>
          </div>
          <button
            type="button"
            onClick={handleBatchApplyUntagged}
            disabled={history.length === 0}
            className="px-4 py-2.5 rounded-2xl bg-purple-600/30 hover:bg-purple-600/45 disabled:opacity-40 border border-purple-400/45 text-xs font-bold text-purple-100 flex items-center space-x-2 transition-all"
            title="Apply current Artist, Album, Genre, and Year to all untagged history tracks"
          >
            <Layers className="w-4 h-4 text-cyan-300" />
            <span>Tag All Untagged</span>
          </button>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="studio-card rounded-3xl p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/20 border border-cyan-400/35 flex items-center justify-center mx-auto text-cyan-300">
            <Music2 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-white">No Generated Audio Files Yet</h3>
          <p className="text-xs text-blue-200/80 max-w-md mx-auto">
            Generate speech, translations, or voice covers in any studio tab first—they will appear here ready for ID3 tagging.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: History Audio Track Selector */}
          <div className="lg:col-span-5 studio-card rounded-3xl p-5 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white flex items-center space-x-2">
                  <Disc3 className="w-4 h-4 text-cyan-300" />
                  <span>Generated Audio Files ({filteredHistory.length})</span>
                </h3>
                <div className="flex items-center space-x-1 bg-[#071133] border border-blue-400/25 rounded-xl p-0.5 text-[10px] font-bold">
                  {(['all', 'tagged', 'untagged'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setTagStatusFilter(status)}
                      className={`px-2 py-1 rounded-lg capitalize transition-all ${
                        tagStatusFilter === status
                          ? 'bg-blue-600 text-white'
                          : 'text-blue-200/75 hover:text-white'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-cyan-300 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tracks, artists, or genres..."
                  className="w-full studio-well rounded-xl pl-10 pr-3.5 py-2 text-xs text-white placeholder-blue-200/60 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['All', 'TTS', 'Translation', 'Cloning', 'Cover Studio', 'STT', 'Voice Design'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                        categoryFilter === cat
                          ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-cyan-300/60'
                          : 'bg-[#08153d] text-blue-200/80 border-blue-400/20 hover:border-cyan-400/40'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
              {filteredHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-blue-200/75">
                  No audio tracks match the current filter.
                </div>
              ) : (
                filteredHistory.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  const isPlaying = playingId === item.id;
                  const displayTitle =
                    item.metadata?.title ||
                    item.title ||
                    (item.text.length > 42 ? `${item.text.slice(0, 42)}...` : item.text);
                  const displayArtist = item.metadata?.artist || item.voiceName;
                  const displayGenre = item.metadata?.genre || defaultGenreForCategory(item.category);

                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`rounded-2xl p-3 border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600/35 via-indigo-600/25 to-purple-600/30 border-cyan-300/70 shadow-[0_6px_22px_rgba(56,189,248,0.25)]'
                          : 'studio-well hover:border-cyan-400/45'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePlay(item);
                          }}
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                            isPlaying
                              ? 'bg-gradient-to-r from-cyan-400 to-blue-600 text-white shadow'
                              : 'bg-[#0b1f5e] border border-blue-400/35 text-cyan-300 hover:text-white'
                          }`}
                          title={isPlaying ? 'Stop preview' : 'Play preview'}
                        >
                          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-xs font-bold text-white truncate">{displayTitle}</span>
                            {item.metadata && (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-label="ID3 Tagged"
                              />
                            )}
                          </div>
                          <div className="text-[11px] text-blue-200/75 truncate">
                            {displayArtist} · {item.language} · {item.duration}
                          </div>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/35 text-[10px] font-bold text-purple-200 shrink-0">
                        {displayGenre}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: ID3 Tag Editor + Frame Inspector */}
          {selectedItem && (
            <div className="lg:col-span-7 space-y-5">
              <form onSubmit={handleSaveMetadata} className="studio-card rounded-3xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-400/20">
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/45 text-[10px] font-extrabold text-cyan-200">
                        ID3v2.3 + RIFF INFO
                      </span>
                      {selectedItem.metadata?.updatedAt && (
                        <span className="text-[10px] text-emerald-300 font-semibold">
                          Saved {new Date(selectedItem.metadata.updatedAt).toLocaleTimeString()}
                        </span>
                      )}
                      {isDirty && (
                        <span className="text-[10px] text-amber-300 font-bold">
                          • Unsaved edits
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-white truncate mt-1.5">
                      {draft.title || 'Untitled Audio Track'}
                    </h3>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePlay(selectedItem)}
                      className="px-3 py-2 rounded-xl bg-[#0c1f5c] hover:bg-[#132b7a] border border-cyan-400/40 text-xs font-bold text-cyan-200 flex items-center space-x-1.5"
                    >
                      {playingId === selectedItem.id ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetToOriginal}
                      className="px-3 py-2 rounded-xl bg-[#0c1f5c] hover:bg-[#132b7a] border border-blue-400/35 text-xs font-bold text-blue-200 flex items-center space-x-1.5"
                      title="Reset fields to default track values"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {/* Standard ID3 Tag Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100 mb-1.5">
                      <Music2 className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Track Title</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(TIT2 / INAM)</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.title}
                      onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Enter track title..."
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100 mb-1.5">
                      <User className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Artist / Voice Name</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(TPE1 / IART)</span>
                    </label>
                    <input
                      type="text"
                      value={draft.artist}
                      onChange={(e) => setDraft((prev) => ({ ...prev, artist: e.target.value }))}
                      placeholder="e.g.,Selam Studio Voice"
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100 mb-1.5">
                      <Disc3 className="w-3.5 h-3.5 text-purple-300" />
                      <span>Album / Project Series</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(TALB / IPRD)</span>
                    </label>
                    <input
                      type="text"
                      value={draft.album}
                      onChange={(e) => setDraft((prev) => ({ ...prev, album: e.target.value }))}
                      placeholder="e.g., Multilingual Voice Collection"
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100">
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Genre</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(TCON / IGNR)</span>
                    </label>
                    <input
                      type="text"
                      value={draft.genre}
                      onChange={(e) => setDraft((prev) => ({ ...prev, genre: e.target.value }))}
                      placeholder="Choose preset below or type custom genre..."
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {GENRE_PRESETS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, genre: g }))}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                            draft.genre === g
                              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-300/60'
                              : 'bg-[#08153d] text-blue-200/80 border-blue-400/25 hover:border-cyan-400/45'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100 mb-1.5">
                      <Calendar className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Release Year</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(TYER / ICRD)</span>
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={draft.year}
                      onChange={(e) => setDraft((prev) => ({ ...prev, year: e.target.value }))}
                      placeholder="2026"
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100 mb-1.5">
                      <Hash className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Track Number</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(TRCK / ITRK)</span>
                    </label>
                    <input
                      type="text"
                      maxLength={12}
                      value={draft.trackNumber}
                      onChange={(e) => setDraft((prev) => ({ ...prev, trackNumber: e.target.value }))}
                      placeholder="1"
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="flex items-center space-x-1.5 text-xs font-semibold text-blue-100 mb-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Comment / Script Notes</span>
                      <span className="text-[10px] font-mono text-cyan-300/80">(COMM / ICMT)</span>
                    </label>
                    <textarea
                      rows={2}
                      value={draft.comment}
                      onChange={(e) => setDraft((prev) => ({ ...prev, comment: e.target.value }))}
                      placeholder="Optional description, script line, or licensing notes..."
                      className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                {/* Custom TXXX Frames */}
                <div className="studio-well rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">
                      Custom ID3 User Tags <span className="font-mono text-cyan-300/80">(TXXX)</span>
                    </span>
                    <span className="text-[10px] text-blue-200/70">
                      {(draft.customTags ?? []).length} custom frame(s)
                    </span>
                  </div>

                  {(draft.customTags ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {(draft.customTags ?? []).map((tag) => (
                        <div
                          key={tag.key}
                          className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#071133] border border-blue-400/35 text-[11px]"
                        >
                          <span className="font-mono font-bold text-cyan-300">{tag.key}</span>
                          <span className="text-blue-200/70">=</span>
                          <span className="text-white font-medium">{tag.value}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                customTags: (prev.customTags ?? []).filter((t) => t.key !== tag.key),
                              }))
                            }
                            className="text-rose-300 hover:text-rose-200 ml-1"
                            aria-label={`Remove tag ${tag.key}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newTagKey}
                      onChange={(e) => setNewTagKey(e.target.value)}
                      placeholder="Tag key (e.g., COPYRIGHT)"
                      className="sm:w-44 bg-[#071133] border border-blue-400/30 rounded-xl px-3 py-2 text-xs text-white placeholder-blue-200/50 focus:outline-none focus:border-cyan-400"
                    />
                    <input
                      type="text"
                      value={newTagValue}
                      onChange={(e) => setNewTagValue(e.target.value)}
                      placeholder="Tag value (e.g., Creative Commons BY 4.0)"
                      className="flex-1 bg-[#071133] border border-blue-400/30 rounded-xl px-3 py-2 text-xs text-white placeholder-blue-200/50 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="px-3.5 py-2 rounded-xl bg-blue-600/40 hover:bg-blue-600/60 border border-cyan-400/45 text-xs font-bold text-white flex items-center justify-center space-x-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Tag</span>
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    className="flex-1 min-w-[170px] py-3 px-5 rounded-xl studio-cta text-white text-xs font-bold flex items-center justify-center space-x-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Metadata to History</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingWav}
                    onClick={() => void handleDownloadTaggedWav()}
                    className="py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 disabled:opacity-60 text-white text-xs font-bold flex items-center space-x-2 shadow-lg shadow-emerald-500/25 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>{exportingWav ? 'Embedding ID3...' : 'Download Tagged WAV'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMetadataJson}
                    className="py-3 px-4 rounded-xl bg-[#0b1b4f] hover:bg-[#13296e] border border-blue-400/40 text-blue-100 text-xs font-bold flex items-center space-x-1.5 transition-all"
                  >
                    <FileJson className="w-4 h-4 text-purple-300" />
                    <span>Export JSON</span>
                  </button>
                </div>
              </form>

              {/* Live ID3v2.3 Binary Frame Inspector */}
              <div className="studio-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center space-x-2">
                    <Binary className="w-4 h-4 text-cyan-300" />
                    <h4 className="text-xs font-extrabold text-white">
                      Live ID3v2.3 Tag Frame Inspector
                    </h4>
                  </div>
                  <span className="text-[11px] font-mono text-cyan-200/85">
                    {id3Preview.frames.length} frames · {id3Preview.bytes.length} bytes ID3v2.3 block
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-blue-400/20 text-blue-200/70">
                        <th className="py-1.5 pr-3 font-bold">Frame</th>
                        <th className="py-1.5 pr-3 font-bold">Field</th>
                        <th className="py-1.5 pr-3 font-bold">Value</th>
                        <th className="py-1.5 text-right font-bold">Size</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-400/10">
                      {id3Preview.frames.map((frame, i) => (
                        <tr key={`${frame.id}-${i}`} className="text-slate-100">
                          <td className="py-1.5 pr-3 font-mono font-bold text-cyan-300">{frame.id}</td>
                          <td className="py-1.5 pr-3 text-blue-200/85 whitespace-nowrap">{frame.label}</td>
                          <td className="py-1.5 pr-3 max-w-xs truncate">{frame.value}</td>
                          <td className="py-1.5 text-right font-mono text-blue-200/75 whitespace-nowrap">
                            {frame.size} B
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
