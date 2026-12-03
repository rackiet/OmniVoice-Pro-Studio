import React, { useState, useMemo, useEffect } from 'react';
import {
  Library,
  Search,
  Star,
  Play,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  ArrowRight,
  FileText,
  Copy,
  Mic,
  Cpu,
  Loader2,
} from 'lucide-react';
import type { UILang, VoiceProfile } from '../types/studio';

export interface VoiceLibraryViewProps {
  lang: UILang;
  voices: VoiceProfile[];
  onPlaySample: (voice: VoiceProfile) => void;
  onUseVoiceInClone: (voice: VoiceProfile) => void;
  onToggleStar: (voice: VoiceProfile) => void;
  onUpdateVoice: (
    id: string,
    patch: { name?: string; description?: string; color?: string; ref_text?: string }
  ) => void;
  onDeleteVoice: (id: string) => void;
  onJumpToNewClone: () => void;
  onRetranscribeVoice?: (id: string) => Promise<void>;
}

const SWATCH_COLORS = [
  '#D97706',
  '#52525B',
  '#059669',
  '#2563EB',
  '#DC2626',
  '#7C2D12',
];

export const VoiceLibraryView: React.FC<VoiceLibraryViewProps> = ({
  lang,
  voices,
  onPlaySample,
  onUseVoiceInClone,
  onToggleStar,
  onUpdateVoice,
  onDeleteVoice,
  onJumpToNewClone,
  onRetranscribeVoice,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'starred'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editRefText, setEditRefText] = useState('');
  const [editColor, setEditColor] = useState(SWATCH_COLORS[0]);
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [retranscribingId, setRetranscribingId] = useState<string | null>(null);

  useEffect(() => {
    if (!editingId) return;
    const found = voices.find((v) => v.id === editingId);
    if (found && retranscribingId === null) {
      setEditRefText(found.ref_text || '');
    }
  }, [voices, editingId, retranscribingId]);

  const starredCount = useMemo(() => voices.filter((v) => v.starred).length, [voices]);

  const filteredVoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return voices
      .filter((v) => {
        if (filterMode === 'starred' && !v.starred) return false;
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q) ||
          v.language.toLowerCase().includes(q) ||
          v.ref_text.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [voices, query, filterMode]);

  const startEditing = (voice: VoiceProfile) => {
    setEditingId(voice.id);
    setEditName(voice.name);
    setEditDesc(voice.description || '');
    setEditRefText(voice.ref_text || '');
    setEditColor(voice.color || SWATCH_COLORS[0]);
    setConfirmDeleteId(null);
  };

  const saveEditing = (id: string) => {
    const trimmedName = editName.trim();
    if (!trimmedName) return;
    const patch: {
      name: string;
      description: string;
      color: string;
      ref_text?: string;
    } = {
      name: trimmedName,
      description: editDesc.trim(),
      color: editColor,
    };
    if (editRefText.trim()) {
      patch.ref_text = editRefText.trim();
    }
    onUpdateVoice(id, patch);
    setEditingId(null);
  };

  const handleRetranscribe = async (voiceId: string) => {
    if (!onRetranscribeVoice || retranscribingId) return;
    setRetranscribingId(voiceId);
    try {
      await onRetranscribeVoice(voiceId);
      setExpandedTranscriptId(voiceId);
    } finally {
      setRetranscribingId(null);
    }
  };

  const handleCopyRefText = async (voice: VoiceProfile) => {
    try {
      await navigator.clipboard.writeText(voice.ref_text || '');
      setCopiedId(voice.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === voice.id ? null : prev)), 1500);
    } catch {
      // ignore
    }
  };

  const formatDate = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    return d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Header & Search Toolbar */}
      <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 flex items-center justify-center">
              <Library className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-[#F4F4F5]">
                Voice Library (.pt)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#71717A]">
                {lang === 'id'
                  ? `${voices.length} profil token suara tersimpan di voices/ • Siap kloning instan`
                  : `${voices.length} cached voice prompts in voices/ • Ready for instant cloning`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onJumpToNewClone}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {lang === 'id' ? 'Rekam / Tambah Suara Baru' : 'Create Voice Profile'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Cari nama profil, bahasa, catatan, atau isi transkrip...'
                  : 'Search voice name, language, notes, or reference transcript...'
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

          <div className="inline-flex rounded-md p-0.5 bg-zinc-100 dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-[#1E1E22] text-zinc-900 dark:text-[#F4F4F5] shadow-sm'
                  : 'text-zinc-500 dark:text-[#A1A1AA]'
              }`}
            >
              {lang === 'id' ? 'Semua' : 'All'} ({voices.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('starred')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-colors ${
                filterMode === 'starred'
                  ? 'bg-white dark:bg-[#1E1E22] text-amber-700 dark:text-amber-400 shadow-sm'
                  : 'text-zinc-500 dark:text-[#A1A1AA]'
              }`}
            >
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              <span>
                {lang === 'id' ? 'Favorit' : 'Starred'} ({starredCount})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Voices Grid */}
      {filteredVoices.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 dark:border-[#2A2A2E] bg-white dark:bg-[#151518] p-10 text-center space-y-3">
          <div className="w-10 h-10 rounded-md bg-zinc-100 dark:bg-[#1E1E22] text-zinc-500 flex items-center justify-center mx-auto">
            <Mic className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-[#F4F4F5]">
            {voices.length === 0
              ? lang === 'id'
                ? 'Voice Library Kosong'
                : 'Voice Library is Empty'
              : lang === 'id'
              ? 'Tidak Ada Profil yang Cocok'
              : 'No Matching Profiles'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-[#71717A] max-w-md mx-auto">
            {voices.length === 0
              ? lang === 'id'
                ? 'Rekam mikrofon atau unggah klip referensi di panel Voice Clone, lalu simpan sebagai profil .pt.'
                : 'Record or upload a reference sample in Voice Clone and save it as a reusable .pt profile.'
              : lang === 'id'
              ? 'Ubah kata kunci pencarian atau tampilkan Semua suara.'
              : 'Adjust your search query or switch back to All voices.'}
          </p>
          {voices.length === 0 && (
            <button
              type="button"
              onClick={onJumpToNewClone}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {lang === 'id' ? 'Buat Profil Suara Pertama' : 'Create First Voice Profile'}
              </span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredVoices.map((voice) => {
            const isEditing = editingId === voice.id;
            const isTranscriptOpen = expandedTranscriptId === voice.id;
            const isConfirmingDelete = confirmDeleteId === voice.id;
            const bars =
              voice.peaks && voice.peaks.length > 0
                ? voice.peaks.slice(0, 44)
                : Array.from({ length: 36 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.35)));

            return (
              <div
                key={voice.id}
                className="group rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] hover:border-zinc-300 dark:hover:border-[#34343A] transition-colors flex flex-col justify-between overflow-hidden"
              >
                <div
                  className="h-1 w-full"
                  style={{ backgroundColor: voice.color || '#52525B' }}
                />

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-md shrink-0 flex items-center justify-center text-white font-mono font-bold text-xs"
                          style={{
                            backgroundColor: isEditing
                              ? editColor
                              : voice.color || '#52525B',
                          }}
                        >
                          {(isEditing ? editName || voice.name : voice.name)
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-zinc-900 dark:text-[#F4F4F5] truncate">
                            {voice.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] font-mono tabular-nums text-zinc-500 dark:text-[#71717A]">
                            <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#1E1E22] text-zinc-700 dark:text-zinc-300">
                              {voice.language || 'Auto'}
                            </span>
                            <span>{voice.duration.toFixed(1)}s</span>
                            {voice.created_at && <span>• {formatDate(voice.created_at)}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleStar(voice)}
                          title={lang === 'id' ? 'Tandai favorit' : 'Toggle star'}
                          className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-[#1E1E22] transition-colors"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              voice.starred
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-zinc-400 hover:text-amber-500'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingId(null) : startEditing(voice))}
                          title={lang === 'id' ? 'Edit nama & transkrip' : 'Edit name & transcript'}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#1E1E22] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId(isConfirmingDelete ? null : voice.id)
                          }
                          title={lang === 'id' ? 'Hapus suara' : 'Delete voice'}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Editor */}
                    {isEditing ? (
                      <div className="rounded-md border border-zinc-300 dark:border-[#2E2E34] bg-[#FAFAFA] dark:bg-[#111113] p-3 space-y-2.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder={lang === 'id' ? 'Nama suara' : 'Voice name'}
                          className="w-full px-2.5 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                        />
                        <input
                          type="text"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder={lang === 'id' ? 'Deskripsi singkat...' : 'Short notes...'}
                          className="w-full px-2.5 py-1.5 rounded-md text-xs bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                        />
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <label className="text-[10px] font-semibold text-zinc-600 dark:text-[#A1A1AA]">
                              {lang === 'id'
                                ? 'Transkrip Referensi (.pt)'
                                : 'Reference Transcript (.pt)'}
                            </label>
                            {onRetranscribeVoice && (
                              <button
                                type="button"
                                disabled={retranscribingId === voice.id}
                                onClick={() => handleRetranscribe(voice.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-800 dark:text-zinc-200 disabled:opacity-50 transition-colors"
                              >
                                {retranscribingId === voice.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Cpu className="w-3 h-3" />
                                )}
                                <span>
                                  {lang === 'id' ? 'Auto-Transkrip Ulang' : 'Auto Re-Transcribe'}
                                </span>
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            value={editRefText}
                            onChange={(e) => setEditRefText(e.target.value)}
                            placeholder={
                              lang === 'id'
                                ? 'Tulis persis sesuai ucapan di sample.wav...'
                                : 'Match exact words spoken in sample.wav...'
                            }
                            className="w-full px-2.5 py-1.5 rounded-md text-xs leading-relaxed bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                          />
                        </div>
                        <div className="flex items-center justify-between pt-0.5">
                          <div className="flex items-center gap-1.5">
                            {SWATCH_COLORS.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => setEditColor(hex)}
                                className={`w-4 h-4 rounded-sm transition-transform ${
                                  editColor === hex
                                    ? 'scale-125 ring-2 ring-zinc-900 dark:ring-zinc-100'
                                    : 'opacity-70 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1 rounded text-zinc-400 hover:text-zinc-700"
                            >
                              <X className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditing(voice.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{lang === 'id' ? 'Simpan' : 'Save'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      voice.description && (
                        <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] line-clamp-2">
                          {voice.description}
                        </p>
                      )
                    )}

                    {/* Delete Confirmation */}
                    {isConfirmingDelete && (
                      <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="text-red-700 dark:text-red-300 font-medium">
                          {lang === 'id'
                            ? 'Hapus permanen profil .pt ini?'
                            : 'Delete this .pt voice permanently?'}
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
                              onDeleteVoice(voice.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-semibold text-[11px]"
                          >
                            {lang === 'id' ? 'Hapus' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Waveform Sample Preview */}
                    <div
                      onClick={() => onPlaySample(voice)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onPlaySample(voice);
                        }
                      }}
                      className="rounded-md p-2.5 bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] hover:border-zinc-400 dark:hover:border-[#36363C] cursor-pointer flex items-center gap-2.5 transition-colors"
                    >
                      <div className="w-7 h-7 rounded shrink-0 flex items-center justify-center bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </div>
                      <div className="flex-1 h-6 flex items-center gap-[2px]">
                        {bars.map((amp, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-[1px]"
                            style={{
                              height: `${Math.max(18, Math.min(100, amp * 100))}%`,
                              backgroundColor: voice.color || '#D97706',
                              opacity: 0.72,
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Reference Transcript Viewer + Re-Transcribe */}
                    {(voice.ref_text || onRetranscribeVoice) && (
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {voice.ref_text ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTranscriptId(isTranscriptOpen ? null : voice.id)
                              }
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-100"
                            >
                              <FileText className="w-3 h-3" />
                              <span>
                                {isTranscriptOpen
                                  ? lang === 'id'
                                    ? 'Sembunyikan Transkrip'
                                    : 'Hide Transcript'
                                  : lang === 'id'
                                  ? 'Lihat Transkrip Referensi'
                                  : 'View Reference Transcript'}
                              </span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-zinc-400">
                              {lang === 'id' ? 'Belum ada transkrip' : 'No transcript set'}
                            </span>
                          )}

                          {onRetranscribeVoice && (
                            <button
                              type="button"
                              disabled={retranscribingId === voice.id}
                              onClick={() => handleRetranscribe(voice.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-700 dark:text-zinc-300 disabled:opacity-50 transition-colors"
                              title={
                                lang === 'id'
                                  ? 'Transkrip ulang sample.wav & perbarui prompt.pt'
                                  : 'Re-transcribe sample.wav & sync prompt.pt'
                              }
                            >
                              {retranscribingId === voice.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Cpu className="w-3 h-3" />
                              )}
                              <span>
                                {lang === 'id' ? 'Auto-Transkrip Ulang' : 'Auto Re-Transcribe'}
                              </span>
                            </button>
                          )}
                        </div>

                        {isTranscriptOpen && voice.ref_text && (
                          <div className="mt-1.5 p-2.5 rounded-md bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-[11px] text-zinc-700 dark:text-zinc-300 relative pr-14 leading-relaxed">
                            “{voice.ref_text}”
                            <div className="absolute top-2 right-2 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEditing(voice)}
                                title={lang === 'id' ? 'Edit transkrip' : 'Edit transcript'}
                                className="text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyRefText(voice)}
                                title={lang === 'id' ? 'Salin transkrip' : 'Copy transcript'}
                                className="text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                              >
                                {copiedId === voice.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-2.5 border-t border-zinc-200 dark:border-[#242428] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onPlaySample(voice)}
                      className="px-3 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-800 dark:text-zinc-200 transition-colors"
                    >
                      {lang === 'id' ? 'Putar Sampel' : 'Play Sample'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onUseVoiceInClone(voice)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white transition-colors"
                    >
                      <span>{lang === 'id' ? 'Pakai Suara Ini' : 'Use Voice'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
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

export default VoiceLibraryView;
