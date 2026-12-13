import React, { useState, useEffect } from 'react';
import {
  Rocket,
  Search,
  Mic,
  Wand2,
  Languages,
  Image as ImageIcon,
  FolderKanban,
  ArrowRight,
  Check,
  Sparkles,
  Play,
  Box,
  Brain,
  BarChart3,
  Calendar,
  X,
  Plus,
  Pencil,
  Trash2,
  Video,
  Share2,
  Copy,
  Download,
  Upload,
  Link2,
  FileJson,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { TabType, AIProjectCard, DemoToast } from '../types';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';
import { downloadJsonFile } from '../utils/audioDemo';
import { ExportVideoModal, type ExportVideoSource } from './ExportVideoModal';

interface AIProjectsTabProps {
  setCurrentTab: (tab: TabType) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const INITIAL_AI_PROJECTS: AIProjectCard[] = [
  {
    id: 'ai-proj-1',
    title: 'Voice Cover Studio',
    desc: 'Create professional voice covers',
    date: 'Dec 6, 2026',
    status: 'Completed',
    targetTab: 'voiceover',
    artwork: 'cover',
  },
  {
    id: 'ai-proj-2',
    title: 'Global Weather App',
    desc: 'Weather alerts worldwide',
    date: 'Dec 5, 2026',
    status: 'Completed',
    targetTab: 'projects',
    artwork: 'weather',
  },
  {
    id: 'ai-proj-3',
    title: 'Voice Translation',
    desc: 'Translate voice in real-time',
    date: 'Dec 4, 2026',
    status: 'In Progress',
    targetTab: 'translation',
    artwork: 'translation',
  },
  {
    id: 'ai-proj-4',
    title: 'AI Assistant Bot',
    desc: 'Smart AI chatbot assistant',
    date: 'Dec 2, 2026',
    status: 'Completed',
    targetTab: 'ai-chat',
    artwork: 'bot',
  },
];

const ProjectArtwork: React.FC<{ type: AIProjectCard['artwork'] }> = ({ type }) => {
  if (type === 'cover') {
    return (
      <div className="w-full h-28 rounded-xl bg-gradient-to-br from-[#19166e] via-[#2b1a8a] to-[#0d2d7a] relative overflow-hidden flex items-center justify-center border border-purple-400/25">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.28),transparent_65%)]" />
        <div className="flex items-center space-x-1 opacity-85">
          {[14, 28, 42, 24, 52, 34, 18, 46, 58, 32, 48, 22, 40, 26, 14].map((h, i) => (
            <div
              key={i}
              className="w-1 rounded-full bg-gradient-to-t from-cyan-400 via-blue-400 to-fuchsia-400"
              style={{ height: `${h}px` }}
            />
          ))}
        </div>
        <div className="absolute w-12 h-12 rounded-2xl bg-[#0e276b]/90 border border-cyan-300/60 shadow-[0_0_24px_rgba(56,189,248,0.65)] flex items-center justify-center">
          <Mic className="w-6 h-6 text-cyan-300" />
        </div>
      </div>
    );
  }

  if (type === 'weather') {
    return (
      <div className="w-full h-28 rounded-xl bg-gradient-to-br from-[#06225c] via-[#0c3b8e] to-[#081c4a] relative overflow-hidden flex items-center justify-center border border-cyan-400/25">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(34,211,238,0.35),transparent_70%)]" />
        <svg viewBox="0 0 120 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="earthGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
              <stop offset="65%" stopColor="#1d4ed8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
            </radialGradient>
          </defs>
          <path d="M5 20 Q40 5 115 22" fill="none" stroke="#38bdf8" strokeOpacity="0.35" strokeWidth="1" />
          <path d="M5 62 Q60 40 115 58" fill="none" stroke="#60a5fa" strokeOpacity="0.35" strokeWidth="1" />
          <circle cx="60" cy="40" r="27" fill="url(#earthGlow)" stroke="#67e8f9" strokeWidth="1.2" />
          <ellipse cx="60" cy="40" rx="27" ry="11" fill="none" stroke="#bae6fd" strokeOpacity="0.4" strokeWidth="0.8" />
          <ellipse cx="60" cy="40" rx="12" ry="27" fill="none" stroke="#bae6fd" strokeOpacity="0.4" strokeWidth="0.8" />
          <path d="M46 28 Q54 24 62 31 Q57 38 48 35 Z" fill="#4ade80" fillOpacity="0.7" />
          <path d="M64 36 Q74 34 78 44 Q68 52 61 45 Z" fill="#34d399" fillOpacity="0.65" />
          <circle cx="28" cy="24" r="2" fill="#67e8f9" />
          <circle cx="94" cy="28" r="2" fill="#67e8f9" />
          <circle cx="88" cy="60" r="2" fill="#a78bfa" />
        </svg>
      </div>
    );
  }

  if (type === 'translation') {
    return (
      <div className="w-full h-28 rounded-xl bg-gradient-to-br from-[#0b2369] via-[#13389e] to-[#271b75] relative overflow-hidden flex items-center justify-center border border-blue-400/30">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.35),transparent_70%)]" />
        <svg viewBox="0 0 120 80" className="w-full h-full" aria-hidden="true">
          <circle cx="66" cy="42" r="22" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeOpacity="0.65" />
          <ellipse cx="66" cy="42" rx="10" ry="22" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.55" />
          <line x1="44" y1="42" x2="88" y2="42" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.55" />
          <rect x="28" y="16" width="28" height="24" rx="6" fill="#2563eb" stroke="#67e8f9" strokeWidth="1.2" />
          <text x="42" y="33" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="bold">
            A
          </text>
          <rect x="64" y="38" width="28" height="24" rx="6" fill="#4f46e5" stroke="#a5b4fc" strokeWidth="1.2" />
          <text x="78" y="54" textAnchor="middle" fill="#e0f2fe" fontSize="13" fontWeight="bold">
            ሀ
          </text>
          <path d="M58 23 Q68 20 71 32" fill="none" stroke="#67e8f9" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M59 57 Q49 60 46 47" fill="none" stroke="#67e8f9" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-full h-28 rounded-xl bg-gradient-to-br from-[#081b56] via-[#0d2f85] to-[#1e155c] relative overflow-hidden flex items-center justify-center border border-cyan-400/25">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_45%_45%,rgba(56,189,248,0.32),transparent_68%)]" />
      <svg viewBox="0 0 120 80" className="w-24 h-20" aria-hidden="true">
        <path d="M32 38 C32 16, 88 16, 88 38" fill="none" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
        <rect x="26" y="32" width="8" height="16" rx="4" fill="#2563eb" />
        <rect x="86" y="32" width="8" height="16" rx="4" fill="#2563eb" />
        <rect x="35" y="22" width="50" height="34" rx="14" fill="#e2e8f0" />
        <rect x="41" y="28" width="38" height="22" rx="9" fill="#0b1736" />
        <circle cx="52" cy="39" r="3.5" fill="#22d3ee" />
        <circle cx="68" cy="39" r="3.5" fill="#22d3ee" />
        <path d="M55 45 Q60 49 65 45" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        <rect x="44" y="58" width="32" height="16" rx="8" fill="#cbd5e1" />
        <circle cx="60" cy="66" r="4" fill="#2563eb" />
      </svg>
    </div>
  );
};

interface SharedProjectConfig {
  v: 1;
  app: 'Voice AI Studio';
  kind: 'ai-project-setup';
  createdAt: number;
  expiresAt?: number;
  project: {
    title: string;
    desc: string;
    status: AIProjectCard['status'];
    targetTab: TabType;
    artwork: AIProjectCard['artwork'];
    date: string;
  };
}

const VALID_SHARE_TABS: ReadonlySet<TabType> = new Set<TabType>([
  'tts',
  'stt',
  'cloning',
  'translation',
  'dictionary',
  'voice-reader',
  'voiceover',
  'ai-chat',
  'projects',
  'podcast',
  'voice-design',
  'voice-comparison',
  'soundboard',
  'batch-processing',
  'audio-metadata',
]);

const VALID_ARTWORKS: ReadonlySet<AIProjectCard['artwork']> = new Set<AIProjectCard['artwork']>([
  'cover',
  'weather',
  'translation',
  'bot',
]);

const VALID_STATUSES: ReadonlySet<AIProjectCard['status']> = new Set<AIProjectCard['status']>([
  'Completed',
  'In Progress',
  'Draft',
]);

function encodeShareToken(payload: SharedProjectConfig): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeShareToken(rawInput: string): SharedProjectConfig {
  let token = rawInput.trim();
  if (token.includes('share=')) {
    try {
      const url = new URL(token);
      token = url.searchParams.get('share') || token;
    } catch {
      const match = token.match(/[?&]share=([^&#]+)/);
      if (match?.[1]) token = decodeURIComponent(match[1]);
    }
  }
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as SharedProjectConfig;
}

function normalizeImportedConfig(raw: unknown): SharedProjectConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const projectCandidate =
    obj.project && typeof obj.project === 'object'
      ? (obj.project as Record<string, unknown>)
      : obj;

  const title = typeof projectCandidate.title === 'string' ? projectCandidate.title.trim() : '';
  if (!title) return null;

  const desc =
    typeof projectCandidate.desc === 'string' && projectCandidate.desc.trim()
      ? projectCandidate.desc.trim()
      : 'Imported AI voice studio setup';

  const statusRaw = projectCandidate.status as AIProjectCard['status'];
  const status: AIProjectCard['status'] = VALID_STATUSES.has(statusRaw) ? statusRaw : 'In Progress';

  const tabRaw = projectCandidate.targetTab as TabType;
  const targetTab: TabType = VALID_SHARE_TABS.has(tabRaw) ? tabRaw : 'tts';

  const artRaw = projectCandidate.artwork as AIProjectCard['artwork'];
  const artwork: AIProjectCard['artwork'] = VALID_ARTWORKS.has(artRaw) ? artRaw : 'bot';

  const date =
    typeof projectCandidate.date === 'string' && projectCandidate.date.trim()
      ? projectCandidate.date.trim()
      : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return {
    v: 1,
    app: 'Voice AI Studio',
    kind: 'ai-project-setup',
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now(),
    expiresAt: typeof obj.expiresAt === 'number' ? obj.expiresAt : undefined,
    project: {
      title,
      desc,
      status,
      targetTab,
      artwork,
      date,
    },
  };
}

const EXPIRY_OPTIONS = [
  { id: '1h', label: '1 Hour', ms: 60 * 60 * 1000 },
  { id: '24h', label: '24 Hours', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 Days', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 Days', ms: 30 * 24 * 60 * 60 * 1000 },
] as const;

export const AIProjectsTab: React.FC<AIProjectsTabProps> = ({ setCurrentTab, notify }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [projects, setProjects] = useState<AIProjectCard[]>(() =>
    loadFromStorage<AIProjectCard[]>(STORAGE_KEYS.AI_PROJECTS, INITIAL_AI_PROJECTS)
  );
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStatus, setFormStatus] = useState<AIProjectCard['status']>('In Progress');
  const [formTargetTab, setFormTargetTab] = useState<TabType>('tts');
  const [exportSource, setExportSource] = useState<ExportVideoSource | null>(null);

  // Share & Import state
  const [shareProject, setShareProject] = useState<AIProjectCard | null>(null);
  const [shareExpiryId, setShareExpiryId] = useState<(typeof EXPIRY_OPTIONS)[number]['id']>('24h');
  const [shareSeedTime, setShareSeedTime] = useState<number>(() => Date.now());
  const [copiedType, setCopiedType] = useState<'link' | 'json' | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [incomingShare, setIncomingShare] = useState<{
    config: SharedProjectConfig | null;
    expired: boolean;
    error?: string;
  } | null>(null);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.AI_PROJECTS, projects);
  }, [projects]);

  // Detect ?share=<token> in URL for incoming temporary project links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const shareParam = params.get('share');
    if (!shareParam) return;

    try {
      const decoded = decodeShareToken(shareParam);
      const normalized = normalizeImportedConfig(decoded);
      if (!normalized) {
        setIncomingShare({ config: null, expired: false, error: 'Invalid shared project configuration.' });
      } else if (normalized.expiresAt && Date.now() > normalized.expiresAt) {
        setIncomingShare({ config: normalized, expired: true });
      } else {
        setIncomingShare({ config: normalized, expired: false });
      }
    } catch {
      setIncomingShare({
        config: null,
        expired: false,
        error: 'Unable to parse the temporary share link.',
      });
    }

    // Clean query parameter from address bar without disturbing tab hash
    params.delete('share');
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', cleanUrl);
  }, []);

  const quickTools = [
    {
      title: 'Voice Studio',
      desc: 'Record & Process',
      icon: Mic,
      id: 'tts' as TabType,
      gradient: 'from-blue-500 via-blue-600 to-indigo-700',
      border: 'border-cyan-400/50 shadow-[0_10px_28px_rgba(37,99,235,0.42)]',
    },
    {
      title: 'Voice Cloning',
      desc: 'Clone Your Voice',
      icon: Wand2,
      id: 'cloning' as TabType,
      gradient: 'from-indigo-500 via-purple-600 to-fuchsia-600',
      border: 'border-purple-400/50 shadow-[0_10px_28px_rgba(147,51,234,0.42)]',
    },
    {
      title: 'Voice Translation',
      desc: 'Translate Any Language',
      icon: Languages,
      id: 'translation' as TabType,
      gradient: 'from-emerald-500 via-teal-500 to-green-600',
      border: 'border-emerald-300/50 shadow-[0_10px_28px_rgba(16,185,129,0.4)]',
    },
    {
      title: 'New AI Project',
      desc: 'Launch Custom Workspace',
      icon: ImageIcon,
      id: 'ai-projects' as TabType,
      openCreateModal: true,
      gradient: 'from-amber-400 via-orange-500 to-orange-600',
      border: 'border-amber-300/50 shadow-[0_10px_28px_rgba(245,158,11,0.42)]',
    },
  ];

  const popularFeatures = [
    {
      title: 'Speech-to-Text',
      desc: 'Convert speech to text',
      id: 'stt' as TabType,
      icon: Mic,
      iconClass: 'text-purple-300 bg-purple-500/20 border-purple-400/40',
    },
    {
      title: 'Text-to-Speech',
      desc: 'Turn text into speech',
      id: 'tts' as TabType,
      icon: Play,
      iconClass: 'text-cyan-300 bg-blue-500/25 border-cyan-400/45',
    },
    {
      title: 'Voice Cover Studio',
      desc: 'Create AI song covers',
      id: 'voiceover' as TabType,
      icon: Box,
      iconClass: 'text-indigo-300 bg-indigo-500/25 border-indigo-400/40',
    },
    {
      title: 'AI Assistant',
      desc: 'Chat with live Gemini AI',
      id: 'ai-chat' as TabType,
      icon: Brain,
      iconClass: 'text-fuchsia-300 bg-fuchsia-500/20 border-fuchsia-400/40',
    },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProjects = projects.filter(
    (proj) =>
      !normalizedQuery ||
      proj.title.toLowerCase().includes(normalizedQuery) ||
      proj.desc.toLowerCase().includes(normalizedQuery) ||
      proj.status.toLowerCase().includes(normalizedQuery)
  );

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setFormTitle('');
    setFormDesc('');
    setFormStatus('In Progress');
    setFormTargetTab('tts');
  };

  const openEditModal = (proj: AIProjectCard, e: React.MouseEvent) => {
    e.stopPropagation();
    setModalMode('edit');
    setEditingId(proj.id);
    setFormTitle(proj.title);
    setFormDesc(proj.desc);
    setFormStatus(proj.status);
    setFormTargetTab(proj.targetTab);
  };

  const handleDeleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProjects((prev) => prev.filter((p) => p.id !== id));
    notify('Deleted AI project.', 'info');
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const artworkMap: Record<string, AIProjectCard['artwork']> = {
      voiceover: 'cover',
      translation: 'translation',
      tts: 'bot',
      cloning: 'weather',
      stt: 'cover',
      'voice-design': 'bot',
      dictionary: 'translation',
      'voice-reader': 'cover',
    };

    if (modalMode === 'edit' && editingId) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === editingId
            ? {
                ...p,
                title: formTitle.trim(),
                desc: formDesc.trim() || 'Custom AI voice solution',
                status: formStatus,
                targetTab: formTargetTab,
                artwork: artworkMap[formTargetTab] ?? p.artwork,
              }
            : p
        )
      );
      notify(`Updated "${formTitle.trim()}".`, 'success');
    } else {
      const created: AIProjectCard = {
        id: `ai-proj-${Date.now()}`,
        title: formTitle.trim(),
        desc: formDesc.trim() || 'Custom AI voice solution',
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        status: formStatus,
        targetTab: formTargetTab,
        artwork: artworkMap[formTargetTab] ?? 'bot',
      };
      setProjects((prev) => [created, ...prev]);
      notify(`Created AI project "${created.title}"!`, 'success');
    }
    setModalMode(null);
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 pb-20">
      {/* Top Search Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-cyan-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search AI projects..."
            className="w-full studio-well rounded-full pl-11 pr-9 py-2.5 text-slate-100 placeholder-blue-200/60 text-sm focus:outline-none focus:border-cyan-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-3 text-blue-200 hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Top Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#072985] via-[#1338bf] to-[#5d15a8] border border-cyan-400/45 p-7 md:p-8 overflow-hidden shadow-[0_16px_44px_rgba(37,99,235,0.45)] flex flex-col lg:flex-row items-center justify-between gap-6">
        <svg
          viewBox="0 0 900 260"
          className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="circuitTrace" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0.25" />
            </linearGradient>
          </defs>
          <g stroke="url(#circuitTrace)" strokeWidth="2" fill="none">
            <path d="M360 45 H470 L500 75 H555" />
            <path d="M330 95 H465 L490 115 H545" />
            <path d="M345 155 H475 L505 135 H545" />
            <path d="M370 205 H480 L515 170 H560" />
            <path d="M645 75 H705 L735 45 H860" />
            <path d="M655 115 H725 L755 95 H880" />
            <path d="M655 145 H720 L750 175 H885" />
            <path d="M640 185 H700 L730 215 H865" />
          </g>
          <g fill="#38bdf8">
            <circle cx="470" cy="45" r="3" />
            <circle cx="465" cy="95" r="3" />
            <circle cx="475" cy="155" r="3" />
            <circle cx="735" cy="45" r="3" />
            <circle cx="755" cy="95" r="3" />
            <circle cx="750" cy="175" r="3" />
          </g>
        </svg>

        <div className="absolute right-44 top-0 w-72 h-72 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-md space-y-3.5 text-center lg:text-left">
          <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-none">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-sky-400">AI</span>{' '}
            <span>Project</span>
          </h1>
          <p className="text-blue-100/95 text-sm md:text-base leading-relaxed">
            Turn your ideas into powerful AI solutions with advanced tools and technologies.
          </p>
          <div className="pt-1 flex justify-center lg:justify-start">
            <button
              onClick={openCreateModal}
              className="px-6 py-3 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 text-white font-bold text-sm shadow-[0_8px_28px_rgba(56,189,248,0.45)] hover:brightness-110 transition-all flex items-center space-x-2 whitespace-nowrap shrink-0"
            >
              <Rocket className="w-4 h-4" />
              <span>Create New Project</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative z-10 hidden md:flex items-center justify-center shrink-0">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <div className="absolute inset-0 rounded-3xl bg-cyan-400/35 blur-2xl" />
            <div className="absolute inset-1 grid grid-cols-5 gap-2 p-2 pointer-events-none opacity-85">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={`t-${i}`} className="h-2 bg-gradient-to-b from-cyan-300 to-blue-500 rounded-full" />
              ))}
            </div>
            <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-[#0e39b8] via-[#1d4ed8] to-[#4338ca] border-2 border-cyan-300/80 shadow-[0_0_32px_rgba(56,189,248,0.7)] flex items-center justify-center relative rotate-[-6deg]">
              <div className="w-20 h-20 rounded-xl bg-[#071a5e]/90 border border-cyan-300/60 flex items-center justify-center shadow-inner">
                <span className="text-3xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white to-cyan-300 drop-shadow-[0_0_12px_rgba(56,189,248,0.85)]">
                  AI
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col space-y-2.5 text-sm font-semibold text-white shrink-0">
          {['Voice & Speech AI', 'Computer Vision', 'Natural Language', 'Smart Applications'].map((cap) => (
            <div key={cap} className="flex items-center space-x-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-400 text-[#052e16] flex items-center justify-center shadow-md shadow-emerald-400/30 shrink-0">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
              <span className="whitespace-nowrap">{cap}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Quick AI Tools Row */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-white flex items-center space-x-2">
          <span className="text-amber-300">⚡</span>
          <span>Quick AI Tools</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                onClick={() => {
                  if (tool.openCreateModal) {
                    openCreateModal();
                  } else {
                    setCurrentTab(tool.id);
                  }
                }}
                className={`text-left bg-gradient-to-br ${tool.gradient} border ${tool.border} rounded-2xl p-4 cursor-pointer hover:scale-[1.02] transition-all flex items-center justify-between group`}
              >
                <div className="flex items-center space-x-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow shrink-0">
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-white font-bold text-sm truncate">{tool.title}</h4>
                    <p className="text-xs text-white/85 truncate">{tool.desc}</p>
                  </div>
                </div>
                <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight className="w-4 h-4 text-white" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Middle Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-9 studio-card rounded-3xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <FolderKanban className="w-5 h-5 text-cyan-300" />
              <span>My Projects ({projects.length})</span>
            </h3>
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => {
                  setImportText('');
                  setImportModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-full bg-blue-600/25 hover:bg-blue-600/45 border border-cyan-400/35 text-xs text-cyan-200 font-semibold flex items-center space-x-1.5 transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Setup</span>
              </button>
              <button
                onClick={() => setCurrentTab('projects')}
                className="text-xs text-cyan-300 hover:text-cyan-200 font-semibold flex items-center space-x-1 transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-semibold text-white">
                {searchQuery ? `No AI projects match "${searchQuery}"` : 'No AI projects yet'}
              </p>
              <button
                onClick={searchQuery ? () => setSearchQuery('') : openCreateModal}
                className="px-4 py-1.5 rounded-xl bg-blue-600/40 border border-cyan-400/40 text-xs font-semibold text-cyan-200"
              >
                {searchQuery ? 'Show All Projects' : 'Create First Project'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {filteredProjects.slice(0, 8).map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => setCurrentTab(proj.targetTab)}
                  className="studio-well hover:border-cyan-400/55 rounded-2xl p-3 flex flex-col justify-between group cursor-pointer transition-all"
                >
                  <div className="space-y-2.5">
                    <div className="relative">
                      <ProjectArtwork type={proj.artwork} />
                      <span
                        className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full shadow ${
                          proj.status === 'Completed'
                            ? 'bg-emerald-500 text-white'
                            : proj.status === 'In Progress'
                            ? 'bg-blue-500 text-white'
                            : 'bg-purple-600 text-white'
                        }`}
                      >
                        {proj.status}
                      </span>
                      {/* Edit / Delete quick buttons */}
                      <div className="absolute top-2 left-2 flex items-center space-x-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => openEditModal(proj, e)}
                          className="w-6 h-6 rounded-lg bg-[#091542]/90 border border-cyan-400/50 text-cyan-200 hover:text-white flex items-center justify-center"
                          title="Edit project"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteProject(proj.id, e)}
                          className="w-6 h-6 rounded-lg bg-[#091542]/90 border border-rose-400/50 text-rose-300 hover:text-white flex items-center justify-center"
                          title="Delete project"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-white truncate">{proj.title}</h4>
                      <p className="text-[11px] text-blue-200/80 truncate mt-0.5">{proj.desc}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-blue-400/20 flex items-center justify-between gap-1.5 text-[11px] text-blue-200/75">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShareProject(proj);
                          setShareSeedTime(Date.now());
                          setCopiedType(null);
                        }}
                        className="px-2 py-1 rounded-full bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-200 font-semibold flex items-center space-x-1 shrink-0 transition-all"
                        title="Share project link or export config"
                      >
                        <Share2 className="w-3 h-3 text-cyan-300" />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExportSource({
                            title: proj.title,
                            subtitle: `${proj.status} • ${proj.date}`,
                            text: proj.desc,
                            language: 'Multilingual',
                            durationSec: 6,
                          });
                        }}
                        className="px-2 py-1 rounded-full bg-purple-600/25 hover:bg-purple-600/45 border border-purple-400/40 text-purple-200 font-semibold flex items-center space-x-1 shrink-0 transition-all"
                        title="Export to Video"
                      >
                        <Video className="w-3 h-3 text-purple-300" />
                        <span>Video</span>
                      </button>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold flex items-center space-x-1 shrink-0">
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Mascot Card */}
        <div className="lg:col-span-3 bg-gradient-to-b from-[#0b2f94] via-[#0e2273] to-[#1d145c] border border-cyan-400/55 rounded-3xl p-5 shadow-[0_12px_36px_rgba(37,99,235,0.42)] flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-36 h-36 bg-cyan-400/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 bg-gradient-to-r from-[#123394]/90 to-[#24237a]/90 border border-cyan-300/45 rounded-2xl px-4 py-3 text-center shadow-lg">
            <h4 className="text-sm font-extrabold text-white leading-snug">
              Your AI Journey Starts Here!
            </h4>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2 my-3">
            <svg viewBox="0 0 110 120" className="w-24 h-24 shrink-0 drop-shadow-[0_6px_16px_rgba(56,189,248,0.45)]" aria-hidden="true">
              <circle cx="55" cy="12" r="5" fill="#fde047" opacity="0.9" />
              <path d="M55 4 V2 M46 7 L44 5 M64 7 L66 5" stroke="#fef08a" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M27 48 C27 24, 83 24, 83 48" fill="none" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
              <rect x="21" y="40" width="8" height="16" rx="4" fill="#2563eb" />
              <rect x="81" y="40" width="8" height="16" rx="4" fill="#2563eb" />
              <rect x="30" y="29" width="50" height="35" rx="14" fill="#f1f5f9" />
              <rect x="36" y="36" width="38" height="22" rx="9" fill="#091536" />
              <circle cx="47" cy="46" r="3.5" fill="#22d3ee" />
              <circle cx="63" cy="46" r="3.5" fill="#22d3ee" />
              <path d="M50 52 Q55 56 60 52" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
              <rect x="38" y="67" width="34" height="28" rx="12" fill="#e2e8f0" />
              <circle cx="55" cy="80" r="6" fill="#2563eb" />
              <polygon points="55,76 58,82 52,82" fill="#67e8f9" />
              <path d="M74 74 Q87 68 85 57" fill="none" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
              <circle cx="85" cy="56" r="4.5" fill="#f8fafc" />
              <path d="M36 74 Q25 82 29 90" fill="none" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
            </svg>
            <p className="text-xs text-blue-100/95 font-medium leading-relaxed text-right">
              Explore, Build, and Grow with AI.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="relative z-10 w-full py-3 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 hover:brightness-110 text-white font-bold text-xs shadow-[0_8px_24px_rgba(147,51,234,0.45)] transition-all flex items-center justify-center space-x-2"
          >
            <span>Start New Project</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="studio-card rounded-3xl px-6 py-5 space-y-4">
        <h3 className="text-base font-bold text-white flex items-center space-x-2">
          <BarChart3 className="w-5 h-5 text-purple-400" />
          <span>Popular AI Features</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-blue-400/20">
          {popularFeatures.map((feat) => {
            const Icon = feat.icon;
            return (
              <button
                key={feat.title}
                onClick={() => setCurrentTab(feat.id)}
                className="text-left py-2.5 sm:py-1 sm:px-5 first:sm:pl-0 last:sm:pr-0 hover:bg-blue-500/10 rounded-xl transition-colors flex items-center space-x-3.5 group"
              >
                <div className={`w-10 h-10 rounded-xl border ${feat.iconClass} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-white truncate">{feat.title}</h4>
                  <p className="text-[11px] text-blue-200/75 truncate">{feat.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Create / Edit AI Project Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-md w-full p-6 md:p-7 shadow-2xl relative">
            <button
              onClick={() => setModalMode(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <form onSubmit={handleSaveProject} className="space-y-4">
              <div className="space-y-1 pr-8">
                <h3 className="text-lg font-extrabold text-white flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-cyan-300" />
                  <span>{modalMode === 'edit' ? 'Edit AI Project' : 'Create New AI Project'}</span>
                </h3>
                <p className="text-xs text-blue-200/80">
                  {modalMode === 'edit'
                    ? 'Update project details, status, or target workspace studio.'
                    : 'Launch a new voice, translation, or creative AI workspace project.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-100 mb-1.5">Project Name</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Amharic Podcast Episode 1"
                  className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/60 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-100 mb-1.5">Short Description</label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Describe what you are building..."
                  className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/60 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Studio Mode</label>
                  <select
                    value={formTargetTab}
                    onChange={(e) => setFormTargetTab(e.target.value as TabType)}
                    className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="tts" className="bg-[#0a1642]">
                      Text-to-Speech
                    </option>
                    <option value="stt" className="bg-[#0a1642]">
                      Speech-to-Text
                    </option>
                    <option value="cloning" className="bg-[#0a1642]">
                      Voice Cloning
                    </option>
                    <option value="translation" className="bg-[#0a1642]">
                      Voice Translation
                    </option>
                    <option value="dictionary" className="bg-[#0a1642]">
                      Dictionary &amp; Translator
                    </option>
                    <option value="voice-reader" className="bg-[#0a1642]">
                      Voice Reader
                    </option>
                    <option value="voiceover" className="bg-[#0a1642]">
                      Voice Cover Studio
                    </option>
                    <option value="ai-chat" className="bg-[#0a1642]">
                      AI Chat
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AIProjectCard['status'])}
                    className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="In Progress" className="bg-[#0a1642]">
                      In Progress
                    </option>
                    <option value="Completed" className="bg-[#0a1642]">
                      Completed
                    </option>
                    <option value="Draft" className="bg-[#0a1642]">
                      Draft
                    </option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl studio-cta text-white text-xs font-bold flex items-center justify-center space-x-2"
              >
                <Plus className="w-4 h-4" />
                <span>{modalMode === 'edit' ? 'Save Changes' : 'Create Project'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <ExportVideoModal
        source={exportSource}
        onClose={() => setExportSource(null)}
        notify={notify}
      />

      {/* Share Project Setup Modal (Temporary Link + Exportable Config File) */}
      {shareProject && (() => {
        const selectedExpiry =
          EXPIRY_OPTIONS.find((opt) => opt.id === shareExpiryId) ?? EXPIRY_OPTIONS[1];
        const expiresAt = shareSeedTime + selectedExpiry.ms;
        const sharePayload: SharedProjectConfig = {
          v: 1,
          app: 'Voice AI Studio',
          kind: 'ai-project-setup',
          createdAt: shareSeedTime,
          expiresAt,
          project: {
            title: shareProject.title,
            desc: shareProject.desc,
            status: shareProject.status,
            targetTab: shareProject.targetTab,
            artwork: shareProject.artwork,
            date: shareProject.date,
          },
        };
        const token = encodeShareToken(sharePayload);
        const shareUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}${window.location.pathname}?share=${token}#/ai-projects`
            : `?share=${token}#/ai-projects`;

        const slug = shareProject.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'project';

        const handleCopyText = async (text: string, type: 'link' | 'json') => {
          try {
            await navigator.clipboard.writeText(text);
            setCopiedType(type);
            notify(
              type === 'link'
                ? `Temporary ${selectedExpiry.label} share link copied!`
                : 'Project JSON config copied to clipboard!',
              'success'
            );
            window.setTimeout(() => setCopiedType((cur) => (cur === type ? null : cur)), 2200);
          } catch {
            notify('Copy failed—select and copy manually.', 'error');
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-lg w-full p-6 md:p-7 shadow-2xl relative space-y-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
              <button
                type="button"
                onClick={() => setShareProject(null)}
                className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
                aria-label="Close share modal"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-1 pr-10">
                <h3 className="text-lg font-extrabold text-white flex items-center space-x-2">
                  <Share2 className="w-5 h-5 text-cyan-300" />
                  <span>Share AI Project Setup</span>
                </h3>
                <p className="text-xs text-blue-200/80">
                  Share <span className="text-white font-semibold">{shareProject.title}</span> via a
                  self-contained temporary link or exportable JSON setup file.
                </p>
              </div>

              {/* Project summary pill */}
              <div className="studio-well rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{shareProject.title}</div>
                  <div className="text-[11px] text-blue-200/75 truncate">{shareProject.desc}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-blue-500/25 border border-cyan-400/40 text-[11px] font-bold text-cyan-200 shrink-0">
                  {shareProject.targetTab}
                </span>
              </div>

              {/* Section 1: Temporary Link */}
              <div className="studio-well rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center space-x-2">
                    <Link2 className="w-4 h-4 text-cyan-300" />
                    <span className="text-xs font-bold text-white">Temporary Share Link</span>
                  </div>
                  <div className="flex items-center space-x-1 text-[11px] text-amber-300 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Expires {new Date(expiresAt).toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {EXPIRY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setShareExpiryId(opt.id);
                        setShareSeedTime(Date.now());
                        setCopiedType(null);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                        shareExpiryId === opt.id
                          ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-cyan-300/60 shadow'
                          : 'bg-[#08153d] text-blue-200 border-blue-400/25 hover:border-cyan-400/45'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="flex-1 bg-[#071133] border border-blue-400/35 rounded-xl px-3 py-2 text-[11px] text-cyan-100 font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyText(shareUrl, 'link')}
                    className="px-3.5 py-2 rounded-xl studio-cta text-white text-xs font-bold flex items-center space-x-1.5 shrink-0"
                  >
                    {copiedType === 'link' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Section 2: Exportable Config File */}
              <div className="studio-well rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <FileJson className="w-4 h-4 text-purple-300" />
                    <span className="text-xs font-bold text-white">Exportable Config File (.json)</span>
                  </div>
                  <span className="text-[10px] text-blue-200/70 font-mono">
                    voice-ai-project-{slug}.json
                  </span>
                </div>

                <pre className="bg-[#060e2a] border border-blue-400/25 rounded-xl p-3 text-[11px] text-cyan-100/90 font-mono overflow-x-auto max-h-36 custom-scrollbar">
                  {JSON.stringify(sharePayload, null, 2)}
                </pre>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      downloadJsonFile(`voice-ai-project-${slug}.json`, sharePayload);
                      notify(`Exported "voice-ai-project-${slug}.json".`, 'success');
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 border border-purple-400/50 text-white text-xs font-bold flex items-center justify-center space-x-2 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Config File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(JSON.stringify(sharePayload, null, 2), 'json')}
                    className="py-2.5 px-4 rounded-xl bg-[#0b1b4f] hover:bg-[#11266b] border border-blue-400/40 text-blue-100 text-xs font-bold flex items-center space-x-1.5 transition-all"
                  >
                    {copiedType === 'json' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedType === 'json' ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Import Project Setup Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
              aria-label="Close import modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pr-8">
              <h3 className="text-lg font-extrabold text-white flex items-center space-x-2">
                <Upload className="w-5 h-5 text-cyan-300" />
                <span>Import Shared Project Setup</span>
              </h3>
              <p className="text-xs text-blue-200/80">
                Upload an exported `.json` project config file or paste a temporary share link below.
              </p>
            </div>

            <label className="block studio-well rounded-2xl p-4 border-dashed border-cyan-400/45 hover:border-cyan-300 cursor-pointer text-center space-y-1.5 transition-colors">
              <FileJson className="w-6 h-6 text-cyan-300 mx-auto" />
              <div className="text-xs font-bold text-white">Choose `.json` config file</div>
              <div className="text-[11px] text-blue-200/75">Loads setup directly into My Projects</div>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setImportText(reader.result);
                    }
                  };
                  reader.readAsText(file);
                }}
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-blue-100 mb-1.5">
                Paste Share Link or JSON Config
              </label>
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste ?share=... URL or JSON config contents..."
                className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-blue-200/50 font-mono focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const raw = importText.trim();
                if (!raw) {
                  notify('Paste a share link or upload a config file first.', 'error');
                  return;
                }
                try {
                  let parsed: SharedProjectConfig | null = null;
                  if (raw.startsWith('{')) {
                    parsed = normalizeImportedConfig(JSON.parse(raw));
                  } else {
                    parsed = normalizeImportedConfig(decodeShareToken(raw));
                  }
                  if (!parsed) {
                    notify('Invalid project setup format.', 'error');
                    return;
                  }
                  if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
                    notify('This temporary share link has expired.', 'error');
                    return;
                  }
                  const imported: AIProjectCard = {
                    id: `ai-proj-${Date.now()}`,
                    ...parsed.project,
                  };
                  setProjects((prev) => [imported, ...prev]);
                  setImportModalOpen(false);
                  notify(`Imported project "${imported.title}"!`, 'success');
                } catch {
                  notify('Could not parse shared project setup.', 'error');
                }
              }}
              className="w-full py-3 rounded-xl studio-cta text-white text-xs font-bold flex items-center justify-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Import Project Setup</span>
            </button>
          </div>
        </div>
      )}

      {/* Incoming ?share= Link Handler Modal */}
      {incomingShare && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/50 rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setIncomingShare(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
              aria-label="Dismiss shared project"
            >
              <X className="w-5 h-5" />
            </button>

            {incomingShare.expired || incomingShare.error || !incomingShare.config ? (
              <div className="space-y-3 pr-6">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/45 flex items-center justify-center text-amber-300">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-white">
                  {incomingShare.expired ? 'Temporary Share Link Expired' : 'Invalid Share Link'}
                </h3>
                <p className="text-xs text-blue-200/80 leading-relaxed">
                  {incomingShare.expired
                    ? `This temporary share link expired on ${new Date(
                        incomingShare.config?.expiresAt || Date.now()
                      ).toLocaleString()}. Ask the sender for a fresh link or JSON config file.`
                    : incomingShare.error}
                </p>
                <button
                  type="button"
                  onClick={() => setIncomingShare(null)}
                  className="w-full py-2.5 rounded-xl bg-blue-600/40 border border-cyan-400/40 text-xs font-bold text-white"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1 pr-8">
                  <h3 className="text-lg font-extrabold text-white flex items-center space-x-2">
                    <Share2 className="w-5 h-5 text-cyan-300" />
                    <span>Shared Project Received</span>
                  </h3>
                  <p className="text-xs text-blue-200/80">
                    Someone shared an AI Voice Studio project setup with you.
                  </p>
                </div>

                <div className="studio-well rounded-2xl p-4 space-y-2">
                  <ProjectArtwork type={incomingShare.config.project.artwork} />
                  <div className="pt-1">
                    <div className="text-sm font-bold text-white">
                      {incomingShare.config.project.title}
                    </div>
                    <div className="text-xs text-blue-200/80">
                      {incomingShare.config.project.desc}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-cyan-200 pt-1">
                    <span>Studio: {incomingShare.config.project.targetTab}</span>
                    <span>Status: {incomingShare.config.project.status}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const cfg = incomingShare.config!;
                      const imported: AIProjectCard = {
                        id: `ai-proj-${Date.now()}`,
                        ...cfg.project,
                      };
                      setProjects((prev) => [imported, ...prev]);
                      setIncomingShare(null);
                      notify(`Added "${imported.title}" to My Projects!`, 'success');
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600/35 hover:bg-blue-600/55 border border-cyan-400/45 text-white text-xs font-bold"
                  >
                    Save to Projects
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cfg = incomingShare.config!;
                      const imported: AIProjectCard = {
                        id: `ai-proj-${Date.now()}`,
                        ...cfg.project,
                      };
                      setProjects((prev) => [imported, ...prev]);
                      setIncomingShare(null);
                      notify(`Opened "${imported.title}"!`, 'success');
                      setCurrentTab(imported.targetTab);
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl studio-cta text-white text-xs font-bold"
                  >
                    Import &amp; Open
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
