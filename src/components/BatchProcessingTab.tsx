/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Layers,
  Upload,
  FileText,
  Play,
  Square,
  Download,
  Trash2,
  Plus,
  Sparkles,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Languages,
  AudioWaveform,
  FileCode2,
  PackageCheck,
} from 'lucide-react';
import { LANGUAGES } from '../data/mockData';
import { Language, GenerationHistoryItem, DemoToast } from '../types';
import { SearchableLanguageSelect } from './SearchableLanguageSelect';
import {
  createSynthesizedWavBlob,
  demoTranslateText,
  downloadJsonFile,
  downloadTextFile,
  playDemoSpeech,
  stopDemoAudio,
} from '../utils/audioDemo';

interface BatchProcessingTabProps {
  onAddHistory: (item: GenerationHistoryItem) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

type BatchOperation = 'tts' | 'translate' | 'convert';
type TargetFormat = 'txt' | 'srt' | 'vtt' | 'json' | 'csv' | 'wav';

interface BatchItem {
  id: string;
  filename: string;
  sourceExt: string;
  text: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  translatedText?: string;
  convertedContent?: string;
  convertedFilename?: string;
  audioDataUrl?: string;
  errorMsg?: string;
  durationSec?: number;
}

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore (Clear)' },
  { id: 'Puck', label: 'Puck (Bright)' },
  { id: 'Charon', label: 'Charon (Deep)' },
  { id: 'Fenrir', label: 'Fenrir (Bold)' },
  { id: 'Zephyr', label: 'Zephyr (Warm)' },
] as const;

const AUTO_LANG: Language = { code: 'auto', name: 'Auto-Detect', flag: '🌐' };
const SOURCE_LANGUAGES = [AUTO_LANG, ...LANGUAGES];

function stripExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

function getExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : 'txt';
}

function parseUploadedText(raw: string, ext: string): string {
  if (ext === 'srt' || ext === 'vtt') {
    return raw
      .replace(/^WEBVTT.*$/gm, '')
      .replace(/^\d+\s*$/gm, '')
      .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}.*$/gm, '')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }
  if (ext === 'json') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed === 'string') return parsed;
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
          .join('\n');
      }
      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (typeof obj.text === 'string') return obj.text;
        if (typeof obj.content === 'string') return obj.content;
      }
    } catch {
      // fall through
    }
  }
  return raw.trim();
}

function formatSubtitleTimestamp(totalSeconds: number, separator: ',' | '.'): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const ms = Math.floor((totalSeconds % 1) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}${separator}${String(ms).padStart(3, '0')}`;
}

function convertTextToFormat(
  item: BatchItem,
  textToConvert: string,
  format: TargetFormat,
  langName: string
): { content: string; ext: string } {
  const lines = textToConvert
    .split(/\r?\n|(?<=[.!?።])\s+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const effectiveLines = lines.length > 0 ? lines : [textToConvert];

  if (format === 'txt') {
    return { content: textToConvert, ext: 'txt' };
  }

  if (format === 'srt') {
    let cursor = 0;
    const blocks = effectiveLines.map((line, i) => {
      const dur = Math.max(2, Math.min(8, Math.ceil(line.length / 15)));
      const start = formatSubtitleTimestamp(cursor, ',');
      const end = formatSubtitleTimestamp(cursor + dur, ',');
      cursor += dur + 0.3;
      return `${i + 1}\n${start} --> ${end}\n${line}`;
    });
    return { content: blocks.join('\n\n'), ext: 'srt' };
  }

  if (format === 'vtt') {
    let cursor = 0;
    const blocks = effectiveLines.map((line) => {
      const dur = Math.max(2, Math.min(8, Math.ceil(line.length / 15)));
      const start = formatSubtitleTimestamp(cursor, '.');
      const end = formatSubtitleTimestamp(cursor + dur, '.');
      cursor += dur + 0.3;
      return `${start} --> ${end}\n${line}`;
    });
    return { content: `WEBVTT\n\n${blocks.join('\n\n')}`, ext: 'vtt' };
  }

  if (format === 'json') {
    return {
      content: JSON.stringify(
        {
          filename: item.filename,
          language: langName,
          originalText: item.text,
          convertedText: textToConvert,
          segments: effectiveLines,
          characterCount: textToConvert.length,
        },
        null,
        2
      ),
      ext: 'json',
    };
  }

  if (format === 'csv') {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [
      'filename,language,original_text,converted_text,characters',
      `${esc(item.filename)},${esc(langName)},${esc(item.text)},${esc(textToConvert)},${textToConvert.length}`,
    ];
    return { content: rows.join('\n'), ext: 'csv' };
  }

  return { content: textToConvert, ext: format };
}

export const BatchProcessingTab: React.FC<BatchProcessingTabProps> = ({
  onAddHistory,
  notify,
}) => {
  const [items, setItems] = useState<BatchItem[]>([
    {
      id: 'batch-sample-1',
      filename: 'welcome-intro.txt',
      sourceExt: 'txt',
      text: 'Welcome to Voice AI Studio. Batch processing helps you generate voices and translate scripts in one pass.',
      status: 'pending',
    },
    {
      id: 'batch-sample-2',
      filename: 'amharic-greeting.txt',
      sourceExt: 'txt',
      text: 'ሰላም እንዴት ነህ? ዛሬ አዲስ የድምጽ ፕሮጀክት እንጀምር።',
      status: 'pending',
    },
  ]);

  const [pasteText, setPasteText] = useState('');
  const [splitMode, setSplitMode] = useState<'lines' | 'blocks'>('lines');
  const [operation, setOperation] = useState<BatchOperation>('tts');

  const [sourceLang, setSourceLang] = useState<Language>(AUTO_LANG);
  const [targetLang, setTargetLang] = useState<Language>(
    () => LANGUAGES.find((l) => l.code === 'en') ?? LANGUAGES[0]
  );
  const [voiceName, setVoiceName] = useState<string>('Kore');
  const [speed, setSpeed] = useState<number>(1.0);
  const [alsoGenerateAudioOnTranslate, setAlsoGenerateAudioOnTranslate] = useState(true);
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('srt');
  const [saveToHistory, setSaveToHistory] = useState(true);

  const [isRunning, setIsRunning] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cancelRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPlayback = () => {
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
    setPlayingItemId(null);
  };

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      stopPlayback();
    };
  }, []);

  const addUploadedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const newItems: BatchItem[] = [];
    for (const file of files) {
      try {
        const raw = await file.text();
        const ext = getExt(file.name);
        const cleaned = parseUploadedText(raw, ext);
        if (!cleaned) continue;
        newItems.push({
          id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          filename: file.name,
          sourceExt: ext,
          text: cleaned.slice(0, 2000),
          status: 'pending',
        });
      } catch {
        // skip unreadable file
      }
    }

    if (newItems.length === 0) {
      notify('No readable text content found in the selected files.', 'error');
      return;
    }

    setItems((prev) => [...prev, ...newItems]);
    notify(`Added ${newItems.length} file${newItems.length === 1 ? '' : 's'} to batch queue.`, 'success');
  };

  const handleAddPastedList = () => {
    const raw = pasteText.trim();
    if (!raw) {
      notify('Paste some lines or text blocks first.', 'error');
      return;
    }

    const chunks =
      splitMode === 'blocks'
        ? raw.split(/\n\s*---\s*\n|\n{2,}/).map((c) => c.trim()).filter(Boolean)
        : raw.split(/\r?\n/).map((c) => c.trim()).filter(Boolean);

    if (chunks.length === 0) return;

    const baseIdx = items.length + 1;
    const newItems: BatchItem[] = chunks.map((chunk, i) => ({
      id: `paste-${Date.now()}-${i}`,
      filename: `pasted-item-${baseIdx + i}.txt`,
      sourceExt: 'txt',
      text: chunk.slice(0, 2000),
      status: 'pending',
    }));

    setItems((prev) => [...prev, ...newItems]);
    setPasteText('');
    notify(`Added ${newItems.length} items to the batch queue.`, 'success');
  };

  const synthesizeAudioForItem = async (
    text: string,
    languageName: string
  ): Promise<{ dataUrl: string; durationSec: number }> => {
    const estDur = Math.max(2, Math.min(14, Math.ceil(text.length / 15)));
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          language: languageName,
          voiceName,
          style: `Clear natural voice in ${languageName}`,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          return {
            dataUrl: `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`,
            durationSec: estDur,
          };
        }
      }
    } catch {
      // fall back to local WAV synthesis
    }

    const blob = createSynthesizedWavBlob({
      durationSec: estDur,
      speed,
      seedText: text,
    });
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(blob);
    });
    return { dataUrl, durationSec: estDur };
  };

  const handleRunBatch = async () => {
    if (items.length === 0) {
      notify('Add at least one file or pasted text item first.', 'error');
      return;
    }

    stopPlayback();
    cancelRef.current = false;
    setIsRunning(true);
    setProcessedCount(0);

    setItems((prev) =>
      prev.map((item) => ({ ...item, status: 'pending', errorMsg: undefined }))
    );

    // Pre-translate via batch endpoint if translation is requested
    const translationMap = new Map<string, string>();
    if (operation === 'translate') {
      try {
        const res = await fetch('/api/batch-translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: items.map((it) => ({ id: it.id, text: it.text })),
            sourceLanguage: sourceLang.name,
            targetLanguage: targetLang.name,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            translations?: Array<{ id: string; translatedText: string }>;
          };
          for (const t of data.translations ?? []) {
            if (t.id && t.translatedText) {
              translationMap.set(t.id, t.translatedText);
            }
          }
        }
      } catch {
        // will fallback item-by-item below
      }
    }

    let completed = 0;
    for (const currentItem of items) {
      if (cancelRef.current) break;

      setItems((prev) =>
        prev.map((it) => (it.id === currentItem.id ? { ...it, status: 'processing' } : it))
      );

      try {
        if (operation === 'tts') {
          const audio = await synthesizeAudioForItem(currentItem.text, targetLang.name);
          const outName = `${stripExt(currentItem.filename)}.wav`;
          setItems((prev) =>
            prev.map((it) =>
              it.id === currentItem.id
                ? {
                    ...it,
                    status: 'done',
                    audioDataUrl: audio.dataUrl,
                    durationSec: audio.durationSec,
                    convertedFilename: outName,
                  }
                : it
            )
          );
          if (saveToHistory) {
            onAddHistory({
              id: `batch-tts-${Date.now()}-${completed}`,
              title: `Batch TTS: ${currentItem.filename}`,
              category: 'TTS',
              text: currentItem.text.slice(0, 140),
              voiceName,
              voiceAvatar:
                'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
              language: targetLang.name,
              emotion: 'Clear',
              badge: `Batch • ${voiceName}`,
              speed,
              pitch: 0,
              duration: `0:${audio.durationSec.toString().padStart(2, '0')}`,
              durationSec: audio.durationSec,
              createdAt: 'Just now',
              favorite: false,
            });
          }
        } else if (operation === 'translate') {
          const translated =
            translationMap.get(currentItem.id) ||
            demoTranslateText(
              currentItem.text,
              sourceLang.code === 'auto' ? 'en' : sourceLang.code,
              targetLang.code,
              targetLang.name.split(' ')[0]
            );

          let audioDataUrl: string | undefined;
          let durationSec: number | undefined;
          if (alsoGenerateAudioOnTranslate) {
            const audio = await synthesizeAudioForItem(translated, targetLang.name);
            audioDataUrl = audio.dataUrl;
            durationSec = audio.durationSec;
          }

          setItems((prev) =>
            prev.map((it) =>
              it.id === currentItem.id
                ? {
                    ...it,
                    status: 'done',
                    translatedText: translated,
                    audioDataUrl,
                    durationSec,
                    convertedContent: translated,
                    convertedFilename: `${stripExt(currentItem.filename)}-${targetLang.code}.txt`,
                  }
                : it
            )
          );

          if (saveToHistory) {
            onAddHistory({
              id: `batch-tr-${Date.now()}-${completed}`,
              title: `Batch Translate: ${currentItem.filename}`,
              category: 'Translation',
              text: translated.slice(0, 140),
              voiceName,
              voiceAvatar:
                'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
              language: `${sourceLang.name.split(' ')[0]} → ${targetLang.name.split(' ')[0]}`,
              emotion: 'Translated',
              badge: `Batch → ${targetLang.name.split(' ')[0]}`,
              speed,
              pitch: 0,
              duration: `0:${(durationSec ?? 4).toString().padStart(2, '0')}`,
              durationSec: durationSec ?? 4,
              createdAt: 'Just now',
              favorite: false,
            });
          }
        } else {
          // File format conversion
          if (targetFormat === 'wav') {
            const audio = await synthesizeAudioForItem(currentItem.text, targetLang.name);
            setItems((prev) =>
              prev.map((it) =>
                it.id === currentItem.id
                  ? {
                      ...it,
                      status: 'done',
                      audioDataUrl: audio.dataUrl,
                      durationSec: audio.durationSec,
                      convertedFilename: `${stripExt(currentItem.filename)}.wav`,
                    }
                  : it
              )
            );
          } else {
            const converted = convertTextToFormat(
              currentItem,
              currentItem.translatedText || currentItem.text,
              targetFormat,
              targetLang.name
            );
            setItems((prev) =>
              prev.map((it) =>
                it.id === currentItem.id
                  ? {
                      ...it,
                      status: 'done',
                      convertedContent: converted.content,
                      convertedFilename: `${stripExt(currentItem.filename)}.${converted.ext}`,
                    }
                  : it
              )
            );
          }
        }
      } catch (err) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === currentItem.id
              ? {
                  ...it,
                  status: 'error',
                  errorMsg: err instanceof Error ? err.message : 'Failed to process item',
                }
              : it
          )
        );
      }

      completed += 1;
      setProcessedCount(completed);
    }

    setIsRunning(false);
    if (!cancelRef.current) {
      notify(`Batch complete! Processed ${completed} item${completed === 1 ? '' : 's'}.`, 'success');
    }
  };

  const handlePlayItem = (item: BatchItem) => {
    if (playingItemId === item.id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingItemId(item.id);

    if (item.audioDataUrl) {
      const audio = new Audio(item.audioDataUrl);
      audio.playbackRate = speed;
      audioRef.current = audio;
      audio.onended = () => setPlayingItemId(null);
      audio.onerror = () => setPlayingItemId(null);
      audio.play().catch(() => setPlayingItemId(null));
      return;
    }

    playDemoSpeech({
      text: item.translatedText || item.text,
      langCode: targetLang.code,
      speed,
      durationSec: item.durationSec || 4,
      onEnded: () => setPlayingItemId(null),
    });
  };

  const handleDownloadItem = (item: BatchItem) => {
    if (item.audioDataUrl && (operation === 'tts' || targetFormat === 'wav' || (operation === 'translate' && !item.convertedContent))) {
      const a = document.createElement('a');
      a.href = item.audioDataUrl;
      a.download = item.convertedFilename || `${stripExt(item.filename)}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notify(`Downloaded "${a.download}"!`, 'success');
      return;
    }

    if (item.audioDataUrl && operation === 'translate' && alsoGenerateAudioOnTranslate) {
      const a = document.createElement('a');
      a.href = item.audioDataUrl;
      a.download = `${stripExt(item.filename)}-${targetLang.code}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    const content = item.convertedContent || item.translatedText || item.text;
    const filename = item.convertedFilename || `${stripExt(item.filename)}-output.txt`;
    downloadTextFile(filename, content);
    notify(`Downloaded "${filename}"!`, 'success');
  };

  const handleDownloadBundle = () => {
    const doneItems = items.filter((i) => i.status === 'done');
    if (doneItems.length === 0) {
      notify('Run the batch operation first before exporting.', 'error');
      return;
    }

    if (operation === 'convert' && targetFormat === 'csv') {
      const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
      const rows = [
        'filename,original_text,converted_text',
        ...doneItems.map(
          (it) => `${esc(it.filename)},${esc(it.text)},${esc(it.translatedText || it.convertedContent || it.text)}`
        ),
      ];
      downloadTextFile('batch-export.csv', rows.join('\n'));
      notify('Downloaded combined batch-export.csv!', 'success');
      return;
    }

    if (operation === 'convert' && (targetFormat === 'srt' || targetFormat === 'vtt')) {
      const combined = doneItems.map((it) => it.convertedContent || it.text).join('\n\n');
      downloadTextFile(`batch-export.${targetFormat}`, combined);
      notify(`Downloaded combined batch-export.${targetFormat}!`, 'success');
      return;
    }

    downloadJsonFile('batch-processing-results.json', {
      exportedAt: new Date().toISOString(),
      operation,
      targetLanguage: targetLang.name,
      items: doneItems.map((it) => ({
        filename: it.filename,
        originalText: it.text,
        translatedText: it.translatedText,
        convertedFilename: it.convertedFilename,
        convertedContent: it.convertedContent,
      })),
    });
    notify('Exported combined batch-processing-results.json!', 'success');
  };

  const doneCount = items.filter((i) => i.status === 'done').length;

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 pb-24">
      {/* Banner */}
      <div className="relative rounded-3xl studio-banner p-6 md:p-8 overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="absolute right-0 top-0 w-80 h-80 bg-indigo-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center space-x-3">
              <Layers className="w-8 h-8 text-cyan-300" />
              <span>Batch Processing</span>
            </h2>
            <span className="text-[11px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 px-2.5 py-0.5 rounded-full">
              Bulk Studio Engine
            </span>
          </div>
          <p className="text-blue-100/90 text-sm max-w-2xl">
            Upload multiple text files or paste a list of scripts and run bulk voice generation, language translation, or file format conversion in one operation.
          </p>
        </div>

        <div className="relative z-10 flex items-center space-x-3 bg-[#0a184b]/90 border border-cyan-400/40 px-4 py-2.5 rounded-2xl shadow-xl shrink-0">
          <PackageCheck className="w-4 h-4 text-emerald-300" />
          <span className="text-xs font-bold text-white tabular-nums">
            {items.length} Queued • {doneCount} Done
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Input Upload / Paste & Queue */}
        <div className="lg:col-span-7 space-y-6">
          {/* Upload & Paste Panel */}
          <div className="studio-card rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  1
                </span>
                <span>Add Multiple Text Files or Paste List</span>
              </h3>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stopPlayback();
                    setItems([]);
                    setProcessedCount(0);
                  }}
                  className="text-xs text-rose-300 hover:text-rose-200 font-semibold"
                >
                  Clear Queue
                </button>
              )}
            </div>

            {/* Multi-file Drop Zone */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.md,.srt,.vtt,.csv,.json"
              onChange={(e) => {
                if (e.target.files) void addUploadedFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) void addUploadedFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all studio-well space-y-2 ${
                isDragging ? 'border-cyan-300 bg-cyan-500/15' : 'border-cyan-400/40 hover:border-cyan-300'
              }`}
            >
              <Upload className="w-7 h-7 text-cyan-300 mx-auto" />
              <p className="text-xs font-bold text-white">
                Click or Drop Multiple Files Here
              </p>
              <p className="text-[11px] text-blue-200/70">
                Supports .TXT, .MD, .SRT, .VTT, .CSV, .JSON
              </p>
            </div>

            {/* Paste Multi-Item Textarea */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-semibold text-blue-200/80">
                  Or Paste Multiple Lines / Scripts
                </label>
                <div className="flex items-center space-x-1.5 studio-well p-1 rounded-xl text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSplitMode('lines')}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      splitMode === 'lines' ? 'bg-blue-600 text-white' : 'text-blue-200/75'
                    }`}
                  >
                    1 Line = 1 Item
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitMode('blocks')}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      splitMode === 'blocks' ? 'bg-blue-600 text-white' : 'text-blue-200/75'
                    }`}
                  >
                    Split by --- / Blank Line
                  </button>
                </div>
              </div>

              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={3}
                placeholder={
                  splitMode === 'lines'
                    ? 'Line 1: Welcome to our channel!\nLine 2: Subscribe for weekly updates.'
                    : 'Script 1 paragraph...\n---\nScript 2 paragraph...'
                }
                className="w-full studio-well rounded-2xl p-3.5 text-xs text-white placeholder-blue-200/50 focus:outline-none focus:border-cyan-400 resize-none"
              />

              <button
                type="button"
                onClick={handleAddPastedList}
                className="px-4 py-2.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/45 border border-cyan-400/40 text-xs font-bold text-cyan-200 hover:text-white flex items-center space-x-1.5 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Pasted Text to Queue</span>
              </button>
            </div>
          </div>

          {/* Batch Queue List */}
          <div className="studio-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Batch Queue ({items.length})
              </h3>
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadBundle}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Combined Bundle</span>
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="studio-well rounded-2xl p-8 text-center text-xs text-blue-200/70">
                Your batch queue is empty. Upload text files or paste lines above to begin.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
                {items.map((item, idx) => {
                  const isPlaying = playingItemId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="studio-well rounded-2xl p-3.5 space-y-2 border border-blue-400/20"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-blue-500/25 text-cyan-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <FileText className="w-4 h-4 text-cyan-300 shrink-0" />
                          <span className="text-xs font-bold text-white truncate">
                            {item.filename}
                          </span>
                          <span className="text-[10px] text-blue-200/65 shrink-0">
                            {item.text.length} chars
                          </span>
                        </div>

                        <div className="flex items-center space-x-1.5 shrink-0">
                          {item.status === 'processing' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/25 text-cyan-200 flex items-center space-x-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>Working</span>
                            </span>
                          )}
                          {item.status === 'done' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 flex items-center space-x-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Done</span>
                            </span>
                          )}
                          {item.status === 'error' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 flex items-center space-x-1">
                              <AlertCircle className="w-3 h-3" />
                              <span>Error</span>
                            </span>
                          )}

                          {item.status === 'done' && (item.audioDataUrl || operation === 'tts') && (
                            <button
                              type="button"
                              onClick={() => handlePlayItem(item)}
                              className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 hover:text-white"
                              title={isPlaying ? 'Stop' : 'Play'}
                            >
                              {isPlaying ? (
                                <Square className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              )}
                            </button>
                          )}

                          {item.status === 'done' && (
                            <button
                              type="button"
                              onClick={() => handleDownloadItem(item)}
                              className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 hover:text-white"
                              title="Download result"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() =>
                              setItems((prev) => prev.filter((it) => it.id !== item.id))
                            }
                            className="p-1.5 rounded-lg text-blue-300/60 hover:text-rose-300 disabled:opacity-40"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] text-blue-100/80 line-clamp-2 pl-8">
                        {item.text}
                      </p>

                      {item.translatedText && (
                        <p className="text-[11px] text-cyan-200 bg-[#0d1d54] px-3 py-2 rounded-xl ml-8">
                          → {item.translatedText}
                        </p>
                      )}
                      {item.convertedContent && !item.translatedText && (
                        <p className="text-[11px] text-emerald-200 bg-[#0d1d54] px-3 py-2 rounded-xl ml-8 font-mono line-clamp-2">
                          {item.convertedFilename}: {item.convertedContent}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Bulk Operation Config */}
        <div className="lg:col-span-5 space-y-6">
          <div className="studio-card rounded-3xl p-6 space-y-5">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <span className="w-6 h-6 rounded-lg bg-gradient-to-tr from-purple-500 to-fuchsia-600 text-white flex items-center justify-center text-xs font-bold">
                2
              </span>
              <span>Choose Bulk Operation</span>
            </h3>

            <div className="grid grid-cols-3 gap-2 studio-well p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => setOperation('tts')}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center space-y-1 transition-all ${
                  operation === 'tts'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <AudioWaveform className="w-4 h-4" />
                <span>Bulk Voice</span>
              </button>

              <button
                type="button"
                onClick={() => setOperation('translate')}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center space-y-1 transition-all ${
                  operation === 'translate'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <Languages className="w-4 h-4" />
                <span>Translate</span>
              </button>

              <button
                type="button"
                onClick={() => setOperation('convert')}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center space-y-1 transition-all ${
                  operation === 'convert'
                    ? 'bg-gradient-to-r from-purple-500 to-fuchsia-600 text-white shadow-md'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                <FileCode2 className="w-4 h-4" />
                <span>Convert File</span>
              </button>
            </div>

            {operation === 'translate' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-blue-200/80">Source Language</label>
                  <SearchableLanguageSelect
                    selected={sourceLang}
                    languages={SOURCE_LANGUAGES}
                    onSelect={(l) => setSourceLang(l)}
                    placeholder="Search source language..."
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-blue-200/80">Target Language</label>
                  <SearchableLanguageSelect
                    selected={targetLang}
                    onSelect={(l) => setTargetLang(l)}
                    placeholder="Search target language..."
                  />
                </div>
                <label className="flex items-center space-x-2.5 text-xs text-blue-100 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={alsoGenerateAudioOnTranslate}
                    onChange={(e) => setAlsoGenerateAudioOnTranslate(e.target.checked)}
                    className="rounded border-blue-400 bg-[#070f30] text-cyan-500"
                  />
                  <span>Also synthesize voice audio for each translation</span>
                </label>
              </div>
            )}

            {(operation === 'tts' || (operation === 'translate' && alsoGenerateAudioOnTranslate) || (operation === 'convert' && targetFormat === 'wav')) && (
              <div className="space-y-3 pt-1">
                {operation === 'tts' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-blue-200/80">Language</label>
                    <SearchableLanguageSelect
                      selected={targetLang}
                      onSelect={(l) => setTargetLang(l)}
                      placeholder="Search language..."
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">
                      Neural Voice
                    </label>
                    <select
                      value={voiceName}
                      onChange={(e) => setVoiceName(e.target.value)}
                      className="w-full studio-well rounded-2xl px-3 py-2.5 text-xs text-white font-semibold"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id} className="bg-[#0a1642]">
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-blue-200/80 mb-1.5">
                      Speed ({speed.toFixed(1)}x)
                    </label>
                    <input
                      type="range"
                      min={0.8}
                      max={1.3}
                      step={0.1}
                      value={speed}
                      onChange={(e) => setSpeed(parseFloat(e.target.value))}
                      className="w-full mt-2"
                    />
                  </div>
                </div>
              </div>
            )}

            {operation === 'convert' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-blue-200/80">
                  Target File Format
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'srt', label: '.SRT Subtitles' },
                      { id: 'vtt', label: '.VTT Captions' },
                      { id: 'txt', label: '.TXT Plain' },
                      { id: 'json', label: '.JSON Data' },
                      { id: 'csv', label: '.CSV Table' },
                      { id: 'wav', label: '.WAV Audio' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setTargetFormat(fmt.id)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                        targetFormat === fmt.id
                          ? 'bg-purple-600/35 border-purple-400 text-white shadow'
                          : 'studio-well text-blue-200/80 hover:text-white'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="flex items-center space-x-2.5 text-xs text-blue-100 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToHistory}
                onChange={(e) => setSaveToHistory(e.target.checked)}
                className="rounded border-blue-400 bg-[#070f30] text-cyan-500"
              />
              <span>Save generated items to History tab</span>
            </label>

            {/* Progress Bar */}
            {(isRunning || processedCount > 0) && items.length > 0 && (
              <div className="studio-well rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-cyan-200">
                    {isRunning ? 'Processing batch...' : 'Batch finished'}
                  </span>
                  <span className="font-mono text-white">
                    {processedCount} / {items.length}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#070e2e] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 transition-all duration-300"
                    style={{
                      width: `${Math.round((processedCount / Math.max(1, items.length)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {isRunning ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="w-full py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center justify-center space-x-2"
              >
                <Square className="w-4 h-4 fill-white" />
                <span>Cancel Batch</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleRunBatch()}
                disabled={items.length === 0}
                className="w-full py-4 rounded-2xl studio-cta disabled:opacity-40 text-white font-bold text-sm flex items-center justify-center space-x-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  Run{' '}
                  {operation === 'tts'
                    ? 'Bulk Voice Generation'
                    : operation === 'translate'
                    ? 'Bulk Translation'
                    : `Bulk Convert to .${targetFormat.toUpperCase()}`}{' '}
                  ({items.length})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
