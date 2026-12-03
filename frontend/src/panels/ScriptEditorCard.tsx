import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Globe,
  Search,
  ChevronDown,
  Check,
  X,
  Clock,
  Hash,
  FileText,
  Eraser,
} from 'lucide-react';
import type { UILang, NonVerbalTag } from '../types/studio';

export interface ScriptEditorCardProps {
  lang: UILang;
  text: string;
  onChangeText: (v: string) => void;
  selectedLanguage: string;
  onChangeLanguage: (v: string) => void;
  languages: string[];
  pinnedLanguages: string[];
  nonverbalTags: NonVerbalTag[];
  normalizeText: boolean;
  onToggleNormalize: (v: boolean) => void;
  speed: number;
  onInsertSample?: () => void;
}

const FALLBACK_SAMPLES: Record<string, string[]> = {
  id: [
    'Halo semuanya. [laughter] Selamat datang di OmniVoice Studio, ruang produksi suara lokal dengan artikulasi yang presisi.',
    'Jujur aku sempat ragu tadi... [sigh] tapi begitu mendengar rekaman pertamanya, [surprise-wa] dinamika intonasinya terdengar sangat alami.',
    'Berdasarkan laporan tahun 2026, lebih dari 600 bahasa kini dapat disintesis langsung di perangkat lokal. Menarik sekali, bukan? [confirmation-en]',
  ],
  en: [
    'Welcome back to OmniVoice Studio. [laughter] Every inflection, breath, and subtle pause is rendered directly on your local hardware.',
    'Wait a second... [surprise-oh] did we really synthesize over 600 languages from a five-second reference clip? [sigh] That changes our entire audio workflow.',
  ],
  ja: [
    'こんにちは。[laughter] OmniVoice Studioへようこそ。自然で落ち着いた音声をローカル環境で生成できます。[surprise-wa]',
  ],
};

export const ScriptEditorCard: React.FC<ScriptEditorCardProps> = ({
  lang,
  text,
  onChangeText,
  selectedLanguage,
  onChangeLanguage,
  languages,
  pinnedLanguages,
  nonverbalTags,
  normalizeText,
  onToggleNormalize,
  speed,
  onInsertSample,
}) => {
  const [langOpen, setLangOpen] = useState(false);
  const [langQuery, setLangQuery] = useState('');
  const [sampleIdx, setSampleIdx] = useState(0);
  const [showAllTags, setShowAllTags] = useState(true);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cursorRef = useRef<{ start: number; end: number }>({
    start: text.length,
    end: text.length,
  });
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (cursorRef.current.start > text.length) {
      cursorRef.current = { start: text.length, end: text.length };
    }
  }, [text.length]);

  useEffect(() => {
    if (!langOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [langOpen]);

  const effectivePinned = useMemo(() => {
    if (pinnedLanguages && pinnedLanguages.length > 0) return pinnedLanguages;
    return ['Auto', 'Indonesian (id)', 'English (en)', 'Japanese (ja)', 'Chinese (zh)'];
  }, [pinnedLanguages]);

  const effectiveLanguages = useMemo(() => {
    if (languages && languages.length > 0) return languages;
    return effectivePinned;
  }, [languages, effectivePinned]);

  const filteredLanguages = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) {
      const pinnedSet = new Set(effectivePinned);
      return effectiveLanguages.filter((l) => !pinnedSet.has(l)).slice(0, 160);
    }
    const matches: { item: string; score: number }[] = [];
    for (const item of effectiveLanguages) {
      const lower = item.toLowerCase();
      if (lower === q || lower.includes(`(${q})`)) {
        matches.push({ item, score: 3 });
      } else if (lower.startsWith(q)) {
        matches.push({ item, score: 2 });
      } else if (lower.includes(q)) {
        matches.push({ item, score: 1 });
      } else {
        let qi = 0;
        for (let i = 0; i < lower.length && qi < q.length; i++) {
          if (lower[i] === q[qi]) qi++;
        }
        if (qi === q.length && q.length >= 2) {
          matches.push({ item, score: 0 });
        }
      }
    }
    matches.sort((a, b) => b.score - a.score || a.item.localeCompare(b.item));
    return matches.slice(0, 160).map((m) => m.item);
  }, [effectiveLanguages, effectivePinned, langQuery]);

  const recordSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    cursorRef.current = {
      start: el.selectionStart ?? text.length,
      end: el.selectionEnd ?? text.length,
    };
  };

  const handleInsertTag = (tagStr: string) => {
    const el = textareaRef.current;
    const start = el ? (el.selectionStart ?? cursorRef.current.start) : cursorRef.current.start;
    const end = el ? (el.selectionEnd ?? cursorRef.current.end) : cursorRef.current.end;

    const before = text.slice(0, start);
    const after = text.slice(end);
    const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^[\s.,!?;:]/.test(after);
    const insertion = `${needsLeadingSpace ? ' ' : ''}${tagStr}${needsTrailingSpace ? ' ' : ''}`;

    const nextText = `${before}${insertion}${after}`;
    const nextCursor = before.length + insertion.length;
    onChangeText(nextText);
    cursorRef.current = { start: nextCursor, end: nextCursor };

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleSampleClick = () => {
    if (onInsertSample) {
      onInsertSample();
      return;
    }
    const lowerLang = (selectedLanguage || '').toLowerCase();
    const bucket = lowerLang.includes('(en)') || lowerLang.startsWith('english')
      ? FALLBACK_SAMPLES.en
      : lowerLang.includes('(ja)') || lowerLang.startsWith('japanese')
      ? FALLBACK_SAMPLES.ja
      : lang === 'en' && lowerLang === 'auto'
      ? FALLBACK_SAMPLES.en
      : FALLBACK_SAMPLES.id;
    const chosen = bucket[sampleIdx % bucket.length];
    setSampleIdx((i) => i + 1);
    onChangeText(chosen);
  };

  const stats = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) {
      return { words: 0, chars: 0, estSeconds: 0 };
    }
    const tagMatches = trimmed.match(/\[[^\]]+\]/g) || [];
    const stripped = trimmed.replace(/\[[^\]]+\]/g, ' ').replace(/\s+/g, ' ').trim();
    const words = stripped ? stripped.split(/\s+/).length : 0;
    const chars = trimmed.length;

    const cjkChars = (stripped.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) || []).length;
    const nonCjkLength = Math.max(0, stripped.length - cjkChars);
    const baseSpeechSec = nonCjkLength / 13.8 + cjkChars / 4.5 + tagMatches.length * 0.65;
    const punctPauses = (stripped.match(/[.,!?;:—…]/g) || []).length * 0.18;
    const safeSpeed = speed && speed > 0 ? speed : 1.0;
    const estSeconds = Math.max(0.6, (baseSpeechSec + punctPauses) / safeSpeed);

    return { words, chars, estSeconds };
  }, [text, speed]);

  const visibleTags = showAllTags ? nonverbalTags : nonverbalTags.slice(0, 7);

  return (
    <div
      data-tour="script-editor"
      className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] transition-colors"
    >
      {/* Studio Script Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b border-zinc-200 dark:border-[#242428]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-[#1E1E22] border border-zinc-200 dark:border-[#2C2C32] flex items-center justify-center text-zinc-700 dark:text-zinc-300">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-[#F4F4F5]">
              {lang === 'id' ? 'Naskah Sintesis' : 'Synthesis Script'}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-[#71717A]">
              {lang === 'id'
                ? 'Sisipkan penanda artikulasi vokal tepat di posisi kursor'
                : 'Insert vocal articulation markers directly at the cursor'}
            </p>
          </div>
        </div>

        {/* Right Controls: Language Popover + Normalize + Sample */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 600+ Language Searchable Dropdown */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setLangOpen((o) => !o)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-800 dark:text-[#F4F4F5] transition-colors"
              title={lang === 'id' ? 'Pilih dari 600+ bahasa' : 'Select from 600+ languages'}
            >
              <Globe className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA] shrink-0" />
              <span className="max-w-[150px] truncate">{selectedLanguage || 'Auto'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                  langOpen ? 'rotate-180 text-zinc-900 dark:text-zinc-100' : ''
                }`}
              />
            </button>

            {langOpen && (
              <div className="absolute right-0 mt-1.5 w-80 sm:w-96 rounded-lg border border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#151518] shadow-xl z-50 overflow-hidden">
                <div className="p-2.5 border-b border-zinc-200 dark:border-[#242428]">
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={langQuery}
                      onChange={(e) => setLangQuery(e.target.value)}
                      placeholder={
                        lang === 'id'
                          ? `Cari ${effectiveLanguages.length}+ bahasa (id, Sunda, ja)...`
                          : `Search ${effectiveLanguages.length}+ languages (id, English, ja)...`
                      }
                      className="w-full pl-8 pr-8 py-1.5 text-xs rounded-md bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500 dark:focus:border-zinc-400"
                    />
                    {langQuery && (
                      <button
                        type="button"
                        onClick={() => setLangQuery('')}
                        className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto p-2 space-y-2.5">
                  {!langQuery.trim() && (
                    <div>
                      <div className="px-2 pb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#71717A]">
                        <span>{lang === 'id' ? 'Bahasa Utama' : 'Pinned Languages'}</span>
                        <span className="font-mono tabular-nums">{effectivePinned.length}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 px-1">
                        {effectivePinned.map((item) => {
                          const active = (selectedLanguage || 'Auto') === item;
                          return (
                            <button
                              key={`pin-${item}`}
                              type="button"
                              onClick={() => {
                                onChangeLanguage(item);
                                setLangOpen(false);
                                setLangQuery('');
                              }}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border transition-colors ${
                                active
                                  ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                  : 'border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#222227]'
                              }`}
                            >
                              {active && <Check className="w-3 h-3" />}
                              <span>{item}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="px-2 pb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#71717A]">
                      <span>
                        {langQuery.trim()
                          ? lang === 'id'
                            ? 'Hasil Pencarian'
                            : 'Matches'
                          : lang === 'id'
                          ? `Semua Bahasa (${effectiveLanguages.length})`
                          : `All Languages (${effectiveLanguages.length})`}
                      </span>
                      {!langQuery.trim() && effectiveLanguages.length > 160 && (
                        <span className="text-[10px] font-normal">
                          {lang === 'id' ? 'Ketik untuk filter' : 'Type to filter'}
                        </span>
                      )}
                    </div>

                    {filteredLanguages.length === 0 ? (
                      <div className="py-6 text-center text-xs text-zinc-400">
                        {lang === 'id' ? 'Bahasa tidak ditemukan.' : 'No matching language.'}
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        {filteredLanguages.map((item) => {
                          const active = (selectedLanguage || 'Auto') === item;
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => {
                                onChangeLanguage(item);
                                setLangOpen(false);
                                setLangQuery('');
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-left text-xs transition-colors ${
                                active
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold'
                                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#1E1E22]'
                              }`}
                            >
                              <span className="truncate">{item}</span>
                              {active && <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Normalize Numbers Switch */}
          <button
            type="button"
            onClick={() => onToggleNormalize(!normalizeText)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              normalizeText
                ? 'border-amber-600/50 dark:border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                : 'border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
            title={
              lang === 'id'
                ? 'Ubah angka & simbol menjadi kata terucap sebelum sintesis'
                : 'Convert numbers & dates into spoken words before synthesis'
            }
          >
            <Hash className="w-3.5 h-3.5" />
            <span>{lang === 'id' ? 'Normalisasi Angka' : 'Normalize Numbers'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                normalizeText ? 'bg-amber-500' : 'bg-zinc-300 dark:bg-zinc-600'
              }`}
            />
          </button>

          {/* Sample Script Button */}
          <button
            type="button"
            onClick={handleSampleClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-800 dark:text-zinc-200 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA]" />
            <span>{lang === 'id' ? 'Contoh Naskah' : 'Sample Script'}</span>
          </button>
        </div>
      </div>

      {/* Main Script Textarea */}
      <div className="p-4 pb-3">
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              onChangeText(e.target.value);
              cursorRef.current = {
                start: e.target.selectionStart ?? e.target.value.length,
                end: e.target.selectionEnd ?? e.target.value.length,
              };
            }}
            onSelect={recordSelection}
            onClick={recordSelection}
            onKeyUp={recordSelection}
            rows={4}
            placeholder={
              lang === 'id'
                ? 'Ketik naskah yang akan disuarakan... Gunakan tanda baca wajar atau sisipkan penanda seperti [laughter] di bawah.'
                : 'Enter speech text here... Use natural punctuation or insert vocal cues like [laughter] below.'
            }
            className="w-full resize-y min-h-[112px] max-h-[280px] rounded-md p-3.5 text-sm leading-relaxed bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500 dark:focus:border-zinc-400 transition-colors"
          />

          {text.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeText('')}
              title={lang === 'id' ? 'Bersihkan naskah' : 'Clear script'}
              className="absolute top-2.5 right-2.5 p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tactile Studio Keycap Expression Tags */}
        {nonverbalTags.length > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-[#71717A]">
                {lang === 'id'
                  ? 'Penanda Artikulasi Non-Verbal (Klik untuk sisipkan di kursor):'
                  : 'Non-Verbal Articulation Cues (Click to insert at cursor):'}
              </span>
              {nonverbalTags.length > 7 && (
                <button
                  type="button"
                  onClick={() => setShowAllTags((s) => !s)}
                  className="text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-100 underline"
                >
                  {showAllTags
                    ? lang === 'id'
                      ? 'Ringkas'
                      : 'Compact'
                    : `+${nonverbalTags.length - 7} ${lang === 'id' ? 'lainnya' : 'more'}`}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {visibleTags.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => handleInsertTag(item.tag)}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:border-amber-500/60 dark:hover:border-amber-500/50 hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-700 dark:text-zinc-200 shadow-[0_1px_0_rgba(0,0,0,0.04)] transition-colors active:translate-y-[0.5px]"
                  title={`${lang === 'id' ? 'Sisipkan' : 'Insert'} ${item.tag}`}
                >
                  <span className="text-[11px] font-medium">
                    {lang === 'id' ? item.label_id : item.label_en}
                  </span>
                  <code className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                    {item.tag}
                  </code>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Live Word/Char Count + Estimated Duration Readout */}
      <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] rounded-b-lg flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 text-zinc-500 dark:text-[#71717A] font-mono tabular-nums text-[11px]">
          <span>
            <strong className="text-zinc-800 dark:text-zinc-200">{stats.words}</strong>{' '}
            {lang === 'id' ? 'kata' : 'words'}
          </span>
          <span className="text-zinc-300 dark:text-zinc-700">|</span>
          <span>
            <strong className="text-zinc-800 dark:text-zinc-200">{stats.chars}</strong>{' '}
            {lang === 'id' ? 'karakter' : 'chars'}
          </span>
          {speed !== 1 && (
            <>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <span className="text-amber-600 dark:text-amber-400">{speed.toFixed(2)}x</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-300 font-mono tabular-nums text-[11px]">
            <Clock className="w-3 h-3 text-amber-500" />
            <span>
              {lang === 'id' ? 'Est.' : 'Est.'}{' '}
              <strong>~{stats.estSeconds.toFixed(1)}s</strong>
            </span>
          </div>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-[10px] font-mono text-zinc-500 dark:text-[#71717A]">
            Ctrl+Enter
          </kbd>
        </div>
      </div>
    </div>
  );
};

export default ScriptEditorCard;
