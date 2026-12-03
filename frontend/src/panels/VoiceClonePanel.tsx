import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Mic,
  Square,
  Upload,
  Play,
  Volume2,
  BookmarkPlus,
  Check,
  Star,
  Library,
  AudioLines,
  Loader2,
  Cpu,
  Sliders,
  ChevronDown,
  X,
  FileAudio,
  AlertTriangle,
} from 'lucide-react';
import type { UILang, VoiceProfile, StagedAudio } from '../types/studio';
import { WaveformTrimmer } from './WaveformTrimmer';

export interface VoiceClonePanelProps {
  lang: UILang;
  voices: VoiceProfile[];
  selectedVoiceId: string | null;
  onSelectVoice: (id: string | null) => void;
  stagedAudio: StagedAudio | null;
  isUploading: boolean;
  onUploadFile: (file: File) => Promise<void>;
  isRecording: boolean;
  recordSeconds: number;
  recordLevel: number;
  onStartRecording: () => void;
  onStopRecording: () => void;
  trimStart: number;
  trimEnd: number;
  onChangeTrim: (s: number, e: number) => void;
  refText: string;
  onChangeRefText: (v: string) => void;
  isTranscribing: boolean;
  onAutoTranscribe: () => Promise<void>;
  onSaveVoiceProfile: (payload: {
    name: string;
    description: string;
    language: string;
    color: string;
  }) => Promise<void>;
  isSavingVoice: boolean;
  cloneInstruct: string;
  onChangeCloneInstruct: (v: string) => void;
  onPreviewUrl?: (url: string, label: string) => void;
}

const SWATCH_COLORS = [
  '#D97706',
  '#52525B',
  '#059669',
  '#2563EB',
  '#DC2626',
  '#7C2D12',
];

const BOOSTER_CHIPS: { value: string; label_id: string; label_en: string }[] = [
  { value: 'whisper', label_id: 'Berbisik (Whisper)', label_en: 'Whisper' },
  { value: 'low pitch', label_id: 'Nada Rendah', label_en: 'Low Pitch' },
  { value: 'moderate pitch', label_id: 'Nada Natural', label_en: 'Moderate Pitch' },
  { value: 'high pitch', label_id: 'Nada Tinggi', label_en: 'High Pitch' },
];

export const VoiceClonePanel: React.FC<VoiceClonePanelProps> = ({
  lang,
  voices,
  selectedVoiceId,
  onSelectVoice,
  stagedAudio,
  isUploading,
  onUploadFile,
  isRecording,
  recordSeconds,
  recordLevel,
  onStartRecording,
  onStopRecording,
  trimStart,
  trimEnd,
  onChangeTrim,
  refText,
  onChangeRefText,
  isTranscribing,
  onAutoTranscribe,
  onSaveVoiceProfile,
  isSavingVoice,
  cloneInstruct,
  onChangeCloneInstruct,
  onPreviewUrl,
}) => {
  const [activeTab, setActiveTab] = useState<'library' | 'upload'>(() =>
    selectedVoiceId ? 'library' : 'upload'
  );
  const [isDragging, setIsDragging] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [showSaveDrawer, setShowSaveDrawer] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileDesc, setProfileDesc] = useState('');
  const [profileLang, setProfileLang] = useState('id');
  const [profileColor, setProfileColor] = useState(SWATCH_COLORS[0]);
  const [showBooster, setShowBooster] = useState(() => Boolean(cloneInstruct));
  const [localPreviewId, setLocalPreviewId] = useState<string | null>(null);
  const [trimDirty, setTrimDirty] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localAudioRef = useRef<HTMLAudioElement | null>(null);
  const prevVoiceIdRef = useRef<string | null>(selectedVoiceId);
  const prevStagedIdRef = useRef<string | null>(stagedAudio?.temp_audio_id ?? null);

  useEffect(() => {
    if (selectedVoiceId && selectedVoiceId !== prevVoiceIdRef.current) {
      setActiveTab('library');
      setShowSaveDrawer(false);
      setProfileName('');
      setProfileDesc('');
    }
    prevVoiceIdRef.current = selectedVoiceId;
  }, [selectedVoiceId]);

  useEffect(() => {
    const nextId = stagedAudio?.temp_audio_id ?? null;
    if (nextId && nextId !== prevStagedIdRef.current) {
      setActiveTab('upload');
      setTrimDirty(false);
    }
    prevStagedIdRef.current = nextId;
  }, [stagedAudio?.temp_audio_id]);

  const handleTrimChange = (s: number, e: number) => {
    if (
      refText.trim().length > 0 &&
      (Math.abs(s - trimStart) > 0.01 || Math.abs(e - trimEnd) > 0.01)
    ) {
      setTrimDirty(true);
    }
    onChangeTrim(s, e);
  };

  const handleAutoTranscribeClick = async () => {
    setTrimDirty(false);
    await onAutoTranscribe();
  };

  const sortedVoices = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    const filtered = voices.filter((v) => {
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.language.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      if (a.starred !== b.starred) return a.starred ? -1 : 1;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [voices, libraryQuery]);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectVoice(null);
      await onUploadFile(file);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectVoice(null);
      await onUploadFile(file);
    }
    e.target.value = '';
  };

  const handlePlayVoiceSample = (e: React.MouseEvent, voice: VoiceProfile) => {
    e.stopPropagation();
    if (onPreviewUrl) {
      onPreviewUrl(voice.sample_url, voice.name);
      return;
    }
    const audio = localAudioRef.current;
    if (!audio) return;
    if (localPreviewId === voice.id && !audio.paused) {
      audio.pause();
      setLocalPreviewId(null);
      return;
    }
    audio.src = voice.sample_url;
    setLocalPreviewId(voice.id);
    audio.play().catch(() => setLocalPreviewId(null));
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim() || isSavingVoice) return;
    await onSaveVoiceProfile({
      name: profileName.trim(),
      description: profileDesc.trim(),
      language: profileLang.trim() || 'Auto',
      color: profileColor,
    });
  };

  const formatRecTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
  };

  const dbEstimate = useMemo(() => {
    if (!isRecording || recordLevel <= 0.001) return -60;
    return Math.max(-60, Math.min(0, Math.round(20 * Math.log10(recordLevel))));
  }, [isRecording, recordLevel]);

  return (
    <div
      data-tour="voice-clone"
      className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] overflow-hidden transition-colors"
    >
      <audio
        ref={localAudioRef}
        onEnded={() => setLocalPreviewId(null)}
        className="hidden"
      />

      {/* Panel Header + Segmented Switcher */}
      <div className="p-4 border-b border-zinc-200 dark:border-[#242428] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-[#1E1E22] border border-zinc-200 dark:border-[#2C2C32] flex items-center justify-center text-zinc-700 dark:text-zinc-300">
              <AudioLines className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-[#F4F4F5]">
                {lang === 'id' ? 'Sumber Referensi Suara' : 'Voice Reference Source'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-[#71717A]">
                {lang === 'id'
                  ? 'Pilih profil .pt tersimpan atau rekam/unggah sampel 3–10 detik'
                  : 'Select a cached .pt voice profile or record/upload a 3–10s reference clip'}
              </p>
            </div>
          </div>

          {selectedVoiceId && activeTab === 'library' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] text-zinc-800 dark:text-zinc-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {lang === 'id' ? 'Profil .pt Aktif' : '.pt Profile Active'}
            </span>
          )}
        </div>

        {/* Segmented Mode Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 rounded-md bg-zinc-100 dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428]">
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              activeTab === 'library'
                ? 'bg-white dark:bg-[#1E1E22] text-zinc-900 dark:text-[#F4F4F5] shadow-sm border border-zinc-200/80 dark:border-[#2E2E34]'
                : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Library className="w-3.5 h-3.5" />
            <span>
              {lang === 'id' ? 'Pilih dari Voice Library' : 'Choose from Voice Library'}
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums bg-zinc-200/70 dark:bg-[#27272C] text-zinc-700 dark:text-zinc-300">
              {voices.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('upload');
              if (stagedAudio) {
                onSelectVoice(null);
              }
            }}
            className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              activeTab === 'upload'
                ? 'bg-white dark:bg-[#1E1E22] text-zinc-900 dark:text-[#F4F4F5] shadow-sm border border-zinc-200/80 dark:border-[#2E2E34]'
                : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>
              {lang === 'id' ? 'Rekam / Upload Referensi Baru' : 'Record / Upload New Reference'}
            </span>
            {stagedAudio && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {activeTab === 'library' ? (
          <div className="space-y-3">
            {voices.length > 3 && (
              <div className="relative">
                <input
                  type="text"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder={
                    lang === 'id'
                      ? 'Cari nama suara atau bahasa di Library...'
                      : 'Filter saved voices by name or language...'
                  }
                  className="w-full px-3 py-2 text-xs rounded-md bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
                />
                {libraryQuery && (
                  <button
                    type="button"
                    onClick={() => setLibraryQuery('')}
                    className="absolute right-2.5 top-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {sortedVoices.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-300 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#111113] p-6 text-center space-y-2.5">
                <div className="w-9 h-9 rounded-md bg-zinc-200/70 dark:bg-[#1E1E22] text-zinc-600 dark:text-zinc-300 flex items-center justify-center mx-auto">
                  <BookmarkPlus className="w-4 h-4" />
                </div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5]">
                  {voices.length === 0
                    ? lang === 'id'
                      ? 'Belum Ada Profil Suara Tersimpan (.pt)'
                      : 'No Saved Voice Profiles (.pt) Yet'
                    : lang === 'id'
                    ? 'Tidak ada suara yang cocok'
                    : 'No matching voice profiles'}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-[#71717A] max-w-md mx-auto">
                  {lang === 'id'
                    ? 'Unggah atau rekam suara referensi 3–10 detik, lalu simpan sebagai profil .pt untuk pemakaian instan tanpa transkripsi ulang.'
                    : 'Upload or record a 3–10s reference clip and save it as a .pt profile for instant reuse.'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'id' ? 'Rekam / Upload Suara Pertama' : 'Record / Upload First Voice'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[290px] overflow-y-auto pr-1">
                {sortedVoices.map((voice) => {
                  const isSelected = selectedVoiceId === voice.id;
                  const isPreviewing = localPreviewId === voice.id;
                  const bars =
                    voice.peaks && voice.peaks.length > 0
                      ? voice.peaks.slice(0, 28)
                      : [0.3, 0.6, 0.8, 0.4, 0.7, 0.5, 0.9, 0.4, 0.6, 0.3];

                  return (
                    <div
                      key={voice.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectVoice(isSelected ? null : voice.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectVoice(isSelected ? null : voice.id);
                        }
                      }}
                      className={`group relative rounded-lg p-3 text-left border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/[0.06] dark:bg-amber-500/[0.08]'
                          : 'border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] hover:border-zinc-400 dark:hover:border-[#36363C]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-8 h-8 rounded-md shrink-0 flex items-center justify-center text-white font-mono font-bold text-xs"
                            style={{ backgroundColor: voice.color || '#52525B' }}
                          >
                            {voice.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5] truncate">
                                {voice.name}
                              </span>
                              {voice.starred && (
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                              )}
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-zinc-200/80 dark:bg-[#1E1E22] text-zinc-700 dark:text-zinc-300">
                                {voice.language || 'Auto'}
                              </span>
                              <span className="text-[10px] font-mono tabular-nums text-zinc-500 dark:text-[#71717A]">
                                {voice.duration.toFixed(1)}s • .pt
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handlePlayVoiceSample(e, voice)}
                          title={lang === 'id' ? 'Putar sampel suara' : 'Play voice sample'}
                          className={`w-7 h-7 rounded-md shrink-0 flex items-center justify-center border transition-colors ${
                            isPreviewing
                              ? 'border-amber-500 bg-amber-500 text-zinc-950'
                              : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#1A1A1E] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#242429]'
                          }`}
                        >
                          {isPreviewing ? (
                            <Volume2 className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3 h-3 fill-current ml-0.5" />
                          )}
                        </button>
                      </div>

                      <div className="mt-2.5 h-5 flex items-center gap-[2px]">
                        {bars.map((amp, idx) => (
                          <div
                            key={idx}
                            className="flex-1 rounded-sm transition-colors"
                            style={{
                              height: `${Math.max(18, Math.min(100, amp * 100))}%`,
                              backgroundColor: isSelected
                                ? '#E59934'
                                : 'rgba(113, 113, 122, 0.35)',
                            }}
                          />
                        ))}
                      </div>

                      {voice.description && (
                        <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-[#71717A] line-clamp-1">
                          {voice.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Dropzone + Studio Mic Recorder */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className={`rounded-lg p-3.5 border border-dashed cursor-pointer transition-colors flex flex-col items-center justify-center text-center min-h-[108px] ${
                  isDragging
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-zinc-300 dark:border-[#2E2E34] bg-[#FAFAFA] dark:bg-[#111113] hover:border-zinc-400 dark:hover:border-zinc-500'
                }`}
              >
                {isUploading ? (
                  <div className="flex flex-col items-center gap-2 text-zinc-700 dark:text-zinc-200">
                    <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
                    <span className="text-xs font-medium">
                      {lang === 'id' ? 'Memproses gelombang audio...' : 'Analyzing audio waveform...'}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="w-8 h-8 rounded-md bg-zinc-200/70 dark:bg-[#1E1E22] text-zinc-700 dark:text-zinc-300 flex items-center justify-center mb-1.5">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5]">
                      {lang === 'id'
                        ? 'Klik atau Seret File Audio Referensi'
                        : 'Click or Drop Reference Audio'}
                    </div>
                    <div className="text-[10px] text-zinc-500 dark:text-[#71717A] mt-0.5 font-mono">
                      WAV • MP3 • FLAC • OGG (3–10s)
                    </div>
                  </>
                )}
              </div>

              {/* Studio Mic Recorder */}
              <div
                className={`rounded-lg p-3.5 border transition-colors flex flex-col justify-between min-h-[108px] ${
                  isRecording
                    ? 'border-red-500/70 bg-red-500/[0.05]'
                    : 'border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isRecording ? 'bg-red-500 animate-pulse' : 'bg-zinc-300 dark:bg-zinc-600'
                      }`}
                    />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5]">
                      {lang === 'id' ? 'Mikrofon Studio (24kHz PCM)' : 'Studio Mic (24kHz PCM)'}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {isRecording ? formatRecTime(recordSeconds) : '00:00.0'}
                  </span>
                </div>

                {/* 18-Segment Hardware VU Meter */}
                <div className="my-2 flex items-end gap-1 h-6 px-0.5">
                  {Array.from({ length: 18 }, (_, idx) => {
                    const threshold = (idx + 1) / 18;
                    const lit = isRecording && Math.min(1, recordLevel * 1.8) >= threshold * 0.75;
                    const barHeight = 30 + Math.round((idx / 17) * 70);
                    const colorClass = !lit
                      ? 'bg-zinc-200 dark:bg-[#222226]'
                      : idx >= 15
                      ? 'bg-red-500'
                      : idx >= 11
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                    return (
                      <div
                        key={idx}
                        style={{ height: `${barHeight}%` }}
                        className={`flex-1 rounded-[1px] transition-all duration-75 ${colorClass}`}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono tabular-nums text-zinc-500 dark:text-[#71717A]">
                    {isRecording
                      ? `${dbEstimate} dB • ${lang === 'id' ? 'Rekam 3–10s' : 'Target 3–10s'}`
                      : lang === 'id'
                      ? 'Tangkap WAV tanpa kompresi'
                      : 'Lossless browser WAV capture'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectVoice(null);
                      if (isRecording) {
                        onStopRecording();
                      } else {
                        onStartRecording();
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      isRecording
                        ? 'bg-red-600 hover:bg-red-500 text-white'
                        : 'bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        <span>{lang === 'id' ? 'Stop' : 'Stop'}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>{lang === 'id' ? 'Rekam' : 'Record'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {stagedAudio && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#FAFAFA] dark:bg-[#111113] border border-zinc-200 dark:border-[#242428] text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileAudio className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span className="font-medium text-zinc-900 dark:text-[#F4F4F5] truncate">
                      {stagedAudio.filename}
                    </span>
                    <span className="font-mono tabular-nums text-[10px] text-zinc-500 dark:text-[#71717A] shrink-0">
                      {(stagedAudio.sample_rate / 1000).toFixed(1)}kHz • RMS{' '}
                      {stagedAudio.rms.toFixed(3)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSaveDrawer((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-zinc-300 dark:border-[#2E2E34] bg-white dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-900 dark:text-zinc-100 transition-colors"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'id' ? 'Simpan ke Voice Library' : 'Save to Voice Library'}
                    </span>
                  </button>
                </div>

                <WaveformTrimmer
                  lang={lang}
                  peaks={stagedAudio.peaks}
                  duration={stagedAudio.duration}
                  audioUrl={stagedAudio.preview_url}
                  trimStart={trimStart}
                  trimEnd={trimEnd}
                  onChangeTrim={handleTrimChange}
                />

                {trimDirty && refText.trim().length > 0 && (
                  <div className="rounded-md border border-amber-500/45 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2.5 text-xs">
                    <div className="flex items-start gap-2 flex-1 min-w-[220px] text-amber-900 dark:text-amber-200 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>
                        {lang === 'id'
                          ? 'Rentang potongan audio berubah — pastikan Teks Referensi sesuai persis dengan isi potongan audio, atau klik Auto-Transkrip Pintar ulang agar tidak ada kata yang bocor ke hasil sintesis.'
                          : 'Audio trim range changed — ensure Reference Transcript matches the trimmed audio word-for-word, or click Smart Auto-Transcribe again so extra words do not spill into synthesis.'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isTranscribing}
                        onClick={handleAutoTranscribeClick}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 transition-colors"
                      >
                        <Cpu className="w-3 h-3" />
                        <span>
                          {lang === 'id' ? 'Transkrip Ulang' : 'Re-Transcribe'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrimDirty(false)}
                        className="p-1 rounded text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
                        title={lang === 'id' ? 'Tutup peringatan' : 'Dismiss'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Reference Transcript + Smart Auto-Transcribe */}
                <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5]">
                        {lang === 'id'
                          ? 'Transkrip Ucapan Referensi (Wajib Sama Persis)'
                          : 'Reference Audio Transcript (Exact Match)'}
                      </label>
                      <p className="text-[10px] text-zinc-500 dark:text-[#71717A]">
                        {lang === 'id'
                          ? 'Tulis persis sesuai ucapan di klip — kata berlebih pada transkrip akan bocor ke awal hasil kloning'
                          : 'Must match the trimmed clip word-for-word — trailing words in ref_text spill over into synthesized audio'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isTranscribing}
                      onClick={handleAutoTranscribeClick}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50 transition-colors"
                    >
                      {isTranscribing ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>
                            {lang === 'id'
                              ? 'Mentranskrip...'
                              : 'Transcribing...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Cpu className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'id'
                              ? 'Auto-Transkrip Pintar (Hemat Memori)'
                              : 'Smart Auto-Transcribe'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  <textarea
                    value={refText}
                    onChange={(e) => {
                      setTrimDirty(false);
                      onChangeRefText(e.target.value);
                    }}
                    rows={2}
                    placeholder={
                      lang === 'id'
                        ? 'Klik Auto-Transkrip Pintar atau ketik persis kalimat yang ada di rekaman referensi...'
                        : 'Click Smart Auto-Transcribe or type the exact words spoken in the reference clip...'
                    }
                    className="w-full rounded-md p-2.5 text-xs leading-relaxed bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
                  />
                </div>

                {/* Inline Save Voice Profile Card */}
                {showSaveDrawer && (
                  <form
                    onSubmit={handleSaveSubmit}
                    className="rounded-lg border border-zinc-300 dark:border-[#2E2E34] bg-[#FAFAFA] dark:bg-[#111113] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5]">
                        {lang === 'id'
                          ? 'Simpan Profil Suara ke Voice Library (.pt)'
                          : 'Save Voice Profile to Library (.pt)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSaveDrawer(false)}
                        className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1">
                          {lang === 'id' ? 'Nama Profil Suara *' : 'Voice Profile Name *'}
                        </label>
                        <input
                          type="text"
                          required
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          placeholder={
                            lang === 'id' ? 'Mis: Narator Raka' : 'e.g. Studio Narrator Alex'
                          }
                          className="w-full px-2.5 py-1.5 rounded-md text-xs bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1">
                          {lang === 'id' ? 'Kode Bahasa' : 'Language Tag'}
                        </label>
                        <input
                          type="text"
                          value={profileLang}
                          onChange={(e) => setProfileLang(e.target.value)}
                          placeholder="id / en / Auto"
                          className="w-full px-2.5 py-1.5 rounded-md text-xs font-mono bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1">
                        {lang === 'id' ? 'Catatan Karakter (Opsional)' : 'Notes (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={profileDesc}
                        onChange={(e) => setProfileDesc(e.target.value)}
                        placeholder={
                          lang === 'id'
                            ? 'Mis: Suara bariton tenang untuk narasi dokumenter'
                            : 'e.g. Calm baritone for documentary narration'
                        }
                        className="w-full px-2.5 py-1.5 rounded-md text-xs bg-white dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-zinc-500 dark:text-[#71717A] mr-1">
                          {lang === 'id' ? 'Label Warna:' : 'Label Swatch:'}
                        </span>
                        {SWATCH_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setProfileColor(hex)}
                            className={`w-4 h-4 rounded-sm transition-transform ${
                              profileColor === hex
                                ? 'scale-125 ring-2 ring-offset-1 ring-offset-white dark:ring-offset-[#111113] ring-zinc-900 dark:ring-zinc-100'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>

                      <button
                        type="submit"
                        disabled={!profileName.trim() || isSavingVoice}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50 transition-colors"
                      >
                        {isSavingVoice ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {lang === 'id' ? 'Simpan Profil .pt' : 'Save .pt Profile'}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* Optional Style Instruct Modifier */}
        <div className="pt-2 border-t border-zinc-200 dark:border-[#242428]">
          <button
            type="button"
            onClick={() => setShowBooster((s) => !s)}
            className="w-full flex items-center justify-between text-xs text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sliders className="w-3.5 h-3.5 text-zinc-500" />
              {lang === 'id'
                ? 'Modifikasi Gaya Tambahan (Opsional — whisper, low pitch)'
                : 'Optional Delivery Modifier (e.g. whisper, low pitch)'}
              {cloneInstruct && (
                <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-mono text-[10px]">
                  {cloneInstruct}
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showBooster ? 'rotate-180' : ''}`}
            />
          </button>

          {showBooster && (
            <div className="mt-2.5 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {BOOSTER_CHIPS.map((chip) => {
                  const active = cloneInstruct
                    .toLowerCase()
                    .split(',')
                    .map((s) => s.trim())
                    .includes(chip.value);
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => onChangeCloneInstruct(active ? '' : chip.value)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                          : 'border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#111113] text-zinc-600 dark:text-[#A1A1AA] hover:border-zinc-400'
                      }`}
                    >
                      {lang === 'id' ? chip.label_id : chip.label_en}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <input
                  type="text"
                  value={cloneInstruct}
                  onChange={(e) => onChangeCloneInstruct(e.target.value)}
                  placeholder={
                    lang === 'id'
                      ? 'Kosongkan untuk kloning suara murni, atau isi mis. whisper'
                      : 'Leave empty for pure voice clone, or enter e.g. whisper'
                  }
                  className="w-full pl-3 pr-8 py-1.5 rounded-md text-xs font-mono bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
                />
                {cloneInstruct && (
                  <button
                    type="button"
                    onClick={() => onChangeCloneInstruct('')}
                    className="absolute right-2.5 top-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VoiceClonePanel;
