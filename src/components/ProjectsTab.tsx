import React, { useState, useEffect, useRef } from 'react';
import {
  FolderKanban,
  Folder,
  FolderPlus,
  FolderOpen,
  Plus,
  ArrowRight,
  Pencil,
  Trash2,
  X,
  Video,
  FileText,
  FileAudio,
  Upload,
  Sparkles,
  Download,
  Check,
  Play,
  Pause,
} from 'lucide-react';
import { INITIAL_PROJECTS } from '../data/mockData';
import {
  Project,
  ProjectFolder,
  ProjectFolderAsset,
  GenerationHistoryItem,
  TabType,
  DemoToast,
} from '../types';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';
import { downloadTextFile, playDemoSpeech, stopDemoAudio } from '../utils/audioDemo';
import { ExportVideoModal, type ExportVideoSource } from './ExportVideoModal';

interface ProjectsTabProps {
  setCurrentTab: (tab: TabType) => void;
  history?: GenerationHistoryItem[];
  onOpenScriptInTts?: (text: string, voiceName?: string, language?: string) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const INITIAL_FOLDERS: ProjectFolder[] = [
  {
    id: 'folder-podcast-s1',
    name: 'Podcast Season 1',
    description: 'Intro scripts, episode narration takes, and host dialogues',
    color: 'cyan',
    createdAt: 'Today',
    assets: [
      {
        id: 'asset-script-1',
        kind: 'script',
        name: 'ep01-intro-script.txt',
        content:
          'Welcome back to Ethiopian Tech Voices! Today we explore how multilingual AI speech synthesis empowers creators across East Africa.',
        voiceName: 'Selam',
        language: 'English (US)',
        createdAt: 'Today',
      },
      {
        id: 'asset-audio-1',
        kind: 'audio',
        name: 'Selam Intro Voiceover Take',
        voiceName: 'Selam',
        language: 'Amharic',
        duration: '0:08',
        content: 'ሰላም ወይ እኛ የመብቱህ በጣም ደስ ብሎኛል! ይህ የ AI የይምድ መመሪያ ነው።',
        createdAt: 'Today',
      },
    ],
  },
  {
    id: 'folder-commercial',
    name: 'Commercial Campaign',
    description: 'Ad copy scripts and high-energy promo voiceovers',
    color: 'purple',
    createdAt: 'Yesterday',
    assets: [
      {
        id: 'asset-script-2',
        kind: 'script',
        name: '30sec-promo-spot.txt',
        content:
          'Transform every script into studio-grade speech in seconds. Voice AI Studio—built for creators, educators, and storytellers.',
        voiceName: 'Marcus',
        language: 'English (US)',
        createdAt: 'Yesterday',
      },
    ],
  },
];

const FOLDER_COLOR_STYLES: Record<
  ProjectFolder['color'],
  { border: string; iconBg: string; iconText: string; activeRing: string }
> = {
  cyan: {
    border: 'border-cyan-400/40',
    iconBg: 'bg-cyan-500/20 border-cyan-400/40',
    iconText: 'text-cyan-300',
    activeRing: 'border-cyan-300 bg-cyan-500/15 shadow-[0_0_24px_rgba(34,211,238,0.2)]',
  },
  purple: {
    border: 'border-purple-400/40',
    iconBg: 'bg-purple-500/20 border-purple-400/40',
    iconText: 'text-purple-300',
    activeRing: 'border-purple-300 bg-purple-500/15 shadow-[0_0_24px_rgba(168,85,247,0.2)]',
  },
  emerald: {
    border: 'border-emerald-400/40',
    iconBg: 'bg-emerald-500/20 border-emerald-400/40',
    iconText: 'text-emerald-300',
    activeRing: 'border-emerald-300 bg-emerald-500/15 shadow-[0_0_24px_rgba(16,185,129,0.2)]',
  },
  amber: {
    border: 'border-amber-400/40',
    iconBg: 'bg-amber-500/20 border-amber-400/40',
    iconText: 'text-amber-300',
    activeRing: 'border-amber-300 bg-amber-500/15 shadow-[0_0_24px_rgba(245,158,11,0.2)]',
  },
};

export const ProjectsTab: React.FC<ProjectsTabProps> = ({
  setCurrentTab,
  history = [],
  onOpenScriptInTts,
  notify,
}) => {
  const [projects, setProjects] = useState<Project[]>(() =>
    loadFromStorage<Project[]>(STORAGE_KEYS.PROJECTS, INITIAL_PROJECTS)
  );
  const [folders, setFolders] = useState<ProjectFolder[]>(() =>
    loadFromStorage<ProjectFolder[]>(STORAGE_KEYS.PROJECT_FOLDERS, INITIAL_FOLDERS)
  );
  const [activeFolderId, setActiveFolderId] = useState<string>('all');

  // Project create / edit
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<Project['type']>('Podcast');
  const [newProjFolderId, setNewProjFolderId] = useState<string>('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingProj, setEditingProj] = useState<Project | null>(null);
  const [exportSource, setExportSource] = useState<ExportVideoSource | null>(null);

  // Folder create / rename
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<ProjectFolder['color']>('cyan');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState('');

  // Asset composers inside a folder
  const [showScriptComposer, setShowScriptComposer] = useState(false);
  const [scriptName, setScriptName] = useState('');
  const [scriptContent, setScriptContent] = useState('');
  const [editingAsset, setEditingAsset] = useState<{
    folderId: string;
    asset: ProjectFolderAsset;
  } | null>(null);
  const [showHistoryPicker, setShowHistoryPicker] = useState(false);

  // Drag & drop state
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  // Asset audio preview
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);
  const assetUploadInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.PROJECTS, projects);
  }, [projects]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.PROJECT_FOLDERS, folders);
  }, [folders]);

  useEffect(() => {
    return () => {
      stopDemoAudio();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
    };
  }, []);

  const activeFolder =
    activeFolderId !== 'all' && activeFolderId !== 'unfiled'
      ? folders.find((f) => f.id === activeFolderId) ?? null
      : null;

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const assignedFolder =
      newProjFolderId || (activeFolder ? activeFolder.id : undefined);
    const proj: Project = {
      id: 'proj-' + Date.now(),
      title: newTitle.trim(),
      type: newType,
      duration: '1:30',
      updatedAt: 'Just now',
      blocksCount: 4,
      status: 'Draft',
      description: 'Voice workspace project',
      folderId: assignedFolder,
    };
    setProjects((prev) => [proj, ...prev]);
    setNewTitle('');
    setNewProjFolderId('');
    setShowCreate(false);
    notify(`Created workspace project "${proj.title}".`, 'success');
  };

  const handleSaveEditProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProj || !editingProj.title.trim()) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === editingProj.id ? { ...editingProj, updatedAt: 'Just now' } : p))
    );
    notify(`Updated "${editingProj.title}".`, 'success');
    setEditingProj(null);
  };

  const handleDeleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProjects((prev) => prev.filter((p) => p.id !== id));
    notify('Project removed.', 'info');
  };

  const handleAssignProjectToFolder = (projectId: string, folderId: string | undefined) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId ? { ...p, folderId: folderId || undefined, updatedAt: 'Just now' } : p
      )
    );
    const targetName = folderId
      ? folders.find((f) => f.id === folderId)?.name || 'Folder'
      : 'Unfiled';
    notify(`Moved project to "${targetName}".`, 'info');
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const folder: ProjectFolder = {
      id: 'folder-' + Date.now(),
      name: newFolderName.trim(),
      description: newFolderDesc.trim() || undefined,
      color: newFolderColor,
      createdAt: 'Just now',
      assets: [],
    };
    setFolders((prev) => [folder, ...prev]);
    setActiveFolderId(folder.id);
    setNewFolderName('');
    setNewFolderDesc('');
    setShowNewFolderForm(false);
    notify(`Created folder "${folder.name}".`, 'success');
  };

  const handleRenameFolder = (folderId: string) => {
    const trimmed = renameFolderValue.trim();
    if (!trimmed) {
      setRenamingFolderId(null);
      return;
    }
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f))
    );
    setRenamingFolderId(null);
    notify(`Renamed folder to "${trimmed}".`, 'success');
  };

  const handleDeleteFolder = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = folders.find((f) => f.id === folderId);
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setProjects((prev) =>
      prev.map((p) => (p.folderId === folderId ? { ...p, folderId: undefined } : p))
    );
    if (activeFolderId === folderId) setActiveFolderId('all');
    notify(`Deleted folder "${target?.name || 'Folder'}" (projects kept as Unfiled).`, 'info');
  };

  const handleCreateScriptAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder || !scriptName.trim() || !scriptContent.trim()) return;
    const finalName = /\.(txt|md|srt)$/i.test(scriptName.trim())
      ? scriptName.trim()
      : `${scriptName.trim()}.txt`;
    const newAsset: ProjectFolderAsset = {
      id: 'asset-' + Date.now(),
      kind: 'script',
      name: finalName,
      content: scriptContent.trim(),
      createdAt: 'Just now',
    };
    setFolders((prev) =>
      prev.map((f) =>
        f.id === activeFolder.id ? { ...f, assets: [newAsset, ...f.assets] } : f
      )
    );
    setScriptName('');
    setScriptContent('');
    setShowScriptComposer(false);
    notify(`Added script "${finalName}" to "${activeFolder.name}".`, 'success');
  };

  const handleUploadFolderFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeFolder) return;
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const newAssets: ProjectFolderAsset[] = [];
    for (const file of files) {
      const isAudio =
        file.type.startsWith('audio/') || /\.(wav|mp3|aac|m4a|ogg|webm)$/i.test(file.name);
      if (isAudio) {
        const audioUrl = URL.createObjectURL(file);
        newAssets.push({
          id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'audio',
          name: file.name,
          audioUrl,
          createdAt: 'Just now',
        });
      } else {
        const content = await file.text();
        newAssets.push({
          id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'script',
          name: file.name,
          content,
          createdAt: 'Just now',
        });
      }
    }

    setFolders((prev) =>
      prev.map((f) =>
        f.id === activeFolder.id ? { ...f, assets: [...newAssets, ...f.assets] } : f
      )
    );
    notify(`Added ${newAssets.length} file(s) into "${activeFolder.name}".`, 'success');
    e.target.value = '';
  };

  const handleAttachHistoryItem = (item: GenerationHistoryItem) => {
    if (!activeFolder) return;
    const newAsset: ProjectFolderAsset = {
      id: `asset-hist-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'audio',
      name: item.title || `${item.voiceName} (${item.language})`,
      content: item.text,
      audioUrl: item.audioUrl,
      voiceName: item.voiceName,
      language: item.language,
      duration: item.duration,
      createdAt: item.createdAt,
    };
    setFolders((prev) =>
      prev.map((f) =>
        f.id === activeFolder.id ? { ...f, assets: [newAsset, ...f.assets] } : f
      )
    );
    setShowHistoryPicker(false);
    notify(`Grouped "${newAsset.name}" into "${activeFolder.name}".`, 'success');
  };

  const handleDeleteAsset = (folderId: string, assetId: string) => {
    setFolders((prev) =>
      prev.map((f) =>
        f.id === folderId ? { ...f, assets: f.assets.filter((a) => a.id !== assetId) } : f
      )
    );
    notify('Asset removed from folder.', 'info');
  };

  const handleMoveAssetToFolder = (
    fromFolderId: string,
    asset: ProjectFolderAsset,
    targetFolderId: string
  ) => {
    if (!targetFolderId || targetFolderId === fromFolderId) return;
    setFolders((prev) =>
      prev.map((f) => {
        if (f.id === fromFolderId) {
          return { ...f, assets: f.assets.filter((a) => a.id !== asset.id) };
        }
        if (f.id === targetFolderId) {
          return { ...f, assets: [asset, ...f.assets] };
        }
        return f;
      })
    );
    const dest = folders.find((f) => f.id === targetFolderId);
    notify(`Moved "${asset.name}" to "${dest?.name || 'Folder'}".`, 'info');
  };

  const handleTogglePlayAsset = (asset: ProjectFolderAsset) => {
    if (playingAssetId === asset.id) {
      stopDemoAudio();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      setPlayingAssetId(null);
      return;
    }

    stopDemoAudio();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setPlayingAssetId(asset.id);

    if (asset.audioUrl) {
      const el = new Audio(asset.audioUrl);
      audioElRef.current = el;
      el.onended = () => setPlayingAssetId(null);
      el.onerror = () => {
        playDemoSpeech({
          text: asset.content || asset.name,
          onEnded: () => setPlayingAssetId(null),
        });
      };
      el.play().catch(() => {
        setPlayingAssetId(null);
      });
      return;
    }

    playDemoSpeech({
      text: asset.content || asset.name,
      onEnded: () => setPlayingAssetId(null),
    });
  };

  const visibleProjects = projects.filter((p) => {
    if (activeFolderId === 'all') return true;
    if (activeFolderId === 'unfiled') return !p.folderId;
    return p.folderId === activeFolderId;
  });

  const unfiledCount = projects.filter((p) => !p.folderId).length;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Banner */}
      <div className="relative rounded-3xl studio-banner p-8 overflow-hidden flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2 max-w-xl">
          <div className="flex items-center space-x-2 text-xs font-bold text-cyan-200">
            <FolderKanban className="w-4 h-4 text-cyan-300" />
            <span>Voice Workspace &amp; Folder Organizer</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            Projects Manager
          </h2>
          <p className="text-blue-100/90 text-sm">
            Group AI voiceover assets, script files, and studio projects into custom-named folders.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const generateWaveformPngDataUrl = (title: string): string => {
                if (typeof document === 'undefined') return '';
                const canvas = document.createElement('canvas');
                canvas.width = 300;
                canvas.height = 100;
                const ctx = canvas.getContext('2d');
                if (!ctx) return '';
                ctx.fillStyle = '#071033';
                ctx.fillRect(0, 0, 300, 100);
                const grad = ctx.createLinearGradient(0, 0, 0, 100);
                grad.addColorStop(0, '#38bdf8');
                grad.addColorStop(1, '#9333ea');
                ctx.fillStyle = grad;
                const bars = 36;
                const barWidth = 5;
                const gap = 3;
                let seed = 123;
                for (let i = 0; i < bars; i++) {
                  seed = (seed * 9301 + 49297) % 233280;
                  const rnd = seed / 233280;
                  const h = Math.max(12, rnd * 70);
                  const x = 10 + i * (barWidth + gap);
                  const y = 50 - h / 2;
                  ctx.fillRect(x, y, barWidth, h);
                }
                ctx.fillStyle = '#93c5fd';
                ctx.font = '10px sans-serif';
                ctx.fillText(title.slice(0, 35), 10, 92);
                return canvas.toDataURL('image/png');
              };

              const enhancedHistory = history.map((item) => ({
                ...item,
                waveformPng: generateWaveformPngDataUrl(item.title || item.voiceName || 'Audio Track'),
              }));

              const exportData = {
                exportedAt: new Date().toISOString(),
                projectsCount: projects.length,
                foldersCount: folders.length,
                historyCount: history.length,
                projects,
                folders,
                history: enhancedHistory,
              };
              const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `voice-ai-projects-backup-${new Date().toISOString().slice(0, 10)}.json`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
              notify('Exported project backup JSON with embedded waveform PNG images!', 'success');
            }}
            className="px-4 py-3 rounded-2xl bg-gradient-to-r from-purple-600/30 to-blue-600/30 hover:from-purple-600/40 hover:to-blue-600/45 border border-purple-400/40 text-purple-200 font-semibold text-xs flex items-center space-x-2 transition-all whitespace-nowrap shrink-0"
            title="Export downloadable JSON summary with visual waveform PNGs"
          >
            <Download className="w-4 h-4 text-cyan-300" />
            <span>Export Project</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewFolderForm((v) => !v)}
            className="px-4 py-3 rounded-2xl studio-well hover:border-cyan-400/60 text-cyan-200 font-semibold text-xs flex items-center space-x-2 transition-all whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4" />
            <span>New Folder</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-5 py-3 rounded-2xl studio-cta text-white font-semibold text-xs flex items-center space-x-2 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Create Custom Folder Form */}
      {showNewFolderForm && (
        <form
          onSubmit={handleCreateFolder}
          className="studio-card p-6 rounded-3xl border border-cyan-400/40 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <FolderPlus className="w-4 h-4 text-cyan-300" />
              <span>Create Custom Folder</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowNewFolderForm(false)}
              className="text-blue-200/70 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              required
              placeholder="Custom folder name (e.g. YouTube Narration Series)..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              className="md:col-span-5 studio-well rounded-2xl px-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              placeholder="Optional description..."
              value={newFolderDesc}
              onChange={(e) => setNewFolderDesc(e.target.value)}
              className="md:col-span-4 studio-well rounded-2xl px-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-cyan-400"
            />
            <select
              value={newFolderColor}
              onChange={(e) => setNewFolderColor(e.target.value as ProjectFolder['color'])}
              className="md:col-span-2 studio-well rounded-2xl px-3 py-3 text-slate-100 text-xs font-semibold focus:outline-none"
            >
              <option value="cyan" className="bg-[#0a1642]">
                Cyan Theme
              </option>
              <option value="purple" className="bg-[#0a1642]">
                Purple Theme
              </option>
              <option value="emerald" className="bg-[#0a1642]">
                Emerald Theme
              </option>
              <option value="amber" className="bg-[#0a1642]">
                Amber Theme
              </option>
            </select>
            <button
              type="submit"
              className="md:col-span-1 px-4 py-3 rounded-2xl studio-cta text-white font-semibold text-xs transition-all"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Create New Workspace Project Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateProject}
          className="studio-card p-6 rounded-3xl flex flex-col sm:flex-row items-center gap-4"
        >
          <input
            type="text"
            required
            placeholder="Enter project title..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="flex-1 w-full studio-well rounded-2xl px-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-cyan-400"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as Project['type'])}
            className="studio-well rounded-2xl px-4 py-3 text-slate-100 text-xs font-semibold focus:outline-none"
          >
            <option value="Podcast" className="bg-[#0a1642]">
              Podcast
            </option>
            <option value="Commercial" className="bg-[#0a1642]">
              Commercial
            </option>
            <option value="Audiobook" className="bg-[#0a1642]">
              Audiobook
            </option>
            <option value="Video Dub" className="bg-[#0a1642]">
              Video Dub
            </option>
          </select>
          <select
            value={newProjFolderId || (activeFolder ? activeFolder.id : '')}
            onChange={(e) => setNewProjFolderId(e.target.value)}
            className="studio-well rounded-2xl px-4 py-3 text-slate-100 text-xs font-semibold focus:outline-none"
            aria-label="Assign to folder"
          >
            <option value="" className="bg-[#0a1642]">
              No Folder (Unfiled)
            </option>
            {folders.map((f) => (
              <option key={f.id} value={f.id} className="bg-[#0a1642]">
                Folder: {f.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-6 py-3 rounded-2xl studio-cta text-white font-semibold text-xs transition-all shrink-0"
          >
            Create
          </button>
        </form>
      )}

      {/* Custom Folders Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Folder className="w-4 h-4 text-cyan-300" />
            <h3 className="text-sm font-bold text-white">Project Folders</h3>
            <span className="text-xs text-blue-200/70">
              · Drag any project card onto a folder to group it
            </span>
          </div>

          <div className="flex items-center space-x-1.5 bg-[#071133] border border-blue-400/25 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveFolderId('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeFolderId === 'all'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow'
                  : 'text-blue-200/80 hover:text-white'
              }`}
            >
              All Projects ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFolderId('unfiled')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeFolderId === 'unfiled'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow'
                  : 'text-blue-200/80 hover:text-white'
              }`}
            >
              Unfiled ({unfiledCount})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {folders.map((folder) => {
            const cStyle = FOLDER_COLOR_STYLES[folder.color];
            const isSelected = activeFolderId === folder.id;
            const isDragTarget = dragOverFolderId === folder.id;
            const projCount = projects.filter((p) => p.folderId === folder.id).length;
            const scriptCount = folder.assets.filter((a) => a.kind === 'script').length;
            const audioCount = folder.assets.filter((a) => a.kind === 'audio').length;

            return (
              <div
                key={folder.id}
                onClick={() => setActiveFolderId(folder.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
                }}
                onDragLeave={() => {
                  if (dragOverFolderId === folder.id) setDragOverFolderId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverFolderId(null);
                  if (draggedProjectId) {
                    handleAssignProjectToFolder(draggedProjectId, folder.id);
                    setDraggedProjectId(null);
                  }
                }}
                className={`studio-card rounded-2xl p-4 cursor-pointer transition-all space-y-3 border ${
                  isDragTarget
                    ? 'border-emerald-400 bg-emerald-500/15 scale-[1.01]'
                    : isSelected
                    ? cStyle.activeRing
                    : `${cStyle.border} hover:border-cyan-400/60`
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cStyle.iconBg}`}
                  >
                    {isSelected ? (
                      <FolderOpen className={`w-5 h-5 ${cStyle.iconText}`} />
                    ) : (
                      <Folder className={`w-5 h-5 ${cStyle.iconText}`} />
                    )}
                  </div>

                  <div
                    className="flex items-center space-x-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingFolderId(folder.id);
                        setRenameFolderValue(folder.name);
                      }}
                      className="p-1.5 rounded-lg studio-well text-cyan-300 hover:text-white"
                      title="Rename folder"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteFolder(folder.id, e)}
                      className="p-1.5 rounded-lg studio-well text-rose-300 hover:text-white"
                      title="Delete folder"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {renamingFolderId === folder.id ? (
                  <div
                    className="flex items-center space-x-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={renameFolderValue}
                      onChange={(e) => setRenameFolderValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameFolder(folder.id);
                        if (e.key === 'Escape') setRenamingFolderId(null);
                      }}
                      className="w-full studio-well rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameFolder(folder.id)}
                      className="p-1.5 rounded-lg bg-cyan-500 text-white"
                      aria-label="Confirm rename"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <h4 className="text-sm font-bold text-white truncate">{folder.name}</h4>
                    {folder.description && (
                      <p className="text-[11px] text-blue-200/70 line-clamp-1 mt-0.5">
                        {folder.description}
                      </p>
                    )}
                  </div>
                )}

                <div className="text-[11px] text-blue-200/80 tabular-nums flex items-center gap-1.5 flex-wrap">
                  <span>{scriptCount} scripts</span>
                  <span aria-hidden="true">·</span>
                  <span>{audioCount} audio</span>
                  <span aria-hidden="true">·</span>
                  <span>{projCount} projects</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Folder Assets Workspace */}
      {activeFolder && (
        <div className="studio-card rounded-3xl p-6 border border-cyan-400/40 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-blue-400/20">
            <div>
              <div className="flex items-center space-x-2">
                <FolderOpen className="w-5 h-5 text-cyan-300" />
                <h3 className="text-lg font-extrabold text-white">{activeFolder.name}</h3>
              </div>
              <p className="text-xs text-blue-200/75 mt-0.5">
                {activeFolder.description ||
                  'Group script files, voiceover recordings, and AI audio assets inside this folder.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowScriptComposer((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center space-x-1.5 transition-all"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>New Script File</span>
              </button>

              <input
                ref={assetUploadInputRef}
                type="file"
                multiple
                accept=".txt,.md,.srt,audio/*"
                onChange={(e) => void handleUploadFolderFiles(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => assetUploadInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-blue-100 text-xs font-semibold flex items-center space-x-1.5 transition-all"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-300" />
                <span>Upload Script / Audio</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryPicker((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-purple-200 text-xs font-bold flex items-center space-x-1.5 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Link History Audio</span>
              </button>
            </div>
          </div>

          {/* Inline Script Composer */}
          {showScriptComposer && (
            <form
              onSubmit={handleCreateScriptAsset}
              className="studio-well rounded-2xl p-4 space-y-3 border border-cyan-400/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">New Script File</span>
                <button
                  type="button"
                  onClick={() => setShowScriptComposer(false)}
                  className="text-blue-200/70 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Script filename (e.g. episode-02-narration.txt)..."
                value={scriptName}
                onChange={(e) => setScriptName(e.target.value)}
                className="w-full bg-[#071133] border border-blue-400/25 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <textarea
                rows={4}
                required
                placeholder="Write or paste voiceover script text..."
                value={scriptContent}
                onChange={(e) => setScriptContent(e.target.value)}
                className="w-full bg-[#071133] border border-blue-400/25 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-bold"
                >
                  Save Script to Folder
                </button>
              </div>
            </form>
          )}

          {/* Attach History Audio Picker */}
          {showHistoryPicker && (
            <div className="studio-well rounded-2xl p-4 space-y-3 border border-purple-400/35">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Group Generated Voiceover Clips into &ldquo;{activeFolder.name}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={() => setShowHistoryPicker(false)}
                  className="text-blue-200/70 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-blue-200/70">
                  No generated audio clips in History yet. Generate speech first to group clips here.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {history.slice(0, 12).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAttachHistoryItem(item)}
                      className="text-left p-2.5 rounded-xl bg-[#071133] hover:bg-[#0d1d54] border border-blue-400/25 hover:border-purple-400/50 transition-all flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {item.title || `${item.voiceName} (${item.language})`}
                        </p>
                        <p className="text-[10px] text-blue-200/70 truncate">
                          {item.voiceName} · {item.duration} · {item.language}
                        </p>
                      </div>
                      <Plus className="w-4 h-4 text-purple-300 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Folder Assets List */}
          {activeFolder.assets.length === 0 ? (
            <div className="studio-well rounded-2xl p-8 text-center space-y-2">
              <p className="text-xs font-bold text-white">This folder has no scripts or audio assets yet</p>
              <p className="text-[11px] text-blue-200/70">
                Add a new script file, upload local audio/scripts, or link generated clips from History.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeFolder.assets.map((asset) => {
                const isScript = asset.kind === 'script';
                const isPlaying = playingAssetId === asset.id;
                return (
                  <div
                    key={asset.id}
                    className="studio-well rounded-2xl p-4 space-y-3 border border-blue-400/25"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            isScript
                              ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                              : 'bg-purple-500/15 border-purple-400/40 text-purple-300'
                          }`}
                        >
                          {isScript ? (
                            <FileText className="w-4 h-4" />
                          ) : (
                            <FileAudio className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-white truncate">{asset.name}</h4>
                          <p className="text-[10px] text-blue-200/70">
                            {isScript ? 'Script File' : 'Voiceover Asset'}
                            {asset.voiceName ? ` · ${asset.voiceName}` : ''}
                            {asset.duration ? ` · ${asset.duration}` : ''}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteAsset(activeFolder.id, asset.id)}
                        className="p-1.5 rounded-lg bg-[#071133] hover:bg-rose-500/30 text-blue-200/70 hover:text-rose-200 border border-blue-400/20"
                        title="Remove asset"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {asset.content && (
                      <p className="text-xs text-blue-100/85 bg-[#071133] rounded-xl p-2.5 line-clamp-2 border border-blue-400/15">
                        {asset.content}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center space-x-1.5">
                        {!isScript && (
                          <button
                            type="button"
                            onClick={() => handleTogglePlayAsset(asset)}
                            className="px-2.5 py-1.5 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/40 text-purple-100 text-[11px] font-semibold flex items-center space-x-1"
                          >
                            {isPlaying ? (
                              <Pause className="w-3 h-3 fill-current" />
                            ) : (
                              <Play className="w-3 h-3 fill-current" />
                            )}
                            <span>{isPlaying ? 'Stop' : 'Preview'}</span>
                          </button>
                        )}

                        {isScript && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingAsset({ folderId: activeFolder.id, asset })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#071133] hover:bg-[#0d1e57] border border-blue-400/30 text-blue-100 text-[11px] font-semibold"
                            >
                              Edit Script
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                downloadTextFile(asset.name, asset.content || '');
                                notify(`Downloaded "${asset.name}".`, 'info');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#071133] hover:bg-[#0d1e57] border border-blue-400/30 text-cyan-200 text-[11px] font-semibold flex items-center space-x-1"
                            >
                              <Download className="w-3 h-3" />
                              <span>.txt</span>
                            </button>
                          </>
                        )}

                        {asset.content && onOpenScriptInTts && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenScriptInTts(asset.content || '', asset.voiceName, asset.language)
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-[11px] font-semibold"
                          >
                            Open in TTS
                          </button>
                        )}
                      </div>

                      {folders.length > 1 && (
                        <select
                          value=""
                          onChange={(e) =>
                            handleMoveAssetToFolder(activeFolder.id, asset, e.target.value)
                          }
                          className="bg-[#071133] border border-blue-400/25 rounded-lg px-2 py-1 text-[10px] text-blue-200 focus:outline-none"
                          aria-label="Move asset to another folder"
                        >
                          <option value="" disabled>
                            Move to...
                          </option>
                          {folders
                            .filter((f) => f.id !== activeFolder.id)
                            .map((f) => (
                              <option key={f.id} value={f.id} className="bg-[#0a1642]">
                                {f.name}
                              </option>
                            ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Workspace Projects Section Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">
          {activeFolder
            ? `Projects in "${activeFolder.name}" (${visibleProjects.length})`
            : activeFolderId === 'unfiled'
            ? `Unfiled Projects (${visibleProjects.length})`
            : `All Workspace Projects (${visibleProjects.length})`}
        </h3>
        {activeFolder && (
          <button
            type="button"
            onClick={() => setActiveFolderId('all')}
            className="text-xs text-cyan-300 hover:text-cyan-200 font-semibold"
          >
            View All Projects
          </button>
        )}
      </div>

      {/* Projects Grid */}
      {visibleProjects.length === 0 ? (
        <div className="studio-card rounded-3xl p-12 text-center space-y-3">
          <p className="text-sm font-bold text-white">
            {activeFolder
              ? `No studio projects assigned to "${activeFolder.name}" yet`
              : 'No workspace projects in this view'}
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 rounded-xl studio-cta text-white text-xs font-bold"
          >
            {activeFolder ? `Create Project in ${activeFolder.name}` : 'Create First Project'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleProjects.map((proj) => {
            const targetStudioTab: TabType =
              proj.type === 'Video Dub'
                ? 'translation'
                : proj.type === 'Podcast'
                ? 'voiceover'
                : 'tts';
            const assignedFolder = proj.folderId
              ? folders.find((f) => f.id === proj.folderId)
              : undefined;
            return (
              <div
                key={proj.id}
                draggable
                onDragStart={() => setDraggedProjectId(proj.id)}
                onDragEnd={() => {
                  setDraggedProjectId(null);
                  setDragOverFolderId(null);
                }}
                onClick={() => setCurrentTab(targetStudioTab)}
                className="studio-card hover:border-cyan-400/55 rounded-3xl p-6 flex flex-col justify-between transition-all group cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-cyan-300">{proj.type}</span>
                    <div className="flex items-center space-x-1.5">
                      <span
                        className={`text-[11px] font-semibold ${
                          proj.status === 'Completed' ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {proj.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingProj(proj);
                        }}
                        className="p-1.5 rounded-lg studio-well text-cyan-300 hover:text-white"
                        title="Edit project"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteProject(proj.id, e)}
                        className="p-1.5 rounded-lg studio-well text-rose-300 hover:text-white"
                        title="Delete project"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-white font-bold text-base mb-1.5 group-hover:text-cyan-300 transition-colors">
                    {proj.title}
                  </h4>
                  <p className="text-xs text-blue-200/75 tabular-nums">
                    {proj.blocksCount} speaker blocks · {proj.duration}
                    {assignedFolder ? ` · ${assignedFolder.name}` : ''}
                  </p>
                </div>

                <div
                  className="mt-5 pt-4 border-t border-blue-400/20 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-200/75"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center space-x-2">
                    <select
                      value={proj.folderId || ''}
                      onChange={(e) => handleAssignProjectToFolder(proj.id, e.target.value)}
                      className="studio-well rounded-xl px-2.5 py-1.5 text-[11px] text-blue-100 focus:outline-none focus:border-cyan-400"
                      aria-label="Assign project to folder"
                    >
                      <option value="" className="bg-[#0a1642]">
                        Unfiled
                      </option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id} className="bg-[#0a1642]">
                          {f.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        setExportSource({
                          title: proj.title,
                          subtitle: `${proj.type} Project · ${proj.blocksCount} blocks`,
                          text:
                            proj.description || `${proj.title} — ${proj.type} voice production.`,
                          language: 'Multilingual',
                          durationSec: 6,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/45 border border-purple-400/40 text-purple-200 text-[11px] font-semibold flex items-center space-x-1 transition-all"
                      title="Export to Video"
                    >
                      <Video className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Video</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCurrentTab(targetStudioTab)}
                    className="text-cyan-300 font-semibold flex items-center space-x-1"
                  >
                    <span>Open Studio</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Script Asset Modal */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setEditingAsset(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-extrabold text-white">Edit Script File</h3>
            <input
              type="text"
              value={editingAsset.asset.name}
              onChange={(e) =>
                setEditingAsset({
                  ...editingAsset,
                  asset: { ...editingAsset.asset, name: e.target.value },
                })
              }
              className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <textarea
              rows={6}
              value={editingAsset.asset.content || ''}
              onChange={(e) =>
                setEditingAsset({
                  ...editingAsset,
                  asset: { ...editingAsset.asset, content: e.target.value },
                })
              }
              className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => {
                setFolders((prev) =>
                  prev.map((f) =>
                    f.id === editingAsset.folderId
                      ? {
                          ...f,
                          assets: f.assets.map((a) =>
                            a.id === editingAsset.asset.id ? editingAsset.asset : a
                          ),
                        }
                      : f
                  )
                );
                notify(`Updated "${editingAsset.asset.name}".`, 'success');
                setEditingAsset(null);
              }}
              className="w-full py-3 rounded-xl studio-cta text-white text-xs font-bold"
            >
              Save Script Changes
            </button>
          </div>
        </div>
      )}

      {/* Edit Project Modal */}
      {editingProj && (
        <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-cyan-400/45 rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setEditingProj(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <form onSubmit={handleSaveEditProject} className="space-y-4">
              <h3 className="text-lg font-extrabold text-white">Edit Project</h3>
              <div>
                <label className="block text-xs font-semibold text-blue-100 mb-1.5">Title</label>
                <input
                  type="text"
                  required
                  value={editingProj.title}
                  onChange={(e) => setEditingProj({ ...editingProj, title: e.target.value })}
                  className="w-full studio-well rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Type</label>
                  <select
                    value={editingProj.type}
                    onChange={(e) =>
                      setEditingProj({ ...editingProj, type: e.target.value as Project['type'] })
                    }
                    className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="Podcast" className="bg-[#0a1642]">
                      Podcast
                    </option>
                    <option value="Commercial" className="bg-[#0a1642]">
                      Commercial
                    </option>
                    <option value="Audiobook" className="bg-[#0a1642]">
                      Audiobook
                    </option>
                    <option value="Video Dub" className="bg-[#0a1642]">
                      Video Dub
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-blue-100 mb-1.5">Status</label>
                  <select
                    value={editingProj.status}
                    onChange={(e) =>
                      setEditingProj({
                        ...editingProj,
                        status: e.target.value as Project['status'],
                      })
                    }
                    className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="Draft" className="bg-[#0a1642]">
                      Draft
                    </option>
                    <option value="Processing" className="bg-[#0a1642]">
                      Processing
                    </option>
                    <option value="Completed" className="bg-[#0a1642]">
                      Completed
                    </option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-blue-100 mb-1.5">Folder</label>
                <select
                  value={editingProj.folderId || ''}
                  onChange={(e) =>
                    setEditingProj({
                      ...editingProj,
                      folderId: e.target.value || undefined,
                    })
                  }
                  className="w-full studio-well rounded-xl px-3 py-2.5 text-xs text-white"
                >
                  <option value="" className="bg-[#0a1642]">
                    Unfiled
                  </option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id} className="bg-[#0a1642]">
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl studio-cta text-white text-xs font-bold"
              >
                Save Changes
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
    </div>
  );
};
