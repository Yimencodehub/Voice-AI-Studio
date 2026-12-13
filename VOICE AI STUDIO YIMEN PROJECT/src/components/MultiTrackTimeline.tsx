import React, { useState, useRef, useEffect } from 'react';
import {
  Layers,
  Mic,
  Music,
  Sparkles,
  Play,
  Square,
  Plus,
  Trash2,
  Download,
  Upload,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  Copy,
  GripVertical,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  DemoToast,
  TimelineClip,
  TimelinePresetId,
  TimelineTrackKind,
} from '../types';
import { renderTimelineMixToWav, triggerBlobDownload } from '../utils/audioDemo';

interface MultiTrackTimelineProps {
  activeVoiceTitle: string;
  activeVoiceSubtitle: string;
  activeVoiceDurationSec: number;
  activeVoiceAudioUrl?: string;
  onExportMixToHistory: (result: {
    title: string;
    audioUrl: string;
    durationSec: number;
  }) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

interface TrackSettings {
  id: TimelineTrackKind;
  label: string;
  muted: boolean;
  solo: boolean;
  volume: number; // 0 to 1
}

interface PaletteClipTemplate {
  id: string;
  track: TimelineTrackKind;
  title: string;
  subtitle: string;
  durationSec: number;
  presetId?: TimelinePresetId;
}

const TIMELINE_TOTAL_SEC = 24;

const PALETTE_ITEMS: PaletteClipTemplate[] = [
  {
    id: 'pal-music-lofi',
    track: 'music',
    title: 'Lo-Fi Chill Pad',
    subtitle: 'Background Beat',
    durationSec: 8,
    presetId: 'music-lofi',
  },
  {
    id: 'pal-music-uplift',
    track: 'music',
    title: 'Uplift Arp Bed',
    subtitle: 'Background Music',
    durationSec: 8,
    presetId: 'music-uplift',
  },
  {
    id: 'pal-music-ambient',
    track: 'music',
    title: 'Ambient Drone',
    subtitle: 'Soft Atmosphere',
    durationSec: 9,
    presetId: 'music-ambient',
  },
  {
    id: 'pal-sfx-chime',
    track: 'sfx',
    title: 'Intro Chime',
    subtitle: 'Bell Accent',
    durationSec: 1.8,
    presetId: 'sfx-chime',
  },
  {
    id: 'pal-sfx-whoosh',
    track: 'sfx',
    title: 'Whoosh Sweep',
    subtitle: 'Transition SFX',
    durationSec: 1.6,
    presetId: 'sfx-whoosh',
  },
  {
    id: 'pal-sfx-applause',
    track: 'sfx',
    title: 'Crowd Applause',
    subtitle: 'Audience SFX',
    durationSec: 2.5,
    presetId: 'sfx-applause',
  },
  {
    id: 'pal-sfx-bass',
    track: 'sfx',
    title: 'Sub Impact',
    subtitle: 'Bass Drop SFX',
    durationSec: 1.5,
    presetId: 'sfx-bass',
  },
];

const TRACK_STYLE: Record<
  TimelineTrackKind,
  {
    label: string;
    icon: typeof Mic;
    clipBg: string;
    clipSelected: string;
    badgeText: string;
    laneAccent: string;
  }
> = {
  voice: {
    label: 'Voice Track',
    icon: Mic,
    clipBg: 'bg-cyan-500/20 border-cyan-400/55 hover:border-cyan-300',
    clipSelected: 'ring-2 ring-cyan-300 bg-cyan-500/30',
    badgeText: 'text-cyan-300',
    laneAccent: 'text-cyan-300',
  },
  music: {
    label: 'Background Music',
    icon: Music,
    clipBg: 'bg-purple-500/20 border-purple-400/55 hover:border-purple-300',
    clipSelected: 'ring-2 ring-purple-300 bg-purple-500/30',
    badgeText: 'text-purple-300',
    laneAccent: 'text-purple-300',
  },
  sfx: {
    label: 'Sound Effects',
    icon: Sparkles,
    clipBg: 'bg-amber-500/20 border-amber-400/55 hover:border-amber-300',
    clipSelected: 'ring-2 ring-amber-300 bg-amber-500/30',
    badgeText: 'text-amber-300',
    laneAccent: 'text-amber-300',
  },
};

export const MultiTrackTimeline: React.FC<MultiTrackTimelineProps> = ({
  activeVoiceTitle,
  activeVoiceSubtitle,
  activeVoiceDurationSec,
  activeVoiceAudioUrl,
  onExportMixToHistory,
  notify,
}) => {
  const [tracks, setTracks] = useState<Record<TimelineTrackKind, TrackSettings>>({
    voice: { id: 'voice', label: 'Voice Track', muted: false, solo: false, volume: 1.0 },
    music: { id: 'music', label: 'Background Music', muted: false, solo: false, volume: 0.45 },
    sfx: { id: 'sfx', label: 'Sound Effects', muted: false, solo: false, volume: 0.75 },
  });

  const [clips, setClips] = useState<TimelineClip[]>([
    {
      id: 'tl-voice-init',
      track: 'voice',
      title: activeVoiceTitle || 'Lead Vocal Take',
      subtitle: activeVoiceSubtitle || 'Studio Voice',
      startSec: 1.25,
      durationSec: Math.max(2, Math.min(12, activeVoiceDurationSec || 6)),
      audioUrl: activeVoiceAudioUrl,
      seedText: activeVoiceTitle,
      baseFreq: 195,
    },
    {
      id: 'tl-music-init',
      track: 'music',
      title: 'Lo-Fi Chill Pad',
      subtitle: 'Background Beat',
      startSec: 0,
      durationSec: 10,
      presetId: 'music-lofi',
    },
    {
      id: 'tl-sfx-intro',
      track: 'sfx',
      title: 'Intro Chime',
      subtitle: 'Bell Accent',
      startSec: 0.25,
      durationSec: 1.8,
      presetId: 'sfx-chime',
    },
    {
      id: 'tl-sfx-outro',
      track: 'sfx',
      title: 'Whoosh Sweep',
      subtitle: 'Transition SFX',
      startSec: 7.5,
      durationSec: 1.6,
      presetId: 'sfx-whoosh',
    },
  ]);

  const [selectedClipId, setSelectedClipId] = useState<string | null>('tl-voice-init');
  const [dragOverTrack, setDragOverTrack] = useState<TimelineTrackKind | null>(null);
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [isPlayingMix, setIsPlayingMix] = useState<boolean>(false);
  const [isRenderingMix, setIsRenderingMix] = useState<boolean>(false);

  const mixAudioRef = useRef<HTMLAudioElement | null>(null);
  const mixTimerRef = useRef<number | null>(null);
  const uploadTrackInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetTrack, setUploadTargetTrack] = useState<TimelineTrackKind>('sfx');

  const dragPayloadRef = useRef<{
    type: 'clip' | 'palette';
    clipId?: string;
    grabOffsetSec?: number;
    template?: PaletteClipTemplate;
  } | null>(null);

  const stopMixPlayback = () => {
    if (mixTimerRef.current) {
      clearInterval(mixTimerRef.current);
      mixTimerRef.current = null;
    }
    if (mixAudioRef.current) {
      try {
        mixAudioRef.current.pause();
        mixAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      mixAudioRef.current = null;
    }
    setIsPlayingMix(false);
  };

  useEffect(() => {
    return () => {
      stopMixPlayback();
    };
  }, []);

  const hasSoloTrack = Object.values(tracks).some((t) => t.solo);

  const getAudibleItems = () => {
    return clips
      .filter((c) => {
        const cfg = tracks[c.track];
        if (cfg.muted) return false;
        if (hasSoloTrack && !cfg.solo) return false;
        return true;
      })
      .map((c) => ({
        startSec: c.startSec,
        durationSec: c.durationSec,
        volume: tracks[c.track].volume,
        audioUrl: c.audioUrl,
        presetId: c.presetId,
        seedText: c.seedText ?? c.title,
        baseFreq: c.baseFreq ?? 195,
      }));
  };

  const maxClipEndSec = clips.reduce(
    (max, c) => Math.max(max, c.startSec + c.durationSec),
    4
  );

  const handleTogglePlayMix = async () => {
    if (isPlayingMix) {
      stopMixPlayback();
      return;
    }
    const items = getAudibleItems();
    if (items.length === 0) {
      notify('Add or unmute at least one track clip to play the mix.', 'info');
      return;
    }

    setIsRenderingMix(true);
    try {
      const { blob, durationSec } = await renderTimelineMixToWav(items, maxClipEndSec);
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      mixAudioRef.current = audio;

      const startAt = Math.min(playheadSec, Math.max(0, durationSec - 0.2));
      audio.currentTime = startAt;
      setPlayheadSec(startAt);
      setIsPlayingMix(true);

      mixTimerRef.current = window.setInterval(() => {
        if (!mixAudioRef.current) return;
        const t = mixAudioRef.current.currentTime;
        setPlayheadSec(t);
        if (t >= durationSec || mixAudioRef.current.ended) {
          stopMixPlayback();
          setPlayheadSec(0);
        }
      }, 60);

      audio.onended = () => {
        stopMixPlayback();
        setPlayheadSec(0);
        URL.revokeObjectURL(url);
      };

      await audio.play();
    } catch {
      stopMixPlayback();
      notify('Unable to play timeline mix in this browser.', 'error');
    } finally {
      setIsRenderingMix(false);
    }
  };

  const handleExportMixdown = async (downloadAlso: boolean) => {
    const items = getAudibleItems();
    if (items.length === 0) {
      notify('Add or unmute at least one clip before exporting the mix.', 'info');
      return;
    }
    setIsRenderingMix(true);
    try {
      const { blob, durationSec } = await renderTimelineMixToWav(items, maxClipEndSec);
      const url = URL.createObjectURL(blob);
      const title = `${activeVoiceTitle || 'Voiceover'} Multi-Track Mix`;
      onExportMixToHistory({ title, audioUrl: url, durationSec });
      if (downloadAlso) {
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        triggerBlobDownload(blob, `${slug}.wav`);
        notify(`Rendered and downloaded "${title}.wav" (${durationSec.toFixed(1)}s)!`, 'success');
      } else {
        notify(`Saved multi-track mix "${title}" (${durationSec.toFixed(1)}s) to History!`, 'success');
      }
    } catch {
      notify('Failed to mixdown multi-track timeline.', 'error');
    } finally {
      setIsRenderingMix(false);
    }
  };

  const snapQuarterSec = (sec: number) => Math.round(sec * 4) / 4;

  const findNextFreeStart = (track: TimelineTrackKind, durSec: number) => {
    const laneClips = clips.filter((c) => c.track === track);
    if (laneClips.length === 0) return 0;
    const latestEnd = laneClips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    return Math.min(Math.max(0, TIMELINE_TOTAL_SEC - durSec), snapQuarterSec(latestEnd));
  };

  const addTemplateClipToTrack = (tpl: PaletteClipTemplate, startSec?: number) => {
    const start =
      startSec !== undefined
        ? Math.max(0, Math.min(TIMELINE_TOTAL_SEC - tpl.durationSec, snapQuarterSec(startSec)))
        : findNextFreeStart(tpl.track, tpl.durationSec);
    const created: TimelineClip = {
      id: `tl-${tpl.track}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      track: tpl.track,
      title: tpl.title,
      subtitle: tpl.subtitle,
      startSec: start,
      durationSec: tpl.durationSec,
      presetId: tpl.presetId,
    };
    setClips((prev) => [...prev, created]);
    setSelectedClipId(created.id);
  };

  const addActiveVoiceClip = () => {
    const dur = Math.max(2, Math.min(12, activeVoiceDurationSec || 6));
    const start = findNextFreeStart('voice', dur);
    const created: TimelineClip = {
      id: `tl-voice-${Date.now()}`,
      track: 'voice',
      title: activeVoiceTitle || 'Voice Take',
      subtitle: activeVoiceSubtitle || 'Studio Vocal',
      startSec: start,
      durationSec: dur,
      audioUrl: activeVoiceAudioUrl,
      seedText: activeVoiceTitle,
      baseFreq: 195,
    };
    setClips((prev) => [...prev, created]);
    setSelectedClipId(created.id);
    notify(`Layered "${created.title}" onto Voice Track at ${start.toFixed(2)}s.`, 'success');
  };

  const handleUploadCustomTrackClip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
    const probe = new Audio(url);
    const insertWithDuration = (durSec: number) => {
      const clampedDur = Math.max(1, Math.min(TIMELINE_TOTAL_SEC, Number(durSec.toFixed(2))));
      const start = findNextFreeStart(uploadTargetTrack, clampedDur);
      const created: TimelineClip = {
        id: `tl-up-${Date.now()}`,
        track: uploadTargetTrack,
        title: cleanTitle,
        subtitle: 'Custom Audio',
        startSec: start,
        durationSec: clampedDur,
        audioUrl: url,
      };
      setClips((prev) => [...prev, created]);
      setSelectedClipId(created.id);
      notify(`Added "${cleanTitle}" to ${TRACK_STYLE[uploadTargetTrack].label}.`, 'success');
    };
    probe.onloadedmetadata = () => {
      insertWithDuration(Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 4);
    };
    probe.onerror = () => insertWithDuration(4);
    e.target.value = '';
  };

  const handleLaneDrop = (e: React.DragEvent<HTMLDivElement>, targetTrack: TimelineTrackKind) => {
    e.preventDefault();
    setDragOverTrack(null);
    const payload = dragPayloadRef.current;
    if (!payload) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const pointerSec = (relX / Math.max(1, rect.width)) * TIMELINE_TOTAL_SEC;

    if (payload.type === 'palette' && payload.template) {
      const tpl = payload.template;
      const startSec = Math.max(
        0,
        Math.min(TIMELINE_TOTAL_SEC - tpl.durationSec, snapQuarterSec(pointerSec))
      );
      const created: TimelineClip = {
        id: `tl-${targetTrack}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        track: targetTrack,
        title: tpl.title,
        subtitle: tpl.subtitle,
        startSec,
        durationSec: tpl.durationSec,
        presetId: tpl.presetId,
      };
      setClips((prev) => [...prev, created]);
      setSelectedClipId(created.id);
    } else if (payload.type === 'clip' && payload.clipId) {
      const grabOffset = payload.grabOffsetSec ?? 0;
      setClips((prev) =>
        prev.map((c) => {
          if (c.id !== payload.clipId) return c;
          const nextStart = Math.max(
            0,
            Math.min(TIMELINE_TOTAL_SEC - c.durationSec, snapQuarterSec(pointerSec - grabOffset))
          );
          return {
            ...c,
            track: targetTrack,
            startSec: nextStart,
          };
        })
      );
    }

    dragPayloadRef.current = null;
  };

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;

  const nudgeSelectedClip = (deltaSec: number) => {
    if (!selectedClip) return;
    setClips((prev) =>
      prev.map((c) => {
        if (c.id !== selectedClip.id) return c;
        const next = Math.max(
          0,
          Math.min(TIMELINE_TOTAL_SEC - c.durationSec, snapQuarterSec(c.startSec + deltaSec))
        );
        return { ...c, startSec: next };
      })
    );
  };

  const duplicateSelectedClip = () => {
    if (!selectedClip) return;
    const nextStart = Math.max(
      0,
      Math.min(
        TIMELINE_TOTAL_SEC - selectedClip.durationSec,
        snapQuarterSec(selectedClip.startSec + selectedClip.durationSec + 0.25)
      )
    );
    const copy: TimelineClip = {
      ...selectedClip,
      id: `tl-copy-${Date.now()}`,
      startSec: nextStart,
    };
    setClips((prev) => [...prev, copy]);
    setSelectedClipId(copy.id);
  };

  const deleteSelectedClip = () => {
    if (!selectedClip) return;
    setClips((prev) => prev.filter((c) => c.id !== selectedClip.id));
    setSelectedClipId(null);
  };

  const rulerTicks = [0, 3, 6, 9, 12, 15, 18, 21, 24];

  return (
    <div className="studio-card rounded-3xl p-6 space-y-5 border border-blue-400/30">
      {/* Header & Transport Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500/25 to-purple-600/25 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Multi-Track Voiceover Timeline</h3>
            <p className="text-xs text-blue-200/75">
              Drag and drop clips onto Voice, Background Music, and Sound Effects lanes to sequence and layer your mix.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isRenderingMix}
            onClick={() => void handleTogglePlayMix()}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all whitespace-nowrap shrink-0 ${
              isPlayingMix
                ? 'bg-rose-500/25 border border-rose-400/50 text-rose-100'
                : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
            }`}
          >
            {isRenderingMix && !isPlayingMix ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPlayingMix ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{isPlayingMix ? 'Stop Mix' : 'Play Mix'}</span>
          </button>

          <button
            type="button"
            disabled={isRenderingMix}
            onClick={() => void handleExportMixdown(false)}
            className="px-3.5 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-xs font-semibold text-cyan-200 flex items-center space-x-1.5 transition-all whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Save Mix to History</span>
          </button>

          <button
            type="button"
            disabled={isRenderingMix}
            onClick={() => void handleExportMixdown(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-xs font-bold text-emerald-100 flex items-center space-x-1.5 transition-all whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Mix WAV</span>
          </button>
        </div>
      </div>

      {/* Draggable Asset & Clip Palette */}
      <div className="studio-well rounded-2xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-blue-100">
            Clip Library — Drag onto any track or click to layer
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addActiveVoiceClip}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold flex items-center space-x-1.5 transition-all"
            >
              <Plus className="w-3 h-3" />
              <span>Layer Active Voice ({activeVoiceTitle})</span>
            </button>

            <input
              ref={uploadTrackInputRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadCustomTrackClip}
              className="hidden"
            />
            <div className="flex items-center space-x-1 bg-[#071133] border border-blue-400/30 rounded-lg p-0.5">
              <select
                value={uploadTargetTrack}
                onChange={(e) => setUploadTargetTrack(e.target.value as TimelineTrackKind)}
                className="bg-transparent text-[11px] text-blue-100 px-2 py-1 focus:outline-none"
                aria-label="Target lane for custom upload"
              >
                <option value="voice" className="bg-[#0a1642]">
                  Voice
                </option>
                <option value="music" className="bg-[#0a1642]">
                  Music
                </option>
                <option value="sfx" className="bg-[#0a1642]">
                  SFX
                </option>
              </select>
              <button
                type="button"
                onClick={() => uploadTrackInputRef.current?.click()}
                className="px-2.5 py-1 rounded-md bg-blue-600/30 hover:bg-blue-600/50 text-cyan-200 text-[11px] font-semibold flex items-center space-x-1"
              >
                <Upload className="w-3 h-3" />
                <span>Add Audio File</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PALETTE_ITEMS.map((tpl) => {
            const st = TRACK_STYLE[tpl.track];
            const Icon = st.icon;
            return (
              <div
                key={tpl.id}
                draggable
                onDragStart={() => {
                  dragPayloadRef.current = { type: 'palette', template: tpl };
                }}
                onDragEnd={() => {
                  dragPayloadRef.current = null;
                  setDragOverTrack(null);
                }}
                onClick={() => addTemplateClipToTrack(tpl)}
                className={`cursor-grab active:cursor-grabbing select-none px-3 py-1.5 rounded-xl border text-xs flex items-center space-x-2 transition-all ${st.clipBg}`}
                title="Drag onto timeline or click to insert"
              >
                <GripVertical className="w-3 h-3 text-blue-200/60" />
                <Icon className={`w-3.5 h-3.5 ${st.badgeText}`} />
                <span className="font-semibold text-white">{tpl.title}</span>
                <span className="text-[10px] font-mono tabular-nums text-blue-200/75">
                  {tpl.durationSec}s
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Clip Inspector Strip */}
      {selectedClip && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#071133] border border-blue-400/25 text-xs">
          <div className="flex items-center space-x-2 min-w-0">
            <span className={`font-bold ${TRACK_STYLE[selectedClip.track].badgeText}`}>
              {TRACK_STYLE[selectedClip.track].label}:
            </span>
            <span className="font-semibold text-white truncate">{selectedClip.title}</span>
            <span className="text-blue-200/70 font-mono tabular-nums">
              {selectedClip.startSec.toFixed(2)}s –{' '}
              {(selectedClip.startSec + selectedClip.durationSec).toFixed(2)}s
            </span>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => nudgeSelectedClip(-0.5)}
              className="px-2 py-1 rounded-lg studio-well hover:border-cyan-400/50 text-blue-100 flex items-center space-x-1"
              title="Move earlier by 0.5s"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>-0.5s</span>
            </button>
            <button
              type="button"
              onClick={() => nudgeSelectedClip(0.5)}
              className="px-2 py-1 rounded-lg studio-well hover:border-cyan-400/50 text-blue-100 flex items-center space-x-1"
              title="Move later by 0.5s"
            >
              <span>+0.5s</span>
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={duplicateSelectedClip}
              className="px-2.5 py-1 rounded-lg studio-well hover:border-cyan-400/50 text-cyan-200 flex items-center space-x-1"
              title="Duplicate clip"
            >
              <Copy className="w-3 h-3" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={deleteSelectedClip}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 flex items-center space-x-1"
              title="Remove clip from timeline"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}

      {/* Timeline Grid (Track Headers + Time Ruler + 3 Sequencer Lanes) */}
      <div className="rounded-2xl border border-blue-400/25 bg-[#060f2e] overflow-x-auto">
        <div className="min-w-[760px]">
          {/* Ruler Header Row */}
          <div className="grid grid-cols-[200px_1fr] border-b border-blue-400/20 bg-[#08153d]">
            <div className="px-4 py-2.5 flex items-center justify-between border-r border-blue-400/20 text-[11px] font-mono tabular-nums text-cyan-300">
              <span>Playhead</span>
              <span>
                {playheadSec.toFixed(1)}s / {Math.max(maxClipEndSec, 10).toFixed(1)}s
              </span>
            </div>

            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                const sec = snapQuarterSec((relX / Math.max(1, rect.width)) * TIMELINE_TOTAL_SEC);
                setPlayheadSec(sec);
              }}
              className="relative h-9 cursor-pointer select-none"
              title="Click ruler to seek playhead"
            >
              {rulerTicks.map((tick) => {
                const leftPct = (tick / TIMELINE_TOTAL_SEC) * 100;
                return (
                  <div
                    key={tick}
                    style={{ left: `${leftPct}%` }}
                    className="absolute top-0 bottom-0 border-l border-blue-400/20 pl-1 flex items-center text-[10px] font-mono tabular-nums text-blue-200/70"
                  >
                    {tick}s
                  </div>
                );
              })}

              <div
                style={{ left: `${Math.min(100, (playheadSec / TIMELINE_TOTAL_SEC) * 100)}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)] pointer-events-none"
              />
            </div>
          </div>

          {/* Track Lanes */}
          {(['voice', 'music', 'sfx'] as TimelineTrackKind[]).map((trackKey) => {
            const cfg = tracks[trackKey];
            const st = TRACK_STYLE[trackKey];
            const Icon = st.icon;
            const laneClips = clips.filter((c) => c.track === trackKey);
            const isActiveLane = !cfg.muted && (!hasSoloTrack || cfg.solo);

            return (
              <div
                key={trackKey}
                className="grid grid-cols-[200px_1fr] border-b last:border-b-0 border-blue-400/15"
              >
                {/* Track Mixer Controls */}
                <div className="px-3 py-3 border-r border-blue-400/20 bg-[#081337] space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${st.laneAccent}`} />
                      <span className="text-xs font-bold text-white truncate">{st.label}</span>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setTracks((prev) => ({
                            ...prev,
                            [trackKey]: { ...prev[trackKey], muted: !prev[trackKey].muted },
                          }))
                        }
                        className={`w-6 h-6 rounded text-[10px] font-bold border transition-all ${
                          cfg.muted
                            ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                            : 'bg-[#0c1b4d] border-blue-400/25 text-blue-200/75 hover:text-white'
                        }`}
                        title="Mute track"
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTracks((prev) => ({
                            ...prev,
                            [trackKey]: { ...prev[trackKey], solo: !prev[trackKey].solo },
                          }))
                        }
                        className={`w-6 h-6 rounded text-[10px] font-bold border transition-all ${
                          cfg.solo
                            ? 'bg-amber-500/30 border-amber-400 text-amber-100'
                            : 'bg-[#0c1b4d] border-blue-400/25 text-blue-200/75 hover:text-white'
                        }`}
                        title="Solo track"
                      >
                        S
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {cfg.muted || cfg.volume === 0 ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-blue-200/75 shrink-0" />
                    )}
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={cfg.volume}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setTracks((prev) => ({
                          ...prev,
                          [trackKey]: { ...prev[trackKey], volume: v },
                        }));
                      }}
                      className="w-full accent-cyan-400 h-1 cursor-pointer"
                      aria-label={`${st.label} volume`}
                    />
                    <span className="text-[10px] font-mono tabular-nums text-blue-200/80 w-7 text-right">
                      {Math.round(cfg.volume * 100)}
                    </span>
                  </div>
                </div>

                {/* Dropzone Track Sequencer */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverTrack !== trackKey) setDragOverTrack(trackKey);
                  }}
                  onDragLeave={() => {
                    if (dragOverTrack === trackKey) setDragOverTrack(null);
                  }}
                  onDrop={(e) => handleLaneDrop(e, trackKey)}
                  className={`relative h-[74px] transition-colors ${
                    dragOverTrack === trackKey
                      ? 'bg-cyan-500/15'
                      : isActiveLane
                      ? 'bg-[#060f2e]'
                      : 'bg-[#050b22]/80 opacity-55'
                  }`}
                >
                  {/* Vertical Grid Lines */}
                  {rulerTicks.map((tick) => (
                    <div
                      key={tick}
                      style={{ left: `${(tick / TIMELINE_TOTAL_SEC) * 100}%` }}
                      className="absolute top-0 bottom-0 border-l border-blue-400/10 pointer-events-none"
                    />
                  ))}

                  {/* Playhead Cursor Line */}
                  <div
                    style={{ left: `${Math.min(100, (playheadSec / TIMELINE_TOTAL_SEC) * 100)}%` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-cyan-400/80 pointer-events-none z-20"
                  />

                  {laneClips.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="text-[11px] text-blue-200/40">
                        Drop {st.label.toLowerCase()} clips here
                      </span>
                    </div>
                  )}

                  {laneClips.map((clip) => {
                    const leftPct = (clip.startSec / TIMELINE_TOTAL_SEC) * 100;
                    const widthPct = Math.max(4, (clip.durationSec / TIMELINE_TOTAL_SEC) * 100);
                    const isSelected = selectedClipId === clip.id;
                    return (
                      <div
                        key={clip.id}
                        draggable
                        onDragStart={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const grabRatio =
                            (e.clientX - rect.left) / Math.max(1, rect.width);
                          dragPayloadRef.current = {
                            type: 'clip',
                            clipId: clip.id,
                            grabOffsetSec: grabRatio * clip.durationSec,
                          };
                          setSelectedClipId(clip.id);
                        }}
                        onDragEnd={() => {
                          dragPayloadRef.current = null;
                          setDragOverTrack(null);
                        }}
                        onClick={() => setSelectedClipId(clip.id)}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-2 bottom-2 rounded-xl border px-2 py-1.5 cursor-grab active:cursor-grabbing select-none overflow-hidden flex flex-col justify-between transition-shadow z-10 ${
                          st.clipBg
                        } ${isSelected ? st.clipSelected : ''}`}
                        title={`${clip.title} (${clip.startSec.toFixed(2)}s – ${(
                          clip.startSec + clip.durationSec
                        ).toFixed(2)}s)`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-white truncate">
                            {clip.title}
                          </span>
                          <span className="text-[9px] font-mono tabular-nums text-blue-100/80 shrink-0">
                            {clip.durationSec.toFixed(1)}s
                          </span>
                        </div>
                        {/* Mini Clip Waveform Bars */}
                        <div className="flex items-end space-x-0.5 h-3 opacity-80">
                          {Array.from({ length: 16 }).map((_, idx) => (
                            <span
                              key={idx}
                              style={{
                                height: `${30 + Math.abs(Math.sin(idx * 1.3 + clip.startSec)) * 70}%`,
                              }}
                              className="flex-1 rounded-full bg-white/60"
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
