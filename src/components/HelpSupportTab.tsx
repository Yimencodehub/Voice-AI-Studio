import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Headset,
  BookOpen,
  Video,
  Ticket,
  Mail,
  ArrowRight,
  HelpCircle,
  ChevronDown,
  Send,
  CheckCircle2,
  FileText,
  Play,
  X,
  MessageSquare,
  Copy,
  Check,
  Users,
  HeartHandshake,
  Volume2,
  Sparkles,
} from 'lucide-react';
import { TabType, SupportTicket } from '../types';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';

interface HelpSupportTabProps {
  setCurrentTab: (tab: TabType) => void;
  onOpenUpgrade: () => void;
}

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: 'Voice Features' | 'Cloning & Design' | 'Translation' | 'Billing' | 'Audio & Tech';
  actionLabel?: string;
  actionTab?: TabType;
  actionUpgrade?: boolean;
}

interface SupportMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  suggestedTab?: { label: string; tab: TabType };
}

interface TutorialItem {
  id: string;
  title: string;
  duration: string;
  level: string;
  summary: string;
  steps: string[];
  targetTab: TabType;
}

interface DocGuide {
  id: string;
  title: string;
  summary: string;
  details: string[];
  targetTab: TabType;
}

const FAQ_ITEMS: FAQItem[] = [
  {
    id: 'faq-tts',
    question: 'How to convert text to speech?',
    answer:
      'Open Text-to-Speech from the sidebar, type or paste your script (supports Amharic, English, Oromo, Tigrinya, and 100+ languages), choose a neural voice and emotion style, adjust speed or pitch, and click Generate Speech.',
    category: 'Voice Features',
    actionLabel: 'Open Text-to-Speech',
    actionTab: 'tts',
  },
  {
    id: 'faq-cloning',
    question: 'How to clone my voice?',
    answer:
      'Navigate to Voice Cloning, upload a clear 15–60 second audio sample or record directly with your microphone in a quiet room, give your voice profile a name, and click Start Cloning. Your cloned voice immediately appears inside Text-to-Speech and Voice Cover Studio.',
    category: 'Cloning & Design',
    actionLabel: 'Open Voice Cloning',
    actionTab: 'cloning',
  },
  {
    id: 'faq-translation',
    question: 'How to translate voice or text?',
    answer:
      'Go to Voice Translation, choose your source and target languages, then either enter text or upload/record speech. Enable Voice Preservation to keep the speaker’s tone and cadence across languages.',
    category: 'Translation',
    actionLabel: 'Open Voice Translation',
    actionTab: 'translation',
  },
  {
    id: 'faq-upgrade',
    question: 'How to upgrade to Pro plan?',
    answer:
      'Click "Go Pro" at the bottom of the sidebar or open the Upgrade dialog to unlock 100k+ monthly characters, unlimited custom voice cloning, multi-speaker Voice Cover Studio exports, and 48kHz WAV downloads.',
    category: 'Billing',
    actionLabel: 'View Pro Plan',
    actionUpgrade: true,
  },
  {
    id: 'faq-audio',
    question: 'Why is my audio not playing?',
    answer:
      'Check that your browser tab is not muted, verify the Output Volume slider in Settings or the studio player is above 0%, and ensure browser speech synthesis or audio permissions are allowed. Clicking Test Sound in Settings helps confirm device output.',
    category: 'Audio & Tech',
    actionLabel: 'Open Audio Settings',
    actionTab: 'settings',
  },
  {
    id: 'faq-design',
    question: 'How does Voice Design differ from Voice Cloning?',
    answer:
      'Voice Cloning replicates a real speaker from an audio recording, whereas Voice Design lets you invent an original synthetic voice by configuring age, gender, warmth, clarity, and accent characteristics.',
    category: 'Cloning & Design',
    actionLabel: 'Open Voice Design',
    actionTab: 'voice-design',
  },
  {
    id: 'faq-cover',
    question: 'How do I create multi-speaker projects in Voice Cover Studio?',
    answer:
      'Open Voice Cover Studio to stack dialogue or narration blocks, assign a different voice and emotion to each block, set pause durations between speakers, and preview or export the full sequence.',
    category: 'Voice Features',
    actionLabel: 'Open Voice Cover Studio',
    actionTab: 'voiceover',
  },
  {
    id: 'faq-history',
    question: 'Where are my past generations saved?',
    answer:
      'Every generated clip is automatically logged in the History tab where you can replay, filter favorites, inspect voice settings, or clear past records at any time.',
    category: 'Audio & Tech',
    actionLabel: 'View History',
    actionTab: 'history',
  },
];

const VIDEO_TUTORIALS: TutorialItem[] = [
  {
    id: 'tut-tts',
    title: 'Mastering Multilingual Text-to-Speech',
    duration: '3:45',
    level: 'Beginner',
    summary: 'Learn how to craft expressive Amharic and English voiceovers with emotion presets and pacing sliders.',
    steps: [
      'Select your target language and neural voice profile.',
      'Choose an emotion style such as Cheerful, Calm, or Narrative.',
      'Fine-tune Speed (0.5x–2.0x) and Pitch before clicking Generate Speech.',
    ],
    targetTab: 'tts',
  },
  {
    id: 'tut-clone',
    title: 'Studio-Quality Voice Cloning in 60 Seconds',
    duration: '5:12',
    level: 'Intermediate',
    summary: 'Tips for recording clean reference audio without background noise for accurate voice replication.',
    steps: [
      'Record 20–45 seconds of steady, natural speech in a quiet space.',
      'Label your voice profile and select its primary language.',
      'Use your newly saved voice inside Text-to-Speech or Voice Cover Studio.',
    ],
    targetTab: 'cloning',
  },
  {
    id: 'tut-translate',
    title: 'Real-Time Voice Translation Workflow',
    duration: '4:20',
    level: 'All Levels',
    summary: 'Translate spoken audio or scripts between Amharic, English, Arabic, French, and Spanish.',
    steps: [
      'Pick your source and destination languages.',
      'Upload an audio clip or paste the original script.',
      'Preview the translated output and export the audio file.',
    ],
    targetTab: 'translation',
  },
  {
    id: 'tut-cover',
    title: 'Multi-Speaker Production in Voice Cover Studio',
    duration: '6:08',
    level: 'Pro Workflow',
    summary: 'Build podcasts, commercials, and dialogue scenes using multiple voices on a unified timeline.',
    steps: [
      'Add dialogue blocks and assign unique speakers to each line.',
      'Insert natural pauses between turns for realistic pacing.',
      'Play back the full timeline and export your finished mix.',
    ],
    targetTab: 'voiceover',
  },
];

const DOC_GUIDES: DocGuide[] = [
  {
    id: 'doc-tts',
    title: 'Text-to-Speech & Speech-to-Text Guide',
    summary: 'Convert scripts into 48kHz speech or transcribe audio files into clean text.',
    details: [
      'Supports up to 5,000 characters per Text-to-Speech generation.',
      'Speech-to-Text accepts microphone capture and common audio uploads (MP3, WAV, M4A).',
      'Toggle High Quality Neural 48kHz for studio-grade clarity.',
    ],
    targetTab: 'tts',
  },
  {
    id: 'doc-voice-lab',
    title: 'Voice Design & Voice Cloning Guide',
    summary: 'Create custom voices from text descriptions or clone existing recordings.',
    details: [
      'Custom voices created in Voice Design and Voice Cloning appear automatically in your voice selector.',
      'Avoid echo, music beds, or clipping when recording cloning samples.',
    ],
    targetTab: 'voice-design',
  },
  {
    id: 'doc-studio',
    title: 'Voice Cover Studio & AI Project Hub',
    summary: 'Organize multi-speaker timelines, voice covers, and AI workflows.',
    details: [
      'Use AI Project for quick-launch cards and recent project tracking.',
      'Use History to replay, favorite, or manage previously generated audio.',
    ],
    targetTab: 'voiceover',
  },
];

export const HelpSupportTab: React.FC<HelpSupportTabProps> = ({ setCurrentTab, onOpenUpgrade }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('faq-tts');
  const [showAllFaqs, setShowAllFaqs] = useState(false);

  // Assistant chat state
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<SupportMessage[]>([
    {
      id: 'welcome-1',
      sender: 'bot',
      text: 'Hello! How can I help you today? Pick a topic below or ask a question about Voice AI Studio.',
      timestamp: 'Now',
    },
  ]);

  // Modal state
  const [activeModal, setActiveModal] = useState<'ticket' | 'tutorials' | 'docs' | 'discord' | null>(null);
  const [selectedTutorialId, setSelectedTutorialId] = useState<string>(VIDEO_TUTORIALS[0].id);

  // Ticket form state
  const [ticketCategory, setTicketCategory] = useState('Technical Issue');
  const [ticketEmail, setTicketEmail] = useState('yimenanmaw711@gmail.com');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketPriority, setTicketPriority] = useState<'Normal' | 'High'>('Normal');
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    loadFromStorage<SupportTicket[]>(STORAGE_KEYS.TICKETS, [])
  );

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const faqSectionRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredFaqs = FAQ_ITEMS.filter(
    (item) =>
      !normalizedQuery ||
      item.question.toLowerCase().includes(normalizedQuery) ||
      item.answer.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery)
  );

  const visibleFaqs = normalizedQuery || showAllFaqs ? filteredFaqs : filteredFaqs.slice(0, 5);

  const generateBotReply = (prompt: string): Omit<SupportMessage, 'id' | 'sender' | 'timestamp'> => {
    const q = prompt.toLowerCase();
    if (q.includes('voice feature') || q.includes('tts') || q.includes('speech') || q.includes('clone') || q.includes('design')) {
      return {
        text: 'You can create natural speech in Text-to-Speech, transcribe audio in Speech-to-Text, craft new voices in Voice Design, or replicate a voice in Voice Cloning. All custom voices sync automatically across studios.',
        suggestedTab: { label: 'Open Text-to-Speech', tab: 'tts' },
      };
    }
    if (q.includes('billing') || q.includes('upgrade') || q.includes('pro') || q.includes('plan') || q.includes('credit')) {
      return {
        text: 'Your current workspace includes 10,000 monthly credits. Upgrading to Voice AI Studio PRO unlocks 100k+ monthly characters, unlimited custom voice cloning, and 48kHz WAV exports.',
        suggestedTab: { label: 'Open Settings', tab: 'settings' },
      };
    }
    if (q.includes('technical') || q.includes('audio') || q.includes('bug') || q.includes('not playing') || q.includes('error')) {
      return {
        text: 'For playback issues, verify your output volume slider in Settings and run "Test Sound". If the problem persists, submit a support ticket with your browser details and our team will assist right away.',
        suggestedTab: { label: 'Check Settings', tab: 'settings' },
      };
    }
    if (q.includes('translat') || q.includes('amharic') || q.includes('language')) {
      return {
        text: 'Voice AI Studio supports Amharic, Oromo, Tigrinya, English, Arabic, French, Spanish, and 100+ languages in both Text-to-Speech and Voice Translation.',
        suggestedTab: { label: 'Open Voice Translation', tab: 'translation' },
      };
    }
    return {
      text: 'Thanks for reaching out! You can browse our FAQs on the left, check step-by-step Video Tutorials, or submit a ticket if you need direct engineering help.',
    };
  };

  const handleSendChat = (textToSend?: string) => {
    const content = (textToSend ?? chatInput).trim();
    if (!content) return;

    const userMsg: SupportMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: content,
      timestamp: 'Just now',
    };

    const reply = generateBotReply(content);
    const botMsg: SupportMessage = {
      id: `bot-${Date.now() + 1}`,
      sender: 'bot',
      text: reply.text,
      timestamp: 'Just now',
      suggestedTab: reply.suggestedTab,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!textToSend) setChatInput('');
  };

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketDescription.trim()) return;
    const randomRef = `VS-${Math.floor(100000 + Math.random() * 900000)}`;
    const newTicket: SupportTicket = {
      id: randomRef,
      category: ticketCategory,
      priority: ticketPriority,
      email: ticketEmail,
      subject: ticketSubject.trim(),
      description: ticketDescription.trim(),
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      status: 'Open (Demo)',
    };
    const nextTickets = [newTicket, ...tickets];
    setTickets(nextTickets);
    saveToStorage(STORAGE_KEYS.TICKETS, nextTickets);
    setSubmittedTicketId(randomRef);
  };

  const resetAndOpenTicket = (defaultCategory?: string) => {
    if (defaultCategory) setTicketCategory(defaultCategory);
    setSubmittedTicketId(null);
    setTicketSubject('');
    setTicketDescription('');
    setActiveModal('ticket');
  };

  const handleCopy = (key: string, value: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const quickTopicCards = [
    {
      title: 'Browse FAQs',
      subtitle: 'Find quick answers',
      icon: BookOpen,
      gradient: 'from-blue-500 via-blue-600 to-indigo-700',
      border: 'border-cyan-400/50 shadow-blue-600/35',
      onClick: () => {
        setShowAllFaqs(true);
        faqSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      },
    },
    {
      title: 'Video Tutorials',
      subtitle: 'Learn step-by-step',
      icon: Video,
      gradient: 'from-purple-500 via-fuchsia-600 to-indigo-700',
      border: 'border-purple-400/50 shadow-purple-600/35',
      onClick: () => setActiveModal('tutorials'),
    },
    {
      title: 'Submit Ticket',
      subtitle: 'Get technical help',
      icon: Ticket,
      gradient: 'from-emerald-500 via-teal-600 to-green-700',
      border: 'border-emerald-400/50 shadow-emerald-600/35',
      onClick: () => resetAndOpenTicket('Technical Issue'),
    },
    {
      title: 'Contact Us',
      subtitle: 'Email our team',
      icon: Mail,
      gradient: 'from-amber-500 via-orange-500 to-orange-600',
      border: 'border-amber-300/50 shadow-orange-500/35',
      onClick: () => resetAndOpenTicket('General Inquiry'),
    },
  ];

  const activeTutorial = VIDEO_TUTORIALS.find((t) => t.id === selectedTutorialId) ?? VIDEO_TUTORIALS[0];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 pb-24">
      {/* Top Search Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-cyan-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help topics..."
            className="w-full studio-well rounded-2xl pl-11 pr-10 py-3 text-slate-100 placeholder-blue-200/60 text-sm focus:outline-none focus:border-cyan-400 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-3 text-blue-200 hover:text-white p-0.5"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Hero Banner */}
      <div className="relative rounded-3xl studio-banner p-7 md:p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="absolute right-12 top-0 w-96 h-64 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute left-0 bottom-0 w-72 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center space-x-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-400/30 to-blue-600/40 border border-cyan-300/50 flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/25">
            <Headset className="w-9 h-9 text-cyan-300" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
              Help &amp;{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-300 to-purple-300">
                Support
              </span>
            </h1>
            <p className="text-blue-100/90 text-sm md:text-base">
              We&apos;re here to help! Find answers, get support, and stay connected.
            </p>
          </div>
        </div>

        <div className="relative z-10 text-right hidden sm:block shrink-0">
          <p className="text-lg md:text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-purple-200 italic leading-snug">
            Your Success
            <br />
            Our Priority!
          </p>
          <div className="h-0.5 w-28 ml-auto mt-1 rounded-full bg-gradient-to-r from-cyan-400 to-purple-400" />
        </div>
      </div>

      {/* 4 Quick Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickTopicCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              onClick={card.onClick}
              className={`text-left bg-gradient-to-br ${card.gradient} border ${card.border} rounded-2xl p-5 shadow-xl hover:scale-[1.02] transition-all duration-200 flex items-center justify-between group`}
            >
              <div className="flex items-center space-x-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0 shadow-md">
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-white font-bold text-base truncate">{card.title}</h3>
                  <p className="text-xs text-white/85 truncate">{card.subtitle}</p>
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Middle 2-Column Section: FAQs + Interactive Support Assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Frequently Asked Questions */}
        <div
          ref={faqSectionRef}
          className="lg:col-span-7 studio-card rounded-3xl p-6 flex flex-col"
        >
          <div className="flex items-center justify-between pb-4 border-b border-blue-400/20 mb-4 gap-3">
            <h2 className="text-lg font-bold text-white flex items-center space-x-2.5">
              <span className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400/45 flex items-center justify-center shrink-0">
                <HelpCircle className="w-4 h-4 text-cyan-300" />
              </span>
              <span>Frequently Asked Questions</span>
            </h2>
            <button
              onClick={() => setShowAllFaqs(!showAllFaqs)}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 flex items-center space-x-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{showAllFaqs ? 'Show Fewer' : 'View All FAQs'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {visibleFaqs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl studio-well flex items-center justify-center">
                <Search className="w-5 h-5 text-cyan-300" />
              </div>
              <p className="text-sm font-semibold text-white">No matching help topics found</p>
              <p className="text-xs text-blue-200/75 max-w-xs">
                Try searching with another keyword or submit a support ticket so our team can help directly.
              </p>
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-semibold transition-all"
              >
                Reset Search
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {visibleFaqs.map((faq) => {
                const isOpen = expandedFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className={`rounded-2xl border transition-colors ${
                      isOpen
                        ? 'bg-[#0b1b54]/90 border-cyan-400/50 shadow-md shadow-blue-900/30'
                        : 'studio-well hover:border-blue-400/50'
                    }`}
                  >
                    <button
                      onClick={() => setExpandedFaqId(isOpen ? null : faq.id)}
                      className="w-full flex items-center justify-between px-4 py-3.5 text-left gap-3"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <FileText className={`w-4 h-4 shrink-0 ${isOpen ? 'text-cyan-300' : 'text-blue-300'}`} />
                        <span className="text-sm font-medium text-white truncate">{faq.question}</span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-cyan-300 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 border-t border-blue-400/20 space-y-3">
                        <p className="text-xs md:text-sm text-blue-100/90 leading-relaxed pl-7">{faq.answer}</p>
                        <div className="pl-7 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-cyan-200/75 font-medium">{faq.category}</span>
                          {faq.actionTab && (
                            <button
                              onClick={() => setCurrentTab(faq.actionTab!)}
                              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 flex items-center space-x-1 whitespace-nowrap shrink-0"
                            >
                              <span>{faq.actionLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {faq.actionUpgrade && (
                            <button
                              onClick={onOpenUpgrade}
                              className="text-xs font-semibold text-purple-300 hover:text-purple-200 flex items-center space-x-1 whitespace-nowrap shrink-0"
                            >
                              <span>{faq.actionLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Interactive Support Assistant Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#0e1f5c] via-[#0c1a52] to-[#1e1252] border border-cyan-400/40 rounded-3xl p-6 shadow-[0_14px_40px_rgba(37,99,235,0.3)] flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -left-10 -bottom-10 w-48 h-48 bg-cyan-500/15 rounded-full blur-2xl pointer-events-none" />

          {/* Header & Availability */}
          <div className="relative z-10 flex items-center justify-between pb-3 border-b border-blue-400/25 mb-4 gap-2">
            <div className="flex items-center space-x-2.5">
              <MessageSquare className="w-4 h-4 text-cyan-300" />
              <span className="text-sm font-bold text-white">Support Assistant</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setCurrentTab('ai-chat')}
                className="text-[11px] font-semibold text-cyan-300 hover:text-white bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-1 rounded-full transition-colors"
              >
                Open AI Chat →
              </button>
              <div className="flex items-center space-x-1.5 bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-[11px] font-semibold text-emerald-200">Online</span>
              </div>
            </div>
          </div>

          {/* Mascot + Chat Feed */}
          <div className="relative z-10 flex-1 flex flex-col space-y-3 min-h-[240px]">
            <div className="flex items-start space-x-3.5">
              {/* Studio Support Bot SVG Illustration */}
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-b from-cyan-500/25 to-indigo-800/50 border border-cyan-400/45 flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/20">
                <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
                  <defs>
                    <linearGradient id="botHeadGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#e2e8f0" />
                      <stop offset="100%" stopColor="#94a3b8" />
                    </linearGradient>
                    <linearGradient id="botVisorGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#0f172a" />
                      <stop offset="100%" stopColor="#1e293b" />
                    </linearGradient>
                  </defs>
                  {/* Headset Band */}
                  <path
                    d="M16 40 C16 20, 64 20, 64 40"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  {/* Ear Cups */}
                  <rect x="11" y="33" width="8" height="16" rx="4" fill="#2563eb" />
                  <rect x="61" y="33" width="8" height="16" rx="4" fill="#2563eb" />
                  {/* Head */}
                  <rect x="20" y="24" width="40" height="32" rx="12" fill="url(#botHeadGrad)" />
                  {/* Visor */}
                  <rect x="25" y="30" width="30" height="19" rx="7" fill="url(#botVisorGrad)" />
                  {/* Eyes */}
                  <circle cx="34" cy="39" r="3" fill="#22d3ee" />
                  <circle cx="46" cy="39" r="3" fill="#22d3ee" />
                  {/* Smile */}
                  <path d="M36 44 Q40 47 44 44" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
                  {/* Mic Arm */}
                  <path d="M15 47 Q18 57 32 56" fill="none" stroke="#60a5fa" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="33" cy="56" r="2.5" fill="#38bdf8" />
                  {/* Body Base */}
                  <rect x="27" y="58" width="26" height="14" rx="7" fill="#cbd5e1" />
                  <circle cx="40" cy="65" r="3.5" fill="#2563eb" />
                </svg>
              </div>

              {/* Conversation Thread */}
              <div className="flex-1 max-h-48 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'bot'
                        ? 'studio-well text-slate-100'
                        : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white ml-6 shadow-md'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.suggestedTab && (
                      <button
                        onClick={() => setCurrentTab(msg.suggestedTab!.tab)}
                        className="mt-2 inline-flex items-center space-x-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                      >
                        <span>{msg.suggestedTab.label}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Quick Topic Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-2">
              {['Voice features', 'Billing & Upgrade', 'Technical Issue', 'Other Question'].map((topic) => (
                <button
                  key={topic}
                  onClick={() => handleSendChat(topic)}
                  className="px-3 py-2 rounded-xl studio-well hover:bg-blue-600/35 hover:border-cyan-400/60 text-xs font-medium text-blue-100 transition-colors text-center whitespace-nowrap truncate"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {/* Message Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="relative z-10 mt-4 flex items-center space-x-2 studio-well rounded-2xl p-1.5 pl-4 focus-within:border-cyan-400 transition-colors"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 bg-transparent text-xs md:text-sm text-slate-100 placeholder-blue-200/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              className="w-9 h-9 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-all shadow-md"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Row: Other Ways to Get Support + Need More Help? */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Other Ways to Get Support */}
        <div className="lg:col-span-9 studio-card rounded-3xl p-6 space-y-5">
          <h2 className="text-base font-bold text-white flex items-center space-x-2.5">
            <Headset className="w-5 h-5 text-cyan-400" />
            <span>Other Ways to Get Support</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Discord */}
            <div className="studio-well hover:border-purple-400/55 rounded-2xl p-4 flex flex-col items-center text-center justify-between space-y-4 transition-colors">
              <div className="space-y-1.5">
                <div className="w-11 h-11 rounded-xl bg-purple-500/25 border border-purple-400/45 flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5 text-purple-300" />
                </div>
                <h3 className="text-sm font-bold text-white pt-1">Join Our Discord</h3>
                <p className="text-xs text-blue-200/75">Get help from our community</p>
              </div>
              <button
                onClick={() => setActiveModal('discord')}
                className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-600 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition-all shadow-md shadow-purple-600/30"
              >
                <span>Join Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Email Support */}
            <div className="studio-well hover:border-cyan-400/55 rounded-2xl p-4 flex flex-col items-center text-center justify-between space-y-4 transition-colors">
              <div className="space-y-1.5">
                <div className="w-11 h-11 rounded-xl bg-cyan-500/25 border border-cyan-400/45 flex items-center justify-center mx-auto">
                  <Mail className="w-5 h-5 text-cyan-300" />
                </div>
                <h3 className="text-sm font-bold text-white pt-1">Email Support</h3>
                <p className="text-xs text-blue-200/75">support@voiceai.studio</p>
              </div>
              <button
                onClick={() => resetAndOpenTicket('Email Support')}
                className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition-all shadow-md shadow-blue-600/30"
              >
                <span>Send Email</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* YouTube Channel */}
            <div className="studio-well hover:border-rose-400/55 rounded-2xl p-4 flex flex-col items-center text-center justify-between space-y-4 transition-colors">
              <div className="space-y-1.5">
                <div className="w-11 h-11 rounded-xl bg-rose-500/25 border border-rose-400/45 flex items-center justify-center mx-auto">
                  <Play className="w-5 h-5 text-rose-400 fill-rose-400" />
                </div>
                <h3 className="text-sm font-bold text-white pt-1">YouTube Channel</h3>
                <p className="text-xs text-blue-200/75">Watch helpful tutorials</p>
              </div>
              <button
                onClick={() => setActiveModal('tutorials')}
                className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition-all shadow-md shadow-rose-600/30"
              >
                <span>Watch Guides</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Documentation */}
            <div className="studio-well hover:border-emerald-400/55 rounded-2xl p-4 flex flex-col items-center text-center justify-between space-y-4 transition-colors">
              <div className="space-y-1.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/25 border border-emerald-400/45 flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5 text-emerald-300" />
                </div>
                <h3 className="text-sm font-bold text-white pt-1">Documentation</h3>
                <p className="text-xs text-blue-200/75">Read detailed guides</p>
              </div>
              <button
                onClick={() => setActiveModal('docs')}
                className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition-all shadow-md shadow-emerald-600/30"
              >
                <span>View Docs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Need More Help? CTA Card */}
        <div className="lg:col-span-3 bg-gradient-to-b from-indigo-600/85 via-purple-700/85 to-[#1b114d] border border-purple-400/55 rounded-3xl p-6 shadow-[0_14px_40px_rgba(124,58,237,0.35)] flex flex-col items-center justify-between text-center space-y-5">
          <div className="space-y-2.5 pt-2">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-purple-200/40 flex items-center justify-center mx-auto shadow-lg">
              <HeartHandshake className="w-7 h-7 text-cyan-200" />
            </div>
            <h3 className="text-lg font-extrabold text-white">Need More Help?</h3>
            <p className="text-xs text-purple-100/90 leading-relaxed">
              Our support team is ready to assist you anytime.
            </p>
          </div>

          <button
            onClick={() => resetAndOpenTicket('Priority Support')}
            className="w-full py-3 px-4 rounded-2xl studio-cta text-white text-xs font-bold flex items-center justify-center space-x-2 whitespace-nowrap transition-all"
          >
            <span>Contact Support</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Modal: Submit Support Ticket / Contact Us */}
      {activeModal === 'ticket' && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl relative">
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            {submittedTicketId ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8 text-emerald-300" />
                </div>
                <h3 className="text-xl font-extrabold text-white">Support Request Received</h3>
                <p className="text-xs md:text-sm text-blue-100/90 leading-relaxed">
                  We&apos;ve logged your request under reference{' '}
                  <span className="font-mono font-bold text-cyan-300">{submittedTicketId}</span>. Our team typically
                  responds to <span className="text-white font-medium">{ticketEmail}</span> within 24 hours.
                </p>
                <div className="pt-2 flex items-center justify-center space-x-3">
                  <button
                    onClick={() => setActiveModal(null)}
                    className="px-6 py-2.5 rounded-xl studio-cta text-white text-xs font-bold"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleTicketSubmit} className="space-y-4">
                <div className="space-y-1 pr-8">
                  <h3 className="text-xl font-extrabold text-white flex items-center space-x-2">
                    <Ticket className="w-5 h-5 text-cyan-300" />
                    <span>Contact &amp; Support Ticket</span>
                  </h3>
                  <p className="text-xs text-blue-200/80">
                    Describe your issue or question and our engineers will respond directly.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-blue-100 mb-1.5">Category</label>
                    <select
                      value={ticketCategory}
                      onChange={(e) => setTicketCategory(e.target.value)}
                      className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                    >
                      <option value="Technical Issue" className="bg-[#0a1642]">Technical Issue</option>
                      <option value="Voice Cloning & Design" className="bg-[#0a1642]">Voice Cloning &amp; Design</option>
                      <option value="Billing & Upgrade" className="bg-[#0a1642]">Billing &amp; Upgrade</option>
                      <option value="General Inquiry" className="bg-[#0a1642]">General Inquiry</option>
                      <option value="Email Support" className="bg-[#0a1642]">Email Support</option>
                      <option value="Priority Support" className="bg-[#0a1642]">Priority Support</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-blue-100 mb-1.5">Priority</label>
                    <div className="flex items-center gap-2 studio-well rounded-xl p-1">
                      {(['Normal', 'High'] as const).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setTicketPriority(level)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            ticketPriority === level ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white' : 'text-blue-200/75 hover:text-white'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Reply Email</label>
                  <input
                    type="email"
                    required
                    value={ticketEmail}
                    onChange={(e) => setTicketEmail(e.target.value)}
                    className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Subject</label>
                  <input
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder="e.g., Amharic voice playback issue"
                    className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/60 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Details</label>
                  <textarea
                    required
                    rows={4}
                    value={ticketDescription}
                    onChange={(e) => setTicketDescription(e.target.value)}
                    placeholder="Tell us what happened and which Voice AI Studio tool you were using..."
                    className="w-full studio-well rounded-xl p-3.5 text-xs text-white placeholder-blue-200/60 focus:outline-none focus:border-cyan-400 resize-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('support-email', 'support@voiceai.studio')}
                    className="text-xs text-blue-200/80 hover:text-cyan-300 flex items-center space-x-1.5"
                  >
                    {copiedKey === 'support-email' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied support@voiceai.studio</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy support@voiceai.studio</span>
                      </>
                    )}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl studio-cta text-white text-xs font-bold flex items-center space-x-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Ticket</span>
                  </button>
                </div>

                {tickets.length > 0 && (
                  <div className="pt-3 border-t border-blue-400/20 space-y-2 max-h-32 overflow-y-auto custom-scrollbar">
                    <p className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
                      Recent Submitted Tickets ({tickets.length})
                    </p>
                    {tickets.slice(0, 3).map((t) => (
                      <div key={t.id} className="studio-well rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
                        <span className="text-white font-medium truncate pr-2">
                          <span className="font-mono text-cyan-300 mr-1.5">{t.id}</span>
                          {t.subject}
                        </span>
                        <span className="text-emerald-300 font-semibold shrink-0">{t.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Video Tutorials */}
      {activeModal === 'tutorials' && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-purple-400/45 rounded-3xl max-w-3xl w-full p-6 md:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar">
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center transition-colors"
              aria-label="Close tutorials"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 mb-6 pr-8">
              <h3 className="text-xl font-extrabold text-white flex items-center space-x-2">
                <Video className="w-5 h-5 text-purple-300" />
                <span>Step-by-Step Video Tutorials</span>
              </h3>
              <p className="text-xs text-blue-200/80">
                Select a walkthrough below to learn Voice AI Studio workflows and jump straight into the studio.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 space-y-2.5">
                {VIDEO_TUTORIALS.map((tut) => {
                  const selected = tut.id === activeTutorial.id;
                  return (
                    <button
                      key={tut.id}
                      onClick={() => setSelectedTutorialId(tut.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-colors ${
                        selected
                          ? 'bg-gradient-to-r from-purple-600/35 to-indigo-600/35 border-purple-400/60 text-white shadow-md'
                          : 'studio-well text-blue-100 hover:border-cyan-400/45'
                      }`}
                    >
                      <p className="text-xs font-bold leading-snug">{tut.title}</p>
                      <p className="text-[11px] text-cyan-200/75 mt-1 tabular-nums">
                        {tut.duration} · {tut.level}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="md:col-span-7 studio-well rounded-2xl p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <div className="h-36 rounded-xl studio-banner flex flex-col items-center justify-center space-y-2 p-4 text-center">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-600 flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                    </div>
                    <p className="text-xs font-bold text-white">{activeTutorial.title}</p>
                    <span className="text-[11px] text-cyan-200 tabular-nums">
                      Duration {activeTutorial.duration} · {activeTutorial.level}
                    </span>
                  </div>

                  <p className="text-xs text-blue-100/90 leading-relaxed">{activeTutorial.summary}</p>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-white">Walkthrough Steps</h4>
                    <ol className="space-y-1.5 text-xs text-blue-100/85 list-decimal list-inside">
                      {activeTutorial.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setActiveModal(null);
                    setCurrentTab(activeTutorial.targetTab);
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-600 hover:brightness-110 text-white text-xs font-bold flex items-center justify-center space-x-2"
                >
                  <span>Try in Studio Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Documentation / User Guide */}
      {activeModal === 'docs' && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-emerald-400/45 rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar">
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center transition-colors"
              aria-label="Close documentation"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 mb-6 pr-8">
              <h3 className="text-xl font-extrabold text-white flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-emerald-300" />
                <span>Voice AI Studio Documentation</span>
              </h3>
              <p className="text-xs text-blue-200/80">
                Reference guides for every tool inside your Voice AI Studio workspace.
              </p>
            </div>

            <div className="space-y-4">
              {DOC_GUIDES.map((guide) => (
                <div key={guide.id} className="studio-well rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white">{guide.title}</h4>
                      <p className="text-xs text-blue-200/75 mt-0.5">{guide.summary}</p>
                    </div>
                    <button
                      onClick={() => {
                        setActiveModal(null);
                        setCurrentTab(guide.targetTab);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/45 text-emerald-200 text-xs font-semibold flex items-center space-x-1 whitespace-nowrap shrink-0"
                    >
                      <span>Open Tool</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ul className="space-y-1.5 text-xs text-blue-100/90">
                    {guide.details.map((line, i) => (
                      <li key={i} className="flex items-start space-x-2">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Community Discord */}
      {activeModal === 'discord' && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-purple-400/45 rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl relative text-center space-y-5">
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center transition-colors"
              aria-label="Close community modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-purple-500/25 border border-purple-400/45 flex items-center justify-center mx-auto">
              <Volume2 className="w-7 h-7 text-purple-300" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold text-white">Voice AI Studio Community</h3>
              <p className="text-xs text-blue-100/90 leading-relaxed">
                Connect with creators building Amharic and multilingual voiceovers, share custom voice tips, and get peer help.
              </p>
            </div>

            <div className="studio-well rounded-2xl p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-cyan-300 truncate">discord.gg/voiceai-studio</span>
              <button
                onClick={() => handleCopy('discord-link', 'https://discord.gg/voiceai-studio')}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:brightness-110 text-white text-xs font-semibold flex items-center space-x-1 shrink-0"
              >
                {copiedKey === 'discord-link' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Invite</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
