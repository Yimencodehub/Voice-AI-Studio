/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Sparkles, Radio, Mic, Film, Volume2, Cpu } from 'lucide-react';

interface VoiceEffectsPanelProps {
  onApplyEffectPreset: (presetId: 'radio' | 'cinematic' | 'whisper' | 'telephone' | 'robot' | 'natural') => void;
  activePresetId?: string;
  compact?: boolean;
}

export const VOICE_EFFECT_PRESETS = [
  { id: 'natural', label: 'Natural / Clean', icon: Mic, desc: 'Clean studio vocal standard' },
  { id: 'radio', label: 'Radio Broadcast', icon: Radio, desc: 'Rich broadcast EQ & compression' },
  { id: 'cinematic', label: 'Deep / Cinematic', icon: Film, desc: 'Deep baritone pitch & epic space' },
  { id: 'whisper', label: 'Whisper Soft', icon: Volume2, desc: 'Intimate breathy low volume' },
  { id: 'telephone', label: 'Telephone / Lo-Fi', icon: Radio, desc: 'Vintage vintage bandpass filter' },
  { id: 'robot', label: 'Robot / Sci-Fi', icon: Cpu, desc: 'Robotic formant modulation' },
];

export const VoiceEffectsPanel: React.FC<VoiceEffectsPanelProps> = ({
  onApplyEffectPreset,
  activePresetId = 'natural',
  compact = false,
}) => {
  return (
    <div className="studio-card rounded-3xl p-5 space-y-4 border border-cyan-400/30">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-cyan-300" />
          <span>Voice Effects &amp; DSP Presets</span>
        </h3>
        <span className="text-[10px] bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 px-2 py-0.5 rounded-full font-mono">
          DSP Rack
        </span>
      </div>
      <p className="text-[11px] text-blue-200/75">
        Quickly apply professional preset modifiers to your voice generation &amp; recording.
      </p>

      <div className={`grid gap-2.5 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
        {VOICE_EFFECT_PRESETS.map((preset) => {
          const Icon = preset.icon;
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyEffectPreset(preset.id as any)}
              className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                isActive
                  ? 'bg-gradient-to-br from-cyan-500/25 to-purple-600/30 border-cyan-400 shadow-[0_0_16px_rgba(56,189,248,0.3)]'
                  : 'studio-well hover:border-blue-400/50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isActive ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200' : 'bg-[#071133] border-blue-400/30 text-blue-300'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                {isActive && <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />}
              </div>
              <div>
                <span className="text-xs font-bold text-white block truncate">{preset.label}</span>
                <span className="text-[10px] text-blue-200/70 block line-clamp-1">{preset.desc}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
