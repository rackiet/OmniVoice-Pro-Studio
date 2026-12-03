import React, { useState, useMemo, useRef } from 'react';
import {
  History,
  Search,
  FolderOpen,
  Play,
  Pause,
  Star,
  Download,
  RotateCcw,
  Trash2,
  Pencil,
  Check,
  X,
  Columns2,
  Clock,
  Zap,
  ListMusic,
} from 'lucide-react';
import type { UILang, HistoryItem } from '../types/studio';

export interface HistoryGalleryViewProps {
  lang: UILang;
  items: HistoryItem[];
  activeTrackId: string | null;
  isPlaying: boolean;
  onPlayItem: (item: HistoryItem) => void;
  onRemixItem: (item: HistoryItem) => void;
  onToggleStar: (item: HistoryItem) => void;
  onRenameItem: (id: string, title: string) => void;
  onDeleteItem: (id: string) => void;
  onExportItem: (item: HistoryItem, format: 'wav' | 'mp3' | 'flac' | 'ogg') => void;
  onOpenFolder: () => void;
}

type ModeFilter = 'all' | 'clone' | 'design' | 'auto' | 'podcast' | 'starred';
const EXPORT_FORMATS: ('wav' | 'mp3' | 'flac' | 'ogg')[] = ['wav', 'mp3', 'flac', 'ogg'];

const MODE_LABELS: Record<HistoryItem['mode'], string> = {
  clone: 'CLONE',
  design: 'DESIGN',
  auto: 'AUTO',
  podcast: 'PODCAST',
};

export const HistoryGalleryView: React.FC<HistoryGalleryViewProps> = ({
  lang,
  items,
  activeTrackId,
  isPlaying,
  onPlayItem,
  onRemixItem,
  onToggleStar,
  onRenameItem,
  onDeleteItem,
  onExportItem,
  onOpenFolder,
}) => {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedSegmentsId, setExpandedSegmentsId] = useState<string | null>(null);

  const [showCompare, setShowCompare] = useState(false);
  const [slotAId, setSlotAId] = useState<string | null>(null);
  const [slotBId, setSlotBId] = useState<string | null>(null);
  const audioARef = useRef<HTMLAudioElement | null>(null);
  const audioBRef = useRef<HTMLAudioElement | null>(null);

  const slotA = useMemo(() => items.find((i) => i.id === slotAId) || null, [items, slotAId]);
  const slotB = useMemo(() => items.find((i) => i.id === slotBId) || null, [items, slotBId]);

  const counts = useMemo(() => {
    return {
      all: items.length,
      clone: items.filter((i) => i.mode === 'clone').length,
      design: items.filter((i) => i.mode === 'design').length,
      auto: items.filter((i) => i.mode === 'auto').length,
      podcast: items.filter((i) => i.mode === 'podcast').length,
      starred: items.filter((i) => i.starred).length,
    };
  }, [items]);

  const totalAudioSeconds = useMemo(
    () => items.reduce((acc, cur) => acc + (cur.duration || 0), 0),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (modeFilter === 'starred' && !item.starred) return false;
      if (modeFilter !== 'all' && modeFilter !== 'starred' && item.mode !== modeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.text.toLowerCase().includes(q) ||
        item.filename.toLowerCase().includes(q) ||
        item.voice_label.toLowerCase().includes(q) ||
        (item.instruct || '').toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q)
      );
    });
  }, [items, query, modeFilter]);

  const assignSlot = (slot: 'A' | 'B', item: HistoryItem) => {
    if (slot === 'A') {
      setSlotAId((prev) => (prev === item.id ? null : item.id));
    } else {
      setSlotBId((prev) => (prev === item.id ? null : item.id));
    }
    setShowCompare(true);
  };

  const commitRename = (id: string) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      onRenameItem(id, trimmed);
    }
    setEditingId(null);
  };

  const formatTimestamp = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filterPills: { key: ModeFilter; label_id: string; label_en: string; count: number }[] = [
    { key: 'all', label_id: 'Semua', label_en: 'All', count: counts.all },
    { key: 'clone', label_id: 'Clone', label_en: 'Clone', count: counts.clone },
    { key: 'design', label_id: 'Design', label_en: 'Design', count: counts.design },
    { key: 'auto', label_id: 'Auto', label_en: 'Auto', count: counts.auto },
    { key: 'podcast', label_id: 'Podcast', label_en: 'Podcast', count: counts.podcast },
    { key: 'starred', label_id: 'Favorit ★', label_en: 'Starred ★', count: counts.starred },
  ];

  return (
    <div className="space-y-4">
      {/* Top Archive Header */}
      <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-[#F4F4F5]">
                {lang === 'id' ? 'Arsip Rekaman (hasil/)' : 'Output Archive (hasil/)'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#71717A] font-mono tabular-nums">
                {lang === 'id'
                  ? `${items.length} file tersimpan • Total ${totalAudioSeconds.toFixed(1)}s`
                  : `${items.length} saved takes • ${totalAudioSeconds.toFixed(1)}s total`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompare((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                showCompare || slotA || slotB
                  ? 'border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  : 'border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Komparasi A/B' : 'A/B Compare'}</span>
              {(slotA || slotB) && (
                <span className="px-1.5 py-0.2 rounded bg-amber-500 text-zinc-950 font-mono text-[10px] font-bold">
                  {(slotA ? 'A' : '') + (slotB ? 'B' : '')}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenFolder}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Buka Folder hasil/' : 'Open hasil/ Folder'}</span>
            </button>
          </div>
        </div>

        {/* Search + Filter Pills */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Cari judul rekaman, isi naskah, nama file .wav, atau suara...'
                  : 'Search take title, script text, .wav filename, or voice...'
              }
              className="w-full pl-8 pr-8 py-1.5 rounded-md text-xs bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-md bg-zinc-100 dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428]">
            {filterPills.map((pill) => {
              const active = modeFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setModeFilter(pill.key)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white dark:bg-[#1E1E22] text-zinc-900 dark:text-[#F4F4F5] shadow-sm font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {lang === 'id' ? pill.label_id : pill.label_en}{' '}
                  <span className="font-mono tabular-nums text-[10px] opacity-75">
                    ({pill.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Side-by-Side A/B Audio Comparator */}
      {(showCompare || slotA || slotB) && (
        <div className="rounded-lg border border-zinc-300 dark:border-[#2E2E34] bg-white dark:bg-[#151518] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5]">
              <Columns2 className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {lang === 'id'
                  ? 'Komparasi Audio A/B (Klik tombol [A] atau [B] pada kartu)'
                  : 'Side-by-Side A/B Audio Comparison (Click [A] or [B] on any card)'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {(slotA || slotB) && (
                <button
                  type="button"
                  onClick={() => {
                    setSlotAId(null);
                    setSlotBId(null);
                  }}
                  className="text-[11px] font-medium text-zinc-500 hover:text-red-600"
                >
                  {lang === 'id' ? 'Kosongkan' : 'Clear'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCompare(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {([
              { label: 'SLOT A', item: slotA, audioRef: audioARef },
              { label: 'SLOT B', item: slotB, audioRef: audioBRef },
            ] as const).map(({ label, item, audioRef }) => (
              <div
                key={label}
                className="rounded-md border border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#0B0B0C] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950">
                    {label}
                  </span>
                  {item && (
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-[#A1A1AA]">
                      {item.duration.toFixed(2)}s • RTF {item.rtf ? item.rtf.toFixed(2) : '—'}x •{' '}
                      {item.mode.toUpperCase()}
                    </span>
                  )}
                </div>

                {item ? (
                  <>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-[#71717A] line-clamp-1">
                      {item.voice_label} {item.instruct ? `• ${item.instruct}` : ''}
                    </div>
                    <audio
                      ref={audioRef}
                      controls
                      src={item.audio_url}
                      preload="metadata"
                      className="w-full h-8"
                    />
                  </>
                ) : (
                  <div className="py-5 text-center text-xs text-zinc-400">
                    {lang === 'id'
                      ? `Kosong — klik [${label.slice(-1)}] pada rekaman di bawah`
                      : `Empty — click [${label.slice(-1)}] on any take card below`}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 dark:border-[#2A2A2E] bg-white dark:bg-[#151518] p-10 text-center space-y-2.5">
          <History className="w-7 h-7 text-zinc-400 mx-auto" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-[#F4F4F5]">
            {items.length === 0
              ? lang === 'id'
                ? 'Belum Ada Rekaman di hasil/'
                : 'No Output Files in hasil/ Yet'
              : lang === 'id'
              ? 'Tidak Ada Rekaman yang Cocok'
              : 'No Matching Takes'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-[#71717A] max-w-md mx-auto">
            {items.length === 0
              ? lang === 'id'
                ? 'Setiap hasil sintesis dari Voice Clone, Voice Design, Auto, atau Podcast otomatis terindeks di sini.'
                : 'Every synthesized audio file is automatically saved and indexed here.'
              : lang === 'id'
              ? 'Ubah kata kunci pencarian atau pilih filter Semua.'
              : 'Try adjusting your search query or filter selection.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const isActive = activeTrackId === item.id;
            const isTrackPlaying = isActive && isPlaying;
            const isEditing = editingId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isSegmentsOpen = expandedSegmentsId === item.id;
            const bars =
              item.peaks && item.peaks.length > 0
                ? item.peaks.slice(0, 56)
                : Array.from({ length: 44 }, (_, i) => 0.2 + 0.6 * Math.abs(Math.sin(i * 0.29)));

            return (
              <div
                key={item.id}
                className={`rounded-lg border p-4 transition-colors flex flex-col justify-between gap-3 ${
                  isActive
                    ? 'border-amber-500 bg-white dark:bg-[#17171B]'
                    : 'border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] hover:border-zinc-300 dark:hover:border-[#323238]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onPlayItem(item)}
                        className={`w-9 h-9 rounded-md shrink-0 flex items-center justify-center transition-colors ${
                          isTrackPlaying
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white'
                        }`}
                        title={lang === 'id' ? 'Putar / Jeda' : 'Play / Pause'}
                      >
                        {isTrackPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename(item.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              className="flex-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-400 text-zinc-900 dark:text-[#F4F4F5] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitRename(item.id)}
                              className="p-1 text-emerald-500 hover:bg-emerald-500/10 rounded"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1 text-zinc-400 hover:text-zinc-600 rounded"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-bold text-zinc-900 dark:text-[#F4F4F5] truncate">
                              {item.title}
                            </h3>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditTitle(item.title);
                              }}
                              title={lang === 'id' ? 'Ubah judul' : 'Rename take'}
                              className="p-1 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 shrink-0"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 mt-1 font-mono tabular-nums text-[10px]">
                          <span className="px-1.5 py-0.5 rounded border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1E1E22] font-semibold text-zinc-700 dark:text-zinc-300">
                            {MODE_LABELS[item.mode] || 'AUDIO'}
                          </span>
                          <span className="font-sans text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] truncate max-w-[160px]">
                            {item.voice_label}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#1A1A1E] text-zinc-600 dark:text-zinc-400">
                            {item.language || 'Auto'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#1A1A1E] text-zinc-700 dark:text-zinc-300">
                            <Clock className="w-2.5 h-2.5 text-amber-500" />
                            {item.duration.toFixed(1)}s
                          </span>
                          {item.rtf > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#1A1A1E] text-zinc-700 dark:text-zinc-300">
                              <Zap className="w-2.5 h-2.5 text-emerald-500" />
                              RTF {item.rtf.toFixed(2)}x
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Slot A/B + Star + Delete */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => assignSlot('A', item)}
                        title={lang === 'id' ? 'Masukkan ke Slot A' : 'Assign to Slot A'}
                        className={`w-6 h-6 rounded font-mono text-[10px] font-bold border transition-colors ${
                          slotAId === item.id
                            ? 'border-amber-500 bg-amber-500 text-zinc-950'
                            : 'border-zinc-200 dark:border-[#2A2A2E] text-zinc-500 hover:border-zinc-400'
                        }`}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        onClick={() => assignSlot('B', item)}
                        title={lang === 'id' ? 'Masukkan ke Slot B' : 'Assign to Slot B'}
                        className={`w-6 h-6 rounded font-mono text-[10px] font-bold border transition-colors ${
                          slotBId === item.id
                            ? 'border-amber-500 bg-amber-500 text-zinc-950'
                            : 'border-zinc-200 dark:border-[#2A2A2E] text-zinc-500 hover:border-zinc-400'
                        }`}
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleStar(item)}
                        className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-[#1E1E22]"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            item.starred
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-zinc-400 hover:text-amber-500'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId(isConfirmingDelete ? null : item.id)
                        }
                        className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-red-700 dark:text-red-300 font-medium">
                        {lang === 'id'
                          ? `Hapus ${item.filename} dari hasil/?`
                          : `Delete ${item.filename} from hasil/?`}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded bg-white dark:bg-[#1E1E22] text-zinc-700 dark:text-zinc-200 text-[11px]"
                        >
                          {lang === 'id' ? 'Batal' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteItem(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold text-[11px]"
                        >
                          {lang === 'id' ? 'Hapus' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Precision Waveform Strip */}
                  <div
                    onClick={() => onPlayItem(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayItem(item);
                      }
                    }}
                    className="h-8 px-2.5 rounded-md bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] flex items-center gap-[2px] cursor-pointer hover:border-zinc-400 dark:hover:border-[#36363C] transition-colors"
                  >
                    {bars.map((amp, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-[1px]"
                        style={{
                          height: `${Math.max(16, Math.min(100, amp * 100))}%`,
                          backgroundColor: isActive
                            ? '#E59934'
                            : 'rgba(113, 113, 122, 0.45)',
                        }}
                      />
                    ))}
                  </div>

                  {item.text && (
                    <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] line-clamp-2 leading-relaxed">
                      “{item.text}”
                    </p>
                  )}

                  {item.segments && item.segments.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSegmentsId(isSegmentsOpen ? null : item.id)
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-100 underline"
                      >
                        <ListMusic className="w-3.5 h-3.5" />
                        <span>
                          {isSegmentsOpen
                            ? lang === 'id'
                              ? 'Tutup Segmen Dialog'
                              : 'Hide Episode Segments'
                            : lang === 'id'
                            ? `Lihat ${item.segments.length} Segmen Pembicara`
                            : `View ${item.segments.length} Speaker Segments`}
                        </span>
                      </button>

                      {isSegmentsOpen && (
                        <div className="mt-1.5 space-y-1 p-2.5 rounded-md bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] max-h-36 overflow-y-auto">
                          {item.segments.map((seg) => (
                            <div
                              key={`${item.id}-seg-${seg.turn_index}`}
                              className="flex items-start gap-2 text-[11px]"
                            >
                              <span className="font-mono tabular-nums text-[10px] text-amber-600 dark:text-amber-400 shrink-0">
                                {seg.start_sec.toFixed(1)}s–{seg.end_sec.toFixed(1)}s
                              </span>
                              <span className="font-semibold text-zinc-800 dark:text-zinc-200 shrink-0">
                                {seg.speaker_name}:
                              </span>
                              <span className="text-zinc-600 dark:text-[#A1A1AA] line-clamp-1">
                                {seg.text}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Card Action Bar */}
                <div className="pt-2.5 border-t border-zinc-200 dark:border-[#242428] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRemixItem(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-800 dark:text-zinc-200 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>
                        {lang === 'id'
                          ? 'Muat Pengaturan ke Studio (Remix)'
                          : 'Load to Studio (Remix)'}
                      </span>
                    </button>

                    <span className="hidden sm:inline text-[10px] font-mono tabular-nums text-zinc-400 dark:text-[#71717A]">
                      {formatTimestamp(item.created_at)}
                    </span>
                  </div>

                  {/* Multi-Format Export Keycaps */}
                  <div className="flex items-center gap-1">
                    <Download className="w-3.5 h-3.5 text-zinc-400 mr-0.5" />
                    {EXPORT_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onExportItem(item, fmt)}
                        title={`${lang === 'id' ? 'Unduh sebagai' : 'Export as'} .${fmt.toUpperCase()}`}
                        className="px-2 py-0.5 rounded font-mono text-[10px] font-semibold uppercase border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:border-amber-500/60 hover:text-zinc-900 dark:hover:text-zinc-100 text-zinc-700 dark:text-zinc-300 transition-colors"
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default HistoryGalleryView;
