import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CornerUpLeft,
  Download,
  GitCompare,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { DEFAULT_GENERATION_PARAMS, t } from '../i18n/translations';
import {
  ExportFormat,
  GenerationParams,
  HistoryItem,
  UILang,
} from '../types/studio';

export interface RightInspectorPanelProps {
  lang: UILang;
  params: GenerationParams;
  onChangeParams: (next: GenerationParams) => void;
  recentHistory: HistoryItem[];
  activeTrackId: string | null;
  isPlaying: boolean;
  onPlayItem: (item: HistoryItem) => void;
  onToggleStar: (item: HistoryItem) => void;
  onRemixItem: (item: HistoryItem) => void;
  onExportItem: (item: HistoryItem, format: ExportFormat) => void;
  onViewAllHistory: () => void;
}

export const RightInspectorPanel: React.FC<RightInspectorPanelProps> = ({
  lang,
  params,
  onChangeParams,
  recentHistory,
  activeTrackId,
  isPlaying,
  onPlayItem,
  onToggleStar,
  onRemixItem,
  onExportItem,
  onViewAllHistory,
}) => {
  const tr = t(lang);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [compareSlotA, setCompareSlotA] = useState<HistoryItem | null>(null);
  const [openExportId, setOpenExportId] = useState<string | null>(null);

  const updateField = <K extends keyof GenerationParams>(
    key: K,
    value: GenerationParams[K]
  ) => {
    onChangeParams({
      ...params,
      [key]: value,
    });
  };

  const applyQualityPreset = (steps: number, cfg: number) => {
    onChangeParams({
      ...params,
      num_step: steps,
      guidance_scale: cfg,
    });
  };

  const renderSwitch = (
    label: string,
    checked: boolean,
    onChange: (val: boolean) => void
  ) => (
    <label className="flex items-center justify-between py-1.5 cursor-pointer group">
      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-zinc-100">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-4 w-8 shrink-0 items-center rounded-full transition-colors ${
          checked
            ? 'bg-zinc-900 dark:bg-zinc-100'
            : 'bg-zinc-300 dark:bg-[#2A2A30]'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full transition-transform ${
            checked
              ? 'translate-x-4 bg-zinc-50 dark:bg-zinc-950'
              : 'translate-x-0.5 bg-white dark:bg-zinc-400'
          }`}
        />
      </button>
    </label>
  );

  return (
    <aside
      data-tour="inspector"
      className="w-72 xl:w-80 shrink-0 h-full border-l border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] overflow-y-auto px-3 py-3 space-y-3 select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <h2 className="text-[11px] font-mono font-semibold tracking-wider uppercase text-zinc-700 dark:text-zinc-300">
            {tr.inspectorTitle}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onChangeParams({ ...DEFAULT_GENERATION_PARAMS })}
          title={tr.resetDefaults}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{tr.resetDefaults}</span>
        </button>
      </div>

      {/* Step Presets */}
      <div className="p-3 rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] space-y-2">
        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
          {tr.qualityPresets}
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { steps: 16, cfg: 1.8, title: tr.presetFast, sub: tr.presetFastSub },
            { steps: 32, cfg: 2.0, title: tr.presetStudio, sub: tr.presetStudioSub },
            { steps: 48, cfg: 2.4, title: tr.presetUltra, sub: tr.presetUltraSub },
          ].map((preset) => {
            const active = params.num_step === preset.steps;
            return (
              <button
                key={preset.steps}
                type="button"
                onClick={() => applyQualityPreset(preset.steps, preset.cfg)}
                className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-md border text-center transition-colors ${
                  active
                    ? 'bg-zinc-900 text-zinc-50 border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                    : 'bg-zinc-50 dark:bg-[#1B1B1F] border-zinc-200 dark:border-[#2A2A30] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                <span className="text-[11px] font-semibold leading-tight">
                  {preset.title}
                </span>
                <span className="text-[9.5px] font-mono opacity-75 mt-0.5">
                  {preset.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Acoustic Faders */}
      <div className="p-3 rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] space-y-3">
        {/* Speed */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {tr.speedLabel}
            </span>
            <span className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
              {params.speed.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={2.0}
            step={0.05}
            value={params.speed}
            onChange={(e) => updateField('speed', parseFloat(e.target.value))}
            className="w-full studio-slider"
          />
        </div>

        {/* Diffusion Steps */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {tr.stepsLabel}
            </span>
            <span className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
              {params.num_step}
            </span>
          </div>
          <input
            type="range"
            min={8}
            max={64}
            step={4}
            value={params.num_step}
            onChange={(e) => updateField('num_step', parseInt(e.target.value, 10))}
            className="w-full studio-slider"
          />
        </div>

        {/* Guidance Scale (CFG) */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {tr.cfgLabel}
            </span>
            <span className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
              {params.guidance_scale.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={5.0}
            step={0.1}
            value={params.guidance_scale}
            onChange={(e) => updateField('guidance_scale', parseFloat(e.target.value))}
            className="w-full studio-slider"
          />
        </div>

        {/* Optional Fixed Duration */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {tr.durationLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                updateField('duration', params.duration === null ? 6.0 : null)
              }
              className={`font-mono text-[10.5px] px-2 py-0.5 rounded border transition-colors ${
                params.duration === null
                  ? 'bg-zinc-100 dark:bg-[#1E1E23] text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-[#2C2C32]'
                  : 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950 border-zinc-900 dark:border-zinc-100'
              }`}
            >
              {params.duration === null
                ? tr.durationAuto
                : `${params.duration.toFixed(1)}s`}
            </button>
          </div>
          {params.duration !== null && (
            <input
              type="range"
              min={1.0}
              max={25.0}
              step={0.5}
              value={params.duration}
              onChange={(e) => updateField('duration', parseFloat(e.target.value))}
              className="w-full studio-slider mt-1"
            />
          )}
        </div>

        {/* Core Switches */}
        <div className="pt-1.5 border-t border-zinc-200/80 dark:border-[#222226] space-y-0.5">
          {renderSwitch(tr.denoiseLabel, params.denoise, (v) =>
            updateField('denoise', v)
          )}
          {renderSwitch(tr.preprocessLabel, params.preprocess_prompt, (v) =>
            updateField('preprocess_prompt', v)
          )}
          {renderSwitch(tr.postprocessLabel, params.postprocess_output, (v) =>
            updateField('postprocess_output', v)
          )}
        </div>

        {/* Advanced Parameters */}
        <div className="pt-1.5 border-t border-zinc-200/80 dark:border-[#222226]">
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="w-full flex items-center justify-between py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <span>{tr.advancedTitle}</span>
            {showAdvanced ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>

          {showAdvanced && (
            <div className="mt-2.5 space-y-2.5 text-[11px]">
              {[
                {
                  key: 't_shift' as const,
                  label: 'Timestep Shift (t_shift)',
                  min: 0.05,
                  max: 1.0,
                  step: 0.05,
                },
                {
                  key: 'position_temperature' as const,
                  label: 'Position Temp',
                  min: 0.0,
                  max: 10.0,
                  step: 0.5,
                },
                {
                  key: 'class_temperature' as const,
                  label: 'Class Temp',
                  min: 0.0,
                  max: 2.0,
                  step: 0.1,
                },
                {
                  key: 'layer_penalty_factor' as const,
                  label: 'Layer Penalty',
                  min: 0.0,
                  max: 10.0,
                  step: 0.5,
                },
                {
                  key: 'audio_chunk_duration' as const,
                  label: 'Chunk Duration (s)',
                  min: 5.0,
                  max: 30.0,
                  step: 1.0,
                },
              ].map((adv) => (
                <div key={adv.key}>
                  <div className="flex items-center justify-between mb-0.5 text-zinc-600 dark:text-zinc-400">
                    <span>{adv.label}</span>
                    <span className="font-mono text-zinc-800 dark:text-zinc-200">
                      {Number(params[adv.key]).toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={adv.min}
                    max={adv.max}
                    step={adv.step}
                    value={Number(params[adv.key])}
                    onChange={(e) =>
                      updateField(adv.key, parseFloat(e.target.value))
                    }
                    className="w-full studio-slider"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Session Takes */}
      <div className="p-3 rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {tr.recentTakesTitle}
          </span>
          <button
            type="button"
            onClick={onViewAllHistory}
            className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 underline-offset-2 hover:underline"
          >
            {tr.viewAllTakes}
          </button>
        </div>

        {/* Active A/B Compare Slot */}
        {compareSlotA && (
          <div className="p-2 rounded-md bg-zinc-100 dark:bg-[#1C1C21] border border-zinc-200 dark:border-[#2C2C32] flex items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0">
              <span className="font-mono font-bold text-amber-600 dark:text-[#E59934] mr-1.5">
                [A]
              </span>
              <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                {compareSlotA.title}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onPlayItem(compareSlotA)}
                className="px-2 py-0.5 rounded bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950 font-semibold text-[10px]"
              >
                Play A
              </button>
              <button
                type="button"
                onClick={() => setCompareSlotA(null)}
                className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-[#2A2A30] text-zinc-600 dark:text-zinc-300 text-[10px]"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {recentHistory.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-500 py-4 text-center">
            {tr.noTakesYet}
          </p>
        ) : (
          <div className="space-y-1.5">
            {recentHistory.slice(0, 5).map((item) => {
              const isCurrent = activeTrackId === item.id;
              const isCurrentPlaying = isCurrent && isPlaying;
              return (
                <div
                  key={item.id}
                  className={`p-2 rounded-md border transition-colors ${
                    isCurrent
                      ? 'bg-zinc-50 dark:bg-[#1B1B20] border-amber-600/40 dark:border-[#E59934]/45'
                      : 'bg-zinc-50/50 dark:bg-[#121215] border-zinc-200/80 dark:border-[#222226] hover:border-zinc-300 dark:hover:border-[#2E2E34]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPlayItem(item)}
                      className={`w-6 h-6 rounded flex items-center justify-center shrink-0 transition-colors ${
                        isCurrentPlaying
                          ? 'bg-amber-600 dark:bg-[#E59934] text-white dark:text-zinc-950'
                          : 'bg-zinc-200/80 dark:bg-[#222228] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900 hover:text-zinc-50 dark:hover:bg-zinc-100 dark:hover:text-zinc-950'
                      }`}
                    >
                      {isCurrentPlaying ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3 ml-0.5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 truncate">
                          {item.title}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">
                          {item.duration.toFixed(1)}s
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        <span className="uppercase font-mono px-1 rounded bg-zinc-200/70 dark:bg-[#222228]">
                          {item.mode}
                        </span>
                        <span className="truncate">{item.voice_label}</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-1.5 pt-1.5 border-t border-zinc-200/60 dark:border-[#1E1E22] flex items-center justify-between text-[10.5px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleStar(item)}
                        className={`p-1 rounded hover:bg-zinc-200/60 dark:hover:bg-[#222228] ${
                          item.starred
                            ? 'text-amber-500'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                        title="Star"
                      >
                        <Star
                          className={`w-3 h-3 ${
                            item.starred ? 'fill-amber-500' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemixItem(item)}
                        title={tr.remixTooltip}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-[#222228]"
                      >
                        <CornerUpLeft className="w-3 h-3" />
                        <span>Remix</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setCompareSlotA((cur) =>
                            cur?.id === item.id ? null : item
                          )
                        }
                        title={tr.compareAB}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded ${
                          compareSlotA?.id === item.id
                            ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-950 font-semibold'
                            : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-[#222228]'
                        }`}
                      >
                        <GitCompare className="w-3 h-3" />
                        <span>A/B</span>
                      </button>
                    </div>

                    {/* Multi-Format Export */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenExportId((cur) =>
                            cur === item.id ? null : item.id
                          )
                        }
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[10px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-[#222228]"
                      >
                        <Download className="w-3 h-3" />
                        <span>WAV/MP3</span>
                      </button>

                      {openExportId === item.id && (
                        <div className="absolute right-0 bottom-full mb-1 z-30 flex items-center gap-1 p-1 rounded-md bg-white dark:bg-[#1B1B20] border border-zinc-200 dark:border-[#2C2C32] shadow-lg">
                          {(['wav', 'mp3', 'flac', 'ogg'] as ExportFormat[]).map(
                            (fmt) => (
                              <button
                                key={fmt}
                                type="button"
                                onClick={() => {
                                  setOpenExportId(null);
                                  onExportItem(item, fmt);
                                }}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase hover:bg-zinc-900 hover:text-zinc-50 dark:hover:bg-zinc-100 dark:hover:text-zinc-950 text-zinc-700 dark:text-zinc-200"
                              >
                                {fmt}
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
