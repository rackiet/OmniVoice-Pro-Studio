import { GenerationParams, UILang } from '../types/studio';

export function detectInitialLanguage(): UILang {
  try {
    const saved = localStorage.getItem('omnivoice_lang');
    if (saved === 'id' || saved === 'en') {
      return saved;
    }
    if (
      typeof navigator !== 'undefined' &&
      navigator.language &&
      navigator.language.toLowerCase().startsWith('id')
    ) {
      return 'id';
    }
  } catch {
    // Fallback to English if storage/navigator unavailable
  }
  return 'en';
}

export const DEFAULT_GENERATION_PARAMS: GenerationParams = {
  speed: 1.0,
  duration: null,
  num_step: 32,
  guidance_scale: 2.0,
  denoise: true,
  preprocess_prompt: true,
  postprocess_output: true,
  normalize_text: false,
  t_shift: 0.1,
  position_temperature: 5.0,
  class_temperature: 0.0,
  layer_penalty_factor: 5.0,
  pad_duration: 0.1,
  fade_duration: 0.1,
  audio_chunk_duration: 15.0,
  audio_chunk_threshold: 30.0,
};

export interface SampleScript {
  id: string;
  langMatch: string;
  label_id: string;
  label_en: string;
  text: string;
  designInstruct?: string;
}

export const SAMPLE_SCRIPTS: SampleScript[] = [
  {
    id: 'en-studio',
    langMatch: 'English',
    label_id: 'Narasi Dokumenter Inggris',
    label_en: 'Documentary Narration (EN)',
    text: 'Good evening. Tonight we examine how compact acoustic models synthesize natural speech directly on local workstation hardware.',
    designInstruct: 'male, middle-aged, low pitch, british accent',
  },
  {
    id: 'id-podcast',
    langMatch: 'Indonesian',
    label_id: 'Pembuka Podcast Indonesia',
    label_en: 'Indonesian Podcast Intro',
    text: 'Halo semuanya, selamat datang kembali di studio rekaman kita! [laughter] Hari ini kita membahas cara merancang karakter vokal untuk produksi audio.',
    designInstruct: 'female, young adult, moderate pitch',
  },
  {
    id: 'id-story',
    langMatch: 'Indonesian',
    label_id: 'Narasi Buku Audio Malam',
    label_en: 'Late-Night Audiobook (ID)',
    text: '[sigh] Malam itu hujan turun perlahan di sudut kota Bandung. Lampu jalan memantul di aspal basah, menyisakan suasana tenang.',
    designInstruct: 'male, middle-aged, low pitch',
  },
  {
    id: 'ja-voice',
    langMatch: 'Japanese',
    label_id: 'Dialog Bahasa Jepang',
    label_en: 'Japanese Voiceover Line',
    text: '[surprise-wa] すごい！ローカル環境でここまで自然な音声が生成できるなんて驚きですね。',
    designInstruct: 'female, young adult, moderate pitch',
  },
  {
    id: 'jv-sapa',
    langMatch: 'Javanese',
    label_id: 'Sapaan Bahasa Jawa Halus',
    label_en: 'Polite Javanese Greeting',
    text: 'Sugeng rawuh wonten ing OmniVoice Studio. Mugi dinten menika tansah pinaringan kasarasan lan kabagyan kangge kita sedaya.',
    designInstruct: 'male, middle-aged, moderate pitch',
  },
];

export const STUDIO_TEXT = {
  id: {
    appSubtitle: '24 kHz Neural Speech Workstation',
    openFolder: 'Folder hasil/',
    openFolderTooltip: 'Buka direktori hasil/ di pengelola berkas',
    tourBtn: 'Panduan',
    tourTooltip: 'Mulai panduan langkah demi langkah OmniVoice Studio',
    shortcuts: 'Pintasan',
    themeDark: 'Mode Karbon Gelap',
    themeLight: 'Mode Kertas Terang',
    hwReady: 'Siap',
    hwBusy: 'Memproses',

    // Navigation
    navGroupCreate: 'PRODUKSI SUARA',
    navGroupAssets: 'PUSTAKA & ARSIP',
    navClone: 'Voice Clone',
    navCloneDesc: 'Referensi 3–10 detik',
    navDesign: 'Voice Design',
    navDesignDesc: 'Atribut karakter vokal',
    navAuto: 'Auto Voice',
    navAutoDesc: 'Pemilihan suara otomatis',
    navPodcast: 'Podcast Studio',
    navPodcastDesc: 'Dialog multi-pembicara',
    navVoices: 'Voice Library',
    navVoicesDesc: 'Profil suara .pt tersimpan',
    navHistory: 'Arsip hasil/',
    navHistoryDesc: 'Riwayat & ekspor multi-format',

    // Center Workspace
    modeTitleClone: 'Voice Clone',
    modeSubClone: 'Pilih profil suara .pt tersimpan atau unggah/rekam sampel referensi 3–10 detik.',
    modeTitleDesign: 'Voice Design',
    modeSubDesign: 'Tentukan karakter suara menggunakan preset studio atau parameter akustik.',
    modeTitleAuto: 'Auto Voice',
    modeSubAuto: 'Pemilihan karakter vokal otomatis berdasarkan struktur kalimat dan bahasa.',
    autoBannerTitle: 'Mode Auto Voice',
    autoBannerDesc: 'Tidak memerlukan rekaman referensi maupun parameter karakter manual. Model menentukan warna suara secara langsung dari konteks naskah.',
    generateBtn: 'Sintesis Audio',
    generatingBtn: 'Memproses Sintesis...',
    cancelBtn: 'Batal',
    shortcutHint: 'Ctrl+Enter',

    // Visualizer
    visIdleSubtitle: 'Siap merekam atau memutar sinyal audio 24 kHz PCM',
    visSynthesizing: 'PROSES DIFUSI AUDIO',
    visStep: 'STEP',
    visChunk: 'BAGIAN',
    visTurn: 'DIALOG',
    visPlaying: 'PEMUTARAN AKTIF',
    visMonitor: 'MONITOR GELOMBANG',

    // Right Inspector
    inspectorTitle: 'Parameter & Rekaman',
    qualityPresets: 'Preset Langkah Difusi',
    presetFast: 'Cepat',
    presetFastSub: '16 step',
    presetStudio: 'Standar',
    presetStudioSub: '32 step',
    presetUltra: 'Presisi',
    presetUltraSub: '48 step',
    speedLabel: 'Kecepatan Bicara',
    durationLabel: 'Durasi Tetap',
    durationAuto: 'Otomatis',
    stepsLabel: 'Langkah Difusi',
    cfgLabel: 'Guidance Scale (CFG)',
    denoiseLabel: 'Denoise Referensi',
    preprocessLabel: 'Praproses Prompt',
    postprocessLabel: 'Pascaproses Output',
    advancedTitle: 'Parameter Tingkat Lanjut',
    resetDefaults: 'Reset',
    recentTakesTitle: 'Rekaman Terbaru',
    viewAllTakes: 'Semua',
    noTakesYet: 'Belum ada rekaman tersimpan.',
    compareAB: 'Banding A/B',
    remixTooltip: 'Muat kembali parameter ke editor',

    // Bottom Player Deck
    noTrackSelected: 'Belum ada rekaman yang dipilih pada pemutar utama',
    playPauseHint: 'Spasi',
    loopTrack: 'Ulangi',
    exportAudio: 'Ekspor',

    // Shortcuts Modal
    shortcutsTitle: 'Pintasan Papan Ketik',
    shortcutsSub: 'Kontrol cepat workstation OmniVoice Studio',
    scGenerate: 'Jalankan sintesis suara / episode podcast',
    scPlayPause: 'Putar atau jeda pemutar audio utama',
    scHelp: 'Tampilkan atau tutup daftar pintasan',
    scEsc: 'Tutup jendela dialog aktif',

    // Toasts
    toastSynthDone: 'Audio selesai diproses dan disimpan ke folder hasil/.',
    toastPodcastDone: 'Episode podcast selesai dirangkai ke folder hasil/.',
    toastCancelled: 'Proses sintesis dibatalkan.',
    toastVoiceSaved: 'Profil suara berhasil disimpan ke Voice Library.',
    toastVoiceUpdated: 'Profil dan transkrip referensi diperbarui.',
    toastVoiceRetranscribed: 'Transkrip ulang selesai. Profil .pt telah diperbarui.',
    toastVoiceDeleted: 'Profil suara dihapus.',
    toastTranscribed: 'Transkripsi referensi selesai.',
    toastRemixLoaded: 'Naskah dan parameter dimuat ke Studio.',
    toastFolderOpened: 'Membuka direktori hasil/...',
    toastNeedText: 'Masukkan teks naskah terlebih dahulu.',
    toastNeedCloneRef: 'Pilih profil Voice Library atau unggah sampel referensi.',
    toastNeedRefText: 'Isi teks transkrip referensi atau jalankan Auto-Transkrip.',
  },
  en: {
    appSubtitle: '24 kHz Neural Speech Workstation',
    openFolder: 'hasil/ Folder',
    openFolderTooltip: 'Open hasil/ output folder in system file manager',
    tourBtn: 'Tour',
    tourTooltip: 'Launch interactive step-by-step Studio Tour',
    shortcuts: 'Shortcuts',
    themeDark: 'Carbon Dark Mode',
    themeLight: 'Paper Light Mode',
    hwReady: 'Ready',
    hwBusy: 'Busy',

    // Navigation
    navGroupCreate: 'VOICE PRODUCTION',
    navGroupAssets: 'LIBRARY & ARCHIVE',
    navClone: 'Voice Clone',
    navCloneDesc: '3–10s reference cloning',
    navDesign: 'Voice Design',
    navDesignDesc: 'Parametric vocal traits',
    navAuto: 'Auto Voice',
    navAutoDesc: 'Context-driven timbre',
    navPodcast: 'Podcast Studio',
    navPodcastDesc: 'Multi-speaker timeline',
    navVoices: 'Voice Library',
    navVoicesDesc: 'Saved .pt voice prompts',
    navHistory: 'hasil/ Archive',
    navHistoryDesc: 'Session takes & export',

    // Center Workspace
    modeTitleClone: 'Voice Clone',
    modeSubClone: 'Select a saved .pt Voice Profile or record/upload a clean 3–10s reference clip.',
    modeTitleDesign: 'Voice Design',
    modeSubDesign: 'Configure vocal characteristics using studio presets or discrete acoustic attributes.',
    modeTitleAuto: 'Auto Voice',
    modeSubAuto: 'Automatic timbre selection conditioned on script phrasing and target language.',
    autoBannerTitle: 'Auto Voice Mode',
    autoBannerDesc: 'No reference audio or manual vocal attributes needed. OmniVoice selects an appropriate voice profile directly from your text.',
    generateBtn: 'Synthesize Audio',
    generatingBtn: 'Synthesizing...',
    cancelBtn: 'Cancel',
    shortcutHint: 'Ctrl+Enter',

    // Visualizer
    visIdleSubtitle: 'Armed for 24 kHz PCM synthesis and real-time level monitoring',
    visSynthesizing: 'ITERATIVE AUDIO SYNTHESIS',
    visStep: 'STEP',
    visChunk: 'CHUNK',
    visTurn: 'TURN',
    visPlaying: 'PLAYBACK MONITOR',
    visMonitor: 'WAVEFORM MONITOR',

    // Right Inspector
    inspectorTitle: 'Parameters & Takes',
    qualityPresets: 'Diffusion Step Presets',
    presetFast: 'Draft',
    presetFastSub: '16 steps',
    presetStudio: 'Standard',
    presetStudioSub: '32 steps',
    presetUltra: 'Precision',
    presetUltraSub: '48 steps',
    speedLabel: 'Speech Rate',
    durationLabel: 'Fixed Duration',
    durationAuto: 'Auto',
    stepsLabel: 'Diffusion Steps',
    cfgLabel: 'Guidance Scale (CFG)',
    denoiseLabel: 'Reference Denoise',
    preprocessLabel: 'Preprocess Prompt',
    postprocessLabel: 'Postprocess Output',
    advancedTitle: 'Advanced Parameters',
    resetDefaults: 'Reset',
    recentTakesTitle: 'Recent Session Takes',
    viewAllTakes: 'View All',
    noTakesYet: 'No recorded takes yet.',
    compareAB: 'A/B Compare',
    remixTooltip: 'Load script & parameters into editor',

    // Bottom Player Deck
    noTrackSelected: 'Select or synthesize a take to monitor in the master deck',
    playPauseHint: 'Space',
    loopTrack: 'Loop',
    exportAudio: 'Export',

    // Shortcuts Modal
    shortcutsTitle: 'Keyboard Shortcuts',
    shortcutsSub: 'OmniVoice Studio transport and synthesis controls',
    scGenerate: 'Run speech or podcast episode synthesis',
    scPlayPause: 'Play or pause master audio transport',
    scHelp: 'Toggle keyboard shortcuts reference',
    scEsc: 'Close active modal or menu',

    // Toasts
    toastSynthDone: 'Audio synthesized and archived to hasil/.',
    toastPodcastDone: 'Master podcast episode rendered to hasil/.',
    toastCancelled: 'Synthesis cancelled.',
    toastVoiceSaved: 'Voice profile saved to Voice Library.',
    toastVoiceUpdated: 'Voice profile and reference transcript updated.',
    toastVoiceRetranscribed: 'Re-transcription complete. Saved .pt prompt synced.',
    toastVoiceDeleted: 'Voice profile deleted.',
    toastTranscribed: 'Reference audio transcribed.',
    toastRemixLoaded: 'Script and parameters loaded into Studio.',
    toastFolderOpened: 'Opening hasil/ output folder...',
    toastNeedText: 'Please enter script text first.',
    toastNeedCloneRef: 'Select a saved Voice Profile or upload reference audio.',
    toastNeedRefText: 'Provide a reference transcript or run Auto-Transcribe.',
  },
} as const;

export function t(lang: UILang) {
  return STUDIO_TEXT[lang];
}
