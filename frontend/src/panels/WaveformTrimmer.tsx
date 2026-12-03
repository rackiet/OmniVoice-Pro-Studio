import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  Play,
  Square,
  Scissors,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import type { UILang } from '../types/studio';

export interface WaveformTrimmerProps {
  lang: UILang;
  peaks: number[];
  duration: number;
  audioUrl: string;
  trimStart: number;
  trimEnd: number;
  onChangeTrim: (start: number, end: number) => void;
}

type DragMode = 'start' | 'end' | 'region' | null;

export const WaveformTrimmer: React.FC<WaveformTrimmerProps> = ({
  lang,
  peaks,
  duration,
  audioUrl,
  trimStart,
  trimEnd,
  onChangeTrim,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [hoverCursor, setHoverCursor] = useState<'ew-resize' | 'grab' | 'crosshair'>('crosshair');
  const dragOriginRef = useRef<{ clientX: number; initStart: number; initEnd: number }>({
    clientX: 0,
    initStart: 0,
    initEnd: 0,
  });

  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(600);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );

  const safeDuration = Math.max(0.1, duration || 0.1);
  const effectiveStart = Math.max(0, Math.min(trimStart, safeDuration - 0.1));
  const effectiveEnd =
    trimEnd > effectiveStart + 0.05 ? Math.min(trimEnd, safeDuration) : safeDuration;
  const selectedDuration = Math.max(0, effectiveEnd - effectiveStart);

  const isIdeal = selectedDuration >= 2.5 && selectedDuration <= 12.0;

  const normalizedPeaks = useMemo(() => {
    if (peaks && peaks.length > 0) return peaks;
    return Array.from({ length: 96 }, (_, i) => 0.2 + 0.55 * Math.abs(Math.sin(i * 0.23)));
  }, [peaks]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const updateTheme = () => setIsDark(root.classList.contains('dark'));
    updateTheme();
    const obs = new MutationObserver(updateTheme);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setCanvasWidth(Math.floor(entry.contentRect.width));
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stopPreview = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingPreview(false);
    setPlayheadSec(null);
  }, []);

  useEffect(() => {
    stopPreview();
    return () => stopPreview();
  }, [audioUrl, stopPreview]);

  const togglePlayTrimmed = async () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;

    if (isPlayingPreview) {
      stopPreview();
      return;
    }

    try {
      audio.currentTime = effectiveStart;
      setPlayheadSec(effectiveStart);
      setIsPlayingPreview(true);
      await audio.play();

      const tick = () => {
        if (!audioRef.current || audioRef.current.paused) {
          setIsPlayingPreview(false);
          setPlayheadSec(null);
          return;
        }
        const cur = audioRef.current.currentTime;
        if (cur >= effectiveEnd) {
          audioRef.current.pause();
          setIsPlayingPreview(false);
          setPlayheadSec(null);
          return;
        }
        setPlayheadSec(cur);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setIsPlayingPreview(false);
      setPlayheadSec(null);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = 96;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    canvas.width = canvasWidth * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, canvasWidth, height);

    const startX = (effectiveStart / safeDuration) * canvasWidth;
    const endX = (effectiveEnd / safeDuration) * canvasWidth;
    const midY = height / 2;

    // Subtle dB reference lines
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(24,24,27,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(canvasWidth, midY);
    ctx.moveTo(0, height * 0.25);
    ctx.lineTo(canvasWidth, height * 0.25);
    ctx.moveTo(0, height * 0.75);
    ctx.lineTo(canvasWidth, height * 0.75);
    ctx.stroke();

    // Active region subtle studio amber tint
    ctx.fillStyle = isDark ? 'rgba(229, 153, 52, 0.08)' : 'rgba(217, 119, 6, 0.06)';
    ctx.fillRect(startX, 0, Math.max(2, endX - startX), height);

    // Crisp vertical 2px bars
    const barCount = Math.min(normalizedPeaks.length, Math.max(56, Math.floor(canvasWidth / 4)));
    const step = canvasWidth / barCount;
    const barW = Math.max(2, Math.min(2.5, step * 0.58));

    for (let i = 0; i < barCount; i++) {
      const peakIdx = Math.min(
        normalizedPeaks.length - 1,
        Math.floor((i / barCount) * normalizedPeaks.length)
      );
      const amp = Math.max(0.05, Math.min(1, normalizedPeaks[peakIdx] ?? 0.15));
      const x = i * step + (step - barW) / 2;
      const barCenter = x + barW / 2;
      const inRange = barCenter >= startX && barCenter <= endX;
      const barH = Math.max(3, amp * (height - 20));
      const y = midY - barH / 2;

      if (inRange) {
        if (playheadSec !== null && (playheadSec / safeDuration) * canvasWidth >= barCenter) {
          ctx.fillStyle = isDark ? '#F59E0B' : '#D97706';
        } else {
          ctx.fillStyle = isDark ? '#E4E4E7' : '#27272A';
        }
      } else {
        ctx.fillStyle = isDark ? 'rgba(113, 113, 122, 0.28)' : 'rgba(161, 161, 170, 0.42)';
      }

      ctx.fillRect(x, y, barW, barH);
    }

    // Dimmed cropped-out overlays outside [startX, endX]
    ctx.fillStyle = isDark ? 'rgba(11, 11, 12, 0.55)' : 'rgba(246, 246, 245, 0.62)';
    if (startX > 0) {
      ctx.fillRect(0, 0, startX, height);
    }
    if (endX < canvasWidth) {
      ctx.fillRect(endX, 0, canvasWidth - endX, height);
    }

    // Top & bottom hairline frame of active trim window
    const frameColor = isDark ? '#E59934' : '#D97706';
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(startX, 0.75);
    ctx.lineTo(endX, 0.75);
    ctx.moveTo(startX, height - 0.75);
    ctx.lineTo(endX, height - 0.75);
    ctx.stroke();

    // Precision Hardware Trim Handles
    const drawHandle = (hx: number) => {
      const clampedX = Math.max(2, Math.min(canvasWidth - 2, hx));
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(clampedX, 0);
      ctx.lineTo(clampedX, height);
      ctx.stroke();

      const tabW = 8;
      const tabH = 26;
      const tabX = clampedX - tabW / 2;
      const tabY = midY - tabH / 2;
      ctx.fillStyle = frameColor;
      ctx.beginPath();
      ctx.roundRect(tabX, tabY, tabW, tabH, 2);
      ctx.fill();

      ctx.strokeStyle = '#111113';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(clampedX, midY - 5);
      ctx.lineTo(clampedX, midY + 5);
      ctx.stroke();
    };

    drawHandle(startX);
    drawHandle(endX);

    // Live Amber Playhead
    if (playheadSec !== null) {
      const px = (playheadSec / safeDuration) * canvasWidth;
      ctx.strokeStyle = '#E59934';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }
  }, [
    canvasWidth,
    effectiveStart,
    effectiveEnd,
    safeDuration,
    normalizedPeaks,
    isDark,
    playheadSec,
  ]);

  const getRelX = (clientX: number) => {
    const el = canvasRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(rect.width, clientX - rect.left));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = canvasRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);

    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const startX = (effectiveStart / safeDuration) * rect.width;
    const endX = (effectiveEnd / safeDuration) * rect.width;
    const hitRadius = 14;

    if (Math.abs(x - startX) <= hitRadius) {
      setDragMode('start');
    } else if (Math.abs(x - endX) <= hitRadius) {
      setDragMode('end');
    } else if (x > startX + hitRadius && x < endX - hitRadius) {
      setDragMode('region');
    } else {
      const clickedSec = Number(((x / rect.width) * safeDuration).toFixed(2));
      if (clickedSec < effectiveStart) {
        onChangeTrim(Math.max(0, clickedSec), Number(effectiveEnd.toFixed(2)));
        setDragMode('start');
      } else {
        onChangeTrim(Number(effectiveStart.toFixed(2)), Math.min(safeDuration, clickedSec));
        setDragMode('end');
      }
    }

    dragOriginRef.current = {
      clientX: e.clientX,
      initStart: effectiveStart,
      initEnd: effectiveEnd,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;

    if (!dragMode) {
      const x = getRelX(e.clientX);
      const startX = (effectiveStart / safeDuration) * rect.width;
      const endX = (effectiveEnd / safeDuration) * rect.width;
      if (Math.abs(x - startX) <= 14 || Math.abs(x - endX) <= 14) {
        setHoverCursor('ew-resize');
      } else if (x > startX && x < endX) {
        setHoverCursor('grab');
      } else {
        setHoverCursor('crosshair');
      }
      return;
    }

    const minSpan = Math.min(0.4, safeDuration * 0.5);
    const deltaSec = ((e.clientX - dragOriginRef.current.clientX) / rect.width) * safeDuration;

    if (dragMode === 'start') {
      const nextStart = Math.max(
        0,
        Math.min(dragOriginRef.current.initEnd - minSpan, dragOriginRef.current.initStart + deltaSec)
      );
      onChangeTrim(Number(nextStart.toFixed(2)), Number(dragOriginRef.current.initEnd.toFixed(2)));
    } else if (dragMode === 'end') {
      const nextEnd = Math.min(
        safeDuration,
        Math.max(dragOriginRef.current.initStart + minSpan, dragOriginRef.current.initEnd + deltaSec)
      );
      onChangeTrim(Number(dragOriginRef.current.initStart.toFixed(2)), Number(nextEnd.toFixed(2)));
    } else if (dragMode === 'region') {
      const span = dragOriginRef.current.initEnd - dragOriginRef.current.initStart;
      let nextStart = dragOriginRef.current.initStart + deltaSec;
      if (nextStart < 0) nextStart = 0;
      if (nextStart + span > safeDuration) nextStart = Math.max(0, safeDuration - span);
      onChangeTrim(Number(nextStart.toFixed(2)), Number((nextStart + span).toFixed(2)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragMode) {
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setDragMode(null);
    }
  };

  const handleAutoSweetSpot = () => {
    const targetEnd = Math.min(safeDuration, 8.0);
    onChangeTrim(0, Number(targetEnd.toFixed(2)));
  };

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] p-3 space-y-2.5">
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onEnded={() => {
          setIsPlayingPreview(false);
          setPlayheadSec(null);
        }}
      />

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
          <Scissors className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA]" />
          <span>{lang === 'id' ? 'Pemotong Rentang Referensi' : 'Reference Region Trimmer'}</span>
        </div>

        {isIdeal ? (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="font-mono tabular-nums font-semibold">{selectedDuration.toFixed(1)}s</span>
            <span className="text-zinc-500 dark:text-[#A1A1AA]">• 3–10s Ideal</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3 h-3 text-amber-500" />
            <span className="font-mono tabular-nums font-semibold">{selectedDuration.toFixed(1)}s</span>
            <span>
              •{' '}
              {selectedDuration < 2.5
                ? lang === 'id'
                  ? 'Terlalu pendek (<2.5s)'
                  : 'Too short (<2.5s)'
                : lang === 'id'
                ? 'Terlalu panjang (>12s)'
                : 'Too long (>12s)'}
            </span>
          </div>
        )}
      </div>

      {/* HiDPI Precision Canvas */}
      <div
        ref={containerRef}
        className="relative w-full rounded-md overflow-hidden border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#0B0B0C] select-none touch-none"
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '96px',
            display: 'block',
            cursor: dragMode === 'region' ? 'grabbing' : dragMode ? 'ew-resize' : hoverCursor,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      {/* Bottom Timecode & Transport Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-zinc-600 dark:text-[#A1A1AA]">
          <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-900 dark:text-zinc-100">
            {effectiveStart.toFixed(2)}s
          </span>
          <span>–</span>
          <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2A2A2E] text-zinc-900 dark:text-zinc-100">
            {effectiveEnd.toFixed(2)}s
          </span>
          <span className="text-zinc-400 dark:text-[#71717A]">
            / {safeDuration.toFixed(2)}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {safeDuration > 10.5 && selectedDuration > 10.5 && (
            <button
              type="button"
              onClick={handleAutoSweetSpot}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 transition-colors"
            >
              <span>{lang === 'id' ? 'Potong 8.0s' : 'Trim 8.0s'}</span>
            </button>
          )}

          {(effectiveStart > 0.05 || effectiveEnd < safeDuration - 0.05) && (
            <button
              type="button"
              onClick={() => onChangeTrim(0, Number(safeDuration.toFixed(2)))}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-zinc-500 dark:text-[#A1A1AA] hover:bg-zinc-200/60 dark:hover:bg-[#1E1E22] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={togglePlayTrimmed}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              isPlayingPreview
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white'
            }`}
          >
            {isPlayingPreview ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>{lang === 'id' ? 'Hentikan' : 'Stop'}</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>{lang === 'id' ? 'Putar Potongan' : 'Play Selection'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WaveformTrimmer;
