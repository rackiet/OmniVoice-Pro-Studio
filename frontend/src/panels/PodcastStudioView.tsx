import React, { useRef, useMemo } from 'react';
import {
  Radio,
  Plus,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Volume2,
  Clock,
  Play,
  Loader2,
  Users,
  Timer,
  Gauge,
  Globe,
  FileText,
} from 'lucide-react';
import type {
  UILang,
  PodcastTurnInput,
  VoiceProfile,
  DesignPreset,
  NonVerbalTag,
} from '../types/studio';
import {
  classifyPresetCategory,
  resolvePresetCatalog,
  type PresetCategoryKey,
} from './VoiceDesignPanel';

export interface PodcastStudioViewProps {
  lang: UILang;
  turns: PodcastTurnInput[];
  onChangeTurns: (turns: PodcastTurnInput[]) => void;
  podcastTitle: string;
  onChangeTitle: (v: string) => void;
  voices: VoiceProfile[];
  presets: DesignPreset[];
  languages: string[];
  pinnedLanguages: string[];
  nonverbalTags: NonVerbalTag[];
  normalizeVolume: boolean;
  onToggleNormalizeVolume: (v: boolean) => void;
  onGeneratePodcast: () => void;
  isGenerating: boolean;
}

const SPEAKER_PALETTE = [
  '#D97706',
  '#52525B',
  '#059669',
  '#2563EB',
  '#DC2626',
  '#7C2D12',
];

function makeId(): string {
  return `turn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function hashSpeakerColor(name: string): string {
  const clean = (name || 'Speaker').trim().toLowerCase();
  let h = 0;
  for (let i = 0; i < clean.length; i++) {
    h = (h * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return SPEAKER_PALETTE[h % SPEAKER_PALETTE.length];
}

export const PodcastStudioView: React.FC<PodcastStudioViewProps> = ({
  lang,
  turns,
  onChangeTurns,
  podcastTitle,
  onChangeTitle,
  voices,
  presets,
  languages,
  pinnedLanguages,
  nonverbalTags,
  normalizeVolume,
  onToggleNormalizeVolume,
  onGeneratePodcast,
  isGenerating,
}) => {
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const cursorMapRef = useRef<Record<string, { start: number; end: number }>>({});

  const resolveIndonesianLang = () => {
    const found = languages.find(
      (l) => l.toLowerCase() === 'indonesian (id)' || l.toLowerCase().includes('(id)')
    );
    return found || 'Auto';
  };

  const resolveEnglishLang = () => {
    const found = languages.find(
      (l) => l.toLowerCase() === 'english (en)' || l.toLowerCase().includes('(en)')
    );
    return found || 'Auto';
  };

  const languageOptions = useMemo(() => {
    const pin =
      pinnedLanguages && pinnedLanguages.length > 0
        ? pinnedLanguages
        : ['Auto', 'Indonesian (id)', 'English (en)', 'Japanese (ja)', 'Chinese (zh)'];
    const rest = (languages || []).filter((l) => !pin.includes(l)).slice(0, 120);
    return [...pin, ...rest];
  }, [languages, pinnedLanguages]);

  const handleLoadStarterTemplate = (variant: 'id' | 'en') => {
    if (variant === 'id') {
      const idLang = resolveIndonesianLang();
      if (!podcastTitle.trim()) {
        onChangeTitle('Episode 01 — Produksi Audio Lokal');
      }
      onChangeTurns([
        {
          id: makeId(),
          speaker_name: 'Raka (Host)',
          mode: 'design',
          voice_id: null,
          instruct: 'male, young adult, moderate pitch',
          language: idLang,
          text: 'Halo semuanya, selamat datang kembali di studio. [laughter] Sinta, bagaimana impresimu mencoba alur produksi dialog multi-pembicara ini?',
          speed: 1.0,
          pause_after_ms: 420,
        },
        {
          id: makeId(),
          speaker_name: 'Sinta (Tamu)',
          mode: 'design',
          voice_id: null,
          instruct: 'female, young adult, moderate pitch',
          language: idLang,
          text: '[surprise-wa] Sangat rapi, Raka. Pengaturan jeda milidetik di setiap giliran membuat percakapannya terdengar wajar seperti rekaman ruang siaran.',
          speed: 1.0,
          pause_after_ms: 300,
        },
      ]);
    } else {
      const enLang = resolveEnglishLang();
      if (!podcastTitle.trim()) {
        onChangeTitle('Episode 01 — Local Audio Production');
      }
      onChangeTurns([
        {
          id: makeId(),
          speaker_name: 'Alex (Host)',
          mode: 'design',
          voice_id: null,
          instruct: 'male, young adult, low pitch, american accent',
          language: enLang,
          text: 'Welcome back to the broadcast desk. [laughter] Maya, we just rendered an entire multi-speaker episode directly on local hardware.',
          speed: 1.0,
          pause_after_ms: 400,
        },
        {
          id: makeId(),
          speaker_name: 'Maya (Guest)',
          mode: 'design',
          voice_id: null,
          instruct: 'female, young adult, moderate pitch, british accent',
          language: enLang,
          text: '[surprise-oh] And with zero external latency. Having millisecond gap controls between turns makes it feel like a real studio session.',
          speed: 1.0,
          pause_after_ms: 300,
        },
      ]);
    }
  };

  const updateTurn = (id: string, patch: Partial<PodcastTurnInput>) => {
    onChangeTurns(turns.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleAddTurn = () => {
    const last = turns[turns.length - 1];
    const secondLast = turns.length >= 2 ? turns[turns.length - 2] : null;

    if (secondLast && secondLast.speaker_name !== last?.speaker_name) {
      onChangeTurns([
        ...turns,
        {
          ...secondLast,
          id: makeId(),
          text: '',
          pause_after_ms: 400,
        },
      ]);
      return;
    }

    const nextIndex = turns.length + 1;
    const isEven = nextIndex % 2 === 0;
    const defaultLang = last?.language || resolveIndonesianLang();

    onChangeTurns([
      ...turns,
      {
        id: makeId(),
        speaker_name: isEven
          ? lang === 'id'
            ? 'Pembicara 2'
            : 'Speaker 2'
          : lang === 'id'
          ? 'Pembicara 1'
          : 'Speaker 1',
        mode: 'design',
        voice_id: null,
        instruct: isEven
          ? 'female, young adult, moderate pitch'
          : 'male, young adult, moderate pitch',
        language: defaultLang,
        text: '',
        speed: 1.0,
        pause_after_ms: 400,
      },
    ]);
  };

  const handleDuplicateTurn = (idx: number) => {
    const target = turns[idx];
    if (!target) return;
    const clone: PodcastTurnInput = { ...target, id: makeId() };
    const next = [...turns];
    next.splice(idx + 1, 0, clone);
    onChangeTurns(next);
  };

  const handleMoveTurn = (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= turns.length) return;
    const next = [...turns];
    const [removed] = next.splice(idx, 1);
    next.splice(swapIdx, 0, removed);
    onChangeTurns(next);
  };

  const handleDeleteTurn = (id: string) => {
    onChangeTurns(turns.filter((t) => t.id !== id));
  };

  const insertTagAtTurn = (turn: PodcastTurnInput, tagStr: string) => {
    const el = textareaRefs.current[turn.id];
    const saved = cursorMapRef.current[turn.id];
    const start = el ? (el.selectionStart ?? turn.text.length) : (saved?.start ?? turn.text.length);
    const end = el ? (el.selectionEnd ?? turn.text.length) : (saved?.end ?? turn.text.length);

    const before = turn.text.slice(0, start);
    const after = turn.text.slice(end);
    const lead = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const trail = after.length > 0 && !/^[\s.,!?;:]/.test(after) ? ' ' : '';
    const inserted = `${lead}${tagStr}${trail}`;
    const nextText = `${before}${inserted}${after}`;
    const nextPos = before.length + inserted.length;

    updateTurn(turn.id, { text: nextText });
    cursorMapRef.current[turn.id] = { start: nextPos, end: nextPos };

    requestAnimationFrame(() => {
      const node = textareaRefs.current[turn.id];
      if (node) {
        node.focus();
        node.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const episodeMetrics = useMemo(() => {
    const uniqueSpeakers = new Set(
      turns.map((t) => t.speaker_name.trim().toLowerCase()).filter(Boolean)
    ).size;

    let totalSec = 0;
    let validTurns = 0;
    turns.forEach((t, idx) => {
      const clean = t.text.trim();
      if (clean) {
        validTurns += 1;
        const tags = (clean.match(/\[[^\]]+\]/g) || []).length;
        const stripped = clean.replace(/\[[^\]]+\]/g, ' ').trim();
        const speech = (stripped.length / 13.8 + tags * 0.6) / Math.max(0.5, t.speed || 1.0);
        totalSec += Math.max(0.8, speech);
      }
      if (idx < turns.length - 1) {
        totalSec += Math.max(0, t.pause_after_ms || 0) / 1000;
      }
    });

    return { uniqueSpeakers, validTurns, totalSec };
  }, [turns]);

  const quickTags = nonverbalTags.slice(0, 6);

  const groupedPresets = useMemo(() => {
    const catalog = resolvePresetCatalog(presets);
    const groupMeta: {
      key: Exclude<PresetCategoryKey, 'all'>;
      label_id: string;
      label_en: string;
      items: DesignPreset[];
    }[] = [
      { key: 'studio', label_id: 'Studio & Berita', label_en: 'Studio & News', items: [] },
      { key: 'narration', label_id: 'Narasi & Sinema', label_en: 'Narration & Cinema', items: [] },
      { key: 'character', label_id: 'Karakter & Usia', label_en: 'Character & Age', items: [] },
      { key: 'whisper', label_id: 'Whisper & ASMR', label_en: 'Whisper & ASMR', items: [] },
      { key: 'regional', label_id: 'Aksen & Dialek', label_en: 'Accents & Dialects', items: [] },
    ];
    const map = new Map(groupMeta.map((g) => [g.key, g]));
    for (const p of catalog) {
      map.get(classifyPresetCategory(p))?.items.push(p);
    }
    return groupMeta.filter((g) => g.items.length > 0);
  }, [presets]);

  return (
    <div data-tour="podcast-studio" className="space-y-4">
      {/* Top Episode Header Card */}
      <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-[#F4F4F5]">
                {lang === 'id'
                  ? 'Studio Dialog Multi-Pembicara'
                  : 'Multi-Speaker Dialogue Studio'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#71717A]">
                {lang === 'id'
                  ? 'Rangkai percakapan multi-karakter dengan kontrol jeda milidetik & normalisasi RMS'
                  : 'Sequence multi-voice dialogue with millisecond turn gaps & RMS loudness normalization'}
              </p>
            </div>
          </div>

          {/* Starter Templates */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadStarterTemplate('id')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-900 dark:text-zinc-100 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-zinc-500" />
              <span>
                {lang === 'id'
                  ? 'Dialog Podcast 2 Pembicara Indonesia'
                  : '2-Speaker Indonesian Template'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleLoadStarterTemplate('en')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-700 dark:text-zinc-300 transition-colors"
            >
              <span>{lang === 'id' ? 'Template EN' : 'EN Duo Template'}</span>
            </button>
          </div>
        </div>

        {/* Episode Title + Normalize Volume + Telemetry */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pt-1">
          <div className="lg:col-span-6">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#71717A] mb-1">
              {lang === 'id' ? 'Judul Episode Master' : 'Master Episode Title'}
            </label>
            <input
              type="text"
              value={podcastTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Mis: Episode 01 — Diskusi Teknologi & Audio'
                  : 'e.g. Episode 01 — Studio Production Notes'
              }
              className="w-full px-3 py-1.5 rounded-md text-xs font-medium bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
            />
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-2 pt-2 lg:pt-4">
            <button
              type="button"
              onClick={() => onToggleNormalizeVolume(!normalizeVolume)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                normalizeVolume
                  ? 'border-zinc-900 dark:border-zinc-300 bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] text-zinc-600 dark:text-[#A1A1AA]'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Normalisasi RMS' : 'Normalize RMS'}</span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  normalizeVolume ? 'bg-emerald-500' : 'bg-zinc-400'
                }`}
              />
            </button>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAFAFA] dark:bg-[#111113] border border-zinc-200 dark:border-[#242428] text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
              <Users className="w-3.5 h-3.5 text-zinc-500" />
              <span>
                {episodeMetrics.uniqueSpeakers} {lang === 'id' ? 'pembicara' : 'spk'} •{' '}
                {turns.length} {lang === 'id' ? 'giliran' : 'turns'}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAFAFA] dark:bg-[#111113] border border-zinc-200 dark:border-[#242428] text-xs font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span>~{episodeMetrics.totalSec.toFixed(1)}s</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dialogue Timeline */}
      {turns.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 dark:border-[#2A2A2E] bg-white dark:bg-[#151518] p-8 text-center space-y-3">
          <Radio className="w-7 h-7 text-zinc-400 mx-auto" />
          <div className="text-sm font-semibold text-zinc-900 dark:text-[#F4F4F5]">
            {lang === 'id' ? 'Timeline Dialog Kosong' : 'Dialogue Timeline is Empty'}
          </div>
          <p className="text-xs text-zinc-500 dark:text-[#71717A] max-w-md mx-auto">
            {lang === 'id'
              ? 'Muat contoh dialog 2 pembicara Indonesia atau tambahkan giliran baru.'
              : 'Load the 2-speaker starter template or add your first speaker turn.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleLoadStarterTemplate('id')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <span>
                {lang === 'id'
                  ? 'Muat Dialog 2 Pembicara Indonesia'
                  : 'Load 2-Speaker Starter'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleAddTurn}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] text-zinc-800 dark:text-zinc-200"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Tambah Giliran' : 'Add Turn'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative space-y-2.5">
          {turns.map((turn, idx) => {
            const matchedVoice =
              turn.mode === 'clone'
                ? voices.find((v) => v.id === turn.voice_id) || null
                : null;
            const speakerColor = matchedVoice?.color || hashSpeakerColor(turn.speaker_name);

            return (
              <div
                key={turn.id}
                className="relative rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] overflow-hidden transition-colors hover:border-zinc-300 dark:hover:border-[#323238]"
              >
                <div
                  className="absolute left-0 top-0 bottom-0 w-1"
                  style={{ backgroundColor: speakerColor }}
                />

                <div className="pl-4 pr-4 py-3.5 space-y-3">
                  {/* Turn Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded font-mono tabular-nums text-[11px] font-bold text-white"
                        style={{ backgroundColor: speakerColor }}
                      >
                        #{String(idx + 1).padStart(2, '0')}
                      </span>

                      <input
                        type="text"
                        value={turn.speaker_name}
                        onChange={(e) => updateTurn(turn.id, { speaker_name: e.target.value })}
                        placeholder={lang === 'id' ? 'Nama Pembicara' : 'Speaker Name'}
                        className="w-36 sm:w-44 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                      />

                      {/* Mode Selector */}
                      <div className="inline-flex rounded-md p-0.5 bg-zinc-100 dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            updateTurn(turn.id, {
                              mode: 'clone',
                              voice_id: turn.voice_id || voices[0]?.id || null,
                            })
                          }
                          className={`px-2 py-1 rounded font-medium transition-colors ${
                            turn.mode === 'clone'
                              ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
                              : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          Saved Voice
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateTurn(turn.id, {
                              mode: 'design',
                              instruct:
                                turn.instruct || 'female, young adult, moderate pitch',
                            })
                          }
                          className={`px-2 py-1 rounded font-medium transition-colors ${
                            turn.mode === 'design'
                              ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
                              : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          Voice Design
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTurn(turn.id, { mode: 'auto' })}
                          className={`px-2 py-1 rounded font-medium transition-colors ${
                            turn.mode === 'auto'
                              ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
                              : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          Auto
                        </button>
                      </div>
                    </div>

                    {/* Turn Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveTurn(idx, -1)}
                        title={lang === 'id' ? 'Geser naik' : 'Move up'}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#1E1E22] disabled:opacity-30 transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === turns.length - 1}
                        onClick={() => handleMoveTurn(idx, 1)}
                        title={lang === 'id' ? 'Geser turun' : 'Move down'}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#1E1E22] disabled:opacity-30 transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateTurn(idx)}
                        title={lang === 'id' ? 'Duplikat giliran' : 'Duplicate turn'}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#1E1E22] transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTurn(turn.id)}
                        title={lang === 'id' ? 'Hapus giliran' : 'Delete turn'}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Voice Config + Language + Speed + Gap */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center bg-[#FAFAFA] dark:bg-[#111113] p-2.5 rounded-md border border-zinc-200 dark:border-[#242428]">
                    <div className="md:col-span-5">
                      {turn.mode === 'clone' ? (
                        voices.length === 0 ? (
                          <div className="text-[11px] text-amber-700 dark:text-amber-400">
                            {lang === 'id'
                              ? 'Belum ada suara .pt — simpan di Voice Clone atau pilih Voice Design'
                              : 'No saved .pt voices — save one in Voice Clone or use Voice Design'}
                          </div>
                        ) : (
                          <select
                            value={turn.voice_id || ''}
                            onChange={(e) =>
                              updateTurn(turn.id, { voice_id: e.target.value || null })
                            }
                            className="w-full px-2.5 py-1.5 rounded-md text-xs bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                          >
                            <option value="">
                              {lang === 'id' ? '-- Pilih Suara .pt --' : '-- Select .pt Voice --'}
                            </option>
                            {voices.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name} ({v.language})
                              </option>
                            ))}
                          </select>
                        )
                      ) : turn.mode === 'design' ? (
                        <div className="flex items-center gap-1.5">
                          {groupedPresets.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  updateTurn(turn.id, { instruct: e.target.value });
                                }
                              }}
                              className="w-36 shrink-0 px-2 py-1.5 rounded-md text-[11px] bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-700 dark:text-zinc-200 focus:outline-none"
                            >
                              <option value="">
                                {lang === 'id' ? 'Pilih Preset...' : 'Pick Preset...'}
                              </option>
                              {groupedPresets.map((grp) => (
                                <optgroup
                                  key={grp.key}
                                  label={lang === 'id' ? grp.label_id : grp.label_en}
                                >
                                  {grp.items.map((p) => (
                                    <option key={p.id} value={p.instruct}>
                                      {lang === 'id' ? p.name_id : p.name_en}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            value={turn.instruct}
                            onChange={(e) => updateTurn(turn.id, { instruct: e.target.value })}
                            placeholder="male, young adult, moderate pitch"
                            className="w-full px-2.5 py-1.5 rounded-md text-xs font-mono bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-900 dark:text-amber-400 focus:outline-none focus:border-zinc-500"
                          />
                        </div>
                      ) : (
                        <div className="text-[11px] text-zinc-600 dark:text-[#A1A1AA] font-medium px-1">
                          {lang === 'id'
                            ? 'Model memilih karakter suara otomatis'
                            : 'Automatic model voice selection'}
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-3 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <select
                        value={turn.language || 'Auto'}
                        onChange={(e) => updateTurn(turn.id, { language: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-md text-xs bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-zinc-500"
                      >
                        {!languageOptions.includes(turn.language) && turn.language && (
                          <option value={turn.language}>{turn.language}</option>
                        )}
                        {languageOptions.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2 flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <input
                        type="range"
                        min={0.6}
                        max={1.4}
                        step={0.05}
                        value={turn.speed}
                        onChange={(e) =>
                          updateTurn(turn.id, { speed: parseFloat(e.target.value) })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                        title={lang === 'id' ? 'Kecepatan bicara' : 'Speaking speed'}
                      />
                      <span className="font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-300 w-9 text-right shrink-0">
                        {turn.speed.toFixed(2)}x
                      </span>
                    </div>

                    <div className="md:col-span-2 flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={2000}
                        step={50}
                        value={turn.pause_after_ms}
                        onChange={(e) =>
                          updateTurn(turn.id, {
                            pause_after_ms: parseInt(e.target.value, 10),
                          })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                        title={
                          lang === 'id'
                            ? 'Jeda hening setelah giliran (0–2000ms)'
                            : 'Silence gap after turn (0–2000ms)'
                        }
                      />
                      <span className="font-mono tabular-nums text-[10px] text-zinc-600 dark:text-zinc-300 w-12 text-right shrink-0">
                        {turn.pause_after_ms}ms
                      </span>
                    </div>
                  </div>

                  {/* Dialogue Textarea + Studio Keycap Expression Cues */}
                  <div className="space-y-2">
                    <textarea
                      ref={(node) => {
                        textareaRefs.current[turn.id] = node;
                      }}
                      value={turn.text}
                      onChange={(e) => {
                        updateTurn(turn.id, { text: e.target.value });
                        cursorMapRef.current[turn.id] = {
                          start: e.target.selectionStart ?? e.target.value.length,
                          end: e.target.selectionEnd ?? e.target.value.length,
                        };
                      }}
                      onSelect={(e) => {
                        const target = e.currentTarget;
                        cursorMapRef.current[turn.id] = {
                          start: target.selectionStart ?? turn.text.length,
                          end: target.selectionEnd ?? turn.text.length,
                        };
                      }}
                      onClick={(e) => {
                        const target = e.currentTarget;
                        cursorMapRef.current[turn.id] = {
                          start: target.selectionStart ?? turn.text.length,
                          end: target.selectionEnd ?? turn.text.length,
                        };
                      }}
                      rows={2}
                      placeholder={
                        lang === 'id'
                          ? `Tulis kalimat dialog untuk ${turn.speaker_name || 'pembicara'}...`
                          : `Write dialogue line for ${turn.speaker_name || 'speaker'}...`
                      }
                      className="w-full rounded-md p-3 text-xs sm:text-sm leading-relaxed bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
                    />

                    {quickTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-medium text-zinc-500 dark:text-[#71717A] mr-0.5">
                          {lang === 'id' ? 'Penanda:' : 'Cues:'}
                        </span>
                        {quickTags.map((tag) => (
                          <button
                            key={`${turn.id}-${tag.tag}`}
                            type="button"
                            onClick={() => insertTagAtTurn(turn, tag.tag)}
                            className="px-2 py-0.5 rounded-md font-mono text-[11px] border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:border-amber-500/60 text-zinc-700 dark:text-zinc-300 shadow-[0_1px_0_rgba(0,0,0,0.04)] transition-colors"
                          >
                            {lang === 'id' ? tag.label_id : tag.label_en}{' '}
                            <span className="text-zinc-500 dark:text-[#71717A]">{tag.tag}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleAddTurn}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-900 dark:text-[#F4F4F5] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'id' ? 'Tambah Giliran Pembicara' : 'Add Speaker Turn'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-zinc-500 dark:text-[#71717A] font-mono tabular-nums">
            {episodeMetrics.validTurns}/{turns.length}{' '}
            {lang === 'id' ? 'giliran' : 'turns'} • ~{episodeMetrics.totalSec.toFixed(1)}s
          </span>

          <button
            type="button"
            disabled={isGenerating || episodeMetrics.validTurns === 0}
            onClick={onGeneratePodcast}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-xs sm:text-sm font-semibold bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50 transition-colors"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {lang === 'id'
                    ? 'Merangkai Episode Master...'
                    : 'Rendering Master Episode...'}
                </span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {lang === 'id'
                    ? 'Generate Episode Podcast Master'
                    : 'Render Master Podcast Episode'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PodcastStudioView;
