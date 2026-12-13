import React from 'react';
import { AudioWaveform, RotateCcw, Sliders } from 'lucide-react';
import { PitchFormantConfig } from '../types';

interface PitchFormantModuleProps {
  value: PitchFormantConfig;
  onChange: (next: PitchFormantConfig) => void;
  compact?: boolean;
}

interface VocalPreset {
  id: string;
  label: string;
  fundamentalSemitones: number;
  formantSemitones: number;
  mixPercent: number;
  enabled: boolean;
}

const VOCAL_PRESETS: VocalPreset[] = [
  { id: 'natural', label: 'Natural', fundamentalSemitones: 0, formantSemitones: 0, mixPercent: 100, enabled: false },
  { id: 'deep-baritone', label: 'Deep Baritone', fundamentalSemitones: -4, formantSemitones: -3.5, mixPercent: 100, enabled: true },
  { id: 'warm-radio', label: 'Warm Radio', fundamentalSemitones: -1.5, formantSemitones: -2, mixPercent: 85, enabled: true },
  { id: 'bright-pop', label: 'Bright Pop', fundamentalSemitones: 2, formantSemitones: 2.5, mixPercent: 90, enabled: true },
  { id: 'high-vocal', label: 'High Vocal', fundamentalSemitones: 6, formantSemitones: 4.5, mixPercent: 100, enabled: true },
  { id: 'giant', label: 'Giant Voice', fundamentalSemitones: -7, formantSemitones: -6, mixPercent: 100, enabled: true },
];

export const PitchFormantModule: React.FC<PitchFormantModuleProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const f0Ratio = Math.pow(2, value.fundamentalSemitones / 12);
  const formantRatio = Math.pow(2, value.formantSemitones / 12);
  const formantPctDelta = Math.round((formantRatio - 1) * 100);

  const handleToggle = () => {
    onChange({
      ...value,
      enabled: !value.enabled,
    });
  };

  const handleReset = () => {
    onChange({
      enabled: false,
      fundamentalSemitones: 0,
      formantSemitones: 0,
      mixPercent: 100,
    });
  };

  const formatSemitones = (st: number) => `${st > 0 ? '+' : ''}${st.toFixed(1).replace(/\.0$/, '')} st`;

  return (
    <div className="rounded-xl border border-[#242c44] bg-[#0b1021]/90 p-3.5 space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors ${
              value.enabled
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                : 'bg-[#121933] border-[#26304d] text-[#7c88a8]'
            }`}
          >
            <AudioWaveform className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">
                Real-Time Pitch &amp; Formant Shifter
              </span>
              {value.enabled && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Live DSP
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#8692b3]">
              Adjust fundamental frequency (F0) and vocal tract formant resonances independently
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            title="Reset pitch and formant settings"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#9aa6c8] hover:text-white bg-[#131b36] hover:bg-[#1a2447] border border-[#26304d] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={value.enabled}
            onClick={handleToggle}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus:outline-none ${
              value.enabled
                ? 'bg-cyan-500/80 border-cyan-400'
                : 'bg-[#171f3b] border-[#2c3759]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 mt-[3px] ${
                value.enabled ? 'translate-x-5 ml-[2px]' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Live Readout Badges */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="px-2 py-0.5 rounded-md bg-[#121933] border border-[#242e4d] text-[#b4c0e0] font-mono">
          F0: {formatSemitones(value.fundamentalSemitones)} ({f0Ratio.toFixed(2)}x)
        </span>
        <span className="px-2 py-0.5 rounded-md bg-[#121933] border border-[#242e4d] text-[#b4c0e0] font-mono">
          Formant: {formatSemitones(value.formantSemitones)} (
          {formantPctDelta === 0
            ? '100%'
            : `${formantPctDelta > 0 ? `+${formantPctDelta}% Brighter` : `${formantPctDelta}% Deeper`}`}
          )
        </span>
        <span className="px-2 py-0.5 rounded-md bg-[#121933] border border-[#242e4d] text-[#b4c0e0] font-mono">
          Mix: {value.mixPercent}%
        </span>
      </div>

      {/* Quick Vocal Presets */}
      <div className="flex flex-wrap gap-1.5">
        {VOCAL_PRESETS.map((preset) => {
          const isActive =
            value.enabled === preset.enabled &&
            Math.abs(value.fundamentalSemitones - preset.fundamentalSemitones) < 0.01 &&
            Math.abs(value.formantSemitones - preset.formantSemitones) < 0.01 &&
            value.mixPercent === preset.mixPercent;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onChange({
                  enabled: preset.enabled,
                  fundamentalSemitones: preset.fundamentalSemitones,
                  formantSemitones: preset.formantSemitones,
                  mixPercent: preset.mixPercent,
                })
              }
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all ${
                isActive
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-[#121933] border-[#252f4f] text-[#98a4c7] hover:text-white hover:border-[#3b4a7a]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Sliders */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {/* Fundamental Frequency (F0) */}
        <div className="rounded-lg bg-[#0f162e] border border-[#1e2744] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#c5d0ee] font-medium flex items-center gap-1">
              <Sliders className="w-3 h-3 text-cyan-400" />
              Fundamental (F0)
            </span>
            <span className="font-mono text-cyan-300 font-semibold">
              {formatSemitones(value.fundamentalSemitones)}
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={value.fundamentalSemitones}
            onChange={(e) =>
              onChange({
                ...value,
                enabled: true,
                fundamentalSemitones: parseFloat(e.target.value),
              })
            }
            className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-[#1b2442] rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-[#7582a6]">
            <span>-12 st (0.5x)</span>
            <span>0</span>
            <span>+12 st (2.0x)</span>
          </div>
        </div>

        {/* Formant Shift */}
        <div className="rounded-lg bg-[#0f162e] border border-[#1e2744] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#c5d0ee] font-medium">Formant Shift</span>
            <span className="font-mono text-purple-300 font-semibold">
              {formatSemitones(value.formantSemitones)}
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={value.formantSemitones}
            onChange={(e) =>
              onChange({
                ...value,
                enabled: true,
                formantSemitones: parseFloat(e.target.value),
              })
            }
            className="w-full accent-purple-400 cursor-pointer h-1.5 bg-[#1b2442] rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-[#7582a6]">
            <span>Deeper Throat</span>
            <span>0</span>
            <span>Brighter Tract</span>
          </div>
        </div>

        {/* Dry / Wet Effect Mix */}
        <div className="rounded-lg bg-[#0f162e] border border-[#1e2744] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#c5d0ee] font-medium">Effect Mix</span>
            <span className="font-mono text-emerald-300 font-semibold">{value.mixPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={value.mixPercent}
            onChange={(e) =>
              onChange({
                ...value,
                enabled: true,
                mixPercent: parseInt(e.target.value, 10),
              })
            }
            className="w-full accent-emerald-400 cursor-pointer h-1.5 bg-[#1b2442] rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-[#7582a6]">
            <span>0% Dry</span>
            <span>50%</span>
            <span>100% Wet</span>
          </div>
        </div>
      </div>
    </div>
  );
};
