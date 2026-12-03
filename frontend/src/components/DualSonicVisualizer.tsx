import React, { useEffect, useRef } from 'react';
import { Square } from 'lucide-react';
import { t } from '../i18n/translations';
import { HistoryItem, StepProgress, ThemeMode, UILang } from '../types/studio';

// Singleton WeakMap so we never call createMediaElementSource twice on the same <audio> element
const audioAnalyserMap = new WeakMap<
  HTMLAudioElement,
  { ctx: AudioContext; analyser: AnalyserNode }
>();

function getOrCreateAnalyser(
  audioEl: HTMLAudioElement
): { ctx: AudioContext; analyser: AnalyserNode } | null {
  const existing = audioAnalyserMap.get(audioEl);
  if (existing) return existing;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    const source = ctx.createMediaElementSource(audioEl);
    source.connect(analyser);
    analyser.connect(ctx.destination);
    const entry = { ctx, analyser };
    audioAnalyserMap.set(audioEl, entry);
    return entry;
  } catch {
    return null;
  }
}

function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.0';
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${mins.toString().padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export interface DualSonicVisualizerProps {
  lang: UILang;
  theme: ThemeMode;
  stepProgress: StepProgress;
  activeTrack: HistoryItem | null;
  fallbackPeaks?: number[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  audioElement: HTMLAudioElement | null;
  onCancelGeneration: () => void;
  onSeek?: (seconds: number) => void;
}

export const DualSonicVisualizer: React.FC<DualSonicVisualizerProps> = ({
  lang,
  theme,
  stepProgress,
  activeTrack,
  fallbackPeaks,
  isPlaying,
  currentTime,
  duration,
  audioElement,
  onCancelGeneration,
  onSeek,
}) => {
  const tr = t(lang);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const effectiveDuration = duration || activeTrack?.duration || 0;

  const stateRef = useRef({
    theme,
    stepProgress,
    peaks: activeTrack?.peaks?.length ? activeTrack.peaks : fallbackPeaks || [],
    isPlaying,
    currentTime,
    duration: effectiveDuration,
  });

  stateRef.current = {
    theme,
    stepProgress,
    peaks: activeTrack?.peaks?.length ? activeTrack.peaks : fallbackPeaks || [],
    isPlaying,
    currentTime,
    duration: effectiveDuration,
  };

  useEffect(() => {
    if (!isPlaying || !audioElement) return;
    const bundle = getOrCreateAnalyser(audioElement);
    if (bundle && bundle.ctx.state === 'suspended') {
      bundle.ctx.resume().catch(() => {});
    }
  }, [isPlaying, audioElement]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 640;
    let height = container.clientHeight || 112;
    let dpr = window.devicePixelRatio || 1;

    const syncSize = () => {
      if (!container || !canvas) return;
      dpr = window.devicePixelRatio || 1;
      width = Math.max(200, container.clientWidth);
      height = Math.max(88, container.clientHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const freqData = new Uint8Array(128);
    let rafId = 0;

    const drawCanvas = (nowMs: number) => {
      const tSec = nowMs * 0.001;
      const {
        theme: curTheme,
        stepProgress: sp,
        peaks,
        isPlaying: playing,
        currentTime: curSec,
        duration: durSec,
      } = stateRef.current;

      const isDark = curTheme === 'dark';
      ctx.clearRect(0, 0, width, height);

      const leftGutter = 38;
      const rightPad = 14;
      const midY = Math.round(height / 2) + 0.5;
      const quarterH = Math.round(height * 0.28);

      // Architectural dB Reference Gridlines (0 dB, -6 dB, -12 dB)
      ctx.save();
      ctx.strokeStyle = isDark ? '#202024' : '#ECECEE';
      ctx.lineWidth = 1;
      ctx.beginPath();
      // -6 dB upper & lower
      ctx.moveTo(leftGutter, midY - quarterH);
      ctx.lineTo(width - rightPad, midY - quarterH);
      ctx.moveTo(leftGutter, midY + quarterH);
      ctx.lineTo(width - rightPad, midY + quarterH);
      // Center 0 line
      ctx.moveTo(leftGutter, midY);
      ctx.lineTo(width - rightPad, midY);
      ctx.stroke();

      // Tiny Monospace dB Scale Readout on Left Margin
      ctx.fillStyle = isDark ? '#52525B' : '#A1A1AA';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('0dB', leftGutter - 6, midY - quarterH * 1.45);
      ctx.fillText('-6dB', leftGutter - 6, midY - quarterH);
      ctx.fillText('-∞', leftGutter - 6, midY);
      ctx.restore();

      const usableW = Math.max(40, width - leftGutter - rightPad);

      if (sp.active) {
        // =====================================================================
        // MODE A: Precision Studio Equalizer Cadence + Hardware Progress Track
        // =====================================================================
        const numBars = Math.min(140, Math.max(48, Math.floor(usableW / 5)));
        const stepX = usableW / numBars;
        const barW = 2;
        const ratio = Math.max(0.02, Math.min(1, sp.progress / 100));

        const activeColor = isDark ? '#E59934' : '#D97706';
        const pendingColor = isDark ? '#27272A' : '#E4E4E7';

        for (let i = 0; i < numBars; i++) {
          const pos = i / numBars;
          const isCompleted = pos <= ratio;
          const wave =
            0.22 +
            0.32 * Math.abs(Math.sin(tSec * 4.2 + i * 0.22)) *
              (isCompleted ? 1.0 : 0.35);
          const halfH = Math.max(2, wave * (height * 0.36));
          const x = Math.round(leftGutter + i * stepX);

          ctx.fillStyle = isCompleted ? activeColor : pendingColor;
          ctx.fillRect(x, midY - halfH, barW, halfH * 2);
        }

        // Precision Playhead Cursor at Current Synthesis Progress
        const cursorX = Math.round(leftGutter + ratio * usableW) + 0.5;
        ctx.save();
        ctx.strokeStyle = isDark ? '#F4F4F5' : '#18181B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cursorX, 8);
        ctx.lineTo(cursorX, height - 8);
        ctx.stroke();
        ctx.restore();
      } else {
        // =====================================================================
        // MODE B: Precision 2px Studio Waveform + Real-Time FFT Modulation
        // =====================================================================
        let hasLiveFreq = false;
        if (playing && audioElement) {
          const bundle = audioAnalyserMap.get(audioElement);
          if (bundle) {
            bundle.analyser.getByteFrequencyData(freqData);
            let sum = 0;
            for (let i = 0; i < 48; i++) sum += freqData[i];
            hasLiveFreq = sum > 0;
          }
        }

        const numBars = Math.min(160, Math.max(56, Math.floor(usableW / 4.5)));
        const stepX = usableW / numBars;
        const barW = 2;
        const playProgress = durSec > 0 ? Math.min(1, Math.max(0, curSec / durSec)) : 0;

        const playedColor = isDark ? '#E59934' : '#D97706';
        const unplayedColor = isDark
          ? peaks.length > 0
            ? '#3F3F46'
            : '#27272A'
          : peaks.length > 0
          ? '#D4D4D8'
          : '#E4E4E7';

        for (let i = 0; i < numBars; i++) {
          const posRatio = i / numBars;
          let amp: number;

          if (peaks.length > 0) {
            const pIdx = Math.min(peaks.length - 1, Math.floor(posRatio * peaks.length));
            amp = peaks[pIdx];
            if (playing && hasLiveFreq) {
              const binIdx = Math.min(63, Math.floor(posRatio * 64));
              const fftBoost = (freqData[binIdx] / 255) * 0.18;
              if (Math.abs(posRatio - playProgress) < 0.08) {
                amp = Math.min(1, amp + fftBoost);
              }
            }
          } else {
            amp = 0.06 + 0.03 * Math.sin(i * 0.25);
          }

          const halfH = Math.max(1.5, amp * (height * 0.41));
          const x = Math.round(leftGutter + i * stepX);
          const isPlayed = peaks.length > 0 && durSec > 0 && posRatio <= playProgress;

          ctx.fillStyle = isPlayed ? playedColor : unplayedColor;
          ctx.fillRect(x, midY - halfH, barW, halfH * 2);
        }

        // Crisp 1.5px Studio Playhead Line
        if (peaks.length > 0 && durSec > 0 && (playing || curSec > 0)) {
          const headX = Math.round(leftGutter + playProgress * usableW) + 0.5;
          ctx.save();
          ctx.strokeStyle = playedColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(headX, 6);
          ctx.lineTo(headX, height - 6);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const handleResize = () => {
      syncSize();
      drawCanvas(performance.now());
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const tick = (nowMs: number) => {
      drawCanvas(nowMs);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [audioElement]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (stepProgress.active || !onSeek || effectiveDuration <= 0 || !canvasRef.current) {
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const leftGutter = 38;
    const rightPad = 14;
    const usableW = Math.max(1, rect.width - leftGutter - rightPad);
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left - leftGutter) / usableW));
    onSeek(ratio * effectiveDuration);
  };

  const elapsedSeconds = (stepProgress.elapsed_ms / 1000).toFixed(1);

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] overflow-hidden select-none">
      {/* Top Studio Readout Bar */}
      <div className="h-8 px-3 flex items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-[#222226] bg-zinc-50/80 dark:bg-[#121215] text-[11px] font-mono">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              stepProgress.active
                ? 'bg-amber-500 animate-pulse'
                : isPlaying
                ? 'bg-emerald-500'
                : 'bg-zinc-400 dark:bg-zinc-600'
            }`}
          />
          <span className="font-semibold text-zinc-700 dark:text-zinc-300 tracking-wide whitespace-nowrap shrink-0">
            {stepProgress.active
              ? tr.visSynthesizing
              : isPlaying
              ? tr.visPlaying
              : tr.visMonitor}
          </span>
          {stepProgress.active &&
            stepProgress.total_turns &&
            stepProgress.total_turns > 1 && (
              <span className="text-amber-600 dark:text-[#E59934] truncate">
                · {tr.visTurn} {stepProgress.turn_index}/{stepProgress.total_turns}
                {stepProgress.speaker_name ? ` (${stepProgress.speaker_name})` : ''}
              </span>
            )}
          {!stepProgress.active && activeTrack && (
            <span className="text-zinc-500 dark:text-zinc-400 truncate">
              · {activeTrack.title}
            </span>
          )}
        </div>

        {/* Right Monospace Telemetry / Cancel */}
        {stepProgress.active ? (
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-zinc-700 dark:text-zinc-200">
              {tr.visStep} {stepProgress.step}/{stepProgress.total_steps || 32}
              {stepProgress.total_chunks > 1
                ? ` · ${tr.visChunk} ${stepProgress.chunk_index}/${stepProgress.total_chunks}`
                : ''}{' '}
              · <span className="text-amber-600 dark:text-[#E59934] font-semibold">{Math.round(stepProgress.progress)}%</span>{' '}
              <span className="text-zinc-400">({elapsedSeconds}s)</span>
            </span>

            <button
              type="button"
              onClick={onCancelGeneration}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-sans font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/25 transition-colors"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              {tr.cancelBtn}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 shrink-0">
            <span>
              {formatTimecode(currentTime)} / {formatTimecode(effectiveDuration)}
            </span>
            <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">|</span>
            <span className="hidden sm:inline">24 kHz PCM</span>
            {activeTrack && activeTrack.rtf > 0 && (
              <>
                <span className="text-zinc-300 dark:text-zinc-700">|</span>
                <span>RTF {activeTrack.rtf.toFixed(2)}x</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Oscilloscope / Waveform Canvas */}
      <div ref={containerRef} className="relative w-full h-24 sm:h-28">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className={`w-full h-full block ${
            !stepProgress.active && activeTrack ? 'cursor-pointer' : ''
          }`}
        />

        {/* Precision Bottom Progress Hairline during Active Synthesis */}
        {stepProgress.active && (
          <div className="absolute bottom-0 inset-x-0 h-[2px] bg-zinc-200 dark:bg-[#242428]">
            <div
              className="h-full bg-amber-600 dark:bg-[#E59934] transition-all duration-150"
              style={{ width: `${Math.max(2, Math.min(100, stepProgress.progress))}%` }}
            />
          </div>
        )}

        {!stepProgress.active && !activeTrack && !fallbackPeaks?.length && (
          <div className="pointer-events-none absolute bottom-2 right-3">
            <span className="text-[10.5px] font-mono text-zinc-400 dark:text-zinc-500">
              {tr.visIdleSubtitle}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
