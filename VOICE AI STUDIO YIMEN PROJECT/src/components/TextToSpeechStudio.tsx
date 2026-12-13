import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Volume2,
  Play,
  Pause,
  RotateCcw,
  Download,
  Share2,
  Check,
  ChevronDown,
  VolumeX,
  Zap,
  AlertCircle,
  Sliders,
  ShieldCheck,
  FileAudio,
} from 'lucide-react';
import { LANGUAGES, VOICES, EMOTIONS } from '../data/mockData';
import {
  Language,
  Voice,
  Emotion,
  GenerationHistoryItem,
  AppSettings,
  DemoToast,
  AudioExportFormat,
  PitchFormantConfig,
  AcousticEnvironmentConfig,
} from '../types';
import { TtsPrefill } from '../App';
import {
  attachAudioAnalyser,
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
import { SearchableLanguageSelect } from './SearchableLanguageSelect';
import {
  AudioVisualizer,
  type VisualizerPattern,
  type VisualizerTheme,
} from './AudioVisualizer';
import { PitchFormantModule } from './PitchFormantModule';
import { AcousticEnvironmentModule } from './AcousticEnvironmentModule';
import { VoiceEffectsPanel } from './VoiceEffectsPanel';

interface TextToSpeechStudioProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  customVoices?: Voice[];
  settings?: AppSettings;
  prefill?: TtsPrefill | null;
  onClearPrefill?: () => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

function mapStudioVoiceToGemini(voice: Voice): 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr' {
  if (voice.gender === 'Male') {
    return voice.id === 'marcus' ? 'Fenrir' : 'Charon';
  }
  return voice.id === 'elena' ? 'Zephyr' : 'Kore';
}

function getEmotionProsody(emotionId: string, intensityPct: number) {
  const scale = Math.max(0, Math.min(1, intensityPct / 100));
  switch (emotionId) {
    case 'happy':
      return {
        speedDelta: 0.08 * scale,
        pitchDelta: Math.round(2.5 * scale),
        freqDelta: Math.round(22 * scale),
        volumeMult: 1,
        toneDesc: 'Bright, upbeat & cheerful',
      };
    case 'sad':
      return {
        speedDelta: -0.18 * scale,
        pitchDelta: -Math.round(3 * scale),
        freqDelta: -Math.round(28 * scale),
        volumeMult: 0.85,
        toneDesc: 'Soft, slow & melancholic',
      };
    case 'urgent':
      return {
        speedDelta: 0.2 * scale,
        pitchDelta: Math.round(2 * scale),
        freqDelta: Math.round(24 * scale),
        volumeMult: 1,
        toneDesc: 'Fast, urgent & alert',
      };
    case 'angry':
      return {
        speedDelta: 0.14 * scale,
        pitchDelta: -Math.round(1.5 * scale),
        freqDelta: -Math.round(12 * scale),
        volumeMult: 1,
        toneDesc: 'Intense, firm & assertive',
      };
    case 'energetic':
      return {
        speedDelta: 0.16 * scale,
        pitchDelta: Math.round(2 * scale),
        freqDelta: Math.round(20 * scale),
        volumeMult: 1,
        toneDesc: 'Fast-paced & high energy',
      };
    case 'calm':
      return {
        speedDelta: -0.12 * scale,
        pitchDelta: -Math.round(1 * scale),
        freqDelta: -Math.round(10 * scale),
        volumeMult: 0.88,
        toneDesc: 'Gentle, steady & relaxing',
      };
    case 'dramatic':
      return {
        speedDelta: -0.06 * scale,
        pitchDelta: Math.round(1 * scale),
        freqDelta: Math.round(8 * scale),
        volumeMult: 1,
        toneDesc: 'Theatrical & expressive',
      };
    case 'whisper':
      return {
        speedDelta: -0.14 * scale,
        pitchDelta: Math.round(1 * scale),
        freqDelta: -Math.round(15 * scale),
        volumeMult: 0.52,
        toneDesc: 'Soft-spoken & hushed',
      };
    case 'professional':
      return {
        speedDelta: 0,
        pitchDelta: 0,
        freqDelta: 0,
        volumeMult: 0.96,
        toneDesc: 'Clear, balanced & broadcast',
      };
    case 'neutral':
    default:
      return {
        speedDelta: 0,
        pitchDelta: 0,
        freqDelta: 0,
        volumeMult: 0.95,
        toneDesc: 'Natural, even & neutral',
      };
  }
}

export const TextToSpeechStudio: React.FC<TextToSpeechStudioProps> = ({
  onAddHistory,
  customVoices = [],
  settings,
  prefill,
  onClearPrefill,
  notify,
}) => {
  const allVoices = [...customVoices, ...VOICES];

  const initialVoice =
    (settings?.defaultVoice &&
      allVoices.find((v) => v.name.toLowerCase() === settings.defaultVoice.toLowerCase())) ||
    allVoices[0];

  const [text, setText] = useState(
    'ሰላም ወይ እኛ የመብቱህ በጣም ደስ ብሎኛል! ይህ የ AI የይምድ መመሪያ እስታራም ቲትናቸው ነው...'
  );
  const [selectedLang, setSelectedLang] = useState<Language>(LANGUAGES[0]);
  const [selectedVoice, setSelectedVoice] = useState<Voice>(initialVoice);
  const [selectedEmotion, setSelectedEmotion] = useState<Emotion>(
    EMOTIONS.find((e) => e.id === 'neutral') ?? EMOTIONS[0]
  );
  const [emotionIntensity, setEmotionIntensity] = useState<number>(65);
  const [speed, setSpeed] = useState<number>(settings?.voiceSpeed ?? 1.0);
  const [pitch, setPitch] = useState<number>(settings?.pitch ?? 0);
  const [highQuality, setHighQuality] = useState<boolean>(settings?.highQuality ?? true);

  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isEmotionOpen, setIsEmotionOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(8);
  const [volume, setVolume] = useState((settings?.outputVolume ?? 80) / 100);
  const [isMuted, setIsMuted] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [audioEngineLabel, setAudioEngineLabel] = useState<'Gemini Neural TTS' | 'Local Demo TTS'>(
    'Local Demo TTS'
  );
  const [vizPattern, setVizPattern] = useState<VisualizerPattern>('wave');
  const [activeAnalyser, setActiveAnalyser] = useState<AnalyserNode | null>(null);
  const [noiseReductionEnabled, setNoiseReductionEnabled] = useState<boolean>(false);
  const [noiseReductionStrength, setNoiseReductionStrength] = useState<number>(65);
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
  const [exportFormat, setExportFormat] = useState<AudioExportFormat>(
    () => settings?.preferredExportFormat || 'wav'
  );
  useEffect(() => {
    if (settings?.preferredExportFormat) {
      setExportFormat(settings.preferredExportFormat);
    }
  }, [settings?.preferredExportFormat]);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [activeEffectPreset, setActiveEffectPreset] = useState<string>('natural');

  const handleApplyEffectPreset = (presetId: 'radio' | 'cinematic' | 'whisper' | 'telephone' | 'robot' | 'natural') => {
    setActiveEffectPreset(presetId);
    switch (presetId) {
      case 'radio':
        setNoiseReductionEnabled(true);
        setNoiseReductionStrength(85);
        setPitch(1);
        setSpeed(1.0);
        setAcousticEnv({ preset: 'studio-booth', wetMixPercent: 20, dampingHz: 16000 });
        notify('Applied "Radio Broadcast" voice effect preset!', 'success');
        break;
      case 'cinematic':
        setPitch(-2);
        setSpeed(0.9);
        setAcousticEnv({ preset: 'concert-hall', wetMixPercent: 45, dampingHz: 12000 });
        notify('Applied "Deep / Cinematic" voice effect preset!', 'success');
        break;
      case 'whisper':
        const whisperEmo = EMOTIONS.find((e) => e.id === 'whisper') || selectedEmotion;
        setSelectedEmotion(whisperEmo);
        setEmotionIntensity(80);
        setSpeed(0.92);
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
        setPitch(0);
        setSpeed(1.0);
        setAcousticEnv({ preset: 'dry', wetMixPercent: 0, dampingHz: 20000 });
        setPitchFormant({ enabled: false, fundamentalSemitones: 0, formantSemitones: 0, mixPercent: 100 });
        setSelectedEmotion(EMOTIONS[0]);
        notify('Reset to Natural clean voice preset.', 'info');
        break;
    }
  };

  const audioTimerRef = useRef<number | null>(null);
  const controlsRowRef = useRef<HTMLDivElement | null>(null);
  const neuralAudioRef = useRef<HTMLAudioElement | null>(null);
  const tempPlaybackUrlRef = useRef<string | null>(null);

  const sampleTexts: Record<string, string> = {
    am: 'ሰላም ወይ እኛ የመብቱህ በጣም ደስ ብሎኛል! ይህ የ AI የይምድ መመሪያ እስታራም ቲትናቸው ነው...',
    om: 'Akkam jirtu! Studio sagalee Afaan Oromoo fi qooqa addunyaa hedduu waliin hojjetu kanatti baga nagaan dhuftan.',
    ti: 'ሰላም! ናብዚ ብዙሕ ቋንቋታት ዝድግፍ ስቱድዮ ድምጺ ብደሓን መጻእኩም።',
    en: 'Welcome to Voice AI Studio! Convert your text into natural, human-like speech with extraordinary multilingual neural fidelity.',
    es: '¡Bienvenido a Voice AI Studio! Convierte tu texto en voz natural y expresiva con calidad de estudio profesional.',
    fr: 'Bienvenue dans Voice AI Studio ! Transformez votre texte en une voix naturelle et humaine avec une clarté exceptionnelle.',
    ja: 'Voice AI Studioへようこそ！テキストを自然で人間らしい音声に変換し、最高のマルチリンガル体験をお楽しみください。',
    ar: 'مرحباً بكم في استوديو الذكاء الاصطناعي الصوتي! حوّل نصك إلى صوت طبيعي متعدد اللغات بدقة عالية.',
    de: 'Willkommen bei Voice AI Studio! Verwandeln Sie Ihren Text in natürliche, menschliche Sprache.',
    sw: 'Karibu kwenye Voice AI Studio! Badilisha maandishi yako kuwa sauti ya asili kwa lugha nyingi.',
  };

  // Apply prefill from History / Voice Design / Cloning / Home Languages
  useEffect(() => {
    if (!prefill) return;
    if (prefill.text) setText(prefill.text);
    if (prefill.speed !== undefined) setSpeed(prefill.speed);
    if (prefill.pitch !== undefined) setPitch(prefill.pitch);
    if (prefill.language) {
      const matchedLang = LANGUAGES.find((l) =>
        l.name.toLowerCase().includes(prefill.language!.toLowerCase())
      );
      if (matchedLang) {
        setSelectedLang(matchedLang);
        if (!prefill.text && sampleTexts[matchedLang.code]) {
          setText(sampleTexts[matchedLang.code]);
        }
      }
    }
    if (prefill.voiceName) {
      const matchedVoice = allVoices.find(
        (v) => v.name.toLowerCase() === prefill.voiceName!.toLowerCase()
      );
      if (matchedVoice) setSelectedVoice(matchedVoice);
    }
    onClearPrefill?.();
  }, [prefill]);

  // Close Voice / Emotion dropdowns on outside click or Escape
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (controlsRowRef.current && !controlsRowRef.current.contains(e.target as Node)) {
        setIsVoiceOpen(false);
        setIsEmotionOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsVoiceOpen(false);
        setIsEmotionOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const stopAllPlayback = () => {
    stopDemoAudio();
    if (neuralAudioRef.current) {
      try {
        neuralAudioRef.current.pause();
        neuralAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      neuralAudioRef.current = null;
    }
    if (tempPlaybackUrlRef.current) {
      URL.revokeObjectURL(tempPlaybackUrlRef.current);
      tempPlaybackUrlRef.current = null;
    }
  };

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopAllPlayback();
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
      if (audioTimerRef.current) clearInterval(audioTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setLiveNoiseReduction(noiseReductionEnabled, noiseReductionStrength);
  }, [noiseReductionEnabled, noiseReductionStrength]);

  useEffect(() => {
    setLivePitchFormantConfig(pitchFormant);
  }, [pitchFormant]);

  useEffect(() => {
    setLiveAcousticEnvironment(acousticEnv);
  }, [acousticEnv]);

  const emotionProsody = getEmotionProsody(selectedEmotion.id, emotionIntensity);
  const effectiveSpeed = Math.max(0.5, Math.min(2.0, Number((speed + emotionProsody.speedDelta).toFixed(2))));
  const effectivePitch = Math.max(-7, Math.min(7, pitch + emotionProsody.pitchDelta));

  const handleLanguageChange = (lang: Language) => {
    setSelectedLang(lang);
    setValidationError('');
    if (sampleTexts[lang.code]) {
      setText(sampleTexts[lang.code]);
    }
  };

  const startPlayback = (targetDuration: number, overrideAudioUrl?: string | null) => {
    stopAllPlayback();
    setIsPlaying(true);
    setCurrentTime(0);

    const urlToPlay = overrideAudioUrl !== undefined ? overrideAudioUrl : generatedAudioUrl;
    if (urlToPlay) {
      const audio = new Audio(urlToPlay);
      neuralAudioRef.current = audio;
      setActiveAnalyser(
        attachAudioAnalyser(audio, {
          enabled: noiseReductionEnabled,
          strength: noiseReductionStrength,
        })
      );
      audio.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume * emotionProsody.volumeMult));
      audio.playbackRate = effectiveSpeed;
      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(Math.max(1, Math.round(audio.duration / effectiveSpeed)));
        }
      };
      audio.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
      };
      audio.play().catch(() => {
        setIsPlaying(false);
      });
      return;
    }

    const mixScale = pitchFormant.enabled ? pitchFormant.mixPercent / 100 : 0;
    const f0Shift = Math.round(pitchFormant.fundamentalSemitones * mixScale);
    const formantRatio = pitchFormant.enabled
      ? Math.pow(2, (pitchFormant.formantSemitones * mixScale) / 12)
      : 1;
    const fallbackPitch = Math.max(-7, Math.min(7, effectivePitch + f0Shift));
    const baseFreq = Math.round(
      ((selectedVoice.gender === 'Male' ? 145 : 220) + emotionProsody.freqDelta) * formantRatio
    );

    // When an acoustic reverb preset is active, route synthesized demo audio through Web Audio ConvolverNode
    if (acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0) {
      const synthBlob = createSynthesizedWavBlob({
        durationSec: targetDuration,
        baseFreq,
        speed: effectiveSpeed,
        pitch: fallbackPitch,
        volume: isMuted ? 0.05 : Math.max(0.15, volume * emotionProsody.volumeMult),
        seedText: `${text}-${selectedEmotion.id}-${emotionIntensity}`,
      });
      const tempUrl = URL.createObjectURL(synthBlob);
      tempPlaybackUrlRef.current = tempUrl;
      const audio = new Audio(tempUrl);
      neuralAudioRef.current = audio;
      setActiveAnalyser(
        attachAudioAnalyser(audio, {
          enabled: noiseReductionEnabled,
          strength: noiseReductionStrength,
        })
      );
      audio.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume * emotionProsody.volumeMult));
      audio.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
      };
      audio.play().catch(() => {
        setIsPlaying(false);
      });
      return;
    }

    setActiveAnalyser(null);
    playDemoSpeech({
      text,
      langCode: selectedLang.code,
      speed: effectiveSpeed,
      pitch: fallbackPitch,
      volume: isMuted ? 0 : Math.max(0.1, Math.min(1, volume * emotionProsody.volumeMult)),
      baseFreq,
      durationSec: targetDuration,
      onEnded: () => {
        setIsPlaying(false);
        setCurrentTime(0);
      },
    });
  };

  const handleGenerate = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setValidationError('Please enter or paste text before generating speech.');
      notify('Enter some text first to synthesize speech.', 'error');
      return;
    }
    setValidationError('');
    stopAllPlayback();
    setIsGenerating(true);
    setIsPlaying(false);
    setCurrentTime(0);

    const estSec = Math.max(3, Math.min(12, Math.round(trimmed.length / 18 / effectiveSpeed)));
    setDuration(estSec);

    let liveUrl: string | null = null;
    let rawBlob: Blob | null = null;
    let usedNeural = false;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          language: selectedLang.name,
          voiceName: mapStudioVoiceToGemini(selectedVoice),
          emotion: selectedEmotion.name,
          emotionIntensity,
          metadata: {
            emotion: selectedEmotion.name,
            emotionIntensity,
            speed: effectiveSpeed,
            pitch: effectivePitch,
          },
          style: `Speak with a ${selectedEmotion.name.toLowerCase()} emotional tone (${emotionProsody.toneDesc}) at ${emotionIntensity}% expressiveness`,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { audioBase64?: string };
        if (data.audioBase64) {
          const binary = atob(data.audioBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          rawBlob = new Blob([bytes], { type: 'audio/wav' });
          liveUrl = URL.createObjectURL(rawBlob);
          usedNeural = true;
        }
      }
    } catch {
      // Fall back to client-side synthesis seamlessly
    }

    if (!usedNeural) {
      await new Promise((r) => window.setTimeout(r, 550));
    }

    const acousticSpec = getAcousticPresetSpec(acousticEnv.preset);
    const hasAcousticReverb = acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0;
    let historyAudioUrl = liveUrl ?? undefined;

    if (hasAcousticReverb) {
      try {
        const sourceForReverb =
          rawBlob ??
          createSynthesizedWavBlob({
            durationSec: estSec,
            baseFreq: (selectedVoice.gender === 'Male' ? 145 : 220) + emotionProsody.freqDelta,
            speed: effectiveSpeed,
            pitch: effectivePitch,
            volume: isMuted ? 0.15 : Math.max(0.2, volume * emotionProsody.volumeMult),
            seedText: `${trimmed}-${selectedEmotion.id}-${emotionIntensity}`,
          });
        const convolvedBlob = await processAudioBlobWithAcousticEnvironment(
          sourceForReverb,
          acousticEnv
        );
        historyAudioUrl = URL.createObjectURL(convolvedBlob);
      } catch {
        // fallback cleanly to original URL
      }
    }

    setGeneratedAudioUrl(liveUrl);
    setAudioEngineLabel(usedNeural ? 'Gemini Neural TTS' : 'Local Demo TTS');
    setIsGenerating(false);
    setHasGenerated(true);

    const emotionLabel = `${selectedEmotion.name} (${emotionIntensity}%)`;
    const newItem: GenerationHistoryItem = {
      id: 'gen-' + Date.now(),
      title: `${selectedLang.name.split(' ')[0]} Speech (${selectedVoice.name})`,
      category: 'TTS',
      text: trimmed.slice(0, 120) + (trimmed.length > 120 ? '...' : ''),
      voiceName: selectedVoice.name,
      voiceAvatar: selectedVoice.avatar,
      language: selectedLang.name,
      emotion: emotionLabel,
      badge: hasAcousticReverb
        ? `${selectedLang.name.split(' ')[0]} · ${acousticSpec.name}`
        : `${selectedLang.name.split(' ')[0]} • ${selectedEmotion.name}`,
      speed: effectiveSpeed,
      pitch: effectivePitch,
      duration: `0:${estSec.toString().padStart(2, '0')}`,
      durationSec: estSec,
      audioUrl: historyAudioUrl,
      createdAt: 'Just now',
      favorite: false,
      metadata: {
        title: `${selectedLang.name.split(' ')[0]} Speech (${selectedVoice.name})`,
        artist: selectedVoice.name,
        album: 'Voice AI Studio TTS',
        genre: selectedEmotion.name,
        year: String(new Date().getFullYear()),
        trackNumber: '1',
        comment: `${emotionLabel} · ${emotionProsody.toneDesc}${
          hasAcousticReverb ? ` · ${acousticSpec.name} (${acousticEnv.wetMixPercent}% reverb)` : ''
        }`,
        id3Version: 'ID3v2.3',
        customTags: [
          { key: 'EMOTION', value: selectedEmotion.name },
          { key: 'EMOTION_INTENSITY', value: `${emotionIntensity}%` },
          { key: 'PROSODY_SPEED', value: `${effectiveSpeed}x` },
          { key: 'PROSODY_PITCH', value: `${effectivePitch >= 0 ? '+' : ''}${effectivePitch}` },
          {
            key: 'ACOUSTIC_ENVIRONMENT',
            value: hasAcousticReverb
              ? `${acousticSpec.name} (${acousticEnv.wetMixPercent}% wet)`
              : 'Dry (Direct)',
          },
        ],
      },
    };
    onAddHistory(newItem);
    notify(
      usedNeural
        ? `Generated ${selectedEmotion.name} speech with ${selectedVoice.name}${
            hasAcousticReverb ? ` (${acousticSpec.name})` : ''
          }!`
        : `Speech generated in Demo Mode (${selectedVoice.name} • ${emotionLabel}${
            hasAcousticReverb ? ` • ${acousticSpec.name}` : ''
          }).`,
      'success'
    );
    startPlayback(estSec, liveUrl);
  };

  // Playback progress ticker
  useEffect(() => {
    if (isPlaying) {
      audioTimerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 0.1;
        });
      }, 100);
    } else if (audioTimerRef.current) {
      clearInterval(audioTimerRef.current);
    }
    return () => {
      if (audioTimerRef.current) clearInterval(audioTimerRef.current);
    };
  }, [isPlaying, duration]);

  const togglePlay = () => {
    if (!text.trim()) {
      setValidationError('Enter text before playing preview.');
      return;
    }
    if (isPlaying) {
      stopAllPlayback();
      setIsPlaying(false);
    } else {
      startPlayback(duration);
    }
  };

  const handleDownload = async () => {
    if (!text.trim()) {
      notify('Enter text first to download audio.', 'error');
      return;
    }
    const safeVoice = selectedVoice.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const baseFilename = `voice-ai-studio-${safeVoice}-${selectedEmotion.id}`;
    setIsExporting(true);

    try {
      let baseBlob: Blob | null = null;
      if (generatedAudioUrl) {
        try {
          const res = await fetch(generatedAudioUrl);
          if (res.ok) {
            baseBlob = await res.blob();
          }
        } catch {
          // fallback to synth below
        }
      }

      if (!baseBlob) {
        baseBlob = createSynthesizedWavBlob({
          durationSec: duration,
          baseFreq: (selectedVoice.gender === 'Male' ? 145 : 220) + emotionProsody.freqDelta,
          speed: effectiveSpeed,
          pitch: effectivePitch,
          volume: isMuted ? 0.1 : Math.max(0.15, volume * emotionProsody.volumeMult),
          seedText: `${text}-${selectedEmotion.id}-${emotionIntensity}`,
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
          `Native AAC encoding is unavailable in this browser—exported as .${exported.ext.toUpperCase()} instead.`,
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
          `Downloaded ${selectedEmotion.name} ${exported.ext.toUpperCase()} audio${
            fxNotes ? ` (${fxNotes})` : ''
          }.`,
          'success'
        );
      }
    } catch {
      notify('Could not export audio in the selected format.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = () => {
    const shareSummary = `Voice AI Studio (${selectedVoice.name} • ${selectedLang.name} • ${selectedEmotion.name} ${emotionIntensity}%): "${text.slice(0, 100)}"`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareSummary).catch(() => {});
    }
    notify('Audio summary copied to clipboard!', 'info');
  };

  const formatClock = (sec: number) => {
    const whole = Math.floor(sec);
    const mins = Math.floor(whole / 60);
    const rem = whole % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Top Studio Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2 mb-6 md:mb-0 max-w-xl">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <div className="flex space-x-1.5 items-center bg-cyan-400/20 px-3 py-1 rounded-full border border-cyan-300/40">
              <span className="w-2 h-2 rounded-full bg-cyan-300 animate-ping" />
              <span className="text-xs font-bold text-cyan-200">Professional Multilingual Voice AI Studio</span>
            </div>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-1 rounded-full">
              Demo Mode: Browser Speech + WAV Synth
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
            <Volume2 className="w-8 h-8 text-cyan-300" />
            <span>Text-to-Speech</span>
          </h2>
          <p className="text-blue-100/90 text-sm">
            Convert your text into natural speech in multiple languages with emotional expression and downloadable WAV audio.
          </p>
        </div>

        {/* Right Showcase Card */}
        <div className="relative z-10 flex items-center space-x-4 bg-[#0b1a4f]/90 border border-cyan-400/35 p-4 rounded-2xl shadow-xl">
          <div className="relative">
            <img
              src={selectedVoice.avatar}
              alt={selectedVoice.name}
              className="w-16 h-16 rounded-xl object-cover ring-2 ring-cyan-400/70"
            />
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-[#0b1a4f] flex items-center justify-center">
              <Check className="w-2.5 h-2.5 text-white" />
            </div>
          </div>
          <div>
            <div className="flex items-center space-x-1.5 text-amber-300 text-xs font-bold">
              <Zap className="w-3.5 h-3.5 fill-amber-300" />
              <span>Fast • High Quality • Multilingual</span>
            </div>
            <p className="text-xs text-blue-100 font-medium mt-1">
              Voice: {selectedVoice.name} ({selectedLang.name.split(' ')[0]})
            </p>
            <div className="mt-1 flex items-center space-x-1 text-[10px] text-cyan-300 bg-cyan-500/15 px-2 py-0.5 rounded border border-cyan-400/30 inline-block">
              <span>{highQuality ? 'Studio Grade 48kHz' : 'Standard 24kHz'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Text Input & Controls */}
        <div className="lg:col-span-7 space-y-6">
          <div className="studio-card rounded-3xl p-6 relative">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-bold text-white flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-cyan-300" />
                <span>Enter Your Text</span>
              </label>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => {
                    setText('');
                    setValidationError('');
                  }}
                  className="text-xs text-blue-200/80 hover:text-white transition-colors flex items-center space-x-1"
                  title="Clear text"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
                <span className="text-xs font-medium text-cyan-200 bg-blue-600/30 px-2.5 py-1 rounded-full border border-blue-400/35">
                  {text.length} / 5000
                </span>
              </div>
            </div>

            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, 5000));
                if (validationError) setValidationError('');
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isGenerating) {
                  e.preventDefault();
                  handleGenerate();
                }
              }}
              rows={5}
              placeholder="Type or paste your script here... (Ctrl+Enter to generate)"
              className="w-full studio-well rounded-2xl p-4 text-slate-100 placeholder-blue-200/45 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 transition-all text-sm leading-relaxed resize-none custom-scrollbar"
            />

            {validationError && (
              <div className="mt-3 flex items-center space-x-2 text-xs text-rose-300 bg-rose-500/15 border border-rose-400/35 px-3.5 py-2 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            <div className="flex items-center justify-between mt-3 text-xs text-blue-200/75">
              <span>Tip: Switch language to auto-load sample scripts or press Ctrl+Enter.</span>
              <span className="text-cyan-300 font-semibold">{selectedLang.name}</span>
            </div>
          </div>

          {/* Controls Row 1 */}
          <div ref={controlsRowRef} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Searchable World Language Selector */}
            <div>
              <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                Language ({LANGUAGES.length})
              </label>
              <SearchableLanguageSelect
                selected={selectedLang}
                onSelect={(lang) => {
                  handleLanguageChange(lang);
                  setIsVoiceOpen(false);
                  setIsEmotionOpen(false);
                }}
                placeholder="Search world languages..."
                buttonClassName="w-full studio-card hover:border-cyan-400/50 p-3.5 rounded-2xl flex items-center justify-between text-sm text-white font-medium transition-all"
              />
            </div>

            {/* Voice Selector */}
            <div className="relative">
              <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                Voice ({allVoices.length})
              </label>
              <button
                onClick={() => {
                  setIsVoiceOpen(!isVoiceOpen);
                  setIsEmotionOpen(false);
                }}
                className="w-full studio-card hover:border-cyan-400/50 p-3 rounded-2xl flex items-center justify-between text-sm text-white font-medium transition-all"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <img
                    src={selectedVoice.avatar}
                    alt={selectedVoice.name}
                    className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-cyan-400/50"
                  />
                  <span className="truncate">
                    {selectedVoice.name} ({selectedVoice.gender})
                  </span>
                </div>
                <ChevronDown className="w-4 h-4 text-cyan-300 shrink-0" />
              </button>

              {isVoiceOpen && (
                <div className="absolute left-0 mt-2 w-full bg-[#0a1642] border border-blue-400/40 rounded-2xl shadow-2xl py-2 z-50 max-h-60 overflow-y-auto custom-scrollbar">
                  {allVoices.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setSelectedVoice(v);
                        setIsVoiceOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm hover:bg-blue-500/20 transition-colors ${
                        selectedVoice.id === v.id
                          ? 'text-cyan-300 font-semibold bg-blue-500/25'
                          : 'text-slate-200'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <img src={v.avatar} alt={v.name} className="w-7 h-7 rounded-lg object-cover shrink-0" />
                        <span className="font-medium truncate">{v.name}</span>
                        {v.isCustom && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-200 border border-purple-400/40">
                            Custom
                          </span>
                        )}
                      </div>
                      {selectedVoice.id === v.id && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Emotion Selector */}
            <div className="relative">
              <label className="block text-xs font-semibold text-blue-200/80 mb-1.5 uppercase tracking-wider">
                Emotion / Style
              </label>
              <button
                onClick={() => {
                  setIsEmotionOpen(!isEmotionOpen);
                  setIsVoiceOpen(false);
                }}
                className="w-full studio-card hover:border-cyan-400/50 p-3.5 rounded-2xl flex items-center justify-between text-sm text-white font-medium transition-all"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <span className="text-base">{selectedEmotion.icon}</span>
                  <span className="truncate">{selectedEmotion.name}</span>
                </div>
                <ChevronDown className="w-4 h-4 text-cyan-300 shrink-0" />
              </button>

              {isEmotionOpen && (
                <div className="absolute left-0 mt-2 w-full bg-[#0a1642] border border-blue-400/40 rounded-2xl shadow-2xl py-2 z-50 max-h-60 overflow-y-auto custom-scrollbar">
                  {EMOTIONS.map((emo) => (
                    <button
                      key={emo.id}
                      onClick={() => {
                        setSelectedEmotion(emo);
                        setIsEmotionOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm hover:bg-blue-500/20 transition-colors ${
                        selectedEmotion.id === emo.id
                          ? 'text-cyan-300 font-semibold bg-blue-500/25'
                          : 'text-slate-200'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <span className="text-base">{emo.icon}</span>
                        <span>{emo.name}</span>
                      </div>
                      {selectedEmotion.id === emo.id && <Check className="w-4 h-4 text-cyan-300" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Emotion Tone Quick-Select & Intensity Slider */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-cyan-300" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Speech Emotion &amp; Tone
                </span>
              </div>
              <span className="text-[11px] font-semibold text-cyan-200 bg-cyan-500/15 px-3 py-1 rounded-full border border-cyan-400/30">
                {selectedEmotion.icon} {selectedEmotion.name} • {emotionProsody.toneDesc}
              </span>
            </div>

            {/* Quick-select emotion pills including Happy, Sad, Angry, Neutral */}
            <div className="flex flex-wrap gap-2">
              {EMOTIONS.map((emo) => (
                <button
                  key={emo.id}
                  type="button"
                  onClick={() => {
                    setSelectedEmotion(emo);
                    setGeneratedAudioUrl(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 border transition-all ${
                    selectedEmotion.id === emo.id
                      ? 'bg-gradient-to-r from-cyan-500/30 to-purple-600/35 border-cyan-400 text-white shadow-md shadow-cyan-500/20'
                      : 'studio-well text-blue-200/80 hover:text-white hover:border-blue-400/50'
                  }`}
                >
                  <span>{emo.icon}</span>
                  <span>{emo.name}</span>
                </button>
              ))}
            </div>

            {/* Emotion Intensity Slider & Live Metadata Parameters */}
            <div className="pt-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-200">
                <span>Emotion Intensity</span>
                <span className="text-cyan-300 font-mono tabular-nums">
                  {emotionIntensity}% ({emotionIntensity <= 35 ? 'Subtle' : emotionIntensity >= 75 ? 'Expressive' : 'Balanced'})
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={emotionIntensity}
                onChange={(e) => {
                  setEmotionIntensity(parseInt(e.target.value, 10));
                  setGeneratedAudioUrl(null);
                }}
                aria-label="Emotion Intensity"
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-blue-200/70">
                <div className="flex items-center space-x-1.5">
                  {[
                    { pct: 25, label: '25% Subtle' },
                    { pct: 50, label: '50% Balanced' },
                    { pct: 80, label: '80% Urgent/Vivid' },
                    { pct: 100, label: '100% Max' },
                  ].map((preset) => (
                    <button
                      key={preset.pct}
                      type="button"
                      onClick={() => {
                        setEmotionIntensity(preset.pct);
                        setGeneratedAudioUrl(null);
                      }}
                      className={`px-2 py-0.5 rounded-md border transition-colors ${
                        emotionIntensity === preset.pct
                          ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200 font-semibold'
                          : 'bg-[#071133] border-blue-400/25 text-blue-200/75 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono tabular-nums text-blue-200/80">
                  Metadata: {selectedEmotion.name} · {effectiveSpeed}x tempo ·{' '}
                  {effectivePitch >= 0 ? `+${effectivePitch}` : effectivePitch} pitch
                </span>
              </div>
            </div>
          </div>

          {/* Controls Row 2: Sliders & Quality Switch */}
          <div className="studio-card rounded-3xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200 mb-2">
                <span>Speed</span>
                <span className="text-cyan-300 font-mono">{speed.toFixed(1)}x</span>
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
              <div className="flex justify-between text-[10px] text-blue-200/60 mt-1">
                <span>0.5x</span>
                <span>1.0x</span>
                <span>2.0x</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200 mb-2">
                <span>Pitch</span>
                <span className="text-purple-300 font-mono">{pitch > 0 ? `+${pitch}` : pitch}</span>
              </div>
              <input
                type="range"
                min="-5"
                max="5"
                step="1"
                value={pitch}
                onChange={(e) => setPitch(parseInt(e.target.value))}
                className="w-full cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-blue-200/60 mt-1">
                <span>Low</span>
                <span>Normal</span>
                <span>High</span>
              </div>
            </div>

            <div className="flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200 mb-2">
                <span className="flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                  <span>High Quality</span>
                </span>
                <span className="text-[10px] text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-400/30">
                  Studio
                </span>
              </div>
              <div className="flex items-center justify-between studio-well px-4 py-2.5 rounded-2xl">
                <span className="text-xs text-slate-200">{highQuality ? 'Neural 48kHz' : 'Standard 24kHz'}</span>
                <button
                  onClick={() => setHighQuality(!highQuality)}
                  className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors ${
                    highQuality ? 'bg-gradient-to-r from-cyan-400 to-blue-600' : 'bg-slate-700'
                  }`}
                  aria-label="Toggle high quality"
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      highQuality ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Real-Time Noise Reduction Toggle & Strength Slider */}
            <div className="md:col-span-3 pt-4 border-t border-blue-500/20 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2.5">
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
                        ? `Active DSP Filter • Strength ${noiseReductionStrength}% (HP ${Math.round(
                            65 + (noiseReductionStrength / 100) * 175
                          )}Hz • Hiss Cut ${(14.5 - (noiseReductionStrength / 100) * 9.2).toFixed(
                            1
                          )}kHz)`
                        : 'Attenuates low-end rumble, hiss, and background artifacts during playback & export'}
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
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200 mb-1.5">
                  <span>Noise Reduction Strength</span>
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
            <div className="md:col-span-3 pt-4 border-t border-blue-500/20">
              <PitchFormantModule value={pitchFormant} onChange={setPitchFormant} />
            </div>

            {/* Acoustic Environment Convolution Reverb Selector */}
            <div className="md:col-span-3 pt-4 border-t border-blue-500/20">
              <AcousticEnvironmentModule value={acousticEnv} onChange={setAcousticEnv} />
            </div>

            {/* Voice Effects Panel */}
            <div className="md:col-span-3 pt-4 border-t border-blue-500/20">
              <VoiceEffectsPanel
                onApplyEffectPreset={handleApplyEffectPreset}
                activePresetId={activeEffectPreset}
              />
            </div>
          </div>

          {/* Generate Button */}
          <button
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
            className="w-full py-4 px-8 rounded-2xl studio-cta text-white font-bold text-base transition-all transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-3"
          >
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Synthesizing {selectedEmotion.name} Speech...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Generate Speech ({selectedEmotion.name})</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column: Audio Output Preview Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="studio-card rounded-3xl p-6 flex flex-col justify-between sticky top-28">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-blue-500/20 mb-6">
                <div className="flex items-center space-x-3">
                  <img
                    src={selectedVoice.avatar}
                    alt={selectedVoice.name}
                    className="w-12 h-12 rounded-2xl object-cover shadow-md ring-2 ring-cyan-400/50"
                  />
                    <div>
                      <h4 className="text-white font-bold text-base">{selectedVoice.name}</h4>
                      <p className="text-xs text-blue-200/75">
                        {selectedLang.name} • {selectedEmotion.icon} {selectedEmotion.name} ({emotionIntensity}%)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 px-3 py-1 rounded-full text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{isPlaying ? 'Playing' : hasGenerated ? 'Generated' : 'Ready'}</span>
                  </div>
                </div>

                {/* Real-Time Audio Visualization Box */}
                <div className="studio-well rounded-2xl p-5 mb-6 relative overflow-hidden">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
                      {audioEngineLabel} Player
                    </span>
                    <div className="text-xs font-mono text-cyan-300">
                      {formatClock(currentTime)} / {formatClock(duration)}
                    </div>
                  </div>

                  <div className="mb-4">
                    <AudioVisualizer
                      isPlaying={isPlaying}
                      pattern={vizPattern}
                      onPatternChange={setVizPattern}
                      showPatternSelector
                      analyser={activeAnalyser}
                      accentTheme={
                        (selectedEmotion.id === 'happy' || selectedEmotion.id === 'energetic'
                          ? 'amber'
                          : selectedEmotion.id === 'sad' || selectedEmotion.id === 'calm'
                          ? 'emerald'
                          : selectedEmotion.id === 'angry' || selectedEmotion.id === 'dramatic'
                          ? 'purple'
                          : 'cyan') as VisualizerTheme
                      }
                      height={108}
                      speed={effectiveSpeed}
                      pitch={effectivePitch}
                      intensity={emotionIntensity}
                      progress={duration > 0 ? currentTime / duration : 0}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-blue-500/20">
                    <button
                      onClick={togglePlay}
                      className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 text-white flex items-center justify-center hover:brightness-110 transition-all shadow-lg shadow-blue-500/40"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5 fill-white" />
                      ) : (
                        <Play className="w-5 h-5 fill-white ml-0.5" />
                      )}
                    </button>

                    <div className="flex items-center space-x-3">
                      <button
                        onClick={() => setIsMuted(!isMuted)}
                        className="text-slate-400 hover:text-white transition-colors"
                        aria-label={isMuted ? 'Unmute' : 'Mute'}
                      >
                        {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                      </button>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={isMuted ? 0 : volume}
                        onChange={(e) => {
                          setVolume(parseFloat(e.target.value));
                          setIsMuted(false);
                        }}
                        className="w-24 accent-blue-500 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => void handleDownload()}
                        className="px-3 h-10 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 disabled:opacity-50 text-cyan-200 flex items-center justify-center space-x-1.5 transition-all border border-blue-400/35 text-xs font-bold"
                        title={`Download ${exportFormat.toUpperCase()} Audio`}
                      >
                        <Download className="w-4 h-4" />
                        <span>{isExporting ? 'Exporting...' : exportFormat.toUpperCase()}</span>
                      </button>
                      <button
                        onClick={handleShare}
                        className="w-10 h-10 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 text-purple-200 flex items-center justify-center transition-all border border-purple-400/35"
                        title="Copy Share Summary"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* File Format Selector */}
                  <div className="mt-4 pt-3.5 border-t border-blue-500/20 flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2 min-w-0">
                      <FileAudio className="w-4 h-4 text-cyan-300 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-white block">File Format</span>
                        <span className="text-[10px] text-blue-200/70 block truncate">
                          {exportFormat === 'wav'
                            ? 'Lossless PCM 16-bit WAV'
                            : exportFormat === 'mp3'
                            ? 'Compressed 192kbps MP3'
                            : exportFormat === 'flac'
                            ? 'Lossless FLAC Archive'
                            : exportFormat === 'ogg'
                            ? 'Ogg Opus 128kbps'
                            : 'AAC-LC 128kbps ADTS'}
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
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition-all ${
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

                {/* Real-time Pitch Frequency ($F_0$) Monitor */}
                <div className="studio-well rounded-2xl p-3.5 mb-4 space-y-1.5 border border-cyan-400/35">
                  <div className="flex justify-between text-[10px] text-blue-200/80 font-mono">
                    <span>Pitch Frequency ($F_0$) Monitor</span>
                    <span className="text-cyan-300 font-bold">
                      {Math.round(175 + effectivePitch * 14 + Math.sin(currentTime * 8) * 10)} Hz
                    </span>
                  </div>
                  <div className="relative h-10 w-full flex items-end">
                    <svg className="absolute inset-0 w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 280 50">
                      <path
                        d={Array.from({ length: 16 })
                          .map((_, i) => {
                            const variation = Math.sin(i * 0.9 + currentTime * 6) * 12 + (effectivePitch * 8);
                            const freqVal = Math.round(175 + variation);
                            const x = i * (280 / 15);
                            const y = 40 - ((freqVal - 100) / 150) * 32;
                            return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                          })
                          .join(' ')}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                      />
                    </svg>
                    <div className="flex justify-between w-full text-[9px] text-blue-300/60 pt-8">
                      <span>100 Hz</span>
                      <span>175 Hz</span>
                      <span>250 Hz</span>
                    </div>
                  </div>
                </div>

                {/* Specs */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="studio-well p-3 rounded-xl flex items-center space-x-2.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                    <span className="text-slate-100 font-medium truncate">
                      Tone: {selectedEmotion.name} ({emotionIntensity}%)
                    </span>
                  </div>
                  <div className="studio-well p-3 rounded-xl flex items-center space-x-2.5">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0
                          ? 'bg-purple-400 shadow-[0_0_8px_#c084fc]'
                          : noiseReductionEnabled
                          ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                          : 'bg-slate-500'
                      }`}
                    />
                    <span className="text-slate-100 font-medium truncate">
                      {acousticEnv.preset !== 'dry' && acousticEnv.wetMixPercent > 0
                        ? `Space: ${getAcousticPresetSpec(acousticEnv.preset).name}`
                        : noiseReductionEnabled
                        ? `Noise Clean: ${noiseReductionStrength}%`
                        : audioEngineLabel}
                    </span>
                  </div>
                </div>
            </div>

            <div className="mt-6 pt-4 border-t border-blue-500/20 text-center">
              <p className="text-[11px] text-blue-200/70">
                Demo Mode uses browser SpeechSynthesis &amp; WAV synthesis. Cloud neural voices require an external Voice AI API key.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
