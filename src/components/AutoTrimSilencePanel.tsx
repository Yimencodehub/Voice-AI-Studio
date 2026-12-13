import React from 'react';
import { ScissorsLineDashed, Loader2, Sparkles } from 'lucide-react';

interface AutoTrimSilencePanelProps {
  thresholdDb: number;
  onThresholdChange: (db: number) => void;
  onRunAutoTrim: () => void;
  isProcessing?: boolean;
  disabled?: boolean;
  actionLabel: string;
  description: string;
  lastSummary?: string | null;
  compact?: boolean;
}

export const AutoTrimSilencePanel: React.FC<AutoTrimSilencePanelProps> = ({
  thresholdDb,
  onThresholdChange,
  onRunAutoTrim,
  isProcessing = false,
  disabled = false,
  actionLabel,
  description,
  lastSummary,
  compact = false,
}) => {
  const sensitivityLabel =
    thresholdDb <= -42 ? 'Very Quiet Floor' : thresholdDb >= -22 ? 'Aggressive Gate' : 'Balanced';

  return (
    <div
      className={`${
        compact
          ? 'pt-3 border-t border-blue-500/20 space-y-3'
          : 'studio-card rounded-2xl p-4 border border-blue-400/30 space-y-3'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
            <ScissorsLineDashed className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-xs font-extrabold text-white">Auto-Trim Silence</span>
              <span className="text-[11px] font-mono tabular-nums text-amber-300">
                Threshold {thresholdDb} dBFS · {sensitivityLabel}
              </span>
            </div>
            <p className="text-[11px] text-blue-200/75 mt-0.5">{description}</p>
            {lastSummary && (
              <p className="text-[11px] text-emerald-300 font-medium mt-0.5 flex items-center space-x-1">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{lastSummary}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          <div className="w-full sm:w-56 bg-[#071133] border border-blue-400/25 rounded-xl px-3 py-2 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-semibold text-blue-100">
              <span>Amplitude Threshold</span>
              <span className="font-mono tabular-nums text-amber-300">{thresholdDb} dBFS</span>
            </div>
            <input
              type="range"
              min={-55}
              max={-10}
              step={1}
              value={thresholdDb}
              onChange={(e) => onThresholdChange(parseInt(e.target.value, 10))}
              className="w-full accent-amber-400 cursor-pointer h-1.5"
              aria-label="Silence detection amplitude threshold"
            />
            <div className="flex justify-between text-[9px] text-blue-200/60 font-mono">
              <span>-55 dB</span>
              <span>-32 dB</span>
              <span>-10 dB</span>
            </div>
          </div>

          <button
            type="button"
            disabled={disabled || isProcessing}
            onClick={onRunAutoTrim}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/85 to-orange-500/85 hover:brightness-110 disabled:opacity-45 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-md transition-all whitespace-nowrap shrink-0"
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ScissorsLineDashed className="w-3.5 h-3.5" />
            )}
            <span>{isProcessing ? 'Detecting & Trimming...' : actionLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
