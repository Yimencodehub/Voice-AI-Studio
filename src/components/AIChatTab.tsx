import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Square,
  Mic,
  MicOff,
  Sparkles,
  Languages,
  AudioWaveform,
  RotateCcw,
  MessageSquare,
  AlertCircle,
  PanelLeftOpen,
  PanelLeftClose,
  Loader2,
} from 'lucide-react';
import {
  AIChatMessage,
  AIChatMode,
  AIChatThread,
  DemoToast,
  Language,
} from '../types';
import { LANGUAGES } from '../data/mockData';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';
import { playDemoSpeech, stopDemoAudio } from '../utils/audioDemo';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';

interface AIChatTabProps {
  defaultLanguageName?: string;
  onSendToTts: (text: string, language?: string) => void;
  onSendToTranslation: (text: string) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const AUTO_LANGUAGE: Language = {
  code: 'auto',
  name: 'Auto-Detect',
  flag: '🌐',
};

const CHAT_LANGUAGES: Language[] = [
  AUTO_LANGUAGE,
  ...LANGUAGES,
];

const MODE_OPTIONS: Array<{
  id: AIChatMode;
  label: string;
  desc: string;
  badgeClass: string;
}> = [
  {
    id: 'assistant',
    label: 'Multilingual AI',
    desc: 'Explains clearly by text & voice in your selected language',
    badgeClass: 'from-cyan-500 to-blue-600',
  },
  {
    id: 'script-writer',
    label: 'TTS Script Writer',
    desc: 'Ready-to-read voiceover & podcast scripts',
    badgeClass: 'from-indigo-500 to-purple-600',
  },
  {
    id: 'translator',
    label: 'Translator & Tutor',
    desc: 'Natural multilingual phrasing & pronunciation help',
    badgeClass: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'lyrics',
    label: 'Cover Lyrics',
    desc: 'Hooks, verses & vocal style ideas',
    badgeClass: 'from-amber-500 to-orange-600',
  },
];

const STARTER_PROMPTS = [
  {
    title: 'Explain Software (Selected Lang)',
    prompt: 'What is software? Explain it clearly with simple real-world examples.',
    mode: 'assistant' as AIChatMode,
  },
  {
    title: 'Amharic Podcast Intro',
    prompt: 'Write a warm 30-second podcast welcome script in Amharic.',
    mode: 'script-writer' as AIChatMode,
  },
  {
    title: 'Multilingual Greeting',
    prompt:
      'Translate "Welcome to Voice AI Studio" into Amharic, Afaan Oromo, Tigrinya, and French.',
    mode: 'translator' as AIChatMode,
  },
  {
    title: 'YouTube Voiceover Hook',
    prompt: 'Give me 3 punchy 10-second narration hooks about AI voice technology.',
    mode: 'script-writer' as AIChatMode,
  },
];

function findLanguageByValue(value?: string): Language {
  if (!value || value === 'Auto' || value === 'Auto-Detect' || value === 'auto') {
    return AUTO_LANGUAGE;
  }
  return (
    CHAT_LANGUAGES.find(
      (l) =>
        l.name.toLowerCase() === value.toLowerCase() ||
        l.code.toLowerCase() === value.toLowerCase()
    ) ?? AUTO_LANGUAGE
  );
}

function getSpeechRecLang(lang: Language): string {
  const map: Record<string, string> = {
    auto: 'en-US',
    am: 'am-ET',
    om: 'om-ET',
    ti: 'ti-ET',
    en: 'en-US',
    'en-GB': 'en-GB',
    ar: 'ar-SA',
    fr: 'fr-FR',
    es: 'es-ES',
    so: 'so-SO',
    sw: 'sw-KE',
    de: 'de-DE',
    zh: 'zh-CN',
    ja: 'ja-JP',
  };
  return map[lang.code] || `${lang.code}-${lang.code.toUpperCase()}`;
}

function createEmptyThread(): AIChatThread {
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New AI Conversation',
    mode: 'assistant',
    preferredLanguage: 'Auto-Detect',
    updatedAt: now,
    messages: [],
  };
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function sanitizeLoadedThreads(saved: AIChatThread[]): AIChatThread[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return [createEmptyThread()];
  }
  return saved.map((thread) => ({
    ...thread,
    messages: (Array.isArray(thread.messages) ? thread.messages : []).map((m) =>
      m.role === 'model' && !m.text?.trim() && !m.isError
        ? {
            ...m,
            text: 'Previous response did not complete. Click Retry to try again.',
            isError: true,
          }
        : m
    ),
  }));
}

export const AIChatTab: React.FC<AIChatTabProps> = ({
  defaultLanguageName,
  onSendToTts,
  onSendToTranslation,
  notify,
}) => {
  const [threads, setThreads] = useState<AIChatThread[]>(() => {
    const saved = loadFromStorage<AIChatThread[]>(STORAGE_KEYS.AI_CHATS, []);
    return sanitizeLoadedThreads(saved);
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    const saved = loadFromStorage<AIChatThread[]>(STORAGE_KEYS.AI_CHATS, []);
    return saved[0]?.id ?? '';
  });

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? createEmptyThread();

  useEffect(() => {
    if (!threads.some((t) => t.id === activeThreadId) && threads[0]) {
      setActiveThreadId(threads[0].id);
    }
  }, [threads, activeThreadId]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.AI_CHATS, threads);
  }, [threads]);

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [autoVoice, setAutoVoice] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [showSidebarMobile, setShowSidebarMobile] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const activeHtmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread.messages.length, isStreaming]);

  const stopAllAudio = () => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    stopDemoAudio();
    if (activeHtmlAudioRef.current) {
      try {
        activeHtmlAudioRef.current.pause();
        activeHtmlAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      activeHtmlAudioRef.current = null;
    }
    setSpeakingId(null);
    setLoadingAudioId(null);
  };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
      stopAllAudio();
    };
  }, []);

  const updateActiveThread = (updater: (thread: AIChatThread) => AIChatThread) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? updater(t) : t))
    );
  };

  const selectedLanguage = findLanguageByValue(activeThread.preferredLanguage);

  const playReplyVoice = async (
    msgId: string,
    text: string,
    languageName: string
  ) => {
    if (!text.trim()) return;
    stopAllAudio();

    const cacheKey = `${msgId}:${languageName}`;
    const cachedUrl = audioCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      const audio = new Audio(cachedUrl);
      activeHtmlAudioRef.current = audio;
      setSpeakingId(msgId);
      audio.onended = () => {
        setSpeakingId(null);
        activeHtmlAudioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingId(null);
        activeHtmlAudioRef.current = null;
      };
      await audio.play().catch(() => {
        setSpeakingId(null);
      });
      return;
    }

    setLoadingAudioId(msgId);
    const ttsController = new AbortController();
    ttsAbortRef.current = ttsController;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          language: languageName,
          voiceName: 'Kore',
        }),
        signal: ttsController.signal,
      });

      if (!res.ok) {
        throw new Error('Neural TTS unavailable');
      }

      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        throw new Error('Missing audio payload');
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      audioCacheRef.current.set(cacheKey, dataUrl);

      if (ttsController.signal.aborted) return;

      const audio = new Audio(dataUrl);
      activeHtmlAudioRef.current = audio;
      setLoadingAudioId(null);
      setSpeakingId(msgId);
      audio.onended = () => {
        setSpeakingId(null);
        activeHtmlAudioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingId(null);
        activeHtmlAudioRef.current = null;
      };
      await audio.play().catch(() => {
        setSpeakingId(null);
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setLoadingAudioId(null);
        setSpeakingId(null);
        return;
      }
      setLoadingAudioId(null);
      setSpeakingId(msgId);
      const fallbackLangCode =
        findLanguageByValue(languageName !== 'Auto-Detect' ? languageName : defaultLanguageName)
          .code || 'en';
      playDemoSpeech({
        text,
        langCode: fallbackLangCode === 'auto' ? 'en' : fallbackLangCode,
        durationSec: Math.min(18, Math.max(4, Math.ceil(text.length / 18))),
        onEnded: () => setSpeakingId(null),
      });
    }
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    stopAllAudio();
    const fresh = createEmptyThread();
    fresh.preferredLanguage = activeThread.preferredLanguage;
    fresh.mode = activeThread.mode;
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setErrorBanner(null);
    setShowSidebarMobile(false);
    textareaRef.current?.focus();
  };

  const handleDeleteThread = (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (threadId === activeThread.id) {
      if (isStreaming) {
        abortRef.current?.abort();
        setIsStreaming(false);
      }
      stopAllAudio();
    }
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== threadId);
      if (remaining.length === 0) {
        const fresh = createEmptyThread();
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (threadId === activeThreadId) {
        setActiveThreadId(remaining[0].id);
      }
      return remaining;
    });
    notify('Conversation removed.', 'info');
  };

  const handleClearCurrentChat = () => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    stopAllAudio();
    updateActiveThread((t) => ({
      ...t,
      title: 'New AI Conversation',
      messages: [],
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }));
    setErrorBanner(null);
    notify('Chat cleared.', 'info');
  };

  const sendMessage = async (
    overrideText?: string,
    overrideMode?: AIChatMode
  ) => {
    const prompt = (overrideText ?? input).trim();
    if (!prompt || isStreaming) return;

    stopAllAudio();
    setErrorBanner(null);
    const targetMode = overrideMode ?? activeThread.mode;
    const targetLanguage = activeThread.preferredLanguage || 'Auto-Detect';
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const userMsg: AIChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: prompt,
      timestamp: now,
    };

    const assistantMsgId = `model-${Date.now() + 1}`;
    const placeholderBotMsg: AIChatMessage = {
      id: assistantMsgId,
      role: 'model',
      text: '',
      timestamp: now,
    };

    const cleanedExistingMessages = activeThread.messages.filter(
      (m) => !(m.role === 'model' && !m.text.trim())
    );

    const historyPayload = cleanedExistingMessages
      .filter((m) => !m.isError && m.text.trim().length > 0)
      .map((m) => ({ role: m.role, text: m.text }));

    const nextTitle =
      cleanedExistingMessages.length === 0
        ? prompt.slice(0, 38) + (prompt.length > 38 ? '...' : '')
        : activeThread.title;

    const targetThreadId = activeThread.id;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === targetThreadId
          ? {
              ...t,
              title: nextTitle,
              mode: targetMode,
              updatedAt: now,
              messages: [...cleanedExistingMessages, userMsg, placeholderBotMsg],
            }
          : t
      )
    );

    if (!overrideText) setInput('');
    setIsStreaming(true);
    setStreamingMsgId(assistantMsgId);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 28000);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: historyPayload,
          mode: targetMode,
          preferredLanguage: targetLanguage,
          stream: false,
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') ?? '';
      let accumulatedText = '';

      if (contentType.includes('application/json')) {
        const data = (await response.json().catch(() => ({}))) as {
          text?: string;
          error?: string;
        };
        if (!response.ok || data.error) {
          throw new Error(data.error || `Server error (${response.status})`);
        }
        accumulatedText = data.text?.trim() ?? '';
        if (accumulatedText) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === targetThreadId
                ? {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, text: accumulatedText } : m
                    ),
                  }
                : t
            )
          );
        }
      } else if (response.ok && contentType.includes('text/event-stream')) {
        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response stream was unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const lines = rawEvent.split(/\r?\n/);
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const jsonStr = line.slice(6).trim();
              if (!jsonStr) continue;

              const parsed = JSON.parse(jsonStr) as {
                text?: string;
                done?: boolean;
                error?: string;
              };

              if (parsed.error) {
                throw new Error(parsed.error);
              }

              if (parsed.text) {
                accumulatedText += parsed.text;
                const snapshot = accumulatedText;
                setThreads((prev) =>
                  prev.map((t) =>
                    t.id === targetThreadId
                      ? {
                          ...t,
                          messages: t.messages.map((m) =>
                            m.id === assistantMsgId ? { ...m, text: snapshot } : m
                          ),
                        }
                      : t
                  )
                );
              }
            }
          }
        }
      } else {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `Server error (${response.status})`);
      }

      if (!accumulatedText.trim()) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, text: 'No response returned. Please try again.', isError: true }
                      : m
                  ),
                }
              : t
          )
        );
      } else if (autoVoice) {
        void playReplyVoice(assistantMsgId, accumulatedText, targetLanguage);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantMsgId && !m.text.trim()
                      ? {
                          ...m,
                          text: 'Response stopped or timed out. Click Retry to try again.',
                          isError: true,
                        }
                      : m
                  ),
                }
              : t
          )
        );
      } else {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach AI Chat service.';
        setErrorBanner(msg);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, text: msg, isError: true }
                      : m
                  ),
                }
              : t
          )
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsStreaming(false);
      setStreamingMsgId(null);
      abortRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamingMsgId(null);
  };

  const handleToggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      notify('Voice dictation is not supported in this browser. Type your message instead.', 'info');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = getSpeechRecLang(selectedLanguage);
      recognition.interimResults = true;
      recognition.continuous = false;

      const startingInput = input.trim();
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0]?.transcript ?? '';
        }
        const combined = startingInput ? `${startingInput} ${transcript}` : transcript;
        setInput(combined.trimStart());
      };

      recognition.onerror = () => {
        setIsListening(false);
        notify('Microphone access was blocked or unavailable.', 'error');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      notify('Could not start voice dictation.', 'error');
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      notify('Copied reply to clipboard!', 'success');
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      notify('Clipboard copy unavailable.', 'error');
    }
  };

  const handleToggleSpeakReply = (msg: AIChatMessage) => {
    if (speakingId === msg.id || loadingAudioId === msg.id) {
      stopAllAudio();
      return;
    }
    void playReplyVoice(msg.id, msg.text, activeThread.preferredLanguage || 'Auto-Detect');
  };

  const handleRetryLast = () => {
    const lastUser = [...activeThread.messages]
      .reverse()
      .find((m) => m.role === 'user');
    if (!lastUser) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: t.messages.filter((m) => !m.isError),
            }
          : t
      )
    );
    void sendMessage(lastUser.text);
  };

  const currentModeInfo =
    MODE_OPTIONS.find((m) => m.id === activeThread.mode) ?? MODE_OPTIONS[0];

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto pb-20 space-y-5">
      {/* Top Banner */}
      <div className="relative rounded-3xl studio-banner p-5 sm:p-6 overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="absolute right-0 top-0 w-72 h-72 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/35 shrink-0">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                AI Chat Studio
              </h1>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                Fast Voice + Text AI
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-100/85 mt-0.5">
              Search any world language, ask in text or voice, and get instant explanations by both Text &amp; Voice.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5 self-start md:self-center">
          <button
            type="button"
            onClick={() => {
              const next = !autoVoice;
              setAutoVoice(next);
              if (!next) stopAllAudio();
              notify(
                next
                  ? 'Auto-Voice Reply ON: AI replies will speak aloud automatically.'
                  : 'Auto-Voice Reply OFF: Text-only replies until you click Listen.',
                'info'
              );
            }}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition-all ${
              autoVoice
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 shadow-md shadow-emerald-900/30'
                : 'studio-well border-blue-400/30 text-blue-200/80 hover:text-white'
            }`}
            title="Toggle automatic voice playback for AI replies"
          >
            {autoVoice ? (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-blue-300" />
            )}
            <span>Voice Reply: {autoVoice ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSidebarMobile((v) => !v)}
            className="lg:hidden px-3 py-2.5 rounded-xl studio-well text-xs font-semibold text-cyan-200 flex items-center space-x-1.5"
          >
            {showSidebarMobile ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
            <span>Chats ({threads.length})</span>
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            className="px-4 py-2.5 rounded-xl studio-cta text-white text-xs font-bold flex items-center space-x-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* Main Split Chat Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Thread History */}
        <aside
          className={`lg:col-span-3 studio-card rounded-3xl p-4 flex flex-col space-y-3 ${
            showSidebarMobile ? 'flex' : 'hidden lg:flex'
          } max-h-[680px]`}
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
              Conversations ({threads.length})
            </span>
            <button
              type="button"
              onClick={handleNewChat}
              className="p-1.5 rounded-lg studio-well text-cyan-300 hover:text-white"
              title="Start new chat"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
            {threads.map((thread) => {
              const isSelected = thread.id === activeThread.id;
              return (
                <div
                  key={thread.id}
                  onClick={() => {
                    setActiveThreadId(thread.id);
                    setShowSidebarMobile(false);
                    setErrorBanner(null);
                  }}
                  className={`group rounded-2xl p-3 cursor-pointer border transition-all flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-500/20 via-blue-600/20 to-purple-600/20 border-cyan-400/55 shadow-md'
                      : 'studio-well hover:border-blue-400/45'
                  }`}
                >
                  <div className="min-w-0 flex items-start space-x-2.5">
                    <MessageSquare
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected ? 'text-cyan-300' : 'text-blue-300/70'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {thread.title}
                      </p>
                      <p className="text-[10px] text-blue-200/70 mt-0.5">
                        {thread.messages.length} msgs • {thread.updatedAt}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteThread(thread.id, e)}
                    className="p-1 rounded-lg text-blue-300/60 hover:text-rose-300 hover:bg-rose-500/15 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                    title="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Chat Stage */}
        <section className="lg:col-span-9 studio-card rounded-3xl flex flex-col overflow-hidden h-[680px]">
          {/* Controls Header */}
          <div className="p-4 border-b border-blue-400/20 flex flex-wrap items-center justify-between gap-3 bg-[#091644]/50">
            <div className="flex flex-wrap items-center gap-2">
              {MODE_OPTIONS.map((modeOpt) => {
                const active = activeThread.mode === modeOpt.id;
                return (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() =>
                      updateActiveThread((t) => ({ ...t, mode: modeOpt.id }))
                    }
                    title={modeOpt.desc}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                      active
                        ? `bg-gradient-to-r ${modeOpt.badgeClass} text-white border-white/25 shadow-md`
                        : 'studio-well text-blue-100/80 hover:text-white border-blue-400/20'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center space-x-2">
              <div className="w-56">
                <SearchableLanguageSelect
                  selected={selectedLanguage}
                  languages={CHAT_LANGUAGES}
                  placeholder="Search world language..."
                  alignRight
                  buttonClassName="w-full studio-well hover:border-cyan-400/60 px-3 py-1.5 rounded-xl flex items-center justify-between text-xs text-white font-semibold transition-all"
                  onSelect={(lang) => {
                    updateActiveThread((t) => ({
                      ...t,
                      preferredLanguage: lang.name,
                    }));
                    notify(
                      lang.code === 'auto'
                        ? 'Language set to Auto-Detect.'
                        : `AI Chat will explain & speak in ${lang.name}.`,
                      'info'
                    );
                  }}
                />
              </div>

              {(speakingId || loadingAudioId) && (
                <button
                  type="button"
                  onClick={stopAllAudio}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/45 text-rose-100 text-xs font-semibold flex items-center space-x-1"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop Voice</span>
                </button>
              )}

              {activeThread.messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCurrentChat}
                  className="px-3 py-1.5 rounded-xl studio-well text-xs font-semibold text-blue-200 hover:text-white"
                  title="Clear current chat"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
            {activeThread.messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-6 py-6">
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-cyan-500/25 via-blue-600/30 to-purple-600/30 border border-cyan-400/40 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                  <Sparkles className="w-8 h-8 text-cyan-300" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-extrabold text-white">
                    {currentModeInfo.label} •{' '}
                    <span className="text-cyan-300">
                      {selectedLanguage.flag} {selectedLanguage.name}
                    </span>
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100/80">
                    {currentModeInfo.desc}. Search any language above, speak with the microphone or type below, and receive instant text + spoken explanations.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                  {STARTER_PROMPTS.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      onClick={() => void sendMessage(starter.prompt, starter.mode)}
                      className="text-left studio-well hover:border-cyan-400/60 rounded-2xl p-3.5 transition-all group space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-cyan-300 group-hover:text-cyan-200">
                          {starter.title}
                        </span>
                        <Sparkles className="w-3.5 h-3.5 text-purple-300 opacity-75" />
                      </div>
                      <p className="text-[11px] text-blue-100/80 line-clamp-2">
                        {starter.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isSpeaking = speakingId === msg.id;
                const isLoadingAudio = loadingAudioId === msg.id;
                const isPendingEmpty =
                  !isUser && !msg.text && isStreaming && msg.id === streamingMsgId;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 space-y-2 ${
                        isUser
                          ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-blue-900/35'
                          : msg.isError
                          ? 'bg-rose-950/70 border border-rose-400/45 text-rose-100'
                          : 'studio-well text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-[10px] opacity-75">
                        <span className="font-bold uppercase tracking-wider flex items-center space-x-1.5">
                          {!isUser && <Bot className="w-3 h-3 text-cyan-300" />}
                          <span>{isUser ? 'You' : 'Gemini AI'}</span>
                        </span>
                        <span>{msg.timestamp}</span>
                      </div>

                      {isPendingEmpty ? (
                        <div className="flex items-center space-x-2 py-1 text-xs text-cyan-200">
                          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" />
                          <div
                            className="w-2 h-2 rounded-full bg-blue-400 animate-bounce"
                            style={{ animationDelay: '0.15s' }}
                          />
                          <div
                            className="w-2 h-2 rounded-full bg-purple-400 animate-bounce"
                            style={{ animationDelay: '0.3s' }}
                          />
                          <span className="ml-1">Thinking...</span>
                        </div>
                      ) : (
                        <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </div>
                      )}

                      {!isUser && msg.text && !msg.isError && (
                        <div className="pt-1.5 border-t border-blue-400/20 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleSpeakReply(msg)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center space-x-1 ${
                              isSpeaking
                                ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/50'
                                : isLoadingAudio
                                ? 'bg-indigo-500/25 text-indigo-100 border border-indigo-400/40'
                                : 'bg-blue-950/60 hover:bg-blue-900/70 text-cyan-200'
                            }`}
                          >
                            {isLoadingAudio ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isSpeaking ? (
                              <Square className="w-3 h-3 fill-current" />
                            ) : (
                              <Volume2 className="w-3 h-3 text-cyan-300" />
                            )}
                            <span>
                              {isLoadingAudio
                                ? 'Preparing Voice...'
                                : isSpeaking
                                ? 'Stop Voice'
                                : 'Listen (Voice)'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            className="px-2 py-1 rounded-lg bg-blue-950/60 hover:bg-blue-900/70 text-[11px] text-blue-100 flex items-center space-x-1"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3 h-3 text-emerald-300" />
                            ) : (
                              <Copy className="w-3 h-3 text-cyan-300" />
                            )}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onSendToTts(
                                msg.text,
                                activeThread.preferredLanguage &&
                                  activeThread.preferredLanguage !== 'Auto-Detect' &&
                                  activeThread.preferredLanguage !== 'Auto'
                                  ? activeThread.preferredLanguage
                                  : undefined
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-blue-950/60 hover:bg-blue-900/70 text-[11px] text-cyan-200 flex items-center space-x-1"
                          >
                            <AudioWaveform className="w-3 h-3" />
                            <span>Send to TTS</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSendToTranslation(msg.text)}
                            className="px-2 py-1 rounded-lg bg-blue-950/60 hover:bg-blue-900/70 text-[11px] text-emerald-200 flex items-center space-x-1"
                          >
                            <Languages className="w-3 h-3" />
                            <span>Translate</span>
                          </button>
                        </div>
                      )}

                      {msg.isError && !isUser && (
                        <div className="pt-1 flex items-center">
                          <button
                            type="button"
                            onClick={handleRetryLast}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-[11px] font-semibold text-white flex items-center space-x-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Retry</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Error Banner */}
          {errorBanner && (
            <div className="mx-4 mb-2 px-4 py-2.5 rounded-2xl bg-rose-950/80 border border-rose-400/45 flex items-center justify-between gap-3 text-xs text-rose-100">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{errorBanner}</span>
              </div>
              <button
                type="button"
                onClick={handleRetryLast}
                className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-white font-semibold flex items-center space-x-1 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-4 border-t border-blue-400/20 bg-[#071238]/75"
          >
            <div className="studio-well rounded-2xl p-2 flex items-end gap-2 focus-within:border-cyan-400 transition-colors">
              <button
                type="button"
                onClick={handleToggleMic}
                className={`p-2.5 rounded-xl transition-all shrink-0 ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/40'
                    : 'bg-blue-950/70 text-cyan-300 hover:text-white hover:bg-blue-900/70'
                }`}
                title={
                  isListening
                    ? 'Stop voice input'
                    : `Speak your question (${selectedLanguage.name})`
                }
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={
                  selectedLanguage.code === 'auto'
                    ? 'Ask anything by voice or text in Amharic, Oromo, English, or any language...'
                    : `Ask anything — AI will explain by Voice & Text in ${selectedLanguage.name}...`
                }
                className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder-blue-200/55 px-2 py-2 focus:outline-none resize-none max-h-32"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold flex items-center space-x-1.5 shrink-0 shadow-md"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="px-4 py-2.5 rounded-xl studio-cta disabled:opacity-40 text-white text-xs font-bold flex items-center space-x-1.5 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
