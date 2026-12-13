import React, { useState, useRef } from 'react';
import {
  FileText,
  Sparkles,
  Upload,
  Clock,
  Flag,
  ListChecks,
  Copy,
  Download,
  ScrollText,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { DemoToast, ScriptSceneMarker, ScriptSummaryResult, ScriptTalkingPoint } from '../types';
import { downloadTextFile } from '../utils/audioDemo';

interface ScriptSummarizerPanelProps {
  deliveryStyle: string;
  speedMultiplier: number;
  onSendToTeleprompter: (annotatedScript: string) => void;
  notify: (msg: string, type?: DemoToast['type']) => void;
}

const SAMPLE_LONG_SCRIPT = `Imagine waking up before dawn in the quiet Ethiopian highlands, where misty ridges catch the very first amber light of morning. Today, a new generation of storytellers, educators, and creators is sharing voices across borders like never before.

For years, producing broadcast-grade multilingual voiceovers meant booking expensive acoustic rooms, coordinating dozens of retakes, and struggling to keep emotional pacing consistent from scene to scene.

Wait a second—listen closely to what happens when clarity meets expression. Every pause, every breath, and every subtle change in emphasis shapes how deeply your audience remembers your message.

In our next chapter, step inside Voice AI Studio: adjust emotion intensity for urgent news alerts or calm guided meditations, sculpt acoustic space from an intimate booth to a grand hall, and guide every syllable seamlessly.

Ready to record your best take? Open your teleprompter, hit record, and bring your story to life today.`;

function formatClockSec(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function runStructuralScriptParser(
  rawScript: string,
  targetWpm: number,
  deliveryStyle: string
): ScriptSummaryResult {
  const trimmed = rawScript.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const totalWords = words.length;
  const estTotalSec = Math.max(4, Math.round((totalWords / targetWpm) * 60));

  const rawParagraphs = trimmed
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks =
    rawParagraphs.length >= 2
      ? rawParagraphs
      : trimmed
          .split(/(?<=[.!?።])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);

  const grouped: string[] = [];
  if (chunks.length > 7) {
    const perGroup = Math.ceil(chunks.length / 6);
    for (let i = 0; i < chunks.length; i += perGroup) {
      grouped.push(chunks.slice(i, i + perGroup).join(' '));
    }
  } else {
    grouped.push(...chunks);
  }

  let cursorSec = 0;
  const sceneMarkers: ScriptSceneMarker[] = grouped.map((block, idx) => {
    const wCount = block.split(/\s+/).filter(Boolean).length;
    const sec = Math.max(3, Math.round((wCount / targetWpm) * 60));
    const startTimestamp = formatClockSec(cursorSec);
    cursorSec += sec;
    const firstWords = block.split(/\s+/).slice(0, 14).join(' ');
    const isQuestion = block.includes('?');
    const isExclaim = block.includes('!');
    const toneCue = isQuestion
      ? 'Curious, rising inflection'
      : isExclaim
      ? 'Confident & energetic'
      : idx === 0
      ? `Inviting ${deliveryStyle.toLowerCase()} opener`
      : idx === grouped.length - 1
      ? 'Resonant closing resolve'
      : `${deliveryStyle}, steady cadence`;

    return {
      id: `scene-local-${idx + 1}`,
      markerLabel: `Scene ${idx + 1}: ${
        idx === 0 ? 'Opening Beat' : idx === grouped.length - 1 ? 'Closing Callout' : `Beat ${idx + 1}`
      }`,
      startTimestamp,
      estimatedSec: sec,
      toneCue,
      pauseBeforeSec: idx === 0 ? 0.5 : 0.8,
      excerpt: `${firstWords}${block.split(/\s+/).length > 14 ? '...' : ''}`,
    };
  });

  const talkingPoints: ScriptTalkingPoint[] = grouped.slice(0, 6).map((block, idx) => {
    const firstSentence = block.split(/(?<=[.!?።])\s+/)[0] || block;
    const contentWords = firstSentence
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .split(/\s+/)
      .filter((w) => w.length >= 5);
    const emphasis = contentWords.slice(0, 2).join(' · ') || 'Key inflection';
    return {
      id: `tp-local-${idx + 1}`,
      point: firstSentence.slice(0, 140) + (firstSentence.length > 140 ? '...' : ''),
      emphasis,
      recommendedWpm: targetWpm,
    };
  });

  return {
    overview: `Segmented into ${sceneMarkers.length} pacing scenes (${totalWords} words at ${targetWpm} WPM).`,
    totalWords,
    estimatedDurationSec: estTotalSec,
    targetWpm,
    talkingPoints,
    sceneMarkers,
    engineLabel: 'Local Structural Parser',
  };
}

export const ScriptSummarizerPanel: React.FC<ScriptSummarizerPanelProps> = ({
  deliveryStyle,
  speedMultiplier,
  onSendToTeleprompter,
  notify,
}) => {
  const [scriptText, setScriptText] = useState<string>(SAMPLE_LONG_SCRIPT);
  const [baseWpm, setBaseWpm] = useState<number>(145);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<ScriptSummaryResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveWpm = Math.max(85, Math.min(230, Math.round(baseWpm * speedMultiplier)));
  const liveWordCount = scriptText.trim() ? scriptText.trim().split(/\s+/).filter(Boolean).length : 0;
  const liveEstSec = Math.max(0, Math.round((liveWordCount / effectiveWpm) * 60));

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = (await file.text()).trim();
      if (!text) {
        notify('Selected script file is empty.', 'error');
        return;
      }
      setScriptText(text);
      setApiError(null);
      notify(`Loaded "${file.name}" into Script Summarizer.`, 'success');
    } catch {
      notify('Could not read the uploaded script file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSummarizeAi = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setApiError('Enter or import a voiceover script first.');
      return;
    }
    setApiError(null);
    setIsAnalyzing(true);

    try {
      const res = await fetch('/api/summarize-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: trimmed,
          targetWpm: effectiveWpm,
          style: deliveryStyle,
        }),
      });
      const data = (await res.json()) as Partial<ScriptSummaryResult> & { error?: string };
      if (!res.ok) {
        const errMsg = data.error || 'Failed to summarize script via AI endpoint.';
        setApiError(errMsg);
        notify(errMsg, 'error');
        return;
      }

      const summaryResult: ScriptSummaryResult = {
        overview: data.overview || '',
        totalWords: data.totalWords ?? liveWordCount,
        estimatedDurationSec: data.estimatedDurationSec ?? liveEstSec,
        targetWpm: data.targetWpm ?? effectiveWpm,
        talkingPoints: Array.isArray(data.talkingPoints) ? data.talkingPoints : [],
        sceneMarkers: Array.isArray(data.sceneMarkers) ? data.sceneMarkers : [],
        engineLabel: data.engineLabel || 'Gemini AI',
      };
      setResult(summaryResult);
      notify(
        `Extracted ${summaryResult.talkingPoints.length} talking points and ${summaryResult.sceneMarkers.length} scene markers!`,
        'success'
      );
    } catch {
      const errMsg = 'Network error reaching script summarization service.';
      setApiError(errMsg);
      notify(errMsg, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLocalStructuralParse = () => {
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setApiError('Enter or import a voiceover script first.');
      return;
    }
    setApiError(null);
    const localResult = runStructuralScriptParser(trimmed, effectiveWpm, deliveryStyle);
    setResult(localResult);
    notify(
      `Parsed ${localResult.sceneMarkers.length} pacing scenes and ${localResult.talkingPoints.length} talking points locally.`,
      'info'
    );
  };

  const buildAnnotatedScriptText = (summary: ScriptSummaryResult): string => {
    const lines: string[] = [];
    summary.sceneMarkers.forEach((scene) => {
      lines.push(
        `[${scene.markerLabel} · ${scene.startTimestamp} · ${scene.toneCue}${
          scene.pauseBeforeSec > 0 ? ` · Pause ${scene.pauseBeforeSec}s` : ''
        }]`
      );
      lines.push(scene.excerpt);
    });
    if (summary.talkingPoints.length > 0) {
      lines.push('');
      lines.push('[Key Vocal Talking Points]');
      summary.talkingPoints.forEach((tp, idx) => {
        lines.push(`${idx + 1}. (${tp.recommendedWpm} WPM · Focus: ${tp.emphasis}) ${tp.point}`);
      });
    }
    return lines.join('\n');
  };

  const buildOutlineReport = (summary: ScriptSummaryResult): string => {
    const header = [
      `VOICEOVER SCRIPT PACING SUMMARY`,
      `Overview: ${summary.overview}`,
      `Words: ${summary.totalWords} | Estimated Read Time: ${formatClockSec(
        summary.estimatedDurationSec
      )} | Target WPM: ${summary.targetWpm}`,
      ``,
      `KEY TALKING POINTS:`,
      ...summary.talkingPoints.map(
        (tp, idx) =>
          `  ${idx + 1}. ${tp.point} [Emphasis: ${tp.emphasis} · ${tp.recommendedWpm} WPM]`
      ),
      ``,
      `SCENE MARKERS & CUES:`,
      ...summary.sceneMarkers.map(
        (sm) =>
          `  [${sm.startTimestamp}] ${sm.markerLabel} (~${sm.estimatedSec}s, Pause ${sm.pauseBeforeSec}s, Cue: ${sm.toneCue})\n    "${sm.excerpt}"`
      ),
    ];
    return header.join('\n');
  };

  return (
    <section className="studio-card rounded-3xl p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500/25 to-purple-500/25 border border-cyan-400/40 flex items-center justify-center">
              <FileText className="w-4 h-4 text-cyan-300" />
            </div>
            <h3 className="text-base font-bold text-white">Script Summarizer &amp; Pacing Cue Extractor</h3>
          </div>
          <p className="text-xs text-blue-200/75">
            Paste or upload a long script to extract key talking points, cumulative scene markers, breath pauses, and WPM pacing cues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.srt,.vtt"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-cyan-200 text-xs font-semibold flex items-center space-x-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Script</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setScriptText(SAMPLE_LONG_SCRIPT);
              setApiError(null);
            }}
            className="px-3 py-2 rounded-xl studio-well hover:border-purple-400/50 text-purple-200 text-xs font-semibold whitespace-nowrap"
          >
            Sample Script
          </button>
        </div>
      </div>

      {/* Input + Target Pacing Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <textarea
            rows={7}
            value={scriptText}
            onChange={(e) => {
              setScriptText(e.target.value);
              if (apiError) setApiError(null);
            }}
            placeholder="Paste your long commercial, documentary, or narration script here..."
            className="w-full studio-well rounded-2xl p-4 text-sm text-slate-100 placeholder-blue-200/45 leading-relaxed focus:outline-none focus:border-cyan-400 resize-y custom-scrollbar"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-blue-200/80">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>{liveWordCount} words</span>
              <span aria-hidden="true" className="text-blue-400/40">
                ·
              </span>
              <span>Est. read {formatClockSec(liveEstSec)} at {effectiveWpm} WPM</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLocalStructuralParse}
                disabled={isAnalyzing}
                className="px-3.5 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-slate-200 hover:text-white text-xs font-semibold transition-all whitespace-nowrap disabled:opacity-50"
              >
                Local Structural Outline
              </button>
              <button
                type="button"
                onClick={() => void handleSummarizeAi()}
                disabled={isAnalyzing}
                className="px-4 py-2 rounded-xl studio-cta text-white text-xs font-bold flex items-center space-x-1.5 transition-all whitespace-nowrap disabled:opacity-60"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing Pacing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Extract Talking Points &amp; Scenes</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {apiError && (
            <div className="flex items-start space-x-2.5 rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{apiError}</p>
                <p className="text-rose-200/80">
                  You can still click &ldquo;Local Structural Outline&rdquo; to segment beats and calculate WPM timestamps directly in your browser.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Pacing Calibration Column */}
        <div className="lg:col-span-5 studio-well rounded-2xl p-4 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-300" />
                <span>Pacing Calibration</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-cyan-300 font-semibold">
                {effectiveWpm} WPM
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-blue-200/80 mb-1.5">
                <span>Base Speaking Rate</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {baseWpm} WPM × {speedMultiplier.toFixed(1)}x Studio Speed
                </span>
              </div>
              <input
                type="range"
                min={95}
                max={200}
                step={5}
                value={baseWpm}
                onChange={(e) => setBaseWpm(parseInt(e.target.value, 10))}
                aria-label="Base Speaking Rate WPM"
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-blue-200/60 mt-1">
                <span>95 Deliberate</span>
                <span>145 Broadcast</span>
                <span>200 Promo</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                { label: 'Calm Documentary', wpm: 115 },
                { label: 'Balanced Voiceover', wpm: 145 },
                { label: 'Fast Commercial', wpm: 175 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setBaseWpm(preset.wpm)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                    baseWpm === preset.wpm
                      ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                      : 'bg-[#081238] border-blue-400/25 text-blue-200/80 hover:text-white'
                  }`}
                >
                  {preset.label} ({preset.wpm})
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-blue-400/20 text-[11px] text-blue-200/75 space-y-1.5">
            <p className="font-semibold text-slate-200">Pacing Workflow</p>
            <p>
              1. Extract talking points and scene timestamps calibrated to your Studio speed ({speedMultiplier.toFixed(1)}x) and {deliveryStyle} delivery.
            </p>
            <p>
              2. Push the scene-marked script straight into the Floating Teleprompter to record timed voice takes.
            </p>
          </div>
        </div>
      </div>

      {/* Results Display */}
      {result && (
        <div className="pt-4 border-t border-blue-500/25 space-y-5">
          {/* Overview + Export Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 studio-well rounded-2xl p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-cyan-200 font-mono tabular-nums">
                <span className="font-sans font-bold text-white">Pacing Summary</span>
                <span aria-hidden="true" className="text-blue-400/40">
                  ·
                </span>
                <span>{result.totalWords} words</span>
                <span aria-hidden="true" className="text-blue-400/40">
                  ·
                </span>
                <span>Est. {formatClockSec(result.estimatedDurationSec)}</span>
                <span aria-hidden="true" className="text-blue-400/40">
                  ·
                </span>
                <span>{result.targetWpm} WPM</span>
                {result.engineLabel && (
                  <>
                    <span aria-hidden="true" className="text-blue-400/40">
                      ·
                    </span>
                    <span className="font-sans text-blue-200/75">{result.engineLabel}</span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{result.overview}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const formatted = buildAnnotatedScriptText(result);
                  onSendToTeleprompter(formatted);
                }}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white text-xs font-bold flex items-center space-x-1.5 whitespace-nowrap shadow-md"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Load in Teleprompter</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(buildOutlineReport(result));
                    notify('Pacing outline copied to clipboard!', 'success');
                  } catch {
                    notify('Clipboard unavailable.', 'error');
                  }
                }}
                className="px-3 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-blue-100 text-xs font-semibold flex items-center space-x-1.5 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile('voiceover-pacing-sheet.txt', buildOutlineReport(result));
                  notify('Downloaded voiceover-pacing-sheet.txt!', 'success');
                }}
                className="px-3 py-2 rounded-xl studio-well hover:border-cyan-400/50 text-blue-100 text-xs font-semibold flex items-center space-x-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Sheet</span>
              </button>
            </div>
          </div>

          {/* Two-Column Breakdown: Talking Points + Scene Markers */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Key Talking Points */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-white flex items-center space-x-1.5">
                  <ListChecks className="w-4 h-4 text-emerald-300" />
                  <span>Key Talking Points ({result.talkingPoints.length})</span>
                </h4>
              </div>

              <div className="space-y-2.5">
                {result.talkingPoints.map((tp, idx) => (
                  <div
                    key={tp.id}
                    className="studio-well rounded-2xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-blue-200/75">
                      <span className="font-sans font-semibold text-emerald-300">
                        Point {idx + 1}
                      </span>
                      <span>{tp.recommendedWpm} WPM</span>
                    </div>
                    <p className="text-xs text-slate-100 leading-relaxed">{tp.point}</p>
                    <p className="text-[11px] text-cyan-300/90">
                      Vocal Focus: <span className="font-semibold">{tp.emphasis}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Scene Markers */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-white flex items-center space-x-1.5">
                  <Flag className="w-4 h-4 text-purple-300" />
                  <span>Scene Markers &amp; Pacing Timeline ({result.sceneMarkers.length})</span>
                </h4>
              </div>

              <div className="space-y-2.5">
                {result.sceneMarkers.map((scene) => (
                  <div
                    key={scene.id}
                    className="studio-well rounded-2xl p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="text-xs font-mono tabular-nums font-bold text-cyan-300 shrink-0">
                          {scene.startTimestamp}
                        </span>
                        <span className="text-xs font-bold text-white truncate">
                          {scene.markerLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-blue-200/80 shrink-0">
                        <span>~{scene.estimatedSec}s</span>
                        <span aria-hidden="true" className="text-blue-400/40">
                          ·
                        </span>
                        <span>Pause {scene.pauseBeforeSec}s</span>
                        <span aria-hidden="true" className="text-blue-400/40">
                          ·
                        </span>
                        <span className="font-sans text-purple-300 font-semibold">
                          {scene.toneCue}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300/90 italic leading-relaxed">
                      &ldquo;{scene.excerpt}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
