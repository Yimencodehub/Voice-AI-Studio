import React from 'react';
import { X, Rocket, Check, Sparkles } from 'lucide-react';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier?: 'Free Plan' | 'PRO Demo';
  onActivatePro?: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  currentTier = 'Free Plan',
  onActivatePro,
}) => {
  if (!isOpen) return null;

  const isPro = currentTier === 'PRO Demo';

  return (
    <div className="fixed inset-0 z-50 bg-[#03071d]/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-gradient-to-b from-[#0d1f5c] via-[#091542] to-[#1a0f47] border border-purple-400/45 rounded-3xl max-w-lg w-full p-8 shadow-[0_20px_60px_rgba(37,99,235,0.45)] relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-48 h-48 bg-purple-500/25 rounded-full blur-3xl pointer-events-none" />

        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-9 h-9 rounded-xl bg-[#10205a] border border-blue-400/35 text-blue-200 hover:text-white flex items-center justify-center transition-all"
          aria-label="Close upgrade modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-3 mb-7 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 flex items-center justify-center mx-auto shadow-xl shadow-orange-500/35">
            <Rocket className="w-7 h-7 text-white" />
          </div>
          <h3 className="text-2xl font-extrabold text-white">
            {isPro ? 'Voice AI Studio PRO (Demo Active)' : 'Upgrade to Voice AI Studio PRO'}
          </h3>
          <p className="text-sm text-blue-100/90">
            Unlock unlimited voice generation, custom voice cloning workflows, and studio-grade 48kHz exports.
          </p>
        </div>

        <div className="space-y-3 mb-6 text-xs text-slate-100 relative z-10">
          <div className="flex items-center space-x-3 p-3 studio-well rounded-xl">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Unlimited Monthly Characters (100k+ / month)</span>
          </div>
          <div className="flex items-center space-x-3 p-3 studio-well rounded-xl">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>100+ Neural Voices &amp; Custom Voice Cloning</span>
          </div>
          <div className="flex items-center space-x-3 p-3 studio-well rounded-xl">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Multi-speaker Voice Cover Studio &amp; Timeline Editor</span>
          </div>
          <div className="flex items-center space-x-3 p-3 studio-well rounded-xl">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Commercial License &amp; Priority 48kHz WAV Export</span>
          </div>
        </div>

        <p className="text-[11px] text-amber-200/85 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3.5 py-2 mb-5 text-center relative z-10">
          Demo Mode: Clicking below activates PRO demo badge locally without any billing or real cloud API calls.
        </p>

        <button
          onClick={() => {
            if (onActivatePro) {
              onActivatePro();
            } else {
              onClose();
            }
          }}
          className="w-full py-4 rounded-2xl studio-cta text-white font-bold text-sm transition-all flex items-center justify-center space-x-2 relative z-10"
        >
          <Sparkles className="w-5 h-5" />
          <span>{isPro ? 'PRO Demo Unlocked ✓' : 'Activate PRO Demo Free'}</span>
        </button>
      </div>
    </div>
  );
};
