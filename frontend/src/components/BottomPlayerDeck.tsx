import React, { useRef, useState } from 'react';
import {
  ChevronUp,
  Download,
  Gauge,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { ExportFormat, HistoryItem, UILang } from '../types/studio';

export interface BottomPlayerDeckProps {
  lang: UILang;
  activeTrack: HistoryItem | null;
  previewLabel?: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  loop: boolean;
  volume: number;
  muted: boolean;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (seconds: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleLoop: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onExportTrack: (item: HistoryItem, format: ExportFormat) => void;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const PLAYBACK_RATES = [0.75, 1.0, 1.25, 1.5];

export const BottomPlayerDeck: React.FC<BottomPlayerDeckProps> = ({
  lang,
  activeTrack,
  previewLabel,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  loop,
  volume,
  muted,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onChangePlaybackRate,
  onToggleLoop,
  onChangeVolume,
  onToggleMute,
  onExportTrack,
}) => {
  const tr = t(lang);
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    xPercent: number;
    timeSec: number;
    speaker?: string;
  } | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const effectiveDuration = duration || activeTrack?.duration || 0;
  const progressPercent =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
      : 0;

  const bars = React.useMemo(() => {
    if (activeTrack?.peaks && activeTrack.peaks.length > 0) {
      const target = 100;
      const src = activeTrack.peaks;
      const out: number[] = [];
      for (let i = 0; i < target; i++) {
        const idx = Math.min(src.length - 1, Math.floor((i / target) * src.length));
        out.push(src[idx]);
      }
      return out;
    }
    return Array.from({ length: 100 }, () => 0.14);
  }, [activeTrack]);

  const handleScrubPointer = (clientX: number, commitSeek: boolean) => {
    if (!scrubRef.current || effectiveDuration <= 0) return;
    const rect = scrubRef.current.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (clientX - rect.left) / Math.max(1, rect.width))
    );
    const sec = ratio * effectiveDuration;

    let speaker: string | undefined;
    if (activeTrack?.segments?.length) {
      const seg = activeTrack.segments.find(
        (s) => sec >= s.start_sec && sec <= s.end_sec
      );
      if (seg) speaker = seg.speaker_name;
    }

    setHoverInfo({
      xPercent: ratio * 100,
      timeSec: sec,
      speaker,
    });

    if (commitSeek) {
      onSeek(sec);
    }
  };

  const cyclePlaybackRate = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    onChangePlaybackRate(next);
  };

  return (
    <footer
      data-tour="player-deck"
      className="h-16 shrink-0 px-4 flex items-center justify-between gap-4 border-t border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] z-30 select-none"
    >
      {/* Left: Track Info & RTF Telemetry */}
      <div className="w-60 lg:w-72 shrink-0 flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-md shrink-0 flex items-center justify-center bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428]">
          <div className="flex items-end gap-[2.5px] h-4">
            {[0.5, 1.0, 0.65].map((h, i) => (
              <span
                key={i}
                className={`w-[2.5px] rounded-xs transition-all ${
                  isPlaying
                    ? i === 1
                      ? 'bg-amber-600 dark:bg-[#E59934] animate-pulse'
                      : 'bg-zinc-800 dark:bg-zinc-200 animate-pulse'
                    : 'bg-zinc-400 dark:bg-zinc-600'
                }`}
                style={{
                  height: `${Math.round((isPlaying ? h : h * 0.65) * 16)}px`,
                  animationDelay: `${i * 120}ms`,
                }}
              />
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {activeTrack ? (
            <>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {activeTrack.title}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                <span className="uppercase font-mono px-1 rounded bg-zinc-200/80 dark:bg-[#1E1E24] text-zinc-700 dark:text-zinc-300">
                  {activeTrack.mode}
                </span>
                <span className="truncate">{activeTrack.voice_label}</span>
                {activeTrack.rtf > 0 && (
                  <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">
                    · RTF {activeTrack.rtf.toFixed(2)}x
                  </span>
                )}
              </div>
            </>
          ) : previewLabel ? (
            <>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {previewLabel}
              </p>
              <p className="text-[10px] font-mono text-amber-600 dark:text-[#E59934]">
                REFERENCE PREVIEW
              </p>
            </>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-500 line-clamp-2">
              {tr.noTrackSelected}
            </p>
          )}
        </div>
      </div>

      {/* Center: Transport Controls + Precision Waveform Scrubber */}
      <div className="flex-1 max-w-3xl flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrevTrack}
            disabled={!activeTrack}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 disabled:opacity-35 transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!activeTrack && !previewLabel}
            title={tr.playPauseHint}
            className="w-8 h-8 rounded-md flex items-center justify-center bg-zinc-900 hover:bg-zinc-800 text-zinc-50 dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 disabled:opacity-35 transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            disabled={!activeTrack}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 disabled:opacity-35 transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300 w-9 text-right shrink-0">
          {formatClock(currentTime)}
        </span>

        {/* Scrubbing Waveform + Podcast Segment Ticks */}
        <div
          ref={scrubRef}
          onMouseMove={(e) => handleScrubPointer(e.clientX, false)}
          onMouseLeave={() => setHoverInfo(null)}
          onClick={(e) => handleScrubPointer(e.clientX, true)}
          className={`relative flex-1 h-9 flex items-center rounded-md px-2 bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] ${
            effectiveDuration > 0 ? 'cursor-pointer' : 'opacity-60'
          }`}
        >
          {hoverInfo && effectiveDuration > 0 && (
            <div
              className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 font-mono text-[10px] font-semibold whitespace-nowrap shadow z-20"
              style={{ left: `${hoverInfo.xPercent}%` }}
            >
              {formatClock(hoverInfo.timeSec)}
              {hoverInfo.speaker ? ` · ${hoverInfo.speaker}` : ''}
            </div>
          )}

          {/* Podcast Segment Markers */}
          {activeTrack?.segments &&
            effectiveDuration > 0 &&
            activeTrack.segments.map((seg) => {
              if (seg.start_sec <= 0.05) return null;
              const leftPct = Math.min(99, (seg.start_sec / effectiveDuration) * 100);
              return (
                <div
                  key={seg.turn_index}
                  title={`${seg.speaker_name} (${formatClock(seg.start_sec)})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(seg.start_sec);
                  }}
                  className="absolute top-1 bottom-1 w-[1.5px] bg-amber-600/80 dark:bg-[#E59934]/80 z-10"
                  style={{ left: `${leftPct}%` }}
                />
              );
            })}

          {/* 2px Precision Waveform Bars */}
          <div className="w-full h-6 flex items-center justify-between gap-[2px]">
            {bars.map((amp, idx) => {
              const barPct = (idx / bars.length) * 100;
              const played = effectiveDuration > 0 && barPct <= progressPercent;
              return (
                <span
                  key={idx}
                  className={`flex-1 max-w-[2px] transition-colors duration-75 ${
                    played
                      ? 'bg-amber-600 dark:bg-[#E59934]'
                      : 'bg-zinc-300 dark:bg-[#34343C]'
                  }`}
                  style={{
                    height: `${Math.max(14, Math.round(amp * 100))}%`,
                  }}
                />
              );
            })}
          </div>
        </div>

        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 w-9 shrink-0">
          {formatClock(effectiveDuration)}
        </span>
      </div>

      {/* Right: Speed, Loop, Volume & Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={cyclePlaybackRate}
          title="Playback Speed"
          className="inline-flex items-center gap-1 px-2 h-7 rounded-md font-mono text-[11px] font-medium bg-white hover:bg-zinc-100 dark:bg-[#151518] dark:hover:bg-[#1C1C20] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-[#242428]"
        >
          <Gauge className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>{playbackRate}x</span>
        </button>

        <button
          type="button"
          onClick={onToggleLoop}
          title={tr.loopTrack}
          className={`w-7 h-7 flex items-center justify-center rounded-md border transition-colors ${
            loop
              ? 'bg-zinc-900 text-zinc-50 border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
              : 'bg-white dark:bg-[#151518] border-zinc-200 dark:border-[#242428] text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
        </button>

        <div className="hidden xl:flex items-center gap-1.5 px-2 h-7 rounded-md bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428]">
          <button
            type="button"
            onClick={onToggleMute}
            className="text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5 text-red-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
            className="w-16 studio-slider"
          />
        </div>

        {/* Multi-Format Export */}
        <div className="relative">
          <button
            type="button"
            disabled={!activeTrack}
            onClick={() => setShowExportMenu((s) => !s)}
            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-35 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr.exportAudio}</span>
            <ChevronUp className="w-3 h-3 opacity-70" />
          </button>

          {showExportMenu && activeTrack && (
            <div
              onMouseLeave={() => setShowExportMenu(false)}
              className="absolute right-0 bottom-full mb-2 w-36 p-1 rounded-lg bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-[#2C2C32] shadow-xl z-40 space-y-0.5"
            >
              {(
                [
                  { fmt: 'wav', desc: 'PCM 24kHz' },
                  { fmt: 'mp3', desc: 'MPEG-3' },
                  { fmt: 'flac', desc: 'Lossless' },
                  { fmt: 'ogg', desc: 'Vorbis' },
                ] as { fmt: ExportFormat; desc: string }[]
              ).map(({ fmt, desc }) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportTrack(activeTrack, fmt);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs hover:bg-zinc-900 hover:text-zinc-50 dark:hover:bg-zinc-100 dark:hover:text-zinc-950 text-zinc-700 dark:text-zinc-200 transition-colors"
                >
                  <span className="font-mono font-semibold uppercase">{fmt}</span>
                  <span className="text-[10px] opacity-70">{desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
