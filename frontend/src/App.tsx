import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Info,
  Loader2,
  Play,
  Square,
  X,
} from 'lucide-react';
import { studioApi } from './api/client';
import { StudioWavRecorder } from './audio/wavRecorder';
import { BottomPlayerDeck } from './components/BottomPlayerDeck';
import { DualSonicVisualizer } from './components/DualSonicVisualizer';
import { LeftSidebar } from './components/LeftSidebar';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { StudioTour, TOUR_STORAGE_KEY } from './components/StudioTour';
import { TopHeader } from './components/TopHeader';
import {
  DEFAULT_GENERATION_PARAMS,
  detectInitialLanguage,
  SAMPLE_SCRIPTS,
  t,
} from './i18n/translations';
import {
  HistoryGalleryView,
  PodcastStudioView,
  ScriptEditorCard,
  VoiceClonePanel,
  VoiceDesignPanel,
  VoiceLibraryView,
} from './panels';
import {
  BootstrapData,
  DesignCategories,
  DesignPreset,
  ExportFormat,
  GenerationParams,
  HistoryItem,
  NonVerbalTag,
  PodcastTurnInput,
  StagedAudio,
  StepProgress,
  StudioView,
  TelemetryData,
  ThemeMode,
  UILang,
  VoiceProfile,
} from './types/studio';

interface ToastItem {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}

const FALLBACK_CATEGORIES: DesignCategories = {
  gender: ['male', 'female'],
  age: ['child', 'teenager', 'young adult', 'middle-aged', 'elderly'],
  pitch: [
    'very low pitch',
    'low pitch',
    'moderate pitch',
    'high pitch',
    'very high pitch',
  ],
  style: ['whisper'],
  accent: [
    'american accent',
    'british accent',
    'australian accent',
    'canadian accent',
    'indian accent',
    'japanese accent',
    'korean accent',
    'chinese accent',
    'portuguese accent',
    'russian accent',
  ],
  dialect: [
    '四川话',
    '东北话',
    '河南话',
    '陕西话',
    '贵州话',
    '云南话',
    '桂林话',
    '济南话',
    '石家庄话',
    '甘肃话',
    '宁夏话',
    '青岛话',
  ],
};

const FALLBACK_TAGS: NonVerbalTag[] = [
  { tag: '[laughter]', label_id: 'Tertawa', label_en: 'Laughter' },
  { tag: '[sigh]', label_id: 'Helaan Napas', label_en: 'Sigh' },
  { tag: '[surprise-wa]', label_id: 'Kaget (Wa!)', label_en: 'Surprise (Wa!)' },
  { tag: '[surprise-oh]', label_id: 'Kaget (Oh!)', label_en: 'Surprise (Oh!)' },
  { tag: '[surprise-ah]', label_id: 'Kaget (Ah!)', label_en: 'Surprise (Ah!)' },
  { tag: '[question-ah]', label_id: 'Tanya (Ah?)', label_en: 'Question (Ah?)' },
  { tag: '[question-en]', label_id: 'Tanya (Hmm?)', label_en: 'Question (Hmm?)' },
  { tag: '[confirmation-en]', label_id: 'Setuju (He-eh)', label_en: 'Confirm (Mm-hmm)' },
  { tag: '[dissatisfaction-hnn]', label_id: 'Kesal (Hmph)', label_en: 'Dissatisfied (Hmph)' },
];

const INITIAL_PODCAST_TURNS: PodcastTurnInput[] = [
  {
    id: 'turn-1',
    speaker_name: 'Nadia (Host)',
    mode: 'design',
    voice_id: null,
    instruct: 'female, young adult, moderate pitch',
    language: 'Auto',
    text: 'Selamat datang di studio kita hari ini! [laughter] Kita sedang menguji alur produksi dialog multi-pembicara secara langsung.',
    speed: 1.0,
    pause_after_ms: 420,
  },
  {
    id: 'turn-2',
    speaker_name: 'Raka (Guest)',
    mode: 'design',
    voice_id: null,
    instruct: 'male, young adult, low pitch',
    language: 'Auto',
    text: 'Terima kasih Nadia. Pengaturan jeda antar kalimatnya terasa rapi dan sangat membantu saat menyusun naskah episode.',
    speed: 1.0,
    pause_after_ms: 350,
  },
];

const IDLE_PROGRESS: StepProgress = {
  active: false,
  phase: 'idle',
  step: 0,
  total_steps: 32,
  chunk_index: 1,
  total_chunks: 1,
  progress: 0,
  elapsed_ms: 0,
};

export const App: React.FC = () => {
  // UI Preferences (auto-detects browser locale if unset in localStorage)
  const [lang, setLang] = useState<UILang>(() => detectInitialLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('omnivoice_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeView, setActiveView] = useState<StudioView>('clone');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showTour, setShowTour] = useState(false);

  // Bootstrap & Live Studio State
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // Script & Synthesis Parameters (empty by default; sample fills on user click)
  const [scriptText, setScriptText] = useState<string>('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('Auto');
  const [params, setParams] = useState<GenerationParams>({
    ...DEFAULT_GENERATION_PARAMS,
  });
  const [sampleIdx, setSampleIdx] = useState<number>(-1);

  // Voice Clone State
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [stagedAudio, setStagedAudio] = useState<StagedAudio | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [refText, setRefText] = useState<string>('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSavingVoice, setIsSavingVoice] = useState(false);
  const [cloneInstruct, setCloneInstruct] = useState<string>('');

  // Microphone Recorder State
  const recorderRef = useRef<StudioWavRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordLevel, setRecordLevel] = useState(0);

  // Voice Design State
  const [designInstruct, setDesignInstruct] = useState<string>(
    'female, young adult, moderate pitch'
  );

  // Podcast Studio State
  const [podcastTitle, setPodcastTitle] = useState<string>(
    'OmniVoice Studio — Episode 1'
  );
  const [podcastTurns, setPodcastTurns] =
    useState<PodcastTurnInput[]>(INITIAL_PODCAST_TURNS);
  const [normalizeVolume, setNormalizeVolume] = useState<boolean>(true);

  // Active Synthesis SSE Progress
  const [stepProgress, setStepProgress] = useState<StepProgress>(IDLE_PROGRESS);
  const synthStartMsRef = useRef<number>(0);

  // Master Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioElState, setAudioElState] = useState<HTMLAudioElement | null>(null);
  const [activeTrack, setActiveTrack] = useState<HistoryItem | null>(null);
  const [previewLabel, setPreviewLabel] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = useState(0.95);
  const [muted, setMuted] = useState(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const tr = t(lang);

  const pushToast = useCallback(
    (message: string, kind: ToastItem['kind'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('omnivoice_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('omnivoice_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Auto-open Guided Tour gently on very first visit
  useEffect(() => {
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) !== '1') {
        const timer = window.setTimeout(() => setShowTour(true), 350);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore
    }
  }, []);

  // Initial Bootstrap Fetch
  useEffect(() => {
    let mounted = true;
    studioApi
      .getBootstrap()
      .then((data) => {
        if (!mounted) return;
        setBootstrap(data);
        setTelemetry(data.telemetry);
        setVoices(data.voices || []);
        setHistory(data.history || []);
        if (data.default_language) {
          setSelectedLanguage(data.default_language);
        }
        if (data.voices && data.voices.length > 0) {
          setSelectedVoiceId(data.voices[0].id);
        }
        if (data.history && data.history.length > 0) {
          const latest = data.history[0];
          setActiveTrack(latest);
          if (audioRef.current) {
            audioRef.current.src = latest.audio_url;
          }
        }
      })
      .catch((err) => {
        if (!mounted) return;
        pushToast(`Failed to connect to studio backend: ${err.message}`, 'error');
      });

    return () => {
      mounted = false;
    };
  }, [pushToast]);

  // Poll Hardware Telemetry every 4s
  useEffect(() => {
    const id = window.setInterval(() => {
      studioApi
        .getTelemetry()
        .then((tel) => setTelemetry(tel))
        .catch(() => {});
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  // Smooth Elapsed Timer while Synthesizing
  useEffect(() => {
    if (!stepProgress.active) return;
    const timer = window.setInterval(() => {
      setStepProgress((prev) =>
        prev.active
          ? {
              ...prev,
              elapsed_ms: Math.max(0, performance.now() - synthStartMsRef.current),
            }
          : prev
      );
    }, 100);
    return () => window.clearInterval(timer);
  }, [stepProgress.active]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
    el.muted = muted;
    el.loop = loop;
    el.playbackRate = playbackRate;
  }, [volume, muted, loop, playbackRate]);

  const playHistoryItem = useCallback(
    (item: HistoryItem, forcePlay = false) => {
      const el = audioRef.current;
      if (!el) return;

      if (!forcePlay && activeTrack?.id === item.id && !previewLabel) {
        if (el.paused) {
          el.play().catch(() => {});
        } else {
          el.pause();
        }
        return;
      }

      setPreviewLabel(null);
      setActiveTrack(item);
      setCurrentTime(0);
      setAudioDuration(item.duration || 0);
      el.src = item.audio_url;
      el.playbackRate = playbackRate;
      el.play().catch(() => {});
    },
    [activeTrack, previewLabel, playbackRate]
  );

  const playPreviewUrl = useCallback(
    (url: string, label: string) => {
      const el = audioRef.current;
      if (!el) return;
      setActiveTrack(null);
      setPreviewLabel(label);
      setCurrentTime(0);
      setAudioDuration(0);
      el.src = url;
      el.playbackRate = playbackRate;
      el.play().catch(() => {});
    },
    [playbackRate]
  );

  const toggleMasterPlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || (!activeTrack && !previewLabel)) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [activeTrack, previewLabel]);

  const handleSeek = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, seconds);
    setCurrentTime(el.currentTime);
  }, []);

  const handlePrevNextTrack = useCallback(
    (dir: -1 | 1) => {
      if (!history.length) return;
      if (!activeTrack) {
        playHistoryItem(history[0], true);
        return;
      }
      const idx = history.findIndex((h) => h.id === activeTrack.id);
      const nextIdx =
        idx === -1 ? 0 : (idx + dir + history.length) % history.length;
      playHistoryItem(history[nextIdx], true);
    },
    [history, activeTrack, playHistoryItem]
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      setIsUploading(true);
      try {
        const staged = await studioApi.uploadAudio(file);
        setStagedAudio(staged);
        setSelectedVoiceId(null);
        setTrimStart(0);
        setTrimEnd(Number(staged.duration.toFixed(2)));
        const tel = await studioApi.getTelemetry().catch(() => null);
        if (tel) setTelemetry(tel);
      } catch (err: any) {
        pushToast(err.message || 'Audio upload failed.', 'error');
      } finally {
        setIsUploading(false);
      }
    },
    [pushToast]
  );

  const handleStartRecording = useCallback(async () => {
    try {
      const recorder = new StudioWavRecorder();
      recorderRef.current = recorder;
      setRecordSeconds(0);
      setRecordLevel(0);
      await recorder.start({
        onLevel: (lvl) => setRecordLevel(lvl),
        onTick: (sec) => setRecordSeconds(sec),
      });
      setIsRecording(true);
    } catch (err: any) {
      pushToast(
        err.message || 'Unable to access microphone.',
        'error'
      );
    }
  }, [pushToast]);

  const handleStopRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    setIsRecording(false);
    setRecordLevel(0);
    try {
      const wavFile = await recorder.stop(bootstrap?.sampling_rate || 24000);
      await handleUploadFile(wavFile);
    } catch (err: any) {
      pushToast(err.message || 'Failed to encode recording.', 'error');
    } finally {
      recorderRef.current = null;
    }
  }, [bootstrap?.sampling_rate, handleUploadFile, pushToast]);

  const handleAutoTranscribe = useCallback(async () => {
    if (!stagedAudio) return;
    setIsTranscribing(true);
    try {
      const res = await studioApi.transcribeStagedAudio({
        temp_audio_id: stagedAudio.temp_audio_id,
        trim_start: trimStart,
        trim_end: trimEnd > trimStart ? trimEnd : null,
      });
      if (res.text) {
        setRefText(res.text);
      }
      pushToast(tr.toastTranscribed, 'success');
      const tel = await studioApi.getTelemetry().catch(() => null);
      if (tel) setTelemetry(tel);
    } catch (err: any) {
      pushToast(err.message || 'Auto-transcribe failed.', 'error');
    } finally {
      setIsTranscribing(false);
    }
  }, [stagedAudio, trimStart, trimEnd, pushToast, tr.toastTranscribed]);

  const handleSaveVoiceProfile = useCallback(
    async (meta: {
      name: string;
      description: string;
      language: string;
      color: string;
    }) => {
      if (!stagedAudio) {
        pushToast(tr.toastNeedCloneRef, 'error');
        return;
      }
      if (!bootstrap?.asr_preloaded && !refText.trim()) {
        pushToast(tr.toastNeedRefText, 'error');
        return;
      }
      setIsSavingVoice(true);
      try {
        const created = await studioApi.createVoiceProfile({
          name: meta.name,
          description: meta.description,
          language: meta.language || selectedLanguage,
          color: meta.color,
          temp_audio_id: stagedAudio.temp_audio_id,
          ref_text: refText.trim(),
          trim_start: trimStart,
          trim_end: trimEnd > trimStart ? trimEnd : null,
          preprocess_prompt: params.preprocess_prompt,
        });
        setVoices((prev) => [created, ...prev]);
        setSelectedVoiceId(created.id);
        pushToast(tr.toastVoiceSaved, 'success');
      } catch (err: any) {
        pushToast(err.message || 'Failed to save voice profile.', 'error');
      } finally {
        setIsSavingVoice(false);
      }
    },
    [
      stagedAudio,
      bootstrap?.asr_preloaded,
      refText,
      selectedLanguage,
      trimStart,
      trimEnd,
      params.preprocess_prompt,
      pushToast,
      tr.toastNeedCloneRef,
      tr.toastNeedRefText,
      tr.toastVoiceSaved,
    ]
  );

  const handleGenerate = useCallback(async () => {
    if (stepProgress.active) return;

    const mode: 'clone' | 'design' | 'auto' =
      activeView === 'design'
        ? 'design'
        : activeView === 'auto'
        ? 'auto'
        : 'clone';

    if (!scriptText.trim()) {
      pushToast(tr.toastNeedText, 'error');
      return;
    }

    if (mode === 'clone') {
      if (!selectedVoiceId && !stagedAudio) {
        pushToast(tr.toastNeedCloneRef, 'error');
        return;
      }
      if (
        !selectedVoiceId &&
        stagedAudio &&
        !bootstrap?.asr_preloaded &&
        !refText.trim()
      ) {
        pushToast(tr.toastNeedRefText, 'error');
        return;
      }
    }

    synthStartMsRef.current = performance.now();
    setStepProgress({
      active: true,
      phase: 'preparing',
      step: 0,
      total_steps: params.num_step,
      chunk_index: 1,
      total_chunks: 1,
      progress: 2,
      elapsed_ms: 0,
    });

    try {
      await studioApi.streamGenerate(
        {
          mode,
          text: scriptText.trim(),
          language: selectedLanguage,
          voice_id: mode === 'clone' ? selectedVoiceId : null,
          temp_audio_id:
            mode === 'clone' && !selectedVoiceId
              ? stagedAudio?.temp_audio_id ?? null
              : null,
          ref_text:
            mode === 'clone' && !selectedVoiceId ? refText.trim() || null : null,
          trim_start:
            mode === 'clone' && !selectedVoiceId ? trimStart : null,
          trim_end:
            mode === 'clone' && !selectedVoiceId && trimEnd > trimStart
              ? trimEnd
              : null,
          instruct:
            mode === 'design'
              ? designInstruct.trim() || null
              : mode === 'clone' && cloneInstruct.trim()
              ? cloneInstruct.trim()
              : null,
          params,
        },
        {
          onStatus: (ev) => {
            setStepProgress((prev) => ({
              ...prev,
              phase: ev.phase || ev.status || prev.phase,
              message: ev.message,
            }));
          },
          onStep: (ev) => {
            const step = Number(ev.step || 0);
            const totalSteps = Number(ev.total_steps || params.num_step || 32);
            const chunkIdx = Number(ev.chunk_index || 1);
            const totalChunks = Math.max(1, Number(ev.total_chunks || 1));
            const pct =
              ev.progress !== undefined
                ? Number(ev.progress)
                : (((chunkIdx - 1) + step / Math.max(1, totalSteps)) /
                    totalChunks) *
                  100;

            setStepProgress((prev) => ({
              ...prev,
              active: true,
              phase: 'diffusing',
              step,
              total_steps: totalSteps,
              chunk_index: chunkIdx,
              total_chunks: totalChunks,
              progress: Math.min(99, Math.max(3, pct)),
              elapsed_ms: Math.max(0, performance.now() - synthStartMsRef.current),
            }));
          },
          onComplete: (item) => {
            setStepProgress(IDLE_PROGRESS);
            setHistory((prev) => [
              item,
              ...prev.filter((existing) => existing.id !== item.id),
            ]);
            playHistoryItem(item, true);
            pushToast(tr.toastSynthDone, 'success');
          },
          onError: (msg, cancelled) => {
            setStepProgress(IDLE_PROGRESS);
            const isCancel = Boolean(cancelled) || /cancel|batal/i.test(msg);
            pushToast(
              isCancel ? tr.toastCancelled : msg,
              isCancel ? 'info' : 'error'
            );
          },
        }
      );
    } catch (err: any) {
      setStepProgress(IDLE_PROGRESS);
      pushToast(err.message || 'Synthesis failed.', 'error');
    } finally {
      setStepProgress((prev) => (prev.active ? IDLE_PROGRESS : prev));
      studioApi
        .getTelemetry()
        .then((tel) => setTelemetry(tel))
        .catch(() => {});
    }
  }, [
    stepProgress.active,
    activeView,
    scriptText,
    selectedVoiceId,
    stagedAudio,
    bootstrap?.asr_preloaded,
    refText,
    params,
    selectedLanguage,
    trimStart,
    trimEnd,
    designInstruct,
    cloneInstruct,
    playHistoryItem,
    pushToast,
    tr.toastNeedText,
    tr.toastNeedCloneRef,
    tr.toastNeedRefText,
    tr.toastSynthDone,
    tr.toastCancelled,
  ]);

  const handleGeneratePodcast = useCallback(async () => {
    if (stepProgress.active) return;
    const validTurns = podcastTurns.filter((turn) => turn.text.trim().length > 0);
    if (validTurns.length === 0) {
      pushToast(tr.toastNeedText, 'error');
      return;
    }

    synthStartMsRef.current = performance.now();
    setStepProgress({
      active: true,
      phase: 'podcast',
      step: 0,
      total_steps: params.num_step,
      chunk_index: 1,
      total_chunks: 1,
      turn_index: 1,
      total_turns: validTurns.length,
      speaker_name: validTurns[0].speaker_name,
      progress: 2,
      elapsed_ms: 0,
    });

    try {
      await studioApi.streamPodcast(
        {
          title: podcastTitle.trim() || 'OmniVoice Podcast Episode',
          turns: validTurns,
          normalize_volume: normalizeVolume,
          params,
        },
        {
          onStatus: (ev) => {
            setStepProgress((prev) => ({
              ...prev,
              phase: ev.phase || 'podcast',
              turn_index: ev.turn_index ?? prev.turn_index,
              total_turns: ev.total_turns ?? prev.total_turns,
              speaker_name: ev.speaker_name ?? prev.speaker_name,
              message: ev.message,
            }));
          },
          onStep: (ev) => {
            const step = Number(ev.step || 0);
            const totalSteps = Number(ev.total_steps || params.num_step || 32);
            const turnIdx = Number(ev.turn_index || 1);
            const totalTurns = Math.max(
              1,
              Number(ev.total_turns || validTurns.length)
            );
            const pct =
              ev.progress !== undefined
                ? Number(ev.progress)
                : (((turnIdx - 1) + step / Math.max(1, totalSteps)) /
                    totalTurns) *
                  100;

            setStepProgress((prev) => ({
              ...prev,
              active: true,
              step,
              total_steps: totalSteps,
              chunk_index: Number(ev.chunk_index || 1),
              total_chunks: Number(ev.total_chunks || 1),
              turn_index: turnIdx,
              total_turns: totalTurns,
              speaker_name: ev.speaker_name ?? prev.speaker_name,
              progress: Math.min(99, Math.max(3, pct)),
              elapsed_ms: Math.max(0, performance.now() - synthStartMsRef.current),
            }));
          },
          onComplete: (item) => {
            setStepProgress(IDLE_PROGRESS);
            setHistory((prev) => [
              item,
              ...prev.filter((existing) => existing.id !== item.id),
            ]);
            playHistoryItem(item, true);
            pushToast(tr.toastPodcastDone, 'success');
          },
          onError: (msg, cancelled) => {
            setStepProgress(IDLE_PROGRESS);
            const isCancel = Boolean(cancelled) || /cancel|batal/i.test(msg);
            pushToast(
              isCancel ? tr.toastCancelled : msg,
              isCancel ? 'info' : 'error'
            );
          },
        }
      );
    } catch (err: any) {
      setStepProgress(IDLE_PROGRESS);
      pushToast(err.message || 'Podcast synthesis failed.', 'error');
    } finally {
      setStepProgress((prev) => (prev.active ? IDLE_PROGRESS : prev));
      studioApi
        .getTelemetry()
        .then((tel) => setTelemetry(tel))
        .catch(() => {});
    }
  }, [
    stepProgress.active,
    podcastTurns,
    podcastTitle,
    normalizeVolume,
    params,
    playHistoryItem,
    pushToast,
    tr.toastNeedText,
    tr.toastPodcastDone,
    tr.toastCancelled,
  ]);

  const handleCancelGeneration = useCallback(() => {
    studioApi.cancelGeneration().catch(() => {});
  }, []);

  const handleToggleVoiceStar = useCallback(async (voice: VoiceProfile) => {
    try {
      const updated = await studioApi.updateVoiceProfile(voice.id, {
        starred: !voice.starred,
      });
      setVoices((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    } catch {
      // ignore
    }
  }, []);

  const handleUpdateVoice = useCallback(
    async (
      id: string,
      patch: {
        name?: string;
        description?: string;
        color?: string;
        ref_text?: string;
        language?: string;
      }
    ) => {
      try {
        const updated = await studioApi.updateVoiceProfile(id, patch);
        setVoices((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        pushToast(tr.toastVoiceUpdated, 'success');
      } catch (err: any) {
        pushToast(err.message || 'Failed to update voice profile.', 'error');
      }
    },
    [pushToast, tr.toastVoiceUpdated]
  );

  const handleRetranscribeVoice = useCallback(
    async (id: string) => {
      try {
        const updated = await studioApi.retranscribeVoiceProfile(id);
        setVoices((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        pushToast(tr.toastVoiceRetranscribed, 'success');
        const tel = await studioApi.getTelemetry().catch(() => null);
        if (tel) setTelemetry(tel);
      } catch (err: any) {
        pushToast(err.message || 'Re-transcription failed.', 'error');
        throw err;
      }
    },
    [pushToast, tr.toastVoiceRetranscribed]
  );

  const handleDeleteVoice = useCallback(
    async (id: string) => {
      try {
        await studioApi.deleteVoiceProfile(id);
        setVoices((prev) => prev.filter((v) => v.id !== id));
        if (selectedVoiceId === id) setSelectedVoiceId(null);
        pushToast(tr.toastVoiceDeleted, 'info');
      } catch (err: any) {
        pushToast(err.message || 'Failed to delete voice profile.', 'error');
      }
    },
    [selectedVoiceId, pushToast, tr.toastVoiceDeleted]
  );

  const handleToggleHistoryStar = useCallback(async (item: HistoryItem) => {
    try {
      const updated = await studioApi.updateHistoryItem(item.id, {
        starred: !item.starred,
      });
      setHistory((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
      setActiveTrack((cur) => (cur?.id === updated.id ? updated : cur));
    } catch {
      // ignore
    }
  }, []);

  const handleRenameHistory = useCallback(
    async (id: string, title: string) => {
      try {
        const updated = await studioApi.updateHistoryItem(id, { title });
        setHistory((prev) =>
          prev.map((h) => (h.id === updated.id ? updated : h))
        );
        setActiveTrack((cur) => (cur?.id === updated.id ? updated : cur));
      } catch (err: any) {
        pushToast(err.message || 'Failed to rename take.', 'error');
      }
    },
    [pushToast]
  );

  const handleDeleteHistory = useCallback(
    async (id: string) => {
      try {
        await studioApi.deleteHistoryItem(id);
        setHistory((prev) => prev.filter((h) => h.id !== id));
        if (activeTrack?.id === id) {
          audioRef.current?.pause();
          setActiveTrack(null);
        }
      } catch (err: any) {
        pushToast(err.message || 'Failed to delete take.', 'error');
      }
    },
    [activeTrack?.id, pushToast]
  );

  const handleExportItem = useCallback(
    (item: HistoryItem, format: ExportFormat) => {
      const url = studioApi.getExportUrl(item.id, format);
      const link = document.createElement('a');
      link.href = url;
      const baseName = item.filename.replace(/\.[^.]+$/, '');
      link.download = `${baseName}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    []
  );

  const handleRemixItem = useCallback(
    (item: HistoryItem) => {
      if (item.mode === 'podcast') {
        setActiveView('podcast');
        setPodcastTitle(item.title);
        if (Array.isArray(item.params?.turns) && item.params.turns.length > 0) {
          setPodcastTurns(item.params.turns);
        }
      } else {
        setActiveView(item.mode);
        setScriptText(item.text);
        if (item.language) setSelectedLanguage(item.language);
        if (item.mode === 'clone' && item.voice_id) {
          setSelectedVoiceId(item.voice_id);
        }
        if (item.mode === 'design' && item.instruct) {
          setDesignInstruct(item.instruct);
        }
      }
      if (item.params) {
        setParams((prev) => ({
          ...prev,
          ...Object.fromEntries(
            Object.entries(item.params).filter(([k]) => k in prev)
          ),
        }));
      }
      pushToast(tr.toastRemixLoaded, 'info');
    },
    [pushToast, tr.toastRemixLoaded]
  );

  const handleOpenFolder = useCallback(() => {
    studioApi
      .openOutputFolder()
      .then(() => pushToast(tr.toastFolderOpened, 'info'))
      .catch((err) => pushToast(err.message, 'error'));
  }, [pushToast, tr.toastFolderOpened]);

  const handleCycleSample = useCallback(() => {
    const nextIdx = (sampleIdx + 1) % SAMPLE_SCRIPTS.length;
    setSampleIdx(nextIdx);
    const sample = SAMPLE_SCRIPTS[nextIdx];
    setScriptText(sample.text);
    if (bootstrap?.languages?.length) {
      const match = bootstrap.languages.find((l) =>
        l.toLowerCase().startsWith(sample.langMatch.toLowerCase())
      );
      if (match) setSelectedLanguage(match);
    }
    if (sample.designInstruct && activeView === 'design') {
      setDesignInstruct(sample.designInstruct);
    }
  }, [sampleIdx, bootstrap?.languages, activeView]);

  // Global Studio Keyboard Shortcuts: Ctrl+Enter, Space, ?, Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showShortcuts) {
        setShowShortcuts(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (activeView === 'podcast') {
          handleGeneratePodcast();
        } else if (
          activeView === 'clone' ||
          activeView === 'design' ||
          activeView === 'auto'
        ) {
          handleGenerate();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTypingTarget) return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleMasterPlay();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((s) => !s);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showShortcuts,
    activeView,
    handleGenerate,
    handleGeneratePodcast,
    toggleMasterPlay,
  ]);

  const languages = useMemo(
    () =>
      bootstrap?.languages?.length
        ? bootstrap.languages
        : [
            'Auto',
            'Indonesian (id)',
            'English (en)',
            'Japanese (ja)',
            'Chinese (zh)',
            'Korean (ko)',
            'Arabic (ar)',
            'Javanese (jv)',
            'Sundanese (su)',
          ],
    [bootstrap?.languages]
  );

  const pinnedLanguages = useMemo(
    () =>
      bootstrap?.pinned_languages?.length
        ? bootstrap.pinned_languages
        : [
            'Auto',
            'Indonesian (id)',
            'English (en)',
            'Japanese (ja)',
            'Chinese (zh)',
            'Korean (ko)',
          ],
    [bootstrap?.pinned_languages]
  );

  const nonverbalTags = bootstrap?.nonverbal_tags?.length
    ? bootstrap.nonverbal_tags
    : FALLBACK_TAGS;

  const designCategories =
    bootstrap?.design_categories ?? FALLBACK_CATEGORIES;
  const designPresets: DesignPreset[] = bootstrap?.design_presets ?? [];

  const isSingleSynthView =
    activeView === 'clone' || activeView === 'design' || activeView === 'auto';
  const showRightInspector = isSingleSynthView || activeView === 'podcast';

  const studioVersion =
    bootstrap?.version && bootstrap.version !== '0.2.1'
      ? bootstrap.version
      : '1.0.0';
  const engineVersion = bootstrap?.engine_version || '0.2.1';
  const developerHandle = bootstrap?.developer || 'rackiet';
  const developerUrl = bootstrap?.developer_url || 'https://github.com/rackiet';

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#F6F6F5] dark:bg-[#0B0B0C] text-[#18181B] dark:text-[#F4F4F5] transition-colors duration-150">
      {/* Hidden Master HTML5 Audio Element */}
      <audio
        ref={(node) => {
          audioRef.current = node;
          if (node !== audioElState) {
            setAudioElState(node);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setAudioDuration(dur);
          }
        }}
        preload="metadata"
      />

      {/* Top Studio Bar */}
      <TopHeader
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark'))}
        telemetry={telemetry}
        version={studioVersion}
        engineVersion={engineVersion}
        developer={developerHandle}
        developerUrl={developerUrl}
        onOpenFolder={handleOpenFolder}
        onStartTour={() => setShowTour(true)}
        showShortcuts={showShortcuts}
        onToggleShortcuts={(open) =>
          setShowShortcuts((cur) => (typeof open === 'boolean' ? open : !cur))
        }
      />

      {/* 3-Zone Main Studio Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Zone 1: Left Navigation Rail */}
        <LeftSidebar
          lang={lang}
          activeView={activeView}
          onSelectView={setActiveView}
          voicesCount={voices.length}
          historyCount={history.length}
          telemetry={telemetry}
          checkpoint={bootstrap?.checkpoint || 'k2-fsa/OmniVoice'}
          samplingRate={bootstrap?.sampling_rate || 24000}
          version={studioVersion}
          engineVersion={engineVersion}
          developer={developerHandle}
          developerUrl={developerUrl}
        />

        {/* Zone 2: Center Studio Workstation */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto px-4 lg:px-6 py-4 space-y-4">
          {isSingleSynthView && (
            <div className="max-w-4xl mx-auto space-y-3.5 pb-4">
              {/* Mode Header + Primary CTA */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {activeView === 'clone'
                      ? tr.modeTitleClone
                      : activeView === 'design'
                      ? tr.modeTitleDesign
                      : tr.modeTitleAuto}
                  </h1>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {activeView === 'clone'
                      ? tr.modeSubClone
                      : activeView === 'design'
                      ? tr.modeSubDesign
                      : tr.modeSubAuto}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {stepProgress.active ? (
                    <button
                      type="button"
                      onClick={handleCancelGeneration}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30 transition-colors"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>{tr.cancelBtn}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-50 dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{tr.generateBtn}</span>
                      <kbd className="hidden sm:inline-block px-1.5 py-0.2 text-[10px] font-mono rounded bg-zinc-800 text-zinc-200 dark:bg-zinc-200 dark:text-zinc-800">
                        {tr.shortcutHint}
                      </kbd>
                    </button>
                  )}
                </div>
              </div>

              {/* Studio Waveform & Level Monitor */}
              <DualSonicVisualizer
                lang={lang}
                theme={theme}
                stepProgress={stepProgress}
                activeTrack={activeTrack}
                fallbackPeaks={stagedAudio?.peaks}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={audioDuration}
                audioElement={audioElState}
                onCancelGeneration={handleCancelGeneration}
                onSeek={handleSeek}
              />

              {/* Script Editor Card */}
              <ScriptEditorCard
                lang={lang}
                text={scriptText}
                onChangeText={setScriptText}
                selectedLanguage={selectedLanguage}
                onChangeLanguage={setSelectedLanguage}
                languages={languages}
                pinnedLanguages={pinnedLanguages}
                nonverbalTags={nonverbalTags}
                normalizeText={params.normalize_text}
                onToggleNormalize={(val) =>
                  setParams((prev) => ({ ...prev, normalize_text: val }))
                }
                speed={params.speed}
                onInsertSample={handleCycleSample}
              />

              {/* Mode-Specific Panel */}
              {activeView === 'clone' && (
                <VoiceClonePanel
                  lang={lang}
                  voices={voices}
                  selectedVoiceId={selectedVoiceId}
                  onSelectVoice={setSelectedVoiceId}
                  stagedAudio={stagedAudio}
                  isUploading={isUploading}
                  onUploadFile={handleUploadFile}
                  isRecording={isRecording}
                  recordSeconds={recordSeconds}
                  recordLevel={recordLevel}
                  onStartRecording={handleStartRecording}
                  onStopRecording={handleStopRecording}
                  trimStart={trimStart}
                  trimEnd={trimEnd}
                  onChangeTrim={(s, e) => {
                    setTrimStart(s);
                    setTrimEnd(e);
                  }}
                  refText={refText}
                  onChangeRefText={setRefText}
                  isTranscribing={isTranscribing}
                  onAutoTranscribe={handleAutoTranscribe}
                  onSaveVoiceProfile={handleSaveVoiceProfile}
                  isSavingVoice={isSavingVoice}
                  cloneInstruct={cloneInstruct}
                  onChangeCloneInstruct={setCloneInstruct}
                  onPreviewUrl={playPreviewUrl}
                />
              )}

              {activeView === 'design' && (
                <VoiceDesignPanel
                  lang={lang}
                  categories={designCategories}
                  presets={designPresets}
                  instruct={designInstruct}
                  onChangeInstruct={setDesignInstruct}
                />
              )}

              {activeView === 'auto' && (
                <div className="p-4 rounded-lg bg-white dark:bg-[#151518] border border-zinc-200 dark:border-[#242428] flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-md bg-zinc-100 dark:bg-[#1E1E24] border border-zinc-200 dark:border-[#2C2C32] flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-200">
                    <AudioLines className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {tr.autoBannerTitle}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {tr.autoBannerDesc}
                    </p>
                  </div>
                </div>
              )}

              {/* Bottom Generate Action Bar */}
              <div className="pt-1 flex items-center justify-end">
                <button
                  type="button"
                  disabled={stepProgress.active}
                  onClick={handleGenerate}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-50 dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 disabled:opacity-50 transition-colors"
                >
                  {stepProgress.active ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        {tr.generatingBtn} ({Math.round(stepProgress.progress)}%)
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{tr.generateBtn}</span>
                      <kbd className="px-1.5 py-0.2 text-[10px] font-mono rounded bg-zinc-800 text-zinc-200 dark:bg-zinc-200 dark:text-zinc-800">
                        {tr.shortcutHint}
                      </kbd>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {activeView === 'podcast' && (
            <div className="max-w-4xl mx-auto space-y-3.5 pb-4">
              <DualSonicVisualizer
                lang={lang}
                theme={theme}
                stepProgress={stepProgress}
                activeTrack={activeTrack}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={audioDuration}
                audioElement={audioElState}
                onCancelGeneration={handleCancelGeneration}
                onSeek={handleSeek}
              />

              <PodcastStudioView
                lang={lang}
                turns={podcastTurns}
                onChangeTurns={setPodcastTurns}
                podcastTitle={podcastTitle}
                onChangeTitle={setPodcastTitle}
                voices={voices}
                presets={designPresets}
                languages={languages}
                pinnedLanguages={pinnedLanguages}
                nonverbalTags={nonverbalTags}
                normalizeVolume={normalizeVolume}
                onToggleNormalizeVolume={setNormalizeVolume}
                onGeneratePodcast={handleGeneratePodcast}
                isGenerating={stepProgress.active}
              />
            </div>
          )}

          {activeView === 'voices' && (
            <div className="max-w-6xl mx-auto pb-4">
              <VoiceLibraryView
                lang={lang}
                voices={voices}
                onPlaySample={(voice) =>
                  playPreviewUrl(voice.sample_url, `${voice.name} (Sample)`)
                }
                onUseVoiceInClone={(voice) => {
                  setSelectedVoiceId(voice.id);
                  setActiveView('clone');
                }}
                onToggleStar={handleToggleVoiceStar}
                onUpdateVoice={handleUpdateVoice}
                onDeleteVoice={handleDeleteVoice}
                onRetranscribeVoice={handleRetranscribeVoice}
                onJumpToNewClone={() => {
                  setSelectedVoiceId(null);
                  setActiveView('clone');
                }}
              />
            </div>
          )}

          {activeView === 'history' && (
            <div className="max-w-6xl mx-auto pb-4">
              <HistoryGalleryView
                lang={lang}
                items={history}
                activeTrackId={activeTrack?.id ?? null}
                isPlaying={isPlaying}
                onPlayItem={(item) => playHistoryItem(item)}
                onRemixItem={handleRemixItem}
                onToggleStar={handleToggleHistoryStar}
                onRenameItem={handleRenameHistory}
                onDeleteItem={handleDeleteHistory}
                onExportItem={handleExportItem}
                onOpenFolder={handleOpenFolder}
              />
            </div>
          )}
        </main>

        {/* Zone 3: Right Acoustic Inspector & Recent Session Takes */}
        {showRightInspector && (
          <RightInspectorPanel
            lang={lang}
            params={params}
            onChangeParams={setParams}
            recentHistory={history}
            activeTrackId={activeTrack?.id ?? null}
            isPlaying={isPlaying}
            onPlayItem={(item) => playHistoryItem(item)}
            onToggleStar={handleToggleHistoryStar}
            onRemixItem={handleRemixItem}
            onExportItem={handleExportItem}
            onViewAllHistory={() => setActiveView('history')}
          />
        )}
      </div>

      {/* Persistent Master Transport Deck */}
      <BottomPlayerDeck
        lang={lang}
        activeTrack={activeTrack}
        previewLabel={previewLabel}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={audioDuration}
        playbackRate={playbackRate}
        loop={loop}
        volume={volume}
        muted={muted}
        onTogglePlay={toggleMasterPlay}
        onPrevTrack={() => handlePrevNextTrack(-1)}
        onNextTrack={() => handlePrevNextTrack(1)}
        onSeek={handleSeek}
        onChangePlaybackRate={setPlaybackRate}
        onToggleLoop={() => setLoop((l) => !l)}
        onChangeVolume={(v) => {
          setMuted(false);
          setVolume(v);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onExportTrack={handleExportItem}
      />

      {/* Interactive Step-by-Step Guided Tour */}
      <StudioTour
        lang={lang}
        open={showTour}
        activeView={activeView}
        onSelectView={setActiveView}
        onClose={() => setShowTour(false)}
      />

      {/* Architectural Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center gap-2.5 px-3 py-2 rounded-md border shadow-lg text-xs font-medium bg-white dark:bg-[#18181C] text-zinc-900 dark:text-zinc-100 ${
                toast.kind === 'success'
                  ? 'border-emerald-500/40'
                  : toast.kind === 'error'
                  ? 'border-red-500/40'
                  : 'border-zinc-200 dark:border-[#2C2C32]'
              }`}
            >
              {toast.kind === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
              ) : toast.kind === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-500" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                }
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default App;
