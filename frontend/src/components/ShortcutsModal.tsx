import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { t } from '../i18n/translations';
import { UILang } from '../types/studio';

export interface ShortcutsModalProps {
  lang: UILang;
  open: boolean;
  version?: string;
  engineVersion?: string;
  developer?: string;
  developerUrl?: string;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  lang,
  open,
  version = '1.0.0',
  engineVersion = '0.2.1',
  developer = 'rackiet',
  developerUrl = 'https://github.com/rackiet',
  onClose,
}) => {
  if (!open) return null;
  const tr = t(lang);

  const rows = [
    { keys: ['Ctrl', 'Enter'], desc: tr.scGenerate },
    { keys: ['Space'], desc: tr.scPlayPause },
    { keys: ['?'], desc: tr.scHelp },
    { keys: ['Esc'], desc: tr.scEsc },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] shadow-2xl p-5 text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-3.5 mb-3.5 border-b border-zinc-200 dark:border-[#242428]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-[#1E1E22] border border-zinc-200 dark:border-[#2C2C32] flex items-center justify-center text-zinc-700 dark:text-zinc-200">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold tracking-tight">
                {tr.shortcutsTitle}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {tr.shortcutsSub}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#1F1F23] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          {rows.map((row, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between py-2 px-3 rounded-md bg-zinc-50 dark:bg-[#111113] border border-zinc-200/80 dark:border-[#222226]"
            >
              <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                {row.desc}
              </span>
              <div className="flex items-center gap-1">
                {row.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded font-mono text-[11px] font-medium bg-white dark:bg-[#1B1B1F] text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-[#2E2E34]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-[#242428] flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          <span>
            OmniVoice Studio v{version} · Core Engine v{engineVersion}
          </span>
          <a
            href={developerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-700 dark:text-zinc-300 hover:text-amber-600 dark:hover:text-[#E59934] transition-colors"
          >
            by @{developer}
          </a>
        </div>
      </div>
    </div>
  );
};
