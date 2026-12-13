export type TabType =
  | 'home'
  | 'ai-projects'
  | 'ai-chat'
  | 'podcast'
  | 'tts'
  | 'stt'
  | 'translation'
  | 'voice-design'
  | 'cloning'
  | 'voiceover'
  | 'voice-comparison'
  | 'soundboard'
  | 'dictionary'
  | 'voice-reader'
  | 'batch-processing'
  | 'audio-metadata'
  | 'projects'
  | 'history'
  | 'settings'
  | 'help-support';

export type AudioExportFormat = 'wav' | 'mp3' | 'flac' | 'ogg' | 'aac';

export interface PitchFormantConfig {
  enabled: boolean;
  fundamentalSemitones: number; // -12 to +12 semitones (F0 shift)
  formantSemitones: number;     // -12 to +12 semitones (vocal tract formant shift)
  mixPercent: number;           // 0 to 100
}

export type AcousticEnvironmentId =
  | 'dry'
  | 'studio-booth'
  | 'small-room'
  | 'concert-hall'
  | 'church'
  | 'stadium';

export interface AcousticEnvironmentConfig {
  preset: AcousticEnvironmentId;
  wetMixPercent: number; // 0 to 100
  dampingHz: number;     // 1800 to 20000
}

export interface ScriptTalkingPoint {
  id: string;
  point: string;
  emphasis: string;
  recommendedWpm: number;
}

export interface ScriptSceneMarker {
  id: string;
  markerLabel: string;
  startTimestamp: string;
  estimatedSec: number;
  toneCue: string;
  pauseBeforeSec: number;
  excerpt: string;
}

export interface ScriptSummaryResult {
  overview: string;
  totalWords: number;
  estimatedDurationSec: number;
  targetWpm: number;
  talkingPoints: ScriptTalkingPoint[];
  sceneMarkers: ScriptSceneMarker[];
  engineLabel?: string;
}

export type TimelineTrackKind = 'voice' | 'music' | 'sfx';

export type TimelinePresetId =
  | 'music-lofi'
  | 'music-uplift'
  | 'music-ambient'
  | 'sfx-chime'
  | 'sfx-whoosh'
  | 'sfx-applause'
  | 'sfx-bass';

export interface TimelineClip {
  id: string;
  track: TimelineTrackKind;
  title: string;
  subtitle: string;
  startSec: number;
  durationSec: number;
  audioUrl?: string;
  presetId?: TimelinePresetId;
  seedText?: string;
  baseFreq?: number;
}

export interface Voice {
  id: string;
  name: string;
  gender: 'Female' | 'Male' | 'Neutral';
  language: string;
  avatar: string;
  badge?: string;
  previewUrl?: string;
  isCustom?: boolean;
  style?: string;
  createdAt?: string;
}

export interface Language {
  code: string;
  name: string;
  flag: string;
}

export interface Emotion {
  id: string;
  name: string;
  icon: string;
}

export type HistoryCategory =
  | 'TTS'
  | 'STT'
  | 'Translation'
  | 'Cloning'
  | 'Cover Studio'
  | 'Voice Design';

export interface AudioMetadataCustomTag {
  key: string;
  value: string;
}

export interface AudioMetadata {
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: string;
  trackNumber: string;
  comment: string;
  id3Version: 'ID3v2.3';
  customTags?: AudioMetadataCustomTag[];
  updatedAt?: string;
}

export interface GenerationHistoryItem {
  id: string;
  text: string;
  voiceName: string;
  voiceAvatar: string;
  language: string;
  emotion: string;
  speed: number;
  pitch: number;
  duration: string;
  createdAt: string;
  audioUrl?: string;
  favorite: boolean;
  category?: HistoryCategory;
  customCategory?: string;
  projectFolderId?: string;
  projectFolderName?: string;
  title?: string;
  badge?: string;
  durationSec?: number;
  metadata?: AudioMetadata;
}

export interface VoiceoverBlock {
  id: string;
  speakerId: string;
  speakerName: string;
  speakerAvatar: string;
  text: string;
  emotion: string;
  pauseAfter: number; // seconds
}

export interface ProjectFolderAsset {
  id: string;
  kind: 'script' | 'audio' | 'project';
  name: string;
  content?: string;
  audioUrl?: string;
  voiceName?: string;
  language?: string;
  duration?: string;
  projectId?: string;
  createdAt: string;
}

export interface ProjectFolder {
  id: string;
  name: string;
  description?: string;
  color: 'cyan' | 'purple' | 'emerald' | 'amber';
  createdAt: string;
  assets: ProjectFolderAsset[];
}

export interface Project {
  id: string;
  title: string;
  type: 'Podcast' | 'Commercial' | 'Audiobook' | 'Video Dub';
  duration: string;
  updatedAt: string;
  blocksCount: number;
  status: 'Completed' | 'Draft' | 'Processing';
  description?: string;
  folderId?: string;
}

export interface AIProjectCard {
  id: string;
  title: string;
  desc: string;
  date: string;
  status: 'Completed' | 'In Progress' | 'Draft';
  targetTab: TabType;
  artwork: 'cover' | 'weather' | 'translation' | 'bot';
}

export interface AppSettings {
  languageCode: string;
  themeMode: 'sun' | 'moon' | 'purple';
  defaultVoice: string;
  outputVolume: number;
  voiceSpeed: number;
  pitch: number;
  preferredExportFormat: AudioExportFormat;
  highQuality: boolean;
  autoSave: boolean;
  offlineMode: boolean;
  notifications: boolean;
  gpuAccel: boolean;
  profileName: string;
  profileEmail: string;
  planTier: 'Free Plan' | 'PRO Demo';
}

export interface SupportTicket {
  id: string;
  category: string;
  priority: 'Normal' | 'High';
  email: string;
  subject: string;
  description: string;
  createdAt: string;
  status: 'Open (Demo)' | 'Received';
}

export interface DemoToast {
  id: string;
  type: 'success' | 'info' | 'error';
  message: string;
}

export type AIChatMode = 'assistant' | 'script-writer' | 'translator' | 'lyrics';

export interface AIChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export interface AIChatThread {
  id: string;
  title: string;
  mode: AIChatMode;
  preferredLanguage: string;
  updatedAt: string;
  messages: AIChatMessage[];
}
