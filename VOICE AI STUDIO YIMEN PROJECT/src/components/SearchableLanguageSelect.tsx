import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check, X, Globe } from 'lucide-react';
import { Language } from '../types';
import { LANGUAGES } from '../data/mockData';

interface SearchableLanguageSelectProps {
  selected: Language;
  onSelect: (lang: Language) => void;
  languages?: Language[];
  placeholder?: string;
  compact?: boolean;
  alignRight?: boolean;
  buttonClassName?: string;
}

export const SearchableLanguageSelect: React.FC<SearchableLanguageSelectProps> = ({
  selected,
  onSelect,
  languages = LANGUAGES,
  placeholder = 'Search world languages...',
  compact = false,
  alignRight = false,
  buttonClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const q = query.trim().toLowerCase();
  const filtered = languages.filter(
    (l) =>
      !q ||
      l.name.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={
          buttonClassName ||
          (compact
            ? 'flex items-center space-x-2 bg-[#0c1a4b]/90 border border-blue-400/30 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-100 hover:border-cyan-400/60 transition-all shadow-inner'
            : 'w-full studio-well hover:border-cyan-400/50 p-3 rounded-2xl flex items-center justify-between text-xs text-white font-medium transition-all')
        }
      >
        <div className="flex items-center space-x-2 truncate min-w-0">
          {compact && <Globe className="w-4 h-4 text-cyan-400 shrink-0" />}
          <span className="text-base shrink-0">{selected.flag}</span>
          <span className="truncate">
            {compact ? selected.name.split(' ')[0] : selected.name}
          </span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-cyan-300 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            alignRight ? 'right-0 w-72' : 'left-0 w-full min-w-[260px]'
          } mt-2 bg-[#0a1642] border border-cyan-400/45 rounded-2xl shadow-[0_18px_48px_rgba(3,7,32,0.85)] z-50 overflow-hidden`}
        >
          {/* Search Input Header */}
          <div className="p-2.5 border-b border-blue-400/25 bg-[#071135]">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-cyan-300 absolute left-3 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="w-full bg-[#0d1d54] border border-blue-400/35 rounded-xl pl-8 pr-7 py-2 text-xs text-white placeholder-blue-200/55 focus:outline-none focus:border-cyan-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 text-blue-200/70 hover:text-white"
                  aria-label="Clear language search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between px-1 pt-1.5 text-[10px] text-cyan-200/70">
              <span>World Languages</span>
              <span>
                {filtered.length} of {languages.length}
              </span>
            </div>
          </div>

          {/* Language Options List */}
          <div className="max-h-60 overflow-y-auto py-1.5 custom-scrollbar">
            {filtered.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-1.5">
                <p className="text-xs font-semibold text-white">No language found</p>
                <p className="text-[11px] text-blue-200/70">
                  Try another name or code (e.g. Amharic, Oromo, Swahili, French)
                </p>
              </div>
            ) : (
              filtered.map((lang) => {
                const active = selected.code === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      onSelect(lang);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2 text-xs hover:bg-blue-500/20 transition-colors ${
                      active ? 'text-cyan-300 font-semibold bg-blue-500/25' : 'text-slate-100'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <span className="text-base shrink-0">{lang.flag}</span>
                      <span className="truncate">{lang.name}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                      <span className="text-[10px] font-mono text-blue-300/60 uppercase">
                        {lang.code}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-cyan-300" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
