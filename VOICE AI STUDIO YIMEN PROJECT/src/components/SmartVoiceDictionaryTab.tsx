/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Search,
  Volume2,
  Play,
  Pause,
  Square,
  Download,
  Copy,
  Check,
  Sparkles,
  ArrowRightLeft,
  Bookmark,
  RefreshCw,
  Globe,
  FileText,
  Loader2,
  Headphones,
  Trash2,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, GenerationHistoryItem, DemoToast } from '../types';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';
import {
  demoTranslateText,
  playDemoSpeech,
  stopDemoAudio,
  downloadWavFile,
  downloadTextFile,
} from '../utils/audioDemo';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';

interface SmartVoiceDictionaryTabProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  onSendToVoiceReader: (text: string, languageCode: string, sourceText?: string) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

interface DictionaryEntry {
  word: string;
  sourceLang: string;
  targetLang: string;
  partOfSpeech: string;
  phonetic: string;
  sourcePhonetic?: string;
  definition: string;
  translation: string;
  exampleSource: string;
  exampleTarget: string;
  synonyms: string[];
  usageNotes?: string;
  isDemoFallback?: boolean;
}

interface SavedBookmark {
  id: string;
  word: string;
  translation: string;
  sourceCode: string;
  targetCode: string;
  phonetic: string;
  entry: DictionaryEntry;
}

const AUTO_SOURCE_LANG: Language = {
  code: 'auto',
  name: 'Auto-Detect',
  flag: '🌐',
};

const SOURCE_LANGUAGES: Language[] = [AUTO_SOURCE_LANG, ...LANGUAGES];

const TTS_VOICES = [
  { id: 'Kore', label: 'Kore (Clear)' },
  { id: 'Puck', label: 'Puck (Bright)' },
  { id: 'Charon', label: 'Charon (Deep)' },
  { id: 'Fenrir', label: 'Fenrir (Bold)' },
  { id: 'Zephyr', label: 'Zephyr (Warm)' },
] as const;

const SAMPLE_DICTIONARY: Record<string, Partial<DictionaryEntry>> = {
  'ሰላም': {
    partOfSpeech: 'Noun / Greeting',
    phonetic: '[hɛˈloʊ] / [piːs]',
    sourcePhonetic: '[sɛ.ˈlam]',
    definition: 'Peace, tranquility, or a cordial greeting wishing someone well.',
    translation: 'Peace / Hello',
    exampleSource: 'ሰላም እንዴት ነህ? ዛሬ ቀኑ ውብ ነው።',
    exampleTarget: 'Hello, how are you? Today is a beautiful day.',
    synonyms: ['Hello', 'Greetings', 'Peace', 'Harmony'],
    usageNotes: 'Used universally in Ethiopia as both an everyday greeting and the word for peace.',
  },
  'ፍቅር': {
    partOfSpeech: 'Noun',
    phonetic: '[lʌv]',
    sourcePhonetic: '[fə.ˈqər]',
    definition: 'An intense feeling of deep affection, care, and devotion.',
    translation: 'Love',
    exampleSource: 'ፍቅር የሁሉ ነገር መሠረት ነው።',
    exampleTarget: 'Love is the foundation of everything.',
    synonyms: ['Affection', 'Devotion', 'Care', 'Warmth'],
    usageNotes: 'Common in everyday speech, literature, and songs.',
  },
  'መጽሐፍ': {
    partOfSpeech: 'Noun',
    phonetic: '[bʊk]',
    sourcePhonetic: '[mɛt͡ʃ.ˈhaf]',
    definition: 'A written or printed work consisting of bound pages.',
    translation: 'Book',
    exampleSource: 'አዲስ መጽሐፍ አነበብኩ።',
    exampleTarget: 'I read a new book.',
    synonyms: ['Volume', 'Publication', 'Text', 'Novel'],
    usageNotes: 'Plural form in Amharic is መጽሐፍት (metsahift) or መጻሕፍት.',
  },
  'ትምህርት': {
    partOfSpeech: 'Noun',
    phonetic: '[ˌɛdʒ.ʊˈkeɪ.ʃən]',
    sourcePhonetic: '[təm.ˈhərt]',
    definition: 'The process of learning, teaching, or acquiring knowledge and skills.',
    translation: 'Education / Learning',
    exampleSource: 'ትምህርት ለሕይወት ቁልፍ ነው።',
    exampleTarget: 'Education is the key to life.',
    synonyms: ['Learning', 'Study', 'Knowledge', 'Schooling'],
    usageNotes: 'Also refers to a school lesson or academic subject.',
  },
};

const POPULAR_QUERIES = [
  'ሰላም',
  'ፍቅር',
  'መጽሐፍ',
  'አመሰግናለሁ',
  'Good morning',
  'Knowledge',
  'Thank you very much',
  'Akkam jirta',
];

export const SmartVoiceDictionaryTab: React.FC<SmartVoiceDictionaryTabProps> = ({
  onAddHistory,
  onSendToVoiceReader,
  notify,
}) => {
  const [query, setQuery] = useState('ሰላም');
  const [sourceLang, setSourceLang] = useState<Language>(LANGUAGES[0]); // Amharic
  const [targetLang, setTargetLang] = useState<Language>(
    () => LANGUAGES.find((l) => l.code === 'en') ?? LANGUAGES[1]
  ); // English
  const [voiceName, setVoiceName] = useState<string>('Kore');

  const [entry, setEntry] = useState<DictionaryEntry>({
    word: 'ሰላም',
    sourceLang: 'Amharic',
    targetLang: 'English',
    partOfSpeech: 'Noun / Greeting',
    phonetic: '[hɛˈloʊ] / [piːs]',
    sourcePhonetic: '[sɛ.ˈlam]',
    definition: 'Peace, tranquility, or a cordial greeting wishing someone well.',
    translation: 'Peace / Hello',
    exampleSource: 'ሰላም እንዴት ነህ? ዛሬ ቀኑ ውብ ነው።',
    exampleTarget: 'Hello, how are you? Today is a beautiful day.',
    synonyms: ['Hello', 'Greetings', 'Peace', 'Harmony'],
    usageNotes: 'Used universally in Ethiopia as both an everyday greeting and the word for peace.',
  });

  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(() =>
    loadFromStorage<SavedBookmark[]>(STORAGE_KEYS.DICTIONARY_BOOKMARKS, [])
  );

  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeAudioTarget, setActiveAudioTarget] = useState<'translation' | 'example' | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(4);
  const [copied, setCopied] = useState(false);

  const playTimerRef = useRef<number | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioDataUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.DICTIONARY_BOOKMARKS, bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    if (isPlaying) {
      playTimerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= duration) {
            return duration;
          }
          return prev + 0.1;
        });
      }, 100);
    } else if (playTimerRef.current) {
      clearInterval(playTimerRef.current);
    }
    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying, duration]);

  const stopAllPlayback = () => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    stopDemoAudio();
    if (htmlAudioRef.current) {
      try {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      htmlAudioRef.current = null;
    }
    setIsLoadingAudio(false);
    setIsPlaying(false);
    setActiveAudioTarget(null);
    setCurrentTime(0);
  };

  useEffect(() => {
    return () => {
      lookupAbortRef.current?.abort();
      stopAllPlayback();
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, []);

  const playVoiceOutput = async (
    textToSpeak: string,
    target: 'translation' | 'example' = 'translation'
  ) => {
    const cleanText = textToSpeak.trim();
    if (!cleanText) return;

    stopAllPlayback();
    setActiveAudioTarget(target);
    setIsLoadingAudio(true);

    const estDur = Math.max(2, Math.min(14, Math.ceil(cleanText.length / 14)));
    setDuration(estDur);

    const controller = new AbortController();
    ttsAbortRef.current = controller;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          language: targetLang.name,
          voiceName,
          style: `Clear, natural dictionary pronunciation in ${targetLang.name}`,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error('Neural TTS unavailable');
      }

      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        throw new Error('Missing audio payload');
      }
      if (controller.signal.aborted) return;

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      audioDataUrlRef.current = dataUrl;

      const audio = new Audio(dataUrl);
      htmlAudioRef.current = audio;

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(Math.max(1, Math.ceil(audio.duration)));
        }
      };
      audio.onended = () => {
        setIsPlaying(false);
        setActiveAudioTarget(null);
        setCurrentTime(0);
        htmlAudioRef.current = null;
      };
      audio.onerror = () => {
        setIsPlaying(false);
        setActiveAudioTarget(null);
        htmlAudioRef.current = null;
      };

      setIsLoadingAudio(false);
      setIsPlaying(true);
      setCurrentTime(0);
      await audio.play().catch(() => {
        setIsPlaying(false);
        setActiveAudioTarget(null);
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setIsLoadingAudio(false);
        setIsPlaying(false);
        setActiveAudioTarget(null);
        return;
      }
      setIsLoadingAudio(false);
      setIsPlaying(true);
      setCurrentTime(0);
      playDemoSpeech({
        text: cleanText,
        langCode: targetLang.code,
        speed: 0.95,
        baseFreq: 185,
        durationSec: estDur,
        onEnded: () => {
          setIsPlaying(false);
          setActiveAudioTarget(null);
          setCurrentTime(0);
        },
      });
    }
  };

  const buildLocalFallbackEntry = (q: string): DictionaryEntry => {
    const matched = SAMPLE_DICTIONARY[q];
    if (matched) {
      return {
        word: q,
        sourceLang: sourceLang.name,
        targetLang: targetLang.name,
        partOfSpeech: matched.partOfSpeech || 'Word / Phrase',
        phonetic: matched.phonetic || `[${q.toLowerCase().slice(0, 12)}]`,
        sourcePhonetic: matched.sourcePhonetic,
        definition: matched.definition || `Meaning of "${q}" in ${targetLang.name}.`,
        translation:
          targetLang.code === 'en'
            ? matched.translation || q
            : demoTranslateText(q, sourceLang.code, targetLang.code, targetLang.name),
        exampleSource: matched.exampleSource || q,
        exampleTarget:
          matched.exampleTarget ||
          demoTranslateText(q, sourceLang.code, targetLang.code, targetLang.name),
        synonyms: matched.synonyms || ['Expression', 'Term'],
        usageNotes: matched.usageNotes,
        isDemoFallback: true,
      };
    }

    const demoTrans = demoTranslateText(
      q,
      sourceLang.code === 'auto' ? 'en' : sourceLang.code,
      targetLang.code,
      targetLang.name.split(' ')[0]
    );
    return {
      word: q,
      sourceLang: sourceLang.name,
      targetLang: targetLang.name,
      partOfSpeech: q.includes(' ') ? 'Phrase' : 'Word',
      phonetic: `[${demoTrans.toLowerCase().slice(0, 18)}]`,
      definition: `Local Demo translation of "${q}" into ${targetLang.name}. Add GEMINI_API_KEY in Settings > Secrets for full live AI dictionary definitions for any word.`,
      translation: demoTrans,
      exampleSource: q,
      exampleTarget: demoTrans,
      synonyms: [targetLang.name.split(' ')[0], 'Translation'],
      isDemoFallback: true,
    };
  };

  const handleLookup = async (searchWord?: string) => {
    const q = (searchWord !== undefined ? searchWord : query).trim();
    if (!q) {
      notify('Please enter a word or phrase to look up.', 'error');
      return;
    }

    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    stopAllPlayback();
    audioDataUrlRef.current = null;
    setIsSearching(true);

    try {
      const res = await fetch('/api/dictionary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: q,
          sourceLanguage: sourceLang.name,
          targetLanguage: targetLang.name,
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as Partial<DictionaryEntry> & {
        error?: string;
      };

      if (!res.ok || !data.translation) {
        throw new Error(data.error || 'Dictionary API unavailable');
      }

      const newEntry: DictionaryEntry = {
        word: data.word || q,
        sourceLang: data.sourceLang || sourceLang.name,
        targetLang: data.targetLang || targetLang.name,
        partOfSpeech: data.partOfSpeech || 'Word / Phrase',
        phonetic: data.phonetic || '',
        sourcePhonetic: data.sourcePhonetic || '',
        definition: data.definition || '',
        translation: data.translation,
        exampleSource: data.exampleSource || q,
        exampleTarget: data.exampleTarget || data.translation,
        synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
        usageNotes: data.usageNotes || '',
        isDemoFallback: false,
      };

      setEntry(newEntry);
      setIsSearching(false);

      const estDur = Math.max(2, Math.min(12, Math.ceil(newEntry.translation.length / 14)));
      setDuration(estDur);

      onAddHistory({
        id: 'dict-' + Date.now(),
        title: `Dictionary (${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]})`,
        category: 'Translation',
        text: `${q} → ${newEntry.translation}`,
        voiceName,
        voiceAvatar:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
        language: `${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]}`,
        emotion: 'Clear',
        badge: 'Dictionary',
        speed: 1.0,
        pitch: 0,
        duration: `0:${estDur.toString().padStart(2, '0')}`,
        durationSec: estDur,
        createdAt: 'Just now',
        favorite: false,
      });

      notify(`Translated "${q}" to ${targetLang.name.split(' ')[0]}!`, 'success');
      void playVoiceOutput(newEntry.translation, 'translation');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const fallback = buildLocalFallbackEntry(q);
      setEntry(fallback);
      setIsSearching(false);
      notify(
        err instanceof Error && !err.message.includes('not configured')
          ? `Using offline dictionary fallback (${err.message}).`
          : 'Loaded dictionary preview (Offline Fallback).',
        'info'
      );
      void playVoiceOutput(fallback.translation, 'translation');
    }
  };

  const isBookmarked = bookmarks.some(
    (b) =>
      b.word.toLowerCase() === entry.word.toLowerCase() &&
      b.targetCode === targetLang.code
  );

  const handleToggleBookmark = () => {
    if (isBookmarked) {
      setBookmarks((prev) =>
        prev.filter(
          (b) =>
            !(
              b.word.toLowerCase() === entry.word.toLowerCase() &&
              b.targetCode === targetLang.code
            )
        )
      );
      notify('Removed from saved wordbook.', 'info');
      return;
    }

    const newBookmark: SavedBookmark = {
      id: `bm-${Date.now()}`,
      word: entry.word,
      translation: entry.translation,
      sourceCode: sourceLang.code,
      targetCode: targetLang.code,
      phonetic: entry.phonetic,
      entry,
    };
    setBookmarks((prev) => [newBookmark, ...prev.slice(0, 29)]);
    notify('Saved word to your dictionary wordbook!', 'success');
  };

  const handleDownloadWav = () => {
    if (audioDataUrlRef.current) {
      const a = document.createElement('a');
      a.href = audioDataUrlRef.current;
      a.download = `dictionary-${targetLang.code}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notify(`Downloaded neural WAV pronunciation (${targetLang.name.split(' ')[0]}).`, 'success');
      return;
    }
    downloadWavFile(`dictionary-${targetLang.code}.wav`, {
      durationSec: duration,
      speed: 1.0,
      seedText: entry.translation,
    });
    notify(`Downloaded WAV audio for "${entry.word}".`, 'success');
  };

  const formatClock = (sec: number) => `0:${Math.floor(sec).toString().padStart(2, '0')}`;

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 pb-24">
      {/* Banner */}
      <div className="relative rounded-3xl studio-banner p-6 md:p-8 overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="absolute right-0 top-0 w-80 h-80 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <BookOpen className="w-8 h-8 text-amber-300" />
              <span>Smart Dictionary &amp; Language Converter</span>
            </h2>
            <span className="text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
              AI Dictionary + Voice
            </span>
          </div>
          <p className="text-blue-100/90 text-sm max-w-2xl">
            Type any word, phrase, or sentence in one language, convert it to any target language with full dictionary meaning &amp; examples, and listen aloud or open it in Voice Reader.
          </p>
        </div>

        <div className="relative z-10 flex items-center space-x-2 bg-[#0a184b]/90 border border-amber-400/40 px-4 py-2.5 rounded-2xl shadow-xl shrink-0">
          <Globe className="w-4 h-4 text-amber-300" />
          <span className="text-xs font-bold text-white tracking-wide">
            {LANGUAGES.length} World Languages
          </span>
        </div>
      </div>

      {/* Language Selector Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center studio-card rounded-3xl p-5">
        <div className="lg:col-span-5 space-y-1.5">
          <label className="text-xs font-semibold text-blue-200/80">
            From Language (Type in)
          </label>
          <SearchableLanguageSelect
            selected={sourceLang}
            languages={SOURCE_LANGUAGES}
            onSelect={(l) => setSourceLang(l)}
            placeholder="Search source language..."
          />
        </div>

        <div className="lg:col-span-2 flex justify-center pt-2 lg:pt-5">
          <button
            type="button"
            onClick={() => {
              if (sourceLang.code === 'auto') {
                const prevTarget = targetLang;
                setSourceLang(prevTarget);
                setTargetLang(LANGUAGES[0]);
              } else {
                const prev = sourceLang;
                setSourceLang(targetLang);
                setTargetLang(prev);
              }
              if (entry.translation) {
                setQuery(entry.translation);
              }
            }}
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-purple-600 text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
            title="Swap Source & Target Languages"
          >
            <ArrowRightLeft className="w-5 h-5" />
          </button>
        </div>

        <div className="lg:col-span-5 space-y-1.5">
          <label className="text-xs font-semibold text-blue-200/80">
            To Language (Convert &amp; Speak)
          </label>
          <SearchableLanguageSelect
            selected={targetLang}
            onSelect={(l) => setTargetLang(l)}
            placeholder="Search target language..."
          />
        </div>
      </div>

      {/* Search & Translate Box */}
      <div className="studio-card rounded-3xl p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-300" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleLookup();
              }}
              placeholder="Type any word, phrase, or sentence (e.g. ሰላም, water, Good morning, Akkam jirta)..."
              className="w-full bg-[#070f30] border border-amber-400/35 rounded-2xl pl-12 pr-4 py-4 text-sm text-white placeholder-blue-200/50 focus:outline-none focus:border-amber-400 shadow-inner font-medium"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleLookup()}
            disabled={isSearching}
            className="px-7 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 text-white font-bold text-sm shadow-lg shadow-orange-500/35 hover:brightness-110 transition-all flex items-center justify-center space-x-2 shrink-0 disabled:opacity-60"
          >
            {isSearching ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Translating...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Convert &amp; Speak</span>
              </>
            )}
          </button>
        </div>

        {/* Popular Suggestions */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 custom-scrollbar">
          <span className="text-xs font-bold text-blue-200/75 shrink-0">Try:</span>
          {POPULAR_QUERIES.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => {
                setQuery(word);
                void handleLookup(word);
              }}
              className="px-3 py-1.5 rounded-xl studio-well text-xs font-semibold text-amber-200 hover:bg-amber-500/20 hover:border-amber-400/50 transition-all shrink-0"
            >
              {word}
            </button>
          ))}
        </div>
      </div>

      {/* Main Dictionary Output & Voice Reader Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dictionary Breakdown */}
        <div className="lg:col-span-7 space-y-6">
          <div className="studio-card rounded-3xl p-6 space-y-5">
            <div className="flex items-start justify-between pb-4 border-b border-blue-500/20 gap-3">
              <div className="min-w-0">
                <div className="flex items-center flex-wrap gap-2.5">
                  <h3 className="text-2xl font-extrabold text-white break-words">{entry.word}</h3>
                  {entry.sourcePhonetic && (
                    <span className="text-xs font-mono text-blue-200 bg-blue-500/20 px-2.5 py-1 rounded-lg border border-blue-400/30">
                      {entry.sourcePhonetic}
                    </span>
                  )}
                  <span className="text-[11px] font-bold text-amber-300 bg-amber-500/20 px-2.5 py-0.5 rounded-full border border-amber-400/35">
                    {entry.partOfSpeech}
                  </span>
                </div>
                <p className="text-xs font-semibold text-blue-200/80 mt-1">
                  {entry.sourceLang} → {entry.targetLang}
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleBookmark}
                className={`p-2.5 rounded-2xl border transition-all shrink-0 ${
                  isBookmarked
                    ? 'bg-amber-500 text-white border-amber-400 shadow-md'
                    : 'studio-well text-blue-200 hover:text-white'
                }`}
                title={isBookmarked ? 'Remove bookmark' : 'Save to wordbook'}
              >
                <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-white' : ''}`} />
              </button>
            </div>

            {/* Target Translation Highlight */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Converted Translation ({entry.targetLang})
                </h4>
                {entry.phonetic && (
                  <span className="text-xs font-mono text-cyan-300">{entry.phonetic}</span>
                )}
              </div>
              <div className="bg-[#12164a]/90 p-4 rounded-2xl border border-amber-400/40 flex items-center justify-between gap-3">
                <p className="text-lg font-extrabold text-cyan-200 break-words">
                  {entry.translation}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying && activeAudioTarget === 'translation') {
                      stopAllPlayback();
                    } else {
                      void playVoiceOutput(entry.translation, 'translation');
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-xs font-bold flex items-center space-x-1.5 shrink-0 transition-all"
                >
                  {isLoadingAudio && activeAudioTarget === 'translation' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isPlaying && activeAudioTarget === 'translation' ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isPlaying && activeAudioTarget === 'translation' ? 'Stop' : 'Speak'}
                  </span>
                </button>
              </div>
            </div>

            {/* Meaning / Definition */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-blue-200/85 uppercase tracking-wider">
                Dictionary Definition
              </h4>
              <p className="text-sm text-slate-100 bg-[#070f30] p-4 rounded-2xl border border-blue-500/20 font-medium leading-relaxed">
                {entry.definition}
              </p>
              {entry.usageNotes && (
                <p className="text-xs text-blue-200/80 italic px-1">
                  Tip: {entry.usageNotes}
                </p>
              )}
            </div>

            {/* Bilingual Example Usage */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-blue-200/85 uppercase tracking-wider">
                  Example Sentence
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying && activeAudioTarget === 'example') {
                      stopAllPlayback();
                    } else {
                      void playVoiceOutput(entry.exampleTarget, 'example');
                    }
                  }}
                  className="text-[11px] font-semibold text-cyan-300 hover:text-white flex items-center space-x-1"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>
                    {isPlaying && activeAudioTarget === 'example'
                      ? 'Stop Example'
                      : 'Listen Example'}
                  </span>
                </button>
              </div>
              <div className="space-y-2">
                <div className="studio-well p-3.5 rounded-2xl text-xs space-y-1">
                  <div className="text-[11px] text-blue-300/70 font-semibold">
                    {entry.sourceLang}:
                  </div>
                  <div className="text-white font-medium">{entry.exampleSource}</div>
                </div>
                <div className="studio-well p-3.5 rounded-2xl text-xs space-y-1 border-cyan-400/25">
                  <div className="text-[11px] text-cyan-300/80 font-semibold">
                    {entry.targetLang}:
                  </div>
                  <div className="text-cyan-100 font-medium">{entry.exampleTarget}</div>
                </div>
              </div>
            </div>

            {/* Synonyms */}
            {entry.synonyms && entry.synonyms.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-blue-200/85 uppercase tracking-wider">
                  Synonyms &amp; Related Words
                </h4>
                <div className="flex flex-wrap gap-2">
                  {entry.synonyms.map((syn, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setQuery(syn);
                        void handleLookup(syn);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/30 border border-blue-400/30 text-xs font-semibold text-blue-200 transition-colors"
                      title="Look up this word"
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Voice Playback & Bookmarks */}
        <div className="lg:col-span-5 space-y-6">
          <div className="studio-card rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-blue-500/20">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center">
                  <Volume2 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Voice Pronunciation</h3>
              </div>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-3 py-1 rounded-full font-semibold border border-amber-400/40">
                Neural Voice
              </span>
            </div>

            {/* Voice Selector */}
            <div>
              <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">
                Speaker Voice
              </label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                className="w-full studio-well rounded-2xl px-3.5 py-2.5 text-xs text-white font-semibold focus:outline-none focus:border-amber-400"
              >
                {TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#0a1642]">
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Audio Player */}
            <div className="studio-well rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      stopAllPlayback();
                    } else {
                      void playVoiceOutput(entry.translation, 'translation');
                    }
                  }}
                  className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-600 to-rose-600 text-white flex items-center justify-center shadow-lg shadow-orange-500/40 hover:scale-105 transition-transform shrink-0"
                  title={isPlaying ? 'Stop' : 'Listen to translation'}
                >
                  {isLoadingAudio ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-5 h-5 fill-white" />
                  ) : (
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  )}
                </button>

                <div className="flex items-center space-x-1.5 h-12 flex-1 mx-4">
                  {Array.from({ length: 20 }).map((_, i) => {
                    const active = i / 20 <= currentTime / Math.max(1, duration);
                    const h = isPlaying
                      ? 12 + Math.abs(Math.sin(i * 0.9 + currentTime * 8)) * 26
                      : Math.sin(i * 0.5) * 14 + 16;
                    return (
                      <div
                        key={i}
                        className={`w-1 rounded-full transition-all duration-150 ${
                          active
                            ? 'bg-gradient-to-t from-amber-400 via-orange-500 to-rose-400'
                            : 'bg-blue-500/40'
                        }`}
                        style={{ height: `${h}px` }}
                      />
                    );
                  })}
                </div>

                <div className="text-right text-xs font-mono text-amber-300 shrink-0">
                  {formatClock(currentTime)} / {formatClock(duration)}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  onSendToVoiceReader(entry.translation, targetLang.code, entry.word)
                }
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 text-white font-bold text-xs shadow-lg shadow-blue-500/35 flex items-center justify-center space-x-2 transition-all hover:brightness-110"
              >
                <Headphones className="w-4 h-4" />
                <span>Open in Voice Reader (Read Aloud Studio)</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(entry.translation).catch(() => {});
                    }
                    setCopied(true);
                    notify('Copied translation to clipboard!', 'success');
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="py-3 rounded-2xl studio-well hover:bg-blue-500/20 text-white font-bold text-xs border border-blue-400/35 flex items-center justify-center space-x-1.5 transition-all"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadWav}
                  className="py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 text-white font-bold text-xs shadow-md flex items-center justify-center space-x-1.5 transition-all hover:brightness-110"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save WAV</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    `dictionary-${entry.word}.txt`,
                    `Word: ${entry.word}\nSource: ${entry.sourceLang}\nTarget: ${entry.targetLang}\nTranslation: ${entry.translation}\nPronunciation: ${entry.phonetic}\nDefinition: ${entry.definition}\nExample (${entry.sourceLang}): ${entry.exampleSource}\nExample (${entry.targetLang}): ${entry.exampleTarget}`
                  );
                  notify('Downloaded dictionary record TXT file!', 'success');
                }}
                className="w-full py-2.5 rounded-2xl studio-well text-blue-200 hover:text-white font-bold text-xs border border-blue-400/25 flex items-center justify-center space-x-2 transition-all"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-300" />
                <span>Export Entry as TXT</span>
              </button>
            </div>
          </div>

          {/* Saved Wordbook */}
          <div className="studio-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                <Bookmark className="w-4 h-4 text-amber-300" />
                <span>Saved Wordbook ({bookmarks.length})</span>
              </h4>
            </div>

            {bookmarks.length === 0 ? (
              <p className="text-xs text-blue-200/70 studio-well rounded-2xl p-4 text-center">
                Tap the bookmark icon on any translation to save it to your personal dictionary.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    onClick={() => {
                      setQuery(bm.word);
                      setEntry(bm.entry);
                      const matchedTarget = LANGUAGES.find((l) => l.code === bm.targetCode);
                      if (matchedTarget) setTargetLang(matchedTarget);
                    }}
                    className="studio-well hover:border-amber-400/50 rounded-2xl p-3 flex items-center justify-between gap-2 cursor-pointer transition-all"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {bm.word} → <span className="text-cyan-300">{bm.translation}</span>
                      </p>
                      <p className="text-[10px] text-blue-200/70 truncate">
                        {bm.entry.sourceLang} → {bm.entry.targetLang}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBookmarks((prev) => prev.filter((item) => item.id !== bm.id));
                      }}
                      className="p-1.5 rounded-lg text-blue-300/70 hover:text-rose-300 hover:bg-rose-500/15 shrink-0"
                      title="Delete bookmark"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
