import React, { useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  Shuffle,
  RotateCcw,
  User,
  Gauge,
  Globe2,
  Wind,
  Check,
  Terminal,
  Search,
  X,
  ChevronDown,
} from 'lucide-react';
import type { UILang, DesignCategories, DesignPreset } from '../types/studio';

export interface VoiceDesignPanelProps {
  lang: UILang;
  categories: DesignCategories;
  presets: DesignPreset[];
  instruct: string;
  onChangeInstruct: (v: string) => void;
}

export type PresetCategoryKey =
  | 'all'
  | 'studio'
  | 'narration'
  | 'character'
  | 'whisper'
  | 'regional';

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

export const FALLBACK_STUDIO_PRESETS: DesignPreset[] = [
  // === Studio (8) ===
  {
    id: 'st-podcast-host-f',
    name_id: 'Host Podcast Utama (Wanita)',
    name_en: 'Lead Podcast Host (Female)',
    desc_id: 'Artikulasi hangat, jernih, dan seimbang untuk bincang studio',
    desc_en: 'Warm, balanced clarity tailored for conversational podcasts',
    instruct: 'female, young adult, moderate pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-podcast-host-m',
    name_id: 'Host Podcast Utama (Pria)',
    name_en: 'Lead Podcast Host (Male)',
    desc_id: 'Vokal pria natural dan akrab untuk diskusi panjang',
    desc_en: 'Natural, approachable male timbre for studio interviews',
    instruct: 'male, young adult, moderate pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-news-anchor-m',
    name_id: 'Pembawa Berita Utama (Pria)',
    name_en: 'Evening News Anchor (Male)',
    desc_id: 'Intonasi tegas, berwibawa, dan terukur layaknya siaran TV',
    desc_en: 'Authoritative, measured broadcast news delivery',
    instruct: 'male, middle-aged, low pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-news-anchor-f',
    name_id: 'Pembawa Berita Utama (Wanita)',
    name_en: 'Prime News Anchor (Female)',
    desc_id: 'Penyampaian lugas dan profesional untuk buletin & liputan',
    desc_en: 'Crisp, composed newsroom articulation for formal reports',
    instruct: 'female, middle-aged, moderate pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-tech-keynote',
    name_id: 'Presenter Keynote Produk',
    name_en: 'Product Keynote Speaker',
    desc_id: 'Suara jernih penuh percaya diri untuk demo & peluncuran',
    desc_en: 'Confident, articulate stage presence for product demos',
    instruct: 'male, middle-aged, moderate pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-calm-educator',
    name_id: 'Instruktur & Edukator Tenang',
    name_en: 'Calm Course Educator',
    desc_id: 'Tempo teratur dan ramah untuk modul e-learning & tutorial',
    desc_en: 'Patient, structured delivery for tutorials and lectures',
    instruct: 'female, middle-aged, low pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-radio-morning',
    name_id: 'Penyiar Radio Pagi',
    name_en: 'Morning Radio Announcer',
    desc_id: 'Cerah, hidup, dan responsif untuk segmen hiburan',
    desc_en: 'Bright, upbeat broadcast energy for daytime segments',
    instruct: 'female, young adult, high pitch',
    badge: 'Studio',
    gradient: '',
  },
  {
    id: 'st-commercial-vo',
    name_id: 'Voiceover Iklan Komersial',
    name_en: 'Commercial Brand Voiceover',
    desc_id: 'Resonansi bariton bersih untuk profil perusahaan & iklan',
    desc_en: 'Clean baritone resonance for brand films and spots',
    instruct: 'male, young adult, low pitch',
    badge: 'Studio',
    gradient: '',
  },

  // === Narration (8) ===
  {
    id: 'nr-cinema-trailer',
    name_id: 'Narator Trailer Sinema',
    name_en: 'Cinema Trailer Voice',
    desc_id: 'Register ekstra berat dan dramatis untuk pembuka sinematik',
    desc_en: 'Deep, resonant register built for dramatic trailers',
    instruct: 'male, middle-aged, very low pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-epic-bass',
    name_id: 'Narator Epik Bass Dalam',
    name_en: 'Deep Bass Chronicler',
    desc_id: 'Timbre sangat rendah untuk kisah sejarah & kolosal',
    desc_en: 'Commanding sub-baritone for historical epics',
    instruct: 'male, young adult, very low pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-nature-doc',
    name_id: 'Dokumenter Alam Klasik',
    name_en: 'Nature Documentary Elder',
    desc_id: 'Suara senior reflektif dan teduh untuk narasi dokumenter',
    desc_en: 'Reflective elder timbre suited for wildlife & science docs',
    instruct: 'male, elderly, low pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-audiobook-f',
    name_id: 'Narator Audiobook Novel',
    name_en: 'Fiction Audiobook Narrator',
    desc_id: 'Nada alto lembut yang nyaman didengar berjam-jam',
    desc_en: 'Smooth alto register comfortable for long-form chapters',
    instruct: 'female, young adult, low pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-folklore-grandma',
    name_id: 'Pendongeng Cerita Rakyat',
    name_en: 'Folklore Storyteller',
    desc_id: 'Kehangatan vokal nenek penuh nuansa klasik',
    desc_en: 'Warm, seasoned elder female voice for timeless tales',
    instruct: 'female, elderly, moderate pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-historian',
    name_id: 'Arsiparis & Sejarawan',
    name_en: 'Classic Historian',
    desc_id: ' Tutur kata matang untuk esai audio dan biografi',
    desc_en: 'Measured elder delivery for biographies and audio essays',
    instruct: 'male, elderly, moderate pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-meditation',
    name_id: 'Pemandu Relaksasi & Mindfulness',
    name_en: 'Mindfulness & Calm Guide',
    desc_id: 'Alunan tenang dan rendah untuk panduan pernapasan',
    desc_en: 'Grounded, soothing cadence for guided meditation',
    instruct: 'female, middle-aged, very low pitch',
    badge: 'Narration',
    gradient: '',
  },
  {
    id: 'nr-dramatic-bard',
    name_id: 'Pengisah Monolog Teater',
    name_en: 'Dramatic Stage Storyteller',
    desc_id: 'Kontur vokal ekspresif untuk monolog sastra & puisi',
    desc_en: 'Expressive theatrical projection for literature & prose',
    instruct: 'male, elderly, very low pitch',
    badge: 'Narration',
    gradient: '',
  },

  // === Character (8) ===
  {
    id: 'ch-cheerful-teen-f',
    name_id: 'Kreator Muda Ceria',
    name_en: 'Upbeat Teen Creator',
    desc_id: 'Suara remaja lincah untuk konten pendek & vlog',
    desc_en: 'Lively teenage voice for vlogs and social reels',
    instruct: 'female, teenager, high pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-gaming-host-m',
    name_id: 'Komentator Gim Enerjik',
    name_en: 'Energetic Gaming Host',
    desc_id: 'Nada tinggi responsif untuk ulasan gim & hiburan',
    desc_en: 'Dynamic higher-register male voice for gaming streams',
    instruct: 'male, young adult, high pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-anime-bright',
    name_id: 'Karakter Animasi Ekspresif',
    name_en: 'Bright Animated Heroine',
    desc_id: 'Register sangat tinggi untuk dubbing karakter animasi',
    desc_en: 'Very high soprano register for animated character acting',
    instruct: 'female, teenager, very high pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-boy-adventurer',
    name_id: 'Anak Petualang Cilik',
    name_en: 'Young Boy Adventurer',
    desc_id: 'Karakter anak laki-laki antusias untuk cerita bergambar',
    desc_en: 'Curious young boy voice for children stories',
    instruct: 'male, child, high pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-fairytale-child',
    name_id: 'Suara Anak Buku Dongeng',
    name_en: 'Storybook Child Voice',
    desc_id: 'Suara anak perempuan polos untuk fabel & edukasi anak',
    desc_en: 'Bright child voice for fables and early learning',
    instruct: 'female, child, very high pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-casual-teen-m',
    name_id: 'Remaja Santai',
    name_en: 'Casual Teenager',
    desc_id: 'Gaya ngobrol remaja pria sehari-hari yang natural',
    desc_en: 'Relaxed everyday teenage male conversational tone',
    instruct: 'male, teenager, moderate pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-wise-mentor',
    name_id: 'Tetua Penasihat Bijak',
    name_en: 'Wise Elder Mentor',
    desc_id: 'Karakter kakek penjaga kisah di dunia fiksi & RPG',
    desc_en: ' weathered elder mentor character for audio dramas',
    instruct: 'male, elderly, high pitch',
    badge: 'Character',
    gradient: '',
  },
  {
    id: 'ch-kind-grandma',
    name_id: 'Nenek Ramah',
    name_en: 'Gentle Grandmother',
    desc_id: 'Suara lansia lembut dan keibuan untuk dialog keluarga',
    desc_en: 'Kind, gentle elder voice for warm character scenes',
    instruct: 'female, elderly, low pitch',
    badge: 'Character',
    gradient: '',
  },

  // === Whisper (6) ===
  {
    id: 'wh-intimate-asmr-f',
    name_id: 'Bisikan Studio Dekat (Wanita)',
    name_en: 'Close-Mic Whisper (Female)',
    desc_id: 'Artikulasi bisikan lembut jarak dekat untuk ASMR',
    desc_en: 'Soft close-proximity whisper for ASMR & ambience',
    instruct: 'female, young adult, moderate pitch, whisper',
    badge: 'Whisper',
    gradient: '',
  },
  {
    id: 'wh-latenight-m',
    name_id: 'Bisikan Malam Tenang (Pria)',
    name_en: 'Late-Night Whisper (Male)',
    desc_id: 'Bisikan bariton rendah untuk narasi malam hari',
    desc_en: 'Low-register male whisper for late-night storytelling',
    instruct: 'male, young adult, low pitch, whisper',
    badge: 'Whisper',
    gradient: '',
  },
  {
    id: 'wh-mystery-thriller',
    name_id: 'Bisikan Misteri & Suspense',
    name_en: 'Noir Mystery Whisper',
    desc_id: 'Bisikan tegang bernada dalam untuk kisah detektif/horor',
    desc_en: 'Tense, low-pitched whisper for suspense and noir audio',
    instruct: 'male, middle-aged, very low pitch, whisper',
    badge: 'Whisper',
    gradient: '',
  },
  {
    id: 'wh-lullaby',
    name_id: 'Pengantar Tidur Lembut',
    name_en: 'Bedtime Lullaby Whisper',
    desc_id: 'Bisikan menenangkan bertempo teduh sebelum tidur',
    desc_en: 'Hushed, calming whisper ideal for sleep stories',
    instruct: 'female, middle-aged, low pitch, whisper',
    badge: 'Whisper',
    gradient: '',
  },
  {
    id: 'wh-secret-teen',
    name_id: 'Bisikan Rahasia Dialog',
    name_en: 'Hushed Secret Aside',
    desc_id: 'Bisikan ringan remaja untuk adegan dialog rahasia',
    desc_en: 'Light, hushed aside for dramatic dialogue scenes',
    instruct: 'female, teenager, high pitch, whisper',
    badge: 'Whisper',
    gradient: '',
  },
  {
    id: 'wh-inner-monologue',
    name_id: 'Monolog Batin Reflektif',
    name_en: 'Inner Monologue Whisper',
    desc_id: 'Suara hati lirih untuk narasi sinematik reflektif',
    desc_en: 'Reflective hushed voice for cinematic inner thoughts',
    instruct: 'male, elderly, low pitch, whisper',
    badge: 'Whisper',
    gradient: '',
  },

  // === EN Accent & ZH Dialect (8) ===
  {
    id: 'rg-british-anchor',
    name_id: 'Penyiar Inggris (British RP)',
    name_en: 'British Broadcast Anchor',
    desc_id: 'Aksen Inggris klasik untuk narasi & berita berbahasa Inggris',
    desc_en: 'articulate British accent for English documentaries & news',
    instruct: 'male, middle-aged, low pitch, british accent',
    badge: 'EN Accent',
    gradient: '',
  },
  {
    id: 'rg-london-host',
    name_id: 'Host Budaya London (UK)',
    name_en: 'London Culture Host',
    desc_id: 'Wanita muda dengan aksen Inggris modern yang jernih',
    desc_en: 'Crisp modern British female voice for English podcasts',
    instruct: 'female, young adult, moderate pitch, british accent',
    badge: 'EN Accent',
    gradient: '',
  },
  {
    id: 'rg-us-keynote',
    name_id: 'Narator Amerika (US Studio)',
    name_en: 'American Studio Narrator',
    desc_id: 'Aksen Amerika standar untuk presentasi global',
    desc_en: 'General American broadcast tone for global keynotes',
    instruct: 'male, young adult, moderate pitch, american accent',
    badge: 'EN Accent',
    gradient: '',
  },
  {
    id: 'rg-australian-story',
    name_id: 'Pemandu Travel Australia',
    name_en: 'Australian Travel Host',
    desc_id: 'Aksen Australia hangat untuk dokumenter perjalanan EN',
    desc_en: 'Warm Australian inflection for travel & outdoor features',
    instruct: 'male, young adult, low pitch, australian accent',
    badge: 'EN Accent',
    gradient: '',
  },
  {
    id: 'rg-canadian-doc',
    name_id: 'Jurnalis Audio Kanada',
    name_en: 'Canadian Audio Journalist',
    desc_id: 'Aksen Amerika Utara bersih untuk jurnalisme naratif EN',
    desc_en: 'Clean Canadian delivery for investigative audio features',
    instruct: 'female, middle-aged, moderate pitch, canadian accent',
    badge: 'EN Accent',
    gradient: '',
  },
  {
    id: 'rg-indian-tech',
    name_id: 'Instruktur Teknik India (EN)',
    name_en: 'Indian Tech Explainer',
    desc_id: 'Aksen India jelas untuk tutorial rekayasa & pemrograman EN',
    desc_en: 'Clear Indian English articulation for engineering explainers',
    instruct: 'male, young adult, moderate pitch, indian accent',
    badge: 'EN Accent',
    gradient: '',
  },
  {
    id: 'rg-sichuan-chat',
    name_id: 'Penutur Dialek Sichuan (四川话)',
    name_en: 'Sichuan Dialect Speaker (四川话)',
    desc_id: 'Dialek Sichuan ekspresif khusus untuk teks Mandarin',
    desc_en: 'Expressive Sichuanese dialect for Chinese scripts',
    instruct: 'female, young adult, moderate pitch, 四川话',
    badge: 'ZH Dialect',
    gradient: '',
  },
  {
    id: 'rg-dongbei-story',
    name_id: 'Penutur Dialek Dongbei (东北话)',
    name_en: 'Northeast Dialect Host (东北话)',
    desc_id: 'Dialek Tiongkok Timur Laut akrab untuk dialog Mandarin',
    desc_en: 'Lively Northeast Mandarin dialect for conversational ZH',
    instruct: 'male, middle-aged, moderate pitch, 东北话',
    badge: 'ZH Dialect',
    gradient: '',
  },
];

export function classifyPresetCategory(preset: DesignPreset): Exclude<PresetCategoryKey, 'all'> {
  const b = (preset.badge || '').toLowerCase();
  const inst = (preset.instruct || '').toLowerCase();

  if (b.includes('whisper') || b.includes('asmr') || inst.includes('whisper')) {
    return 'whisper';
  }
  if (
    b.includes('accent') ||
    b.includes('dialect') ||
    b.includes('en ') ||
    b.includes('zh ') ||
    inst.includes('accent') ||
    /[\u4e00-\u9fff]/.test(preset.instruct || '')
  ) {
    return 'regional';
  }
  if (
    b.includes('narration') ||
    b.includes('cinema') ||
    b.includes('baritone') ||
    b.includes('classic') ||
    b.includes('story') ||
    b.includes('doc')
  ) {
    return 'narration';
  }
  if (
    b.includes('character') ||
    b.includes('teen') ||
    b.includes('child') ||
    b.includes('anime') ||
    b.includes('creator')
  ) {
    return 'character';
  }
  return 'studio';
}

export function resolvePresetCatalog(presets: DesignPreset[]): DesignPreset[] {
  if (presets && presets.length >= 20) {
    return presets;
  }
  if (!presets || presets.length === 0) {
    return FALLBACK_STUDIO_PRESETS;
  }
  const existingIds = new Set(presets.map((p) => p.id));
  const existingInstructs = new Set(presets.map((p) => p.instruct.trim().toLowerCase()));
  const merged = [...presets];
  for (const fb of FALLBACK_STUDIO_PRESETS) {
    if (!existingIds.has(fb.id) && !existingInstructs.has(fb.instruct.trim().toLowerCase())) {
      merged.push(fb);
    }
  }
  return merged;
}

const CATEGORY_TABS: {
  key: PresetCategoryKey;
  label_id: string;
  label_en: string;
}[] = [
  { key: 'all', label_id: 'Semua', label_en: 'All' },
  { key: 'studio', label_id: 'Studio & Berita', label_en: 'Studio & News' },
  { key: 'narration', label_id: 'Narasi & Sinema', label_en: 'Narration & Cinema' },
  { key: 'character', label_id: 'Karakter & Usia', label_en: 'Character & Age' },
  { key: 'whisper', label_id: 'Whisper & ASMR', label_en: 'Whisper & ASMR' },
  { key: 'regional', label_id: 'Aksen & Dialek', label_en: 'Accents & Dialects' },
];

const TOKEN_LABELS: Record<string, { id: string; en: string }> = {
  male: { id: 'Pria', en: 'Male' },
  female: { id: 'Wanita', en: 'Female' },
  child: { id: 'Anak-anak', en: 'Child' },
  teenager: { id: 'Remaja', en: 'Teenager' },
  'young adult': { id: 'Dewasa Muda', en: 'Young Adult' },
  'middle-aged': { id: 'Paruh Baya', en: 'Middle-aged' },
  elderly: { id: 'Lansia', en: 'Elderly' },
  'very low pitch': { id: 'Sangat Rendah', en: 'Very Low' },
  'low pitch': { id: 'Rendah', en: 'Low' },
  'moderate pitch': { id: 'Natural', en: 'Moderate' },
  'high pitch': { id: 'Tinggi', en: 'High' },
  'very high pitch': { id: 'Sangat Tinggi', en: 'Very High' },
  whisper: { id: 'Berbisik (Whisper)', en: 'Whisper' },
  'american accent': { id: 'Amerika (US)', en: 'American' },
  'british accent': { id: 'Inggris (UK)', en: 'British' },
  'australian accent': { id: 'Australia', en: 'Australian' },
  'canadian accent': { id: 'Kanada', en: 'Canadian' },
  'indian accent': { id: 'India', en: 'Indian' },
  'japanese accent': { id: 'Jepang', en: 'Japanese' },
  'korean accent': { id: 'Korea', en: 'Korean' },
  'chinese accent': { id: 'Tiongkok', en: 'Chinese' },
  'portuguese accent': { id: 'Portugis', en: 'Portuguese' },
  'russian accent': { id: 'Rusia', en: 'Russian' },
  四川话: { id: 'Sichuan (四川话)', en: 'Sichuan (四川话)' },
  东北话: { id: 'Dongbei (东北话)', en: 'Northeast (东北话)' },
  河南话: { id: 'Henan (河南话)', en: 'Henan (河南话)' },
  陕西话: { id: 'Shaanxi (陕西话)', en: 'Shaanxi (陕西话)' },
  贵州话: { id: 'Guizhou (贵州话)', en: 'Guizhou (贵州话)' },
  云南话: { id: 'Yunnan (云南话)', en: 'Yunnan (云南话)' },
  桂林话: { id: 'Guilin (桂林话)', en: 'Guilin (桂林话)' },
  济南话: { id: 'Jinan (济南话)', en: 'Jinan (济南话)' },
  石家庄话: { id: 'Shijiazhuang (石家庄话)', en: 'Shijiazhuang (石家庄话)' },
  甘肃话: { id: 'Gansu (甘肃话)', en: 'Gansu (甘肃话)' },
  宁夏话: { id: 'Ningxia (宁夏话)', en: 'Ningxia (宁夏话)' },
  青岛话: { id: 'Qingdao (青岛话)', en: 'Qingdao (青岛话)' },
};

const COMPACT_LIMIT = 9;

export const VoiceDesignPanel: React.FC<VoiceDesignPanelProps> = ({
  lang,
  categories,
  presets,
  instruct,
  onChangeInstruct,
}) => {
  const [presetCategory, setPresetCategory] = useState<PresetCategoryKey>('all');
  const [presetQuery, setPresetQuery] = useState('');
  const [showAllPresets, setShowAllPresets] = useState(false);
  const [regionalTab, setRegionalTab] = useState<'none' | 'accent' | 'dialect'>('none');

  const cats = useMemo<DesignCategories>(() => {
    return {
      gender: categories?.gender?.length ? categories.gender : FALLBACK_CATEGORIES.gender,
      age: categories?.age?.length ? categories.age : FALLBACK_CATEGORIES.age,
      pitch: categories?.pitch?.length ? categories.pitch : FALLBACK_CATEGORIES.pitch,
      style: categories?.style?.length ? categories.style : FALLBACK_CATEGORIES.style,
      accent: categories?.accent?.length ? categories.accent : FALLBACK_CATEGORIES.accent,
      dialect: categories?.dialect?.length ? categories.dialect : FALLBACK_CATEGORIES.dialect,
    };
  }, [categories]);

  const catalog = useMemo(() => resolvePresetCatalog(presets), [presets]);

  const categoryCounts = useMemo(() => {
    const counts: Record<PresetCategoryKey, number> = {
      all: catalog.length,
      studio: 0,
      narration: 0,
      character: 0,
      whisper: 0,
      regional: 0,
    };
    for (const p of catalog) {
      counts[classifyPresetCategory(p)] += 1;
    }
    return counts;
  }, [catalog]);

  const filteredPresets = useMemo(() => {
    const q = presetQuery.trim().toLowerCase();
    return catalog.filter((p) => {
      if (presetCategory !== 'all' && classifyPresetCategory(p) !== presetCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name_id.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.desc_id.toLowerCase().includes(q) ||
        p.desc_en.toLowerCase().includes(q) ||
        p.badge.toLowerCase().includes(q) ||
        p.instruct.toLowerCase().includes(q)
      );
    });
  }, [catalog, presetCategory, presetQuery]);

  const isFiltering = presetCategory !== 'all' || presetQuery.trim().length > 0;
  const displayedPresets =
    isFiltering || showAllPresets
      ? filteredPresets
      : filteredPresets.slice(0, COMPACT_LIMIT);

  const parsed = useMemo(() => {
    const rawTokens = instruct
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const findMatch = (options: string[]) => {
      for (const tok of rawTokens) {
        const found = options.find((o) => o.toLowerCase() === tok.toLowerCase());
        if (found) return found;
      }
      return null;
    };

    const gender = findMatch(cats.gender);
    const age = findMatch(cats.age);
    const pitch = findMatch(cats.pitch);
    const style = findMatch(cats.style);
    const accent = findMatch(cats.accent);
    const dialect = accent ? null : findMatch(cats.dialect);

    const knownLower = new Set(
      [
        ...cats.gender,
        ...cats.age,
        ...cats.pitch,
        ...cats.style,
        ...cats.accent,
        ...cats.dialect,
      ].map((s) => s.toLowerCase())
    );
    const extras = rawTokens.filter((t) => !knownLower.has(t.toLowerCase()));

    return { gender, age, pitch, style, accent, dialect, extras };
  }, [instruct, cats]);

  const updateSculpt = (
    patch: Partial<{
      gender: string | null;
      age: string | null;
      pitch: string | null;
      style: string | null;
      accent: string | null;
      dialect: string | null;
    }>
  ) => {
    const next = {
      gender: patch.gender !== undefined ? patch.gender : parsed.gender,
      age: patch.age !== undefined ? patch.age : parsed.age,
      pitch: patch.pitch !== undefined ? patch.pitch : parsed.pitch,
      style: patch.style !== undefined ? patch.style : parsed.style,
      accent: patch.accent !== undefined ? patch.accent : parsed.accent,
      dialect: patch.dialect !== undefined ? patch.dialect : parsed.dialect,
    };

    if (patch.accent) {
      next.dialect = null;
    } else if (patch.dialect) {
      next.accent = null;
    }

    const ordered = [
      next.gender,
      next.age,
      next.pitch,
      next.style,
      next.accent,
      next.dialect,
      ...parsed.extras,
    ].filter(Boolean) as string[];

    onChangeInstruct(ordered.join(', '));
  };

  const handleRandomize = () => {
    const g = cats.gender[Math.floor(Math.random() * cats.gender.length)];
    const a = cats.age[Math.floor(Math.random() * cats.age.length)];
    const p = cats.pitch[Math.floor(Math.random() * cats.pitch.length)];
    const useWhisper = Math.random() < 0.2 && cats.style.length > 0;
    const parts = [g, a, p, ...(useWhisper ? [cats.style[0]] : [])].filter(Boolean);
    onChangeInstruct(parts.join(', '));
  };

  const getLabel = (token: string) => {
    const entry = TOKEN_LABELS[token] || TOKEN_LABELS[token.toLowerCase()];
    if (entry) return lang === 'id' ? entry.id : entry.en;
    return token;
  };

  return (
    <div
      data-tour="voice-design"
      className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-white dark:bg-[#151518] overflow-hidden transition-colors"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-[#242428] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-[#1E1E22] border border-zinc-200 dark:border-[#2C2C32] flex items-center justify-center text-zinc-700 dark:text-zinc-300">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-[#F4F4F5]">
              {lang === 'id' ? 'Parameter Karakter Suara' : 'Voice Parameter Design'}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-[#71717A]">
              {lang === 'id'
                ? `Pilih dari ${catalog.length} preset karakter siap pakai atau atur atribut vokal manual`
                : `Choose from ${catalog.length} curated vocal presets or configure attributes manually`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRandomize}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-800 dark:text-zinc-200 transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{lang === 'id' ? 'Acak' : 'Randomize'}</span>
          </button>
          {instruct && (
            <button
              type="button"
              onClick={() => onChangeInstruct('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* 1. Studio Persona Presets with Category Pills + Search + Expand */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#71717A]">
              {lang === 'id'
                ? `Preset Karakter Studio (${filteredPresets.length})`
                : `Studio Character Presets (${filteredPresets.length})`}
            </span>

            {/* Compact Preset Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2 pointer-events-none" />
              <input
                type="text"
                value={presetQuery}
                onChange={(e) => setPresetQuery(e.target.value)}
                placeholder={
                  lang === 'id'
                    ? 'Cari preset karakter...'
                    : 'Search voice presets...'
                }
                className="w-full pl-8 pr-7 py-1 rounded-md text-xs bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428] text-zinc-900 dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
              />
              {presetQuery && (
                <button
                  type="button"
                  onClick={() => setPresetQuery('')}
                  className="absolute right-2 top-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1">
            {CATEGORY_TABS.map((tab) => {
              const active = presetCategory === tab.key;
              const count = categoryCounts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setPresetCategory(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                      : 'border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#111113] text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <span>{lang === 'id' ? tab.label_id : tab.label_en}</span>
                  <span className="font-mono tabular-nums text-[10px] opacity-75">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Preset Cards Grid */}
          {displayedPresets.length === 0 ? (
            <div className="py-6 text-center rounded-md border border-dashed border-zinc-200 dark:border-[#242428] text-xs text-zinc-500 dark:text-[#71717A]">
              {lang === 'id'
                ? 'Tidak ada preset yang cocok dengan pencarian.'
                : 'No character presets match your search.'}
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 ${
                isFiltering || showAllPresets ? 'max-h-[320px] overflow-y-auto pr-1' : ''
              }`}
            >
              {displayedPresets.map((preset) => {
                const isSelected =
                  instruct.trim().toLowerCase() === preset.instruct.trim().toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeInstruct(preset.instruct)}
                    className={`relative rounded-lg p-2.5 text-left border transition-colors ${
                      isSelected
                        ? 'border-amber-500 bg-amber-500/[0.06] dark:bg-amber-500/[0.08]'
                        : 'border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] hover:border-zinc-400 dark:hover:border-[#36363C]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-[#F4F4F5] leading-snug">
                        {lang === 'id' ? preset.name_id : preset.name_en}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase tracking-wide shrink-0 ${
                          isSelected
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-zinc-200/80 dark:bg-[#1E1E22] text-zinc-600 dark:text-[#A1A1AA]'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-[#71717A] line-clamp-1">
                      {lang === 'id' ? preset.desc_id : preset.desc_en}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Expand / Collapse Toggle when in default 'all' view */}
          {!isFiltering && filteredPresets.length > COMPACT_LIMIT && (
            <div className="flex justify-center pt-0.5">
              <button
                type="button"
                onClick={() => setShowAllPresets((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-[#FAFAFA] dark:bg-[#1A1A1E] hover:bg-zinc-100 dark:hover:bg-[#222227] text-zinc-700 dark:text-zinc-300 transition-colors"
              >
                <span>
                  {showAllPresets
                    ? lang === 'id'
                      ? 'Ringkas Tampilan'
                      : 'Show Compact'
                    : lang === 'id'
                    ? `Tampilkan Semua (${filteredPresets.length} Preset)`
                    : `Show All (${filteredPresets.length} Presets)`}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showAllPresets ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          )}
        </div>

        {/* 2. Tactile Attribute Controls */}
        <div className="rounded-lg border border-zinc-200 dark:border-[#242428] bg-[#FAFAFA] dark:bg-[#111113] p-3.5 space-y-3.5">
          {/* Gender + Style */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1.5">
                <User className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'Gender Vokal' : 'Vocal Gender'}</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateSculpt({ gender: null })}
                  className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors ${
                    !parsed.gender
                      ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                      : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-600 dark:text-[#A1A1AA]'
                  }`}
                >
                  Auto
                </button>
                {cats.gender.map((g) => {
                  const active = parsed.gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => updateSculpt({ gender: active ? null : g })}
                      className={`py-1.5 px-2.5 rounded-md text-xs font-medium border transition-colors ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                          : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                      }`}
                    >
                      {getLabel(g)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1.5">
                <Wind className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'Mode Artikulasi' : 'Articulation'}</span>
              </label>
              <div className="flex gap-1.5">
                {cats.style.map((st) => {
                  const active = parsed.style === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateSculpt({ style: active ? null : st })}
                      className={`w-full py-1.5 px-3 rounded-md text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? 'border-amber-500 bg-amber-500 text-zinc-950 font-semibold'
                          : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                      }`}
                    >
                      <span>{getLabel(st)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Age Group */}
          <div>
            <label className="block text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1.5">
              {lang === 'id' ? 'Kelompok Usia' : 'Age Profile'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => updateSculpt({ age: null })}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  !parsed.age
                    ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-600 dark:text-[#A1A1AA]'
                }`}
              >
                Auto
              </button>
              {cats.age.map((ageItem) => {
                const active = parsed.age === ageItem;
                return (
                  <button
                    key={ageItem}
                    type="button"
                    onClick={() => updateSculpt({ age: active ? null : ageItem })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                    }`}
                  >
                    {getLabel(ageItem)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5-Step Pitch Register */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA]">
                <Gauge className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'Register Nada (5-Step Pitch)' : '5-Step Pitch Register'}</span>
              </label>
              {parsed.pitch && (
                <button
                  type="button"
                  onClick={() => updateSculpt({ pitch: null })}
                  className="text-[10px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline"
                >
                  {lang === 'id' ? 'Setel ke Auto' : 'Reset to Auto'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {cats.pitch.map((p, idx) => {
                const active = parsed.pitch === p;
                const activeIdx = parsed.pitch ? cats.pitch.indexOf(parsed.pitch) : -1;
                const passed = activeIdx >= idx && activeIdx !== -1;
                const barH = 8 + idx * 4;

                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateSculpt({ pitch: active ? null : p })}
                    className={`group flex flex-col items-center justify-end p-2 rounded-md border transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/10 text-zinc-900 dark:text-[#F4F4F5]'
                        : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-600 dark:text-[#A1A1AA] hover:border-zinc-400'
                    }`}
                  >
                    <div className="h-7 flex items-end justify-center mb-1">
                      <div
                        style={{ height: `${barH}px` }}
                        className={`w-2.5 rounded-t-[1px] transition-colors ${
                          active
                            ? 'bg-amber-500'
                            : passed
                            ? 'bg-zinc-600 dark:bg-zinc-400'
                            : 'bg-zinc-200 dark:bg-[#2A2A2E]'
                        }`}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-center leading-tight">
                      {getLabel(p)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Regional Accent / Chinese Dialect */}
          <div className="pt-2 border-t border-zinc-200 dark:border-[#242428]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA]">
                <Globe2 className="w-3.5 h-3.5" />
                {lang === 'id'
                  ? 'Aksen Bahasa Inggris / Dialek Mandarin'
                  : 'English Accent / Chinese Dialect'}
              </span>

              <div className="inline-flex rounded-md p-0.5 bg-zinc-200/70 dark:bg-[#1A1A1E] border border-zinc-200 dark:border-[#2A2A2E] text-[11px]">
                <button
                  type="button"
                  onClick={() => setRegionalTab(regionalTab === 'accent' ? 'none' : 'accent')}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    regionalTab === 'accent' || parsed.accent
                      ? 'bg-white dark:bg-[#0B0B0C] text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-[#A1A1AA]'
                  }`}
                >
                  {lang === 'id' ? 'Aksen EN' : 'EN Accents'}
                  {parsed.accent ? ' • 1' : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setRegionalTab(regionalTab === 'dialect' ? 'none' : 'dialect')}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    regionalTab === 'dialect' || parsed.dialect
                      ? 'bg-white dark:bg-[#0B0B0C] text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-[#A1A1AA]'
                  }`}
                >
                  {lang === 'id' ? 'Dialek ZH' : 'ZH Dialects'}
                  {parsed.dialect ? ' • 1' : ''}
                </button>
              </div>
            </div>

            {(regionalTab === 'accent' || (regionalTab === 'none' && parsed.accent)) && (
              <div className="space-y-1.5">
                <p className="text-[10px] text-zinc-500 dark:text-[#71717A]">
                  {lang === 'id'
                    ? 'Khusus naskah Bahasa Inggris. Memilih aksen otomatis menonaktifkan dialek Mandarin.'
                    : 'Effective for English speech. Selecting an accent automatically clears any Chinese dialect.'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {cats.accent.map((acc) => {
                    const active = parsed.accent === acc;
                    return (
                      <button
                        key={acc}
                        type="button"
                        onClick={() => updateSculpt({ accent: active ? null : acc })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                          active
                            ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        <span>{getLabel(acc)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(regionalTab === 'dialect' || (regionalTab === 'none' && parsed.dialect)) && (
              <div className="space-y-1.5">
                <p className="text-[10px] text-zinc-500 dark:text-[#71717A]">
                  {lang === 'id'
                    ? 'Khusus naskah Bahasa Mandarin. Memilih dialek otomatis menonaktifkan aksen Inggris.'
                    : 'Effective for Chinese speech. Selecting a dialect automatically clears any English accent.'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {cats.dialect.map((dia) => {
                    const active = parsed.dialect === dia;
                    return (
                      <button
                        key={dia}
                        type="button"
                        onClick={() => updateSculpt({ dialect: active ? null : dia })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                          active
                            ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        <span>{getLabel(dia)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. Live Editable Instruct Formula Bar */}
        <div className="flex items-center gap-2 rounded-md px-3 py-2 bg-[#FAFAFA] dark:bg-[#0B0B0C] border border-zinc-200 dark:border-[#242428]">
          <Terminal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A] shrink-0">
            instruct:
          </span>
          <input
            type="text"
            value={instruct}
            onChange={(e) => onChangeInstruct(e.target.value)}
            placeholder="female, young adult, moderate pitch"
            className="flex-1 bg-transparent font-mono text-xs text-zinc-900 dark:text-amber-400 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none"
          />
          {instruct && (
            <button
              type="button"
              onClick={() => onChangeInstruct('')}
              className="px-2 py-0.5 rounded text-[10px] font-medium border border-zinc-200 dark:border-[#2A2A2E] bg-white dark:bg-[#18181C] text-zinc-600 dark:text-zinc-300 hover:text-red-600 transition-colors"
            >
              {lang === 'id' ? 'Hapus' : 'Clear'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default VoiceDesignPanel;
