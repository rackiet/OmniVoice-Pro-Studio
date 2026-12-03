import React from 'react';
import {
  AudioLines,
  Bookmark,
  History,
  Mic2,
  Radio,
  Sliders,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { StudioView, TelemetryData, UILang } from '../types/studio';
import { formatHardwareName, resolveAcceleratorBadge } from './TopHeader';

export interface LeftSidebarProps {
  lang: UILang;
  activeView: StudioView;
  onSelectView: (view: StudioView) => void;
  voicesCount: number;
  historyCount: number;
  telemetry: TelemetryData | null;
  checkpoint?: string;
  samplingRate?: number;
  version?: string;
  engineVersion?: string;
  developer?: string;
  developerUrl?: string;
}

interface NavItemConfig {
  id: StudioView;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  lang,
  activeView,
  onSelectView,
  voicesCount,
  historyCount,
  telemetry,
  checkpoint = 'k2-fsa/OmniVoice',
  samplingRate = 24000,
  version = '1.0.0',
  engineVersion = '0.2.1',
  developer = 'rackiet',
  developerUrl = 'https://github.com/rackiet',
}) => {
  const tr = t(lang);

  const createItems: NavItemConfig[] = [
    {
      id: 'clone',
      label: tr.navClone,
      desc: tr.navCloneDesc,
      icon: Mic2,
    },
    {
      id: 'design',
      label: tr.navDesign,
      desc: tr.navDesignDesc,
      icon: Sliders,
    },
    {
      id: 'auto',
      label: tr.navAuto,
      desc: tr.navAutoDesc,
      icon: AudioLines,
    },
    {
      id: 'podcast',
      label: tr.navPodcast,
      desc: tr.navPodcastDesc,
      icon: Radio,
    },
  ];

  const assetItems: NavItemConfig[] = [
    {
      id: 'voices',
      label: tr.navVoices,
      desc: tr.navVoicesDesc,
      icon: Bookmark,
      badge: voicesCount,
    },
    {
      id: 'history',
      label: tr.navHistory,
      desc: tr.navHistoryDesc,
      icon: History,
      badge: historyCount,
    },
  ];

  const renderNavButton = (item: NavItemConfig) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectView(item.id)}
        className={`group relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors ${
          isActive
            ? 'bg-white dark:bg-[#19191D] border border-zinc-200 dark:border-[#2A2A30] text-zinc-900 dark:text-zinc-100 shadow-sm'
            : 'border border-transparent text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-[#161619] hover:text-zinc-900 dark:hover:text-zinc-200'
        }`}
      >
        {isActive && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-amber-600 dark:bg-[#E59934]" />
        )}

        <div
          className={`w-7 h-7 rounded flex items-center justify-center shrink-0 transition-colors ${
            isActive
              ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950'
              : 'bg-zinc-200/70 dark:bg-[#18181C] text-zinc-600 dark:text-zinc-400'
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold truncate">{item.label}</span>
            {typeof item.badge === 'number' && (
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-medium ${
                  isActive
                    ? 'bg-zinc-200 dark:bg-[#26262C] text-zinc-900 dark:text-zinc-100'
                    : 'bg-zinc-200/70 dark:bg-[#1B1B20] text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {item.badge}
              </span>
            )}
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-500 truncate mt-0.5">
            {item.desc}
          </p>
        </div>
      </button>
    );
  };

  const accelBadge = resolveAcceleratorBadge(telemetry);
  const hwName = formatHardwareName(telemetry);
  const showVramMeter = Boolean(
    telemetry &&
      (telemetry.has_vram_meter ?? telemetry.vram_total_gb > 0) &&
      telemetry.vram_total_gb > 0
  );
  const vramPercent =
    telemetry && telemetry.vram_total_gb > 0
      ? Math.min(100, Math.round((telemetry.vram_used_gb / telemetry.vram_total_gb) * 100))
      : 0;

  return (
    <aside
      data-tour="sidebar"
      className="w-56 shrink-0 h-full flex flex-col justify-between border-r border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] px-2.5 py-3 overflow-y-auto select-none"
    >
      <div className="space-y-4">
        <div>
          <div className="px-2 mb-1.5">
            <span className="text-[10px] font-mono font-semibold tracking-wider text-zinc-400 dark:text-zinc-500 uppercase">
              {tr.navGroupCreate}
            </span>
          </div>
          <div className="space-y-0.5">{createItems.map(renderNavButton)}</div>
        </div>

        <div>
          <div className="px-2 mb-1.5">
            <span className="text-[10px] font-mono font-semibold tracking-wider text-zinc-400 dark:text-zinc-500 uppercase">
              {tr.navGroupAssets}
            </span>
          </div>
          <div className="space-y-0.5">{assetItems.map(renderNavButton)}</div>
        </div>
      </div>

      {/* Bottom Studio Hardware Card */}
      <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-[#242428]">
        <div className="p-2.5 rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono font-semibold text-zinc-800 dark:text-zinc-200">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  telemetry?.busy ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                }`}
              />
              {accelBadge}
              {telemetry?.dtype ? ` · ${telemetry.dtype.toUpperCase()}` : ''}
            </span>
            <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              {(samplingRate / 1000).toFixed(0)} kHz
            </span>
          </div>

          <div
            className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate font-medium"
            title={telemetry?.gpu_name || hwName}
          >
            {hwName}
          </div>

          <div
            className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 truncate"
            title={`${checkpoint} (Core Engine v${engineVersion})`}
          >
            Core Engine v{engineVersion} · {(samplingRate / 1000).toFixed(0)} kHz
          </div>

          {showVramMeter && telemetry && (
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                <span>MEM</span>
                <span>
                  {telemetry.vram_used_gb.toFixed(1)} / {telemetry.vram_total_gb.toFixed(1)} GB
                </span>
              </div>
              <div className="w-full h-1 rounded-sm bg-zinc-200 dark:bg-[#242428] overflow-hidden">
                <div
                  className="h-full bg-zinc-800 dark:bg-[#E59934] transition-all duration-300"
                  style={{ width: `${Math.max(4, vramPercent)}%` }}
                />
              </div>
            </div>
          )}

          <div className="pt-1.5 border-t border-zinc-100 dark:border-[#202024] flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400">
            <span>{lang === 'id' ? 'Jalankan' : 'Trigger'}</span>
            <kbd className="px-1.5 py-0.5 rounded font-mono bg-zinc-100 dark:bg-[#1E1E22] border border-zinc-200 dark:border-[#2C2C32] text-zinc-700 dark:text-zinc-300">
              Ctrl+Enter
            </kbd>
          </div>

          <div className="pt-1 border-t border-zinc-100 dark:border-[#202024] flex items-center justify-between text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
            <span>Studio v{version}</span>
            <a
              href={developerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
            >
              by @{developer}
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
};
