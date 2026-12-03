export type UILang = 'id' | 'en';
export type ThemeMode = 'dark' | 'light';
export type StudioView = 'clone' | 'design' | 'auto' | 'podcast' | 'voices' | 'history';
export type ExportFormat = 'wav' | 'mp3' | 'flac' | 'ogg';

export interface NonVerbalTag {
  tag: string;
  label_id: string;
  label_en: string;
}

export interface DesignCategories {
  gender: string[];
  age: string[];
  pitch: string[];
  style: string[];
  accent: string[];
  dialect: string[];
}

export interface DesignPreset {
  id: string;
  name_id: string;
  name_en: string;
  desc_id: string;
  desc_en: string;
  instruct: string;
  badge: string;
  gradient: string;
}

export interface TelemetryData {
  device: string;
  gpu_name: string;
  cuda_available: boolean;
  vram_used_gb: number;
  vram_total_gb: number;
  busy: boolean;
  accelerator?: string;
  has_vram_meter?: boolean;
  dtype?: string;
}

export interface StagedAudio {
  temp_audio_id: string;
  filename: string;
  duration: number;
  sample_rate: number;
  rms: number;
  peaks: number[];
  preview_url: string;
  optimal_range: boolean;
}

export interface VoiceProfile {
  id: string;
  name: string;
  description: string;
  language: string;
  color: string;
  ref_text: string;
  duration: number;
  peaks: number[];
  sample_url: string;
  starred: boolean;
  created_at: string;
}

export interface PodcastSegment {
  turn_index: number;
  speaker_name: string;
  text: string;
  start_sec: number;
  end_sec: number;
}

export interface HistoryItem {
  id: string;
  title: string;
  filename: string;
  text: string;
  mode: 'clone' | 'design' | 'auto' | 'podcast';
  language: string;
  voice_label: string;
  voice_id: string | null;
  instruct: string | null;
  duration: number;
  inference_ms: number;
  rtf: number;
  sample_rate: number;
  starred: boolean;
  created_at: string;
  peaks: number[];
  audio_url: string;
  params: Record<string, any>;
  segments?: PodcastSegment[];
}

export interface GenerationParams {
  speed: number;
  duration: number | null;
  num_step: number;
  guidance_scale: number;
  denoise: boolean;
  preprocess_prompt: boolean;
  postprocess_output: boolean;
  normalize_text: boolean;
  t_shift: number;
  position_temperature: number;
  class_temperature: number;
  layer_penalty_factor: number;
  pad_duration: number;
  fade_duration: number;
  audio_chunk_duration: number;
  audio_chunk_threshold: number;
}

export interface PodcastTurnInput {
  id: string;
  speaker_name: string;
  mode: 'clone' | 'design' | 'auto';
  voice_id: string | null;
  instruct: string;
  language: string;
  text: string;
  speed: number;
  pause_after_ms: number;
}

export interface StepProgress {
  active: boolean;
  phase: string;
  step: number;
  total_steps: number;
  chunk_index: number;
  total_chunks: number;
  turn_index?: number;
  total_turns?: number;
  speaker_name?: string;
  progress: number;
  elapsed_ms: number;
  message?: string;
}

export interface BootstrapData {
  app_name: string;
  version: string;
  engine_version?: string;
  developer?: string;
  developer_url?: string;
  checkpoint: string;
  sampling_rate: number;
  default_language: string;
  asr_preloaded: boolean;
  tn_available?: boolean;
  languages: string[];
  pinned_languages: string[];
  nonverbal_tags: NonVerbalTag[];
  design_categories: DesignCategories;
  design_presets: DesignPreset[];
  telemetry: TelemetryData;
  voices: VoiceProfile[];
  history: HistoryItem[];
}
