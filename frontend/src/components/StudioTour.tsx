import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, Info, X } from 'lucide-react';
import { StudioView, UILang } from '../types/studio';

export const TOUR_STORAGE_KEY = 'omnivoice_studio_tour_done';

type PreferredSide = 'bottom' | 'top' | 'right' | 'left';

interface TourStepConfig {
  id: string;
  target: string;
  requiredView?: StudioView;
  preferredSide: PreferredSide;
  title_id: string;
  title_en: string;
  body_id: string;
  body_en: string;
  tip_id: string;
  tip_en: string;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'welcome-telemetry',
    target: 'header-telemetry',
    preferredSide: 'bottom',
    title_id: 'Selamat Datang di OmniVoice Studio v1.0.0',
    title_en: 'Welcome to OmniVoice Studio v1.0.0',
    body_id:
      'OmniVoice Studio v1.0.0 (by @rackiet, Core Engine v0.2.1 • 24 kHz) mendeteksi perangkat Anda secara otomatis—mulai dari NVIDIA CUDA, AMD ROCm, Intel Arc XPU, Apple Silicon MPS, hingga CPU.',
    body_en:
      'OmniVoice Studio v1.0.0 (by @rackiet, Core Engine v0.2.1 • 24 kHz) automatically detects your compute hardware—covering NVIDIA CUDA, AMD ROCm, Intel Arc XPU, Apple Silicon MPS, and CPU.',
    tip_id:
      'Gunakan tombol ID | EN dan ikon Matahari/Bulan di kanan atas kapan saja untuk mengganti bahasa antarmuka atau tema terang/gelap.',
    tip_en:
      'Use the ID | EN toggle and Sun/Moon icon in the top-right corner anytime to switch language or toggle Carbon Dark / Paper Light mode.',
  },
  {
    id: 'workspaces-sidebar',
    target: 'sidebar',
    preferredSide: 'right',
    title_id: '6 Ruang Produksi Studio',
    title_en: '6 Studio Production Workspaces',
    body_id:
      'Beralih cepat antara empat mode produksi suara (Voice Clone, Voice Design, Auto Voice, Podcast Studio) serta dua ruang aset (Voice Library .pt dan Arsip hasil/).',
    body_en:
      'Switch seamlessly across four synthesis modes (Voice Clone, Voice Design, Auto Voice, Podcast Studio) and two asset managers (.pt Voice Library and hasil/ Archive).',
    tip_id:
      'Angka penghitung di samping Voice Library dan Arsip hasil/ selalu menampilkan jumlah profil dan rekaman sesi Anda secara langsung.',
    tip_en:
      'Live counters next to Voice Library and hasil/ Archive track your saved .pt voice prompts and rendered session takes.',
  },
  {
    id: 'script-editor',
    target: 'script-editor',
    requiredView: 'clone',
    preferredSide: 'bottom',
    title_id: 'Editor Naskah & Penanda Ekspresi',
    title_en: 'Script Editor & Expression Keycaps',
    body_id:
      'Mendukung lebih dari 600 bahasa daerah dan internasional. Sisipkan tombol ekspresi seperti [laughter] atau [sigh] tepat di posisi kursor untuk nuansa vokal alami.',
    body_en:
      'Supports 600+ global and regional languages. Click expression keycaps such as [laughter] or [sigh] to insert non-verbal cues right at your cursor position.',
    tip_id:
      'Tekan pintasan Ctrl+Enter langsung dari dalam kotak naskah untuk memulai sintesis suara tanpa melepas tangan dari papan ketik.',
    tip_en:
      'Press Ctrl+Enter directly inside the script editor to trigger audio synthesis without leaving your keyboard.',
  },
  {
    id: 'voice-clone',
    target: 'voice-clone',
    requiredView: 'clone',
    preferredSide: 'top',
    title_id: 'Voice Clone & Pustaka Profil .pt',
    title_en: 'Voice Clone & .pt Profile Library',
    body_id:
      'Unggah file audio atau rekam langsung dari mikrofon studio 24 kHz, potong bagian terbaik berdurasi 3–10 detik pada pemotong gelombang, lalu simpan sebagai profil .pt permanen.',
    body_en:
      'Upload reference audio or record directly at 24 kHz PCM, trim a clean 3–10s region on the waveform editor, and save reusable .pt voice prompts.',
    tip_id:
      'Klik tombol Auto-Transkrip Pintar agar teks referensi sama persis dengan isi potongan audio—mencegah kata berlebih bocor ke awal hasil rekaman.',
    tip_en:
      'Use Smart Auto-Transcribe so your reference transcript matches the trimmed clip word-for-word, preventing trailing text spillover.',
  },
  {
    id: 'voice-design',
    target: 'voice-design',
    requiredView: 'design',
    preferredSide: 'top',
    title_id: 'Voice Design & Puluhan Preset Karakter',
    title_en: 'Voice Design & 38+ Character Presets',
    body_id:
      'Rancang identitas suara baru tanpa sampel rekaman. Pilih dari puluhan preset karakter siap pakai berdasarkan kategori (Studio, Narasi, Karakter, Whisper, Aksen/Dialek) atau atur pitch & usia secara manual.',
    body_en:
      'Create custom voices without reference audio. Browse dozens of curated presets with category tabs and search, or dial in gender, age, pitch, whisper, and accents manually.',
    tip_id:
      'Gunakan filter kategori atau kolom pencarian preset untuk menemukan warna suara narator, host berita, atau karakter cerita dalam sekejap.',
    tip_en:
      'Filter presets by category or keyword search, then fine-tune individual attributes in the formula bar below.',
  },
  {
    id: 'podcast-studio',
    target: 'podcast-studio',
    requiredView: 'podcast',
    preferredSide: 'top',
    title_id: 'Podcast Studio Multi-Pembicara',
    title_en: 'Multi-Speaker Podcast Timeline',
    body_id:
      'Susun percakapan banyak pembicara dalam satu linimasa. Setiap giliran dialog dapat memakai profil Voice Clone .pt maupun karakter Voice Design yang berbeda.',
    body_en:
      'Build multi-speaker episodes in a single timeline. Each dialogue turn can mix saved .pt Voice Clone profiles, Voice Design personas, or Auto Voice.',
    tip_id:
      'Atur jeda antar kalimat (0–2000 ms) dan aktifkan perataan volume RMS agar transisi antar pembicara terdengar seimbang.',
    tip_en:
      'Adjust per-turn pause gaps (0–2000 ms) and keep RMS loudness normalization enabled for balanced broadcast levels.',
  },
  {
    id: 'acoustic-inspector',
    target: 'inspector',
    requiredView: 'design',
    preferredSide: 'left',
    title_id: 'Kontrol Akustik & Parameter Difusi',
    title_en: 'Acoustic Controls & Diffusion Parameters',
    body_id:
      'Pilih preset langkah difusi Cepat (16), Standar (32), atau Presisi (48), sesuaikan kecepatan bicara dan Guidance Scale (CFG), serta bandingkan rekaman terbaru secara A/B.',
    body_en:
      'Select Draft (16), Standard (32), or Precision (48) diffusion steps, adjust speech rate and CFG guidance, and audition recent takes with 1-click Remix & A/B compare.',
    tip_id:
      'Klik tombol Remix pada kartu rekaman terbaru untuk memuat kembali naskah dan parameter dari rekaman tersebut ke ruang kerja.',
    tip_en:
      'Click Remix on any take card to restore its exact script, voice mode, and acoustic settings back into the editor.',
  },
  {
    id: 'master-player',
    target: 'player-deck',
    preferredSide: 'top',
    title_id: 'Master Player & Ekspor Multi-Format',
    title_en: 'Master Transport & Multi-Format Export',
    body_id:
      'Pantau gelombang presisi dengan penanda giliran pembicara podcast, atur kecepatan putar (0.75x–1.5x), dan ekspor rekaman ke format WAV, MP3, FLAC, atau OGG.',
    body_en:
      'Scrub through takes with podcast speaker turn markers, adjust playback speed (0.75x–1.5x), and export in WAV, MP3, FLAC, or OGG.',
    tip_id:
      'Semua hasil sintesis juga otomatis tersimpan rapi di folder lokal hasil/ yang dapat dibuka langsung lewat tombol Folder hasil/ di bagian atas.',
    tip_en:
      'Every generated take is automatically archived in your local hasil/ directory—click hasil/ Folder in the top bar to open it anytime.',
  },
];

interface ClampedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StudioTourProps {
  lang: UILang;
  open: boolean;
  activeView: StudioView;
  onSelectView: (view: StudioView) => void;
  onClose: () => void;
}

export const StudioTour: React.FC<StudioTourProps> = ({
  lang,
  open,
  activeView,
  onSelectView,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<ClampedRect | null>(null);
  const [cardPos, setCardPos] = useState<{ left: number; top: number }>({
    left: 24,
    top: 80,
  });
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];
  const totalSteps = TOUR_STEPS.length;

  // Reset to step 0 each time tour opens
  useEffect(() => {
    if (open) {
      setStepIdx(0);
    }
  }, [open]);

  // Switch studio view automatically when a step requires a specific panel
  useEffect(() => {
    if (!open) return;
    if (step.requiredView && activeView !== step.requiredView) {
      onSelectView(step.requiredView);
    }
  }, [open, step.requiredView, activeView, onSelectView]);

  const measureAndPosition = useCallback(() => {
    if (!open) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardEl = cardRef.current;
    const cardW = Math.min(388, vw - 32);
    const cardH = cardEl ? cardEl.offsetHeight : 280;

    const el = document.querySelector(
      `[data-tour="${step.target}"]`
    ) as HTMLElement | null;

    if (!el) {
      setTargetRect(null);
      setCardPos({
        left: Math.max(16, Math.round((vw - cardW) / 2)),
        top: Math.max(16, Math.round((vh - cardH) / 2)),
      });
      return;
    }

    const raw = el.getBoundingClientRect();
    // Clamp spotlight cutout cleanly inside viewport so tall scrollable containers look sharp
    const pad = 5;
    const left = Math.max(6, raw.left - pad);
    const top = Math.max(6, raw.top - pad);
    const right = Math.min(vw - 6, raw.right + pad);
    const bottom = Math.min(vh - 6, raw.bottom + pad);
    const width = Math.max(24, right - left);
    const height = Math.max(24, bottom - top);

    const rect: ClampedRect = { left, top, width, height };
    setTargetRect(rect);

    const gap = 14;
    const spaceBottom = vh - (rect.top + rect.height) - gap;
    const spaceTop = rect.top - gap;
    const spaceRight = vw - (rect.left + rect.width) - gap;
    const spaceLeft = rect.left - gap;

    let chosen: PreferredSide = step.preferredSide;
    const fits = (side: PreferredSide): boolean => {
      if (side === 'bottom') return spaceBottom >= cardH + 12;
      if (side === 'top') return spaceTop >= cardH + 12;
      if (side === 'right') return spaceRight >= cardW + 12;
      return spaceLeft >= cardW + 12;
    };

    if (!fits(chosen)) {
      const candidates: { side: PreferredSide; score: number }[] = [
        { side: 'bottom', score: spaceBottom },
        { side: 'top', score: spaceTop },
        { side: 'right', score: spaceRight },
        { side: 'left', score: spaceLeft },
      ];
      candidates.sort((a, b) => b.score - a.score);
      chosen = candidates[0].side;
    }

    let nextLeft = (vw - cardW) / 2;
    let nextTop = (vh - cardH) / 2;

    if (chosen === 'bottom') {
      nextTop = rect.top + rect.height + gap;
      nextLeft = rect.left + rect.width / 2 - cardW / 2;
    } else if (chosen === 'top') {
      nextTop = rect.top - cardH - gap;
      nextLeft = rect.left + rect.width / 2 - cardW / 2;
    } else if (chosen === 'right') {
      nextLeft = rect.left + rect.width + gap;
      nextTop = rect.top + Math.min(48, Math.max(0, (rect.height - cardH) / 2));
    } else if (chosen === 'left') {
      nextLeft = rect.left - cardW - gap;
      nextTop = rect.top + Math.min(48, Math.max(0, (rect.height - cardH) / 2));
    }

    // Strict viewport clamping so popover never clips at 1440x900 or smaller
    nextLeft = Math.max(16, Math.min(vw - cardW - 16, Math.round(nextLeft)));
    nextTop = Math.max(16, Math.min(vh - cardH - 16, Math.round(nextTop)));

    setCardPos({ left: nextLeft, top: nextTop });
  }, [open, step.target, step.preferredSide]);

  useLayoutEffect(() => {
    if (!open) return;

    const scrollTargetIfNeeded = () => {
      const el = document.querySelector(
        `[data-tour="${step.target}"]`
      ) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 48 || r.bottom > window.innerHeight - 64) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
      measureAndPosition();
    };

    scrollTargetIfNeeded();
    const t1 = window.setTimeout(scrollTargetIfNeeded, 70);
    const t2 = window.setTimeout(measureAndPosition, 200);

    window.addEventListener('resize', measureAndPosition);
    window.addEventListener('scroll', measureAndPosition, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureAndPosition);
      window.removeEventListener('scroll', measureAndPosition, true);
    };
  }, [open, stepIdx, activeView, step.target, measureAndPosition]);

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    onClose();
  }, [onClose]);

  const handleNext = useCallback(() => {
    if (stepIdx < totalSteps - 1) {
      setStepIdx((i) => i + 1);
    } else {
      handleDismiss();
    }
  }, [stepIdx, totalSteps, handleDismiss]);

  const handlePrev = useCallback(() => {
    setStepIdx((i) => Math.max(0, i - 1));
  }, []);

  // Keyboard navigation while tour is open: Esc, ArrowRight, ArrowLeft
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleDismiss();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, handleDismiss, handleNext, handlePrev]);

  if (!open) return null;

  const isLast = stepIdx === totalSteps - 1;
  const title = lang === 'id' ? step.title_id : step.title_en;
  const body = lang === 'id' ? step.body_id : step.body_en;
  const tip = lang === 'id' ? step.tip_id : step.tip_en;

  return (
    <div
      className="fixed inset-0 z-50 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Architectural SVG Spotlight Backdrop */}
      <svg
        className="fixed inset-0 w-full h-full cursor-pointer"
        onClick={handleDismiss}
      >
        <defs>
          <mask id="studio-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx="8"
                ry="8"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.62)"
          mask="url(#studio-tour-spotlight-mask)"
        />
      </svg>

      {/* Classic Studio Amber Highlight Frame around Target */}
      {targetRect && (
        <div
          className="pointer-events-none fixed rounded-lg border-[1.5px] border-amber-600 dark:border-[#E59934] transition-all duration-200"
          style={{
            left: `${targetRect.left}px`,
            top: `${targetRect.top}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
          }}
        />
      )}

      {/* Floating Tour Card */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: `${cardPos.left}px`,
          top: `${cardPos.top}px`,
          width: 'min(388px, calc(100vw - 32px))',
        }}
        className="fixed z-10 rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] shadow-2xl p-4 text-zinc-900 dark:text-zinc-100 transition-[left,top] duration-200"
      >
        {/* Top Row: Step Counter + Progress Dots + Close Button */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-200 dark:border-[#242428]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10.5px] font-semibold bg-amber-500/15 text-amber-700 dark:text-[#E59934] border border-amber-500/30">
              <Compass className="w-3 h-3" />
              {stepIdx + 1} / {totalSteps}
            </span>

            {/* Clickable Step Dots */}
            <div className="flex items-center gap-1 ml-1">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  aria-label={`Step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIdx
                      ? 'w-4 bg-amber-600 dark:bg-[#E59934]'
                      : idx < stepIdx
                      ? 'w-1.5 bg-zinc-400 dark:bg-zinc-500'
                      : 'w-1.5 bg-zinc-200 dark:bg-[#2A2A30]'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            title={lang === 'id' ? 'Tutup panduan (Esc)' : 'Close tour (Esc)'}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#1F1F24] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Content */}
        <div className="py-3 space-y-2.5">
          <h3 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            {title}
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {body}
          </p>

          {/* Practical Studio Tip Box */}
          <div className="p-2.5 rounded-md bg-zinc-50 dark:bg-[#111113] border border-zinc-200/80 dark:border-[#222226] flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-amber-600 dark:text-[#E59934] shrink-0 mt-0.5" />
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
              {tip}
            </p>
          </div>

          {stepIdx === 0 && (
            <div className="flex items-center justify-between text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400 pt-0.5">
              <span>OmniVoice Studio v1.0.0 · Core Engine v0.2.1</span>
              <a
                href="https://github.com/rackiet"
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-700 dark:text-zinc-300 hover:text-amber-600 dark:hover:text-[#E59934] transition-colors"
              >
                by @rackiet
              </a>
            </div>
          )}
        </div>

        {/* Footer Navigation Controls: Close / Back / Next */}
        <div className="pt-2.5 border-t border-zinc-200 dark:border-[#242428] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            className="px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#1C1C20] transition-colors"
          >
            {lang === 'id' ? 'Tutup' : 'Close'}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={stepIdx === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-zinc-100 hover:bg-zinc-200/80 dark:bg-[#1C1C20] dark:hover:bg-[#24242A] text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-[#2C2C32] disabled:opacity-35 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Kembali' : 'Back'}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-50 dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 transition-colors"
            >
              {isLast ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{lang === 'id' ? 'Selesai' : 'Finish'}</span>
                </>
              ) : (
                <>
                  <span>{lang === 'id' ? 'Lanjut' : 'Next'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
