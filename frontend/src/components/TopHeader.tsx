import React from 'react';
import { Compass, Cpu, FolderOpen, Keyboard, Moon, Sun } from 'lucide-react';
import { t } from '../i18n/translations';
import { TelemetryData, ThemeMode, UILang } from '../types/studio';
import { ShortcutsModal } from './ShortcutsModal';

export interface TopHeaderProps {
  lang: UILang;
  onChangeLang: (lang: UILang) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  telemetry: TelemetryData | null;
  version?: string;
  engineVersion?: string;
  developer?: string;
  developerUrl?: string;
  onOpenFolder: () => void;
  onStartTour: () => void;
  showShortcuts: boolean;
  onToggleShortcuts: (open?: boolean) => void;
}

export function resolveAcceleratorBadge(telemetry: TelemetryData | null): string {
  if (!telemetry) return 'DEVICE';
  if (telemetry.accelerator) return telemetry.accelerator.toUpperCase();
  const dev = (telemetry.device || '').toLowerCase();
  if (dev.startsWith('cuda')) return 'CUDA';
  if (dev.startsWith('rocm') || dev.startsWith('hip')) return 'ROCM';
  if (dev.startsWith('xpu')) return 'XPU';
  if (dev.startsWith('mps')) return 'MPS';
  return telemetry.cuda_available ? 'CUDA' : 'CPU';
}

export function formatHardwareName(telemetry: TelemetryData | null): string {
  if (!telemetry || !telemetry.gpu_name) return 'Local Engine';
  return telemetry.gpu_name
    .replace(/NVIDIA\s+/i, '')
    .replace(/GeForce\s+/i, '')
    .replace(/\s+Laptop\s+GPU/i, '')
    .replace(/\(R\)|\(TM\)/gi, '')
    .replace(/\s+CPU\s+@.*$/i, '')
    .replace(/\s+\d+-Core\s+Processor/i, '')
    .trim();
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  telemetry,
  version = '1.0.0',
  engineVersion = '0.2.1',
  developer = 'rackiet',
  developerUrl = 'https://github.com/rackiet',
  onOpenFolder,
  onStartTour,
  showShortcuts,
  onToggleShortcuts,
}) => {
  const tr = t(lang);

  const accelBadge = resolveAcceleratorBadge(telemetry);
  const hwName = formatHardwareName(telemetry);
  const showVramMeter = Boolean(
    telemetry &&
      (telemetry.has_vram_meter ?? telemetry.vram_total_gb > 0) &&
      telemetry.vram_total_gb > 0
  );
  const vramRatio =
    telemetry && telemetry.vram_total_gb > 0
      ? Math.min(100, Math.round((telemetry.vram_used_gb / telemetry.vram_total_gb) * 100))
      : 0;

  return (
    <>
      <header className="h-12 shrink-0 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] z-30 select-none">
        {/* Left: Geometric Studio Brand Mark */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none">
              <rect
                x="3"
                y="7"
                width="2.6"
                height="7"
                rx="1"
                className="fill-zinc-100 dark:fill-zinc-900"
              />
              <rect
                x="8.7"
                y="3.5"
                width="2.6"
                height="13"
                rx="1"
                fill="#E59934"
              />
              <rect
                x="14.4"
                y="5.5"
                width="2.6"
                height="9.5"
                rx="1"
                className="fill-zinc-100 dark:fill-zinc-900"
              />
            </svg>
          </div>

          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              OmniVoice
            </span>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Studio
            </span>
            <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-zinc-600 dark:text-zinc-300 bg-zinc-200/70 dark:bg-[#1B1B1F] rounded border border-zinc-300/70 dark:border-[#2A2A30]">
              v{version}
            </span>
            <a
              href={developerUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`GitHub @${developer}`}
              className="hidden lg:inline-block text-[11px] font-mono text-zinc-400 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
            >
              by @{developer}
            </a>
          </div>
        </div>

        {/* Center: Universal Multi-Device Hardware Telemetry Readout */}
        <div
          data-tour="header-telemetry"
          className="hidden md:flex items-center gap-2.5 px-3 py-1 rounded-md bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428]"
        >
          {/* Status LED: Emerald for Ready, Amber for Active Processing */}
          <span
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              telemetry?.busy
                ? 'bg-amber-500 animate-pulse'
                : 'bg-emerald-500'
            }`}
          />

          <Cpu className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />

          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 dark:bg-[#1F1F24] text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-[#2C2C32]">
            {accelBadge}
          </span>

          <span
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300 max-w-[200px] truncate"
            title={telemetry?.gpu_name || hwName}
          >
            {hwName}
          </span>

          {telemetry?.dtype && (
            <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 uppercase">
              {telemetry.dtype}
            </span>
          )}

          {showVramMeter && telemetry && (
            <>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300">
                {telemetry.vram_used_gb.toFixed(1)}/{telemetry.vram_total_gb.toFixed(1)} GB
              </span>
              <div className="w-12 h-1.5 rounded-sm bg-zinc-200 dark:bg-[#242428] overflow-hidden">
                <div
                  className="h-full bg-zinc-700 dark:bg-amber-500 transition-all duration-300"
                  style={{ width: `${Math.max(5, vramRatio)}%` }}
                />
              </div>
            </>
          )}

          <span className="text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400">
            {telemetry?.busy ? tr.hwBusy : tr.hwReady}
          </span>
        </div>

        {/* Right: Studio Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenFolder}
            title={tr.openFolderTooltip}
            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-white hover:bg-zinc-100 dark:bg-[#151518] dark:hover:bg-[#1C1C20] border border-zinc-200 dark:border-[#242428] transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="hidden sm:inline">{tr.openFolder}</span>
          </button>

          <button
            type="button"
            onClick={onStartTour}
            title={tr.tourTooltip}
            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-white hover:bg-zinc-100 dark:bg-[#151518] dark:hover:bg-[#1C1C20] border border-zinc-200 dark:border-[#242428] transition-colors"
          >
            <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-[#E59934]" />
            <span>{tr.tourBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleShortcuts()}
            title={`${tr.shortcuts} (?)`}
            className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-white hover:bg-zinc-100 dark:bg-[#151518] dark:hover:bg-[#1C1C20] border border-zinc-200 dark:border-[#242428] transition-colors"
          >
            <Keyboard className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="font-mono text-[11px]">?</span>
          </button>

          {/* Bilingual Segmented Control: ID | EN */}
          <div
            role="group"
            aria-label="Language Switcher"
            className="inline-flex items-center p-0.5 h-7 rounded-md bg-zinc-200/75 dark:bg-[#151518] border border-zinc-200 dark:border-[#242428]"
          >
            <button
              type="button"
              onClick={() => onChangeLang('id')}
              className={`px-2 h-5 rounded text-[11px] font-mono font-semibold transition-colors ${
                lang === 'id'
                  ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-2 h-5 rounded text-[11px] font-mono font-semibold transition-colors ${
                lang === 'en'
                  ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              EN
            </button>
          </div>

          {/* Dark / Light Theme Switch */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? tr.themeLight : tr.themeDark}
            title={theme === 'dark' ? tr.themeLight : tr.themeDark}
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-zinc-700 dark:text-zinc-300 bg-white hover:bg-zinc-100 dark:bg-[#151518] dark:hover:bg-[#1C1C20] border border-zinc-200 dark:border-[#242428] transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </header>

      <ShortcutsModal
        lang={lang}
        open={showShortcuts}
        version={version}
        engineVersion={engineVersion}
        developer={developer}
        developerUrl={developerUrl}
        onClose={() => onToggleShortcuts(false)}
      />
    </>
  );
};
