import React from 'react';
import { AudioLines, RotateCcw } from 'lucide-react';
import { AcousticEnvironmentConfig, AcousticEnvironmentId } from '../types';
import {
  ACOUSTIC_ENVIRONMENT_PRESETS,
  getAcousticPresetSpec,
} from '../utils/audioDemo';

interface AcousticEnvironmentModuleProps {
  value: AcousticEnvironmentConfig;
  onChange: (next: AcousticEnvironmentConfig) => void;
  compact?: boolean;
}

export const AcousticEnvironmentModule: React.FC<AcousticEnvironmentModuleProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const activeSpec = getAcousticPresetSpec(value.preset);
  const isActive = value.preset !== 'dry' && value.wetMixPercent > 0;

  const handleSelectPreset = (presetId: AcousticEnvironmentId) => {
    const spec = getAcousticPresetSpec(presetId);
    onChange({
      preset: spec.id,
      wetMixPercent: spec.defaultWetPercent,
      dampingHz: spec.dampingHz,
    });
  };

  const handleReset = () => {
    onChange({
      preset: 'dry',
      wetMixPercent: 0,
      dampingHz: 20000,
    });
  };

  return (
    <div className="rounded-xl border border-[#242c44] bg-[#0b1021]/90 p-3.5 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 transition-colors ${
              isActive
                ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                : 'bg-[#121933] border-[#26304d] text-[#7c88a8]'
            }`}
          >
            <AudioLines className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">
                Acoustic Environment
              </span>
              <span className="text-[11px] font-medium text-cyan-300 truncate">
                {activeSpec.name}
              </span>
            </div>
            <p className="text-[11px] text-[#8692b3] truncate">
              {activeSpec.shortDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          title="Reset to dry studio output"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-[#9aa6c8] hover:text-white bg-[#131b36] hover:bg-[#1a2447] border border-[#26304d] transition-colors shrink-0 whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Dry Reset</span>
        </button>
      </div>

      {/* Inline Acoustic Telemetry (unboxed tabular figures) */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9fb0da] font-mono tabular-nums">
        <span>
          Decay {activeSpec.decaySec > 0 ? `${activeSpec.decaySec.toFixed(2)}s` : '0.00s'}
        </span>
        <span aria-hidden="true" className="text-[#4a5780]">
          ·
        </span>
        <span>Pre-delay {activeSpec.preDelayMs} ms</span>
        <span aria-hidden="true" className="text-[#4a5780]">
          ·
        </span>
        <span>
          Mix {value.preset === 'dry' ? 0 : value.wetMixPercent}%
        </span>
        <span aria-hidden="true" className="text-[#4a5780]">
          ·
        </span>
        <span>
          Damping {(value.dampingHz / 1000).toFixed(1)} kHz
        </span>
      </div>

      {/* Convolution Reverb Preset Selector */}
      <div
        role="group"
        aria-label="Acoustic Environment Presets"
        className="flex flex-wrap gap-1.5"
      >
        {ACOUSTIC_ENVIRONMENT_PRESETS.map((preset) => {
          const selected = value.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap shrink-0 ${
                selected
                  ? 'bg-gradient-to-r from-purple-500/30 to-cyan-500/25 border-cyan-400/70 text-white shadow-sm'
                  : 'bg-[#121933] border-[#252f4f] text-[#98a4c7] hover:text-white hover:border-[#3b4a7a]'
              }`}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* Reverb Mix & High-Frequency Damping Sliders */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <div
          className={`rounded-lg bg-[#0f162e] border border-[#1e2744] p-2.5 space-y-1.5 ${
            value.preset === 'dry' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#c5d0ee] font-medium">Reverb Mix (Wet/Dry)</span>
            <span className="font-mono tabular-nums text-cyan-300 font-semibold">
              {value.preset === 'dry' ? '0%' : `${value.wetMixPercent}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={2}
            disabled={value.preset === 'dry'}
            value={value.preset === 'dry' ? 0 : value.wetMixPercent}
            onChange={(e) =>
              onChange({
                ...value,
                wetMixPercent: parseInt(e.target.value, 10),
              })
            }
            aria-label="Reverb Mix"
            className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-[#1b2442] rounded-lg disabled:cursor-not-allowed"
          />
          <div className="flex justify-between text-[10px] text-[#7582a6]">
            <span>0% Dry</span>
            <span>50%</span>
            <span>100% Space</span>
          </div>
        </div>

        <div
          className={`rounded-lg bg-[#0f162e] border border-[#1e2744] p-2.5 space-y-1.5 ${
            value.preset === 'dry' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#c5d0ee] font-medium">Room Brightness (LPF)</span>
            <span className="font-mono tabular-nums text-purple-300 font-semibold">
              {(value.dampingHz / 1000).toFixed(1)} kHz
            </span>
          </div>
          <input
            type="range"
            min={1800}
            max={12000}
            step={200}
            disabled={value.preset === 'dry'}
            value={Math.min(12000, Math.max(1800, value.dampingHz))}
            onChange={(e) =>
              onChange({
                ...value,
                dampingHz: parseInt(e.target.value, 10),
              })
            }
            aria-label="Room Brightness"
            className="w-full accent-purple-400 cursor-pointer h-1.5 bg-[#1b2442] rounded-lg disabled:cursor-not-allowed"
          />
          <div className="flex justify-between text-[10px] text-[#7582a6]">
            <span>Warm Stone</span>
            <span>6.0 kHz</span>
            <span>Bright Air</span>
          </div>
        </div>
      </div>
    </div>
  );
};
