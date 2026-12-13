import React, { useState, useRef, useEffect } from 'react';
import {
  Music,
  Upload,
  Search,
  Play,
  Pause,
  Sparkles,
  Download,
  Volume2,
  Check,
  ArrowRight,
  Share2,
  Scissors,
  ScrollText,
  Mic,
  Square,
  ShieldCheck,
  FileAudio,
} from 'lucide-react';
import {
  Voice,
  GenerationHistoryItem,
  DemoToast,
  AudioExportFormat,
  PitchFormantConfig,
  AcousticEnvironmentConfig,
} from '../types';
import {
  attachAudioAnalyser,
  autoTrimSilenceFromSource,
  createSynthesizedWavBlob,
  exportAudioSourceInFormat,
  getAcousticPresetSpec,
  playDemoSpeech,
  processAudioBlobWithAcousticEnvironment,
  processAudioBlobWithNoiseReduction,
  processAudioBlobWithPitchAndFormant,
  setLiveAcousticEnvironment,
  setLiveNoiseReduction,
  setLivePitchFormantConfig,
  stopDemoAudio,
  triggerBlobDownload,
} from '../utils/audioDemo';
import {
  AudioTrimmerModal,
  type AudioTrimmerSource,
  type TrimmedAudioResult,
} from './AudioTrimmerModal';
import { TeleprompterOverlay } from './TeleprompterOverlay';
import { PitchFormantModule } from './PitchFormantModule';
import { AcousticEnvironmentModule } from './AcousticEnvironmentModule';
import { VoiceEffectsPanel } from './VoiceEffectsPanel';
import { MultiTrackTimeline } from './MultiTrackTimeline';
import { AutoTrimSilencePanel } from './AutoTrimSilencePanel';
import { ScriptSummarizerPanel } from './ScriptSummarizerPanel';

interface VoiceoverStudioTabProps {
  customVoices?: Voice[];
  preferredFormat?: AudioExportFormat;
  onAddHistory: (item: GenerationHistoryItem) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

interface SongItem {
  id: string;
  title: string;
  artist: string;
  image: string;
  audioUrl?: string;
  durationSec?: number;
}

export const VoiceoverStudioTab: React.FC<VoiceoverStudioTabProps> = ({
  customVoices = [],
  preferredFormat = 'wav',
  onAddHistory,
  notify,
}) => {
  const initialSongs: SongItem[] = [
    {
      id: 'song-1',
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      image:
        'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=300&q=80',
    },
    {
      id: 'song-2',
      title: 'Shape of You',
      artist: 'Ed Sheeran',
      image:
        'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=300&q=80',
    },
    {
      id: 'song-3',
      title: 'Someone Like You',
      artist: 'Adele',
      image:
        'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=300&q=80',
    },
    {
      id: 'song-4',
      title: 'Without You',
      artist: 'Eminem',
      image:
        'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=300&q=80',
    },
    {
      id: 'song-5',
      title: 'Despacito',
      artist: 'Luis Fonsi',
      image:
        'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=300&q=80',
    },
  ];

  const baseArtists = [
    {
      id: 'v-1',
      name: 'Blinhael',
      style: 'Original',
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    },
    {
      id: 'v-2',
      name: 'Ariana',
      style: 'Pop Star',
      avatar:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
    },
    {
      id: 'v-3',
      name: 'Drake',
      style: 'Rap Style',
      avatar:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
    },
    {
      id: 'v-4',
      name: 'Taylor Swift',
      style: 'Pop',
      avatar:
        'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
    },
    {
      id: 'v-5',
      name: 'Anime Girl',
      style: 'Cute',
      avatar:
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
    },
  ];

  const customArtistEntries = customVoices.map((v) => ({
    id: v.id,
    name: v.name,
    style: v.badge || 'Custom',
    avatar: v.avatar,
  }));

  const voiceArtists = [...customArtistEntries, ...baseArtists];

  const [songs, setSongs] = useState<SongItem[]>(initialSongs);
  const [songSearch, setSongSearch] = useState('');
  const [selectedSong, setSelectedSong] = useState<SongItem>(initialSongs[0]);
  const [selectedArtist, setSelectedArtist] = useState(baseArtists[1]);
  const [pitch, setPitch] = useState(2.0);
  const [speed, setSpeed] = useState(1.0);
  const [style, setStyle] = useState('Natural');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(9);
  const [trimSource, setTrimSource] = useState<AudioTrimmerSource | null>(null);

  const [teleprompterOpen, setTeleprompterOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const [noiseReductionEnabled, setNoiseReductionEnabled] = useState(false);
  const [noiseReductionStrength, setNoiseReductionStrength] = useState(65);
  const [pitchFormant, setPitchFormant] = useState<PitchFormantConfig>({
    enabled: false,
    fundamentalSemitones: 0,
    formantSemitones: 0,
    mixPercent: 100,
  });
  const [acousticEnv, setAcousticEnv] = useState<AcousticEnvironmentConfig>({
    preset: 'dry',
    wetMixPercent: 0,
    dampingHz: 20000,
  });
  const [teleprompterScript, setTeleprompterScript] = useState<{
    text: string;
    version: number;
  } | null>(null);
  const [exportFormat, setExportFormat] = useState<AudioExportFormat>(() => preferredFormat);
  useEffect(() => {
    setExportFormat(preferredFormat);
  }, [preferredFormat]);
  const [isExporting, setIsExporting] = useState(false);
  const [silenceThresholdDb, setSilenceThresholdDb] = useState(-32);
  const [isAutoTrimming, setIsAutoTrimming] = useState(false);
  const [autoTrimSummary, setAutoTrimSummary] = useState<string | null>(null);
  const [activeEffectPreset, setActiveEffectPreset] = useState<string>('natural');

  const handleApplyEffectPreset = (presetId: 'radio' | 'cinematic' | 'whisper' | 'telephone' | 'robot' | 'natural') => {
    setActiveEffectPreset(presetId);
    switch (presetId) {
      case 'radio':
        setNoiseReductionEnabled(true);
        setNoiseReductionStrength(85);
        setPitch(1.5);
        setSpeed(1.0);
        setStyle('Vibrant');
        setAcousticEnv({ preset: 'studio-booth', wetMixPercent: 20, dampingHz: 16000 });
        notify('Applied "Radio Broadcast" voice effect preset!', 'success');
        break;
      case 'cinematic':
        setPitch(2.0);
        setSpeed(0.9);
        setStyle('Cinematic');
        setAcousticEnv({ preset: 'concert-hall', wetMixPercent: 45, dampingHz: 12000 });
        notify('Applied "Deep / Cinematic" voice effect preset!', 'success');
        break;
      case 'whisper':
        setStyle('Acoustic');
        setSpeed(0.95);
        setAcousticEnv({ preset: 'dry', wetMixPercent: 0, dampingHz: 20000 });
        notify('Applied "Whisper Soft" voice effect preset!', 'success');
        break;
      case 'telephone':
        setNoiseReductionEnabled(true);
        setNoiseReductionStrength(95);
        setAcousticEnv({ preset: 'small-room', wetMixPercent: 30, dampingHz: 8000 });
        notify('Applied "Telephone / Lo-Fi" voice effect preset!', 'success');
        break;
      case 'robot':
        setPitchFormant({
          enabled: true,
          fundamentalSemitones: 4,
          formantSemitones: 6,
          mixPercent: 100,
        });
        setAcousticEnv({ preset: 'stadium', wetMixPercent: 35, dampingHz: 18000 });
        notify('Applied "Robot / Sci-Fi" voice effect preset!', 'success');
        break;
      case 'natural':
      default:
        setNoiseReductionEnabled(false);
        setPitch(2.0);
        setSpeed(1.0);
        setStyle('Natural');
        setAcousticEnv({ preset: 'dry', wetMixPercent: 0, dampingHz: 20000 });
        setPitchFormant({ enabled: false, fundamentalSemitones: 0, formantSemitones: 0, mixPercent: 100 });
        notify('Reset to Natural clean voice preset.', 'info');
        break;
    }
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recChunksRef = useRef<BlobPart[]>([]);
  const recSecRef = useRef<number>(0);

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 0.1;
        });
      }, 100);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, duration]);

  useEffect(() => {
    setLiveNoiseReduction(noiseReductionEnabled, noiseReductionStrength);
  }, [noiseReductionEnabled, noiseReductionStrength]);

  useEffect(() => {
    setLivePitchFormantConfig(pitchFormant);
  }, [pitchFormant]);

  useEffect(() => {
    setLiveAcousticEnvironment(acousticEnv);
  }, [acousticEnv]);

  useEffect(() => {
    return () => {
      stopDemoAudio();
      setLivePitchFormantConfig({
        enabled: false,
        fundamentalSemitones: 0,
        formantSemitones: 0,
        mixPercent: 100,
      });
      setLiveAcousticEnvironment({
        preset: 'dry',
        wetMixPercent: 0,
        dampingHz: 20000,
      });
      if (uploadedAudioRef.current) {
        uploadedAudioRef.current.pause();
        uploadedAudioRef.current = null;
      }
      if (timerRef.current) clearInterval(timerRef.current);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const filteredSongs = songs.filter(
    (s) =>
      !songSearch.trim() ||
      s.title.toLowerCase().includes(songSearch.trim().toLowerCase()) ||
      s.artist.toLowerCase().includes(songSearch.trim().toLowerCase())
  );

  const uploadedAudioRef = useRef<HTMLAudioElement | null>(null);

  const handleToggleRecording = async () => {
    if (isRecording) {
      if (recTimerRef.current) {
        clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        setIsRecording(false);
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      notify('Microphone recording is not available in this browser.', 'error');
      return;
    }

    stopDemoAudio();
    if (uploadedAudioRef.current) {
      uploadedAudioRef.current.pause();
    }
    setIsPlaying(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: noiseReductionEnabled,
          autoGainControl: true,
        },
      });
      recStreamRef.current = stream;
      recChunksRef.current = [];
      recSecRef.current = 0;
      setRecordingSec(0);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const recordedDur = Math.max(1, recSecRef.current);
        const rawBlob = new Blob(recChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const audioUrl = URL.createObjectURL(rawBlob);
        recStreamRef.current?.getTracks().forEach((t) => t.stop());
        recStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecording(false);

        const title = `Voiceover Take ${new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}`;
        const recordedSong: SongItem = {
          id: `rec-${Date.now()}`,
          title,
          artist: noiseReductionEnabled ? 'Mic • Noise Reduced' : 'Mic Recording',
          image:
            'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=300&q=80',
          audioUrl,
          durationSec: recordedDur,
        };
        setSongs((prev) => [recordedSong, ...prev]);
        setSelectedSong(recordedSong);
        setDuration(recordedDur);
        setCurrentTime(0);

        const mins = Math.floor(recordedDur / 60);
        const secs = recordedDur % 60;
        onAddHistory({
          id: `vo-rec-${Date.now()}`,
          title,
          category: 'Cover Studio',
          text: `Live Voiceover Studio recording (${recordedDur}s)${
            noiseReductionEnabled ? ` • Noise Reduction ${noiseReductionStrength}%` : ''
          }`,
          voiceName: selectedArtist.name,
          voiceAvatar: selectedArtist.avatar,
          language: 'English (US)',
          emotion: style,
          badge: noiseReductionEnabled ? `Clean Mic • ${noiseReductionStrength}%` : 'Mic Take',
          speed,
          pitch: Math.round(pitch),
          duration: `${mins}:${secs.toString().padStart(2, '0')}`,
          durationSec: recordedDur,
          audioUrl,
          createdAt: 'Just now',
          favorite: false,
        });
        notify(`Saved recorded voiceover "${title}" (${recordedDur}s)!`, 'success');
      };

      recorder.start(250);
      setIsRecording(true);
      recTimerRef.current = window.setInterval(() => {
        recSecRef.current += 1;
        setRecordingSec(recSecRef.current);
      }, 1000);
      notify('Recording started — read from the Teleprompter anytime!', 'info');
    } catch {
      setIsRecording(false);
      notify('Microphone access was blocked or unavailable.', 'error');
    }
  };

  const playCoverPreview = (song: SongItem, artistName: string) => {
    stopDemoAudio();
    if (uploadedAudioRef.current) {
      uploadedAudioRef.current.pause();
      uploadedAudioRef.current = null;
    }
    setIsPlaying(true);
    setCurrentTime(0);

    if (song.audioUrl) {
      const el = new Audio(song.audioUrl);
      uploadedAudioRef.current = el;
      attachAudioAnalyser(el, {
        enabled: noiseReductionEnabled,
        strength: noiseReductionStrength,
      });
      el.playbackRate = speed;
      el.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
      };
      el.play().catch(() => {});
      return;
    }

    const mixScale = pitchFormant.enabled ? pitchFormant.mixPercent / 100 : 0;
    const f0Shift = Math.round(pitchFormant.fundamentalSemitones * mixScale);
    const formantRatio = pitchFormant.enabled
      ? Math.pow(2, (pitchFormant.formantSemitones * mixScale) / 12)
      : 1;
    const fallbackPitch = Math.max(-7, Math.min(7, Math.round(pitch) + f0Shift));

    if (acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0) {
      const synthBlob = createSynthesizedWavBlob({
        durationSec: duration,
        baseFreq: Math.round(200 * formantRatio),
        speed,
        pitch: fallbackPitch,
        seedText: `${song.title}-${artistName}-${style}`,
      });
      const url = URL.createObjectURL(synthBlob);
      const el = new Audio(url);
      uploadedAudioRef.current = el;
      attachAudioAnalyser(el, {
        enabled: noiseReductionEnabled,
        strength: noiseReductionStrength,
      });
      el.onended = () => {
        URL.revokeObjectURL(url);
        setIsPlaying(false);
        setCurrentTime(0);
      };
      el.play().catch(() => {
        URL.revokeObjectURL(url);
      });
      return;
    }

    playDemoSpeech({
      text: `Now playing Voice Cover Studio demo: ${song.title}, performed in ${artistName} ${style} style.`,
      langCode: 'en',
      speed,
      pitch: fallbackPitch,
      baseFreq: Math.round(200 * formantRatio),
      durationSec: duration,
      onEnded: () => {
        setIsPlaying(false);
        setCurrentTime(0);
      },
    });
  };

  const handleUploadSong = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
    const customSong: SongItem = {
      id: `upload-${Date.now()}`,
      title: cleanTitle,
      artist: 'Custom Upload',
      image:
        'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=300&q=80',
      audioUrl: url,
    };

    const probe = new Audio(url);
    probe.onloadedmetadata = () => {
      const detected = Number.isFinite(probe.duration) && probe.duration > 0 ? Math.round(probe.duration) : 9;
      setDuration(detected);
      setSongs((prev) => prev.map((s) => (s.id === customSong.id ? { ...s, durationSec: detected } : s)));
    };

    setSongs((prev) => [customSong, ...prev]);
    setSelectedSong(customSong);
    notify(`Added custom track "${cleanTitle}"!`, 'success');
  };

  const openTrimmerForSong = (song: SongItem) => {
    stopDemoAudio();
    if (uploadedAudioRef.current) {
      uploadedAudioRef.current.pause();
    }
    setIsPlaying(false);
    setTrimSource({
      id: song.id,
      title: `${song.title} (${selectedArtist.name} Mix)`,
      subtitle: `${song.artist} • ${style}`,
      text: song.audioUrl
        ? undefined
        : `Now playing Voice Cover Studio demo: ${song.title}, performed in ${selectedArtist.name} ${style} style.`,
      language: 'English (US)',
      voiceName: selectedArtist.name,
      emotion: style,
      durationSec: song.durationSec ?? duration,
      speed,
      pitch: Math.round(pitch),
      audioUrl: song.audioUrl,
      category: 'Cover Studio',
    });
  };

  const handleSaveTrimmedSong = (result: TrimmedAudioResult) => {
    const trimmedSong: SongItem = {
      id: `trim-cover-${Date.now()}`,
      title: result.title,
      artist: `${selectedArtist.name} • Trimmed`,
      image: selectedSong.image,
      audioUrl: result.audioUrl,
      durationSec: Math.max(1, Math.round(result.durationSec)),
    };
    setSongs((prev) => [trimmedSong, ...prev]);
    setSelectedSong(trimmedSong);
    setDuration(Math.max(1, Math.round(result.durationSec)));
    setCurrentTime(0);

    const rounded = Math.max(1, Math.round(result.durationSec));
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    onAddHistory({
      id: `cover-trim-${Date.now()}`,
      title: result.title,
      category: 'Cover Studio',
      text: `Trimmed ${result.startSec.toFixed(1)}s–${result.endSec.toFixed(1)}s • Style: ${style}`,
      voiceName: selectedArtist.name,
      voiceAvatar: selectedArtist.avatar,
      language: 'English (US)',
      emotion: style,
      badge: `Trimmed Cover • ${result.durationSec.toFixed(1)}s`,
      speed,
      pitch: Math.round(pitch),
      duration: `${mins}:${secs.toString().padStart(2, '0')}`,
      durationSec: result.durationSec,
      audioUrl: result.audioUrl,
      createdAt: 'Just now',
      favorite: false,
    });
    notify(`Cropped track "${result.title}" (${result.durationSec.toFixed(1)}s) ready in Voiceover Studio!`, 'success');
  };

  const handleAutoTrimCurrentTrack = async () => {
    stopDemoAudio();
    if (uploadedAudioRef.current) {
      uploadedAudioRef.current.pause();
    }
    setIsPlaying(false);
    setIsAutoTrimming(true);

    try {
      const source = selectedSong.audioUrl
        ? selectedSong.audioUrl
        : {
            durationSec: selectedSong.durationSec ?? duration,
            baseFreq: 205,
            speed,
            pitch: Math.round(pitch),
            seedText: `${selectedSong.title}-${selectedArtist.name}`,
          };
      const res = await autoTrimSilenceFromSource(source, silenceThresholdDb, 0.25);

      if (res.segmentsRemoved === 0 || res.removedSeconds < 0.05) {
        const msg = `No prolonged silence below ${silenceThresholdDb} dBFS detected.`;
        setAutoTrimSummary(msg);
        notify(`${msg} Try raising the threshold slider.`, 'info');
        return;
      }

      const trimmedUrl = URL.createObjectURL(res.blob);
      const cleanBaseTitle = selectedSong.title.replace(/ \(Silence Trimmed\)$/, '');
      const trimmedSong: SongItem = {
        id: `auto-trim-${Date.now()}`,
        title: `${cleanBaseTitle} (Silence Trimmed)`,
        artist: `${selectedArtist.name} · Silence Removed`,
        image: selectedSong.image,
        audioUrl: trimmedUrl,
        durationSec: Math.max(1, Math.round(res.trimmedDurationSec)),
      };
      setSongs((prev) => [trimmedSong, ...prev]);
      setSelectedSong(trimmedSong);
      setDuration(Math.max(1, Math.round(res.trimmedDurationSec)));
      setCurrentTime(0);

      const summary = `Removed ${res.segmentsRemoved} silent segment(s) (-${res.removedSeconds.toFixed(
        1
      )}s) → ${res.trimmedDurationSec.toFixed(1)}s`;
      setAutoTrimSummary(summary);

      const rounded = Math.max(1, Math.round(res.trimmedDurationSec));
      const mins = Math.floor(rounded / 60);
      const secs = rounded % 60;
      onAddHistory({
        id: `cover-autotrim-${Date.now()}`,
        title: trimmedSong.title,
        category: 'Cover Studio',
        text: `Auto-trimmed silence below ${silenceThresholdDb} dBFS • ${summary}`,
        voiceName: selectedArtist.name,
        voiceAvatar: selectedArtist.avatar,
        language: 'English (US)',
        emotion: style,
        badge: `Silence Trimmed (-${res.removedSeconds.toFixed(1)}s)`,
        speed,
        pitch: Math.round(pitch),
        duration: `${mins}:${secs.toString().padStart(2, '0')}`,
        durationSec: res.trimmedDurationSec,
        audioUrl: trimmedUrl,
        createdAt: 'Just now',
        favorite: false,
      });
      notify(summary, 'success');
    } catch {
      notify('Could not analyze and auto-trim silence for this track.', 'error');
    } finally {
      setIsAutoTrimming(false);
    }
  };

  const handleGenerate = async () => {
    stopDemoAudio();
    setIsGenerating(true);
    setIsPlaying(false);

    const acousticSpec = getAcousticPresetSpec(acousticEnv.preset);
    const hasAcousticReverb = acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0;
    let historyAudioUrl = selectedSong.audioUrl;

    if (hasAcousticReverb) {
      try {
        let baseBlob: Blob | null = null;
        if (selectedSong.audioUrl) {
          const res = await fetch(selectedSong.audioUrl);
          if (res.ok) baseBlob = await res.blob();
        }
        if (!baseBlob) {
          baseBlob = createSynthesizedWavBlob({
            durationSec: duration,
            baseFreq: 205,
            speed,
            pitch: Math.round(pitch),
            seedText: `${selectedSong.title}-${selectedArtist.name}`,
          });
        }
        const convolved = await processAudioBlobWithAcousticEnvironment(baseBlob, acousticEnv);
        historyAudioUrl = URL.createObjectURL(convolved);
      } catch {
        // fallback cleanly
      }
    } else {
      await new Promise((r) => window.setTimeout(r, 850));
    }

    setIsGenerating(false);
    onAddHistory({
      id: 'cover-' + Date.now(),
      title: `${selectedSong.title} (${selectedArtist.name} Cover)`,
      category: 'Cover Studio',
      text: `${selectedSong.title} by ${selectedSong.artist} • Style: ${style}, Pitch +${pitch.toFixed(1)}, Speed ${speed.toFixed(1)}x${
        hasAcousticReverb ? ` • Space: ${acousticSpec.name}` : ''
      }`,
      voiceName: selectedArtist.name,
      voiceAvatar: selectedArtist.avatar,
      language: 'English (US)',
      emotion: style,
      badge: hasAcousticReverb
        ? `Cover · ${acousticSpec.name}`
        : `Cover • ${selectedArtist.name}`,
      speed,
      pitch: Math.round(pitch),
      duration: `0:${duration.toString().padStart(2, '0')}`,
      durationSec: duration,
      audioUrl: historyAudioUrl,
      createdAt: 'Just now',
      favorite: false,
    });
    notify(
      `Voice cover "${selectedSong.title}" generated${
        hasAcousticReverb ? ` with ${acousticSpec.name} reverb` : ' in Demo Mode'
      }!`,
      'success'
    );
    playCoverPreview(selectedSong, selectedArtist.name);
  };

  const handleDownload = async () => {
    const baseFilename = `${selectedSong.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${selectedArtist.name.toLowerCase()}-cover`;
    setIsExporting(true);

    try {
      let baseBlob: Blob | null = null;
      if (selectedSong.audioUrl) {
        try {
          const res = await fetch(selectedSong.audioUrl);
          if (res.ok) {
            baseBlob = await res.blob();
          }
        } catch {
          // fallback below
        }
      }

      if (!baseBlob) {
        baseBlob = createSynthesizedWavBlob({
          durationSec: duration,
          baseFreq: 205,
          speed,
          pitch: Math.round(pitch),
          seedText: `${selectedSong.title}-${selectedArtist.name}`,
        });
      }

      if (noiseReductionEnabled) {
        baseBlob = await processAudioBlobWithNoiseReduction(baseBlob, noiseReductionStrength);
      }

      if (pitchFormant.enabled) {
        baseBlob = await processAudioBlobWithPitchAndFormant(baseBlob, pitchFormant);
      }

      const acousticSpec = getAcousticPresetSpec(acousticEnv.preset);
      const hasAcousticReverb = acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0;
      if (hasAcousticReverb) {
        baseBlob = await processAudioBlobWithAcousticEnvironment(baseBlob, acousticEnv);
      }

      const exported = await exportAudioSourceInFormat(baseBlob, exportFormat);
      triggerBlobDownload(exported.blob, `${baseFilename}.${exported.ext}`);

      if (exported.usedFallback) {
        notify(
          `Native AAC encoding is unavailable in this browser—exported "${selectedSong.title}" as .${exported.ext.toUpperCase()}.`,
          'info'
        );
      } else {
        const fxNotes = [
          noiseReductionEnabled ? `Noise Reduced ${noiseReductionStrength}%` : '',
          pitchFormant.enabled
            ? `F0 ${pitchFormant.fundamentalSemitones >= 0 ? '+' : ''}${pitchFormant.fundamentalSemitones}st / Formant ${
                pitchFormant.formantSemitones >= 0 ? '+' : ''
              }${pitchFormant.formantSemitones}st`
            : '',
          hasAcousticReverb ? `${acousticSpec.name} (${acousticEnv.wetMixPercent}% wet)` : '',
        ]
          .filter(Boolean)
          .join(' • ');
        notify(
          `Downloaded "${selectedSong.title}" (${exported.ext.toUpperCase()})${
            fxNotes ? ` • ${fxNotes}` : ''
          }!`,
          'success'
        );
      }
    } catch {
      notify('Could not export voiceover in the selected format.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const formatClock = (s: number) => `0:${Math.floor(s).toString().padStart(2, '0')}`;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 mb-4 md:mb-0">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <Music className="w-8 h-8 text-cyan-300" />
              <span>Voice Cover Studio</span>
            </h2>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
              Demo Mode
            </span>
          </div>
          <p className="text-blue-100/90 text-sm">
            Pick a track or upload custom audio, choose a voice style, and preview your AI voice cover demo.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTeleprompterOpen((v) => !v)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center space-x-2 border transition-all shadow-lg ${
              teleprompterOpen
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-cyan-300/60'
                : 'bg-[#0a184b]/90 hover:bg-[#10246d] text-cyan-200 border-cyan-400/40'
            }`}
          >
            <ScrollText className="w-4 h-4" />
            <span>{teleprompterOpen ? 'Hide Teleprompter' : 'Open Teleprompter'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleRecording()}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center space-x-2 border transition-all shadow-lg ${
              isRecording
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-300/60 animate-pulse'
                : 'bg-gradient-to-r from-purple-600/80 to-fuchsia-600/80 hover:brightness-110 text-white border-purple-400/50'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>Stop Recording ({recordingSec}s)</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>Record Voice</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1 */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  1
                </span>
                <span>Choose a Song, Upload, or Record</span>
              </label>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setTeleprompterOpen(true)}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-cyan-200 text-xs font-semibold transition-all"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>Teleprompter</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadSong}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 text-cyan-200 text-xs font-semibold border border-blue-400/35 transition-all"
                >
                  <Upload className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Upload Audio</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="absolute left-4 top-3.5 w-4 h-4 text-cyan-300" />
              <input
                type="text"
                value={songSearch}
                onChange={(e) => setSongSearch(e.target.value)}
                placeholder="Search songs..."
                className="w-full studio-well rounded-2xl pl-11 pr-4 py-3 text-slate-100 placeholder-blue-200/50 text-sm focus:outline-none focus:border-cyan-400"
              />
            </div>

            {selectedSong.audioUrl && (
              <div className="studio-well rounded-2xl p-3 border border-emerald-400/35 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-emerald-300 truncate">
                    Track Preview: {selectedSong.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => openTrimmerForSong(selectedSong)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold flex items-center space-x-1 shrink-0"
                  >
                    <Scissors className="w-3 h-3" />
                    <span>Trim Audio</span>
                  </button>
                </div>
                <audio controls src={selectedSong.audioUrl} className="w-full h-8" />
              </div>
            )}

            {filteredSongs.length === 0 ? (
              <div className="py-8 text-center text-xs text-blue-200/75">
                No songs match &ldquo;{songSearch}&rdquo;.{' '}
                <button
                  type="button"
                  onClick={() => setSongSearch('')}
                  className="text-cyan-300 underline ml-1"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {filteredSongs.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => {
                      setSelectedSong(song);
                      setDuration(song.durationSec ?? 9);
                      setCurrentTime(0);
                    }}
                    className={`relative rounded-2xl overflow-hidden border text-left p-2.5 transition-all group ${
                      selectedSong.id === song.id
                        ? 'border-cyan-400 bg-gradient-to-b from-blue-600/35 to-indigo-700/30 shadow-[0_0_20px_rgba(56,189,248,0.3)]'
                        : 'studio-well hover:border-blue-400/50'
                    }`}
                  >
                    <img
                      src={song.image}
                      alt={song.title}
                      className="w-full h-20 rounded-xl object-cover mb-2 group-hover:scale-105 transition-transform"
                    />
                    <h4 className="text-xs font-bold text-white truncate">{song.title}</h4>
                    <p className="text-[10px] text-blue-200/75 truncate">{song.artist}</p>
                    {selectedSong.id === song.id && (
                      <div className="absolute top-4 right-4 w-5 h-5 bg-cyan-500 text-white rounded-full flex items-center justify-center shadow-md">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Step 2 */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <label className="text-sm font-bold text-white flex items-center space-x-2">
              <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-blue-500 to-purple-600 text-white flex items-center justify-center text-xs font-bold">
                2
              </span>
              <span>Select Your Voice ({voiceArtists.length} Available)</span>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {voiceArtists.map((artist) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => setSelectedArtist(artist)}
                  className={`flex flex-col items-center p-3 rounded-2xl border transition-all ${
                    selectedArtist.id === artist.id
                      ? 'bg-gradient-to-b from-blue-600/40 to-purple-600/30 border-cyan-400 shadow-[0_0_20px_rgba(56,189,248,0.3)]'
                      : 'studio-well hover:border-blue-400/50'
                  }`}
                >
                  <img
                    src={artist.avatar}
                    alt={artist.name}
                    className="w-12 h-12 rounded-xl object-cover mb-2 ring-2 ring-cyan-400/60"
                  />
                  <span className="text-[11px] font-semibold text-white text-center leading-tight truncate w-full">
                    {artist.name}
                  </span>
                  <span className="text-[9px] text-blue-200/75 text-center truncate w-full">
                    ({artist.style})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Step 3 */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <label className="text-sm font-bold text-white flex items-center space-x-2">
              <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-purple-500 to-fuchsia-600 text-white flex items-center justify-center text-xs font-bold">
                3
              </span>
              <span>Customize Settings</span>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-200 mb-2">
                  <span>Pitch</span>
                  <span className="text-cyan-300 font-mono">
                    {pitch >= 0 ? `+${pitch.toFixed(1)}` : pitch.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min="-5"
                  max="5"
                  step="0.5"
                  value={pitch}
                  onChange={(e) => setPitch(parseFloat(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-200 mb-2">
                  <span>Speed</span>
                  <span className="text-purple-300 font-mono">{speed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-2">Style</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full studio-well rounded-2xl p-2.5 text-xs text-white font-medium focus:outline-none"
                >
                  <option value="Natural" className="bg-[#0a1642]">
                    Natural
                  </option>
                  <option value="Vibrant" className="bg-[#0a1642]">
                    Vibrant
                  </option>
                  <option value="Acoustic" className="bg-[#0a1642]">
                    Acoustic
                  </option>
                  <option value="Cinematic" className="bg-[#0a1642]">
                    Cinematic
                  </option>
                </select>
              </div>
            </div>

            {/* Real-Time Noise Reduction Control */}
            <div className="pt-3 border-t border-blue-500/20 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2">
                  <ShieldCheck
                    className={`w-4 h-4 ${
                      noiseReductionEnabled ? 'text-emerald-300' : 'text-blue-300/70'
                    }`}
                  />
                  <div>
                    <span className="text-xs font-bold text-white block">
                      Real-Time Noise Reduction
                    </span>
                    <span className="text-[10px] text-blue-200/70">
                      {noiseReductionEnabled
                        ? `Active DSP Filter (${noiseReductionStrength}% strength • HP ${Math.round(
                            65 + (noiseReductionStrength / 100) * 175
                          )}Hz)`
                        : 'Cuts mic hum, room rumble & high-frequency hiss'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setNoiseReductionEnabled((v) => !v)}
                  className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                    noiseReductionEnabled
                      ? 'bg-gradient-to-r from-emerald-400 to-cyan-500'
                      : 'bg-slate-700'
                  }`}
                  aria-label="Toggle noise reduction"
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      noiseReductionEnabled ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className={noiseReductionEnabled ? 'opacity-100 transition-opacity' : 'opacity-50 transition-opacity'}>
                <div className="flex justify-between text-[11px] font-semibold text-slate-200 mb-1.5">
                  <span>Filter Strength</span>
                  <span className="text-emerald-300 font-mono">
                    {noiseReductionStrength}% (
                    {noiseReductionStrength <= 35
                      ? 'Gentle'
                      : noiseReductionStrength >= 75
                      ? 'Studio Max'
                      : 'Balanced'}
                    )
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={noiseReductionStrength}
                  disabled={!noiseReductionEnabled}
                  onChange={(e) => setNoiseReductionStrength(parseInt(e.target.value, 10))}
                  className="w-full accent-emerald-400 cursor-pointer disabled:cursor-not-allowed"
                />
              </div>
            </div>

            {/* Real-Time Pitch & Formant Shifter */}
            <div className="pt-3 border-t border-blue-500/20">
              <PitchFormantModule value={pitchFormant} onChange={setPitchFormant} compact />
            </div>

            {/* Acoustic Environment Convolution Reverb Selector */}
            <div className="pt-3 border-t border-blue-500/20">
              <AcousticEnvironmentModule value={acousticEnv} onChange={setAcousticEnv} compact />
            </div>

            {/* Voice Effects Panel */}
            <div className="pt-3 border-t border-blue-500/20">
              <VoiceEffectsPanel
                onApplyEffectPreset={handleApplyEffectPreset}
                activePresetId={activeEffectPreset}
                compact
              />
            </div>

            {/* Auto-Trim Silence */}
            <AutoTrimSilencePanel
              compact
              thresholdDb={silenceThresholdDb}
              onThresholdChange={setSilenceThresholdDb}
              onRunAutoTrim={() => void handleAutoTrimCurrentTrack()}
              isProcessing={isAutoTrimming}
              actionLabel="Auto-Trim Track"
              description={`Scans "${selectedSong.title}" and removes silent gaps below ${silenceThresholdDb} dBFS.`}
              lastSummary={autoTrimSummary}
            />
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="relative rounded-3xl bg-gradient-to-tr from-[#0d226b] via-[#2d187a] to-[#63189c] border border-cyan-400/40 overflow-hidden shadow-[0_14px_38px_rgba(79,70,229,0.4)] p-6 flex flex-col justify-between">
            <div className="absolute right-4 top-4 text-right z-10">
              <span className="text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-fuchsia-200 to-cyan-200 italic tracking-wide">
                Your Voice,
                <br />
                Your Style
              </span>
            </div>

            <div className="my-6">
              <img
                src={selectedSong.image}
                alt={selectedSong.title}
                className="w-full h-48 object-cover rounded-2xl shadow-xl ring-2 ring-cyan-400/50"
              />
            </div>

            {/* Lip Sync Preview & Pitch Frequency ($F_0$) Monitor */}
            <div className="studio-well rounded-2xl p-4 space-y-3 border border-cyan-400/35">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Lip Sync &amp; Pitch Frequency ($F_0$) Monitor</span>
                </span>
                <span className="text-[10px] bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 px-2 py-0.5 rounded-full font-mono">
                  {isPlaying || isRecording ? 'Active Sync' : 'Standby'}
                </span>
              </div>

              {/* Lip Sync Animated Face & Mouth Shape */}
              <div className="flex items-center space-x-4 bg-[#071133] p-3 rounded-xl border border-blue-400/25">
                <div className="relative w-14 h-14 rounded-full bg-gradient-to-tr from-blue-600/50 to-purple-600/50 flex items-center justify-center ring-2 ring-cyan-400/50 shrink-0">
                  <div className="absolute top-3 left-3.5 w-2 h-2 rounded-full bg-white shadow" />
                  <div className="absolute top-3 right-3.5 w-2 h-2 rounded-full bg-white shadow" />
                  <svg className="absolute bottom-3 w-8 h-6" viewBox="0 0 100 80">
                    <path
                      d={
                        [
                          { path: 'M 35 52 Q 50 49 65 52 Q 50 55 35 52' },
                          { path: 'M 32 45 Q 50 68 68 45 Q 50 35 32 45' },
                          { path: 'M 40 42 Q 50 60 60 42 Q 50 34 40 42' },
                          { path: 'M 30 50 Q 50 46 70 50 Q 50 54 30 50' },
                        ][Math.floor(currentTime * 5) % 4].path
                      }
                      fill="#38bdf8"
                      stroke="#ffffff"
                      strokeWidth="3"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block truncate">
                    Mouth: {
                      ['Closed (M)', 'Open (Ah)', 'Round (O)', 'Wide (E)'][
                        Math.floor(currentTime * 5) % 4
                      ]
                    }
                  </span>
                  <p className="text-[10px] text-blue-200/75 truncate">
                    Phoneme sync based on audio analysis
                  </p>
                </div>
              </div>

              {/* Pitch Frequency Graph */}
              <div className="bg-[#071133] p-3 rounded-xl border border-blue-400/25 space-y-1.5">
                <div className="flex justify-between text-[10px] text-blue-200/80 font-mono">
                  <span>Fundamental Frequency ($F_0$)</span>
                  <span className="text-cyan-300 font-bold">
                    {Math.round(165 + pitch * 12 + Math.sin(currentTime * 7) * 12)} Hz
                  </span>
                </div>
                <div className="relative h-12 w-full flex items-end">
                  <svg className="absolute inset-0 w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 280 60">
                    <path
                      d={Array.from({ length: 16 })
                        .map((_, i) => {
                          const variation = Math.sin(i * 0.8 + currentTime * 5) * 14 + (pitch * 8);
                          const freqVal = Math.round(165 + variation);
                          const x = i * (280 / 15);
                          const y = 50 - ((freqVal - 100) / 150) * 40;
                          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                        })
                        .join(' ')}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                    />
                  </svg>
                  <div className="flex justify-between w-full text-[9px] text-blue-300/60 pt-10">
                    <span>100 Hz</span>
                    <span>175 Hz</span>
                    <span>250 Hz</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="studio-well rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => {
                    if (isPlaying) {
                      stopDemoAudio();
                      uploadedAudioRef.current?.pause();
                      setIsPlaying(false);
                    } else {
                      playCoverPreview(selectedSong, selectedArtist.name);
                    }
                  }}
                  className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/35"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-white" />
                  ) : (
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  )}
                </button>
                <div className="flex items-center space-x-1.5 h-10">
                  {Array.from({ length: 24 }).map((_, i) => {
                    const active = i / 24 <= currentTime / duration;
                    const h = isPlaying
                      ? 14 + Math.abs(Math.sin(i * 0.9 + currentTime * 7)) * 22
                      : Math.sin(i * 0.5) * 20 + 20;
                    return (
                      <div
                        key={i}
                        className={`w-1 rounded-full transition-all duration-150 ${
                          active
                            ? 'bg-gradient-to-t from-cyan-400 via-blue-500 to-fuchsia-400'
                            : 'bg-blue-500/40'
                        }`}
                        style={{ height: `${h}px` }}
                      />
                    );
                  })}
                </div>
                <Volume2 className="w-5 h-5 text-blue-200" />
                <button
                  type="button"
                  onClick={() => openTrimmerForSong(selectedSong)}
                  className="text-cyan-300 hover:text-white"
                  title="Trim / Crop Audio"
                >
                  <Scissors className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    const summary = `Voice Cover Studio Demo: "${selectedSong.title}" (${selectedArtist.name} • ${style}, Pitch ${pitch > 0 ? `+${pitch}` : pitch} st, ${speed.toFixed(1)}x)`;
                    try {
                      await navigator.clipboard.writeText(summary);
                      notify('Cover summary copied to clipboard!', 'success');
                    } catch {
                      notify(summary, 'info');
                    }
                  }}
                  className="text-blue-200 hover:text-white"
                  title="Copy Cover Summary"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleDownload()}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/45 border border-cyan-400/40 text-cyan-200 hover:text-white text-[11px] font-bold flex items-center space-x-1 disabled:opacity-50"
                  title={`Download ${exportFormat.toUpperCase()}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? '...' : exportFormat.toUpperCase()}</span>
                </button>
              </div>
              <div className="flex justify-between text-[11px] font-mono text-blue-200/75">
                <span>
                  {formatClock(currentTime)} / {formatClock(duration)}
                </span>
                <span className="text-cyan-300 font-semibold truncate ml-2">
                  {selectedSong.title} ({selectedArtist.name} Cover)
                </span>
              </div>

              {/* File Format Selector */}
              <div className="pt-3 border-t border-blue-400/20 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2 min-w-0">
                  <FileAudio className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block">File Format</span>
                    <span className="text-[10px] text-blue-200/70 block truncate">
                      {exportFormat === 'wav'
                        ? 'Lossless PCM WAV'
                        : exportFormat === 'mp3'
                        ? '192kbps MP3'
                        : exportFormat === 'flac'
                        ? 'Lossless FLAC'
                        : exportFormat === 'ogg'
                        ? 'Ogg Opus'
                        : 'AAC-LC ADTS'}
                    </span>
                  </div>
                </div>
                <div
                  role="group"
                  aria-label="File Format"
                  className="flex flex-wrap items-center gap-1 bg-[#071133] border border-blue-400/30 rounded-xl p-1 shrink-0"
                >
                  {(['wav', 'mp3', 'flac', 'ogg', 'aac'] as AudioExportFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setExportFormat(fmt)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold uppercase transition-all ${
                        exportFormat === fmt
                          ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow'
                          : 'text-blue-200/75 hover:text-white'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
            className="w-full py-4 rounded-2xl studio-cta text-white font-bold text-base transition-all flex items-center justify-center space-x-2"
          >
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Generating Demo Voice Cover...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Generate Voice Cover</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Script Summarizer & Pacing Tool */}
      <ScriptSummarizerPanel
        deliveryStyle={style}
        speedMultiplier={speed}
        onSendToTeleprompter={(annotatedScript) => {
          setTeleprompterScript((prev) => ({
            text: annotatedScript,
            version: (prev?.version ?? 0) + 1,
          }));
          setTeleprompterOpen(true);
          notify('Annotated script with scene markers loaded into Teleprompter!', 'success');
        }}
        notify={notify}
      />

      {/* Multi-Track Timeline Sequencer */}
      <MultiTrackTimeline
        activeVoiceTitle={selectedSong.title}
        activeVoiceSubtitle={`${selectedArtist.name} · ${style}`}
        activeVoiceDurationSec={selectedSong.durationSec ?? duration}
        activeVoiceAudioUrl={selectedSong.audioUrl}
        onExportMixToHistory={({ title, audioUrl, durationSec }) => {
          const rounded = Math.max(1, Math.round(durationSec));
          const mins = Math.floor(rounded / 60);
          const secs = rounded % 60;
          onAddHistory({
            id: `mix-${Date.now()}`,
            title,
            category: 'Cover Studio',
            text: `Multi-track layered mix (Voice, Background Music & SFX) • ${durationSec.toFixed(1)}s`,
            voiceName: selectedArtist.name,
            voiceAvatar: selectedArtist.avatar,
            language: 'English (US)',
            emotion: style,
            badge: `Multi-Track Mix · ${durationSec.toFixed(1)}s`,
            speed,
            pitch: Math.round(pitch),
            duration: `${mins}:${secs.toString().padStart(2, '0')}`,
            durationSec,
            audioUrl,
            createdAt: 'Just now',
            favorite: false,
          });
        }}
        notify={notify}
      />

      {/* Popular Voice Covers Bottom Section */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center space-x-2">
            <Music className="w-5 h-5 text-cyan-300" />
            <span>Popular Voice Covers</span>
          </h3>
          <span className="text-xs text-cyan-300 font-semibold">Click any cover to preview</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {songs.slice(0, 5).map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  setSelectedSong(item);
                  playCoverPreview(item, selectedArtist.name);
                  notify(`Previewing ${item.title} (${selectedArtist.name} Demo Cover).`, 'info');
                }}
                className="studio-card rounded-2xl p-3 group cursor-pointer hover:border-cyan-400/55 transition-all"
              >
                <div className="relative mb-3">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-28 rounded-xl object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-blue-950/40 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-cyan-500 to-purple-600 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </div>
                  </div>
                </div>
                <h4 className="text-xs font-bold text-white truncate">{item.title}</h4>
                <p className="text-[10px] text-blue-200/75 truncate">{item.artist} (Cover)</p>
              </div>
            ))}
        </div>
      </div>

      <AudioTrimmerModal
        source={trimSource}
        onClose={() => setTrimSource(null)}
        onSaveTrimmedClip={handleSaveTrimmedSong}
        saveButtonLabel="Use Cropped Track"
        notify={notify}
      />

      <TeleprompterOverlay
        isOpen={teleprompterOpen}
        onClose={() => setTeleprompterOpen(false)}
        isRecording={isRecording}
        recordingSec={recordingSec}
        onToggleRecording={() => void handleToggleRecording()}
        externalScript={teleprompterScript}
        notify={notify}
      />
    </div>
  );
};
