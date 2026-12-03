"""FastAPI + SSE backend server for OmniVoice Studio."""

from __future__ import annotations

import asyncio
import functools
import json
import logging
import os
import platform
import re
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path
from typing import Any, AsyncGenerator, Optional

import numpy as np
import torch
import uvicorn
from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, Response, StreamingResponse

from omnivoice.models.omnivoice import OmniVoiceGenerationConfig
from omnivoice.utils.lang_map import LANG_IDS, LANG_NAME_TO_ID, lang_display_name
from omnivoice.web.asr_manager import ASRManager
from omnivoice.web.audio_tools import (
    GenerationCancelledError,
    export_audio_bytes,
    invoke_model_generate,
    is_tn_available,
    load_and_process_audio,
    sanitize_normalize_text,
    synthesize_podcast_episode,
    to_mono_1d,
)
from omnivoice.web.schemas import (
    DEVELOPER,
    DEVELOPER_URL,
    ENGINE_VERSION,
    STUDIO_VERSION,
    BootstrapData,
    CreateVoiceRequest,
    DesignCategories,
    DesignPreset,
    GenerateStreamRequest,
    HistoryItem,
    NonVerbalTag,
    PodcastStreamRequest,
    PodcastTurnRequest,
    StagedAudio,
    TelemetryData,
    TranscribeRequest,
    TranscribeResponse,
    UpdateHistoryRequest,
    UpdateVoiceRequest,
    VoiceProfile,
)
from omnivoice.web.storage import PROJECT_ROOT, StudioStorage

logger = logging.getLogger(__name__)

STATIC_DIR = Path(__file__).resolve().parent / "static"

# ---------------------------------------------------------------------------
# Language Catalog & Resolution
# ---------------------------------------------------------------------------

_CODE_TO_DISPLAY: dict[str, str] = {}
_NAME_TO_DISPLAY: dict[str, str] = {}
for _lname, _lcode in LANG_NAME_TO_ID.items():
    _disp = f"{lang_display_name(_lname)} ({_lcode})"
    _NAME_TO_DISPLAY[_lname] = _disp
    # Prefer canonical shorter names if multiple names map to same code
    if _lcode not in _CODE_TO_DISPLAY or len(_disp) < len(_CODE_TO_DISPLAY[_lcode]):
        _CODE_TO_DISPLAY[_lcode] = _disp

ALL_STUDIO_LANGUAGES: list[str] = ["Auto"] + sorted(_NAME_TO_DISPLAY.values())
_ALL_STUDIO_LANGUAGES_SET: set[str] = set(ALL_STUDIO_LANGUAGES)

_PINNED_LANGUAGE_CANDIDATES: list[str] = [
    "Auto",
    "Indonesian (id)",
    "English (en)",
    "Japanese (ja)",
    "Chinese (zh)",
    "Korean (ko)",
    "Arabic (ar)",
    "Standard Arabic (arb)",
    "Javanese (jv)",
    "Sundanese (su)",
    "Spanish (es)",
    "French (fr)",
    "German (de)",
]

PINNED_STUDIO_LANGUAGES: list[str] = [
    lang for lang in _PINNED_LANGUAGE_CANDIDATES if lang in _ALL_STUDIO_LANGUAGES_SET
]

_PAREN_CODE_RE = re.compile(r"\(([A-Za-z0-9_-]+)\)\s*$")


def normalize_language_display(raw_lang: Optional[str]) -> str:
    """Normalize CLI or user language input into an exact `ALL_STUDIO_LANGUAGES` entry."""
    if not raw_lang:
        return "Auto"
    cleaned = raw_lang.strip()
    if not cleaned or cleaned.lower() in ("auto", "none"):
        return "Auto"
    if cleaned in _ALL_STUDIO_LANGUAGES_SET:
        return cleaned

    lower = cleaned.lower()
    if lower in _NAME_TO_DISPLAY:
        return _NAME_TO_DISPLAY[lower]
    if lower in _CODE_TO_DISPLAY:
        return _CODE_TO_DISPLAY[lower]

    m = _PAREN_CODE_RE.search(cleaned)
    if m:
        code = m.group(1).lower()
        if code in _CODE_TO_DISPLAY:
            return _CODE_TO_DISPLAY[code]
    return "Auto"


def resolve_language_code(raw_lang: Optional[str]) -> Optional[str]:
    """Map display strings like `'Indonesian (id)'` or `'Auto'` to `'id'` or `None`."""
    if not raw_lang:
        return None
    cleaned = raw_lang.strip()
    if not cleaned or cleaned.lower() in ("auto", "none"):
        return None

    m = _PAREN_CODE_RE.search(cleaned)
    if m:
        code = m.group(1).strip().lower()
        if code in LANG_IDS:
            return code

    lower = cleaned.lower()
    if lower in LANG_IDS:
        return lower
    if lower in LANG_NAME_TO_ID:
        return LANG_NAME_TO_ID[lower]

    without_paren = _PAREN_CODE_RE.sub("", cleaned).strip().lower()
    if without_paren in LANG_NAME_TO_ID:
        return LANG_NAME_TO_ID[without_paren]

    return None


# ---------------------------------------------------------------------------
# Curated Bootstrap Constants
# ---------------------------------------------------------------------------

NONVERBAL_TAGS: list[NonVerbalTag] = [
    NonVerbalTag(tag="[laughter]", label_id="Tertawa", label_en="Laughter"),
    NonVerbalTag(tag="[sigh]", label_id="Helaan Napas", label_en="Sigh"),
    NonVerbalTag(tag="[surprise-wa]", label_id="Kaget (Wa!)", label_en="Surprise (Wa!)"),
    NonVerbalTag(tag="[surprise-oh]", label_id="Kaget (Oh!)", label_en="Surprise (Oh!)"),
    NonVerbalTag(tag="[surprise-ah]", label_id="Kaget (Ah!)", label_en="Surprise (Ah!)"),
    NonVerbalTag(tag="[surprise-yo]", label_id="Seruan (Yo!)", label_en="Surprise (Yo!)"),
    NonVerbalTag(tag="[question-ah]", label_id="Tanya (Ah?)", label_en="Question (Ah?)"),
    NonVerbalTag(tag="[question-oh]", label_id="Tanya (Oh?)", label_en="Question (Oh?)"),
    NonVerbalTag(tag="[question-ei]", label_id="Tanya (Ei?)", label_en="Question (Ei?)"),
    NonVerbalTag(tag="[question-yi]", label_id="Tanya (Yi?)", label_en="Question (Yi?)"),
    NonVerbalTag(tag="[question-en]", label_id="Tanya (Hmm?)", label_en="Question (Hmm?)"),
    NonVerbalTag(tag="[confirmation-en]", label_id="Setuju (He-eh)", label_en="Confirm (Mm-hmm)"),
    NonVerbalTag(tag="[dissatisfaction-hnn]", label_id="Kesal (Hmph)", label_en="Dissatisfied (Hmph)"),
]

DESIGN_CATEGORIES = DesignCategories(
    gender=["male", "female"],
    age=["child", "teenager", "young adult", "middle-aged", "elderly"],
    pitch=["very low pitch", "low pitch", "moderate pitch", "high pitch", "very high pitch"],
    style=["whisper"],
    accent=[
        "american accent",
        "british accent",
        "australian accent",
        "canadian accent",
        "indian accent",
        "japanese accent",
        "korean accent",
        "chinese accent",
        "portuguese accent",
        "russian accent",
    ],
    dialect=[
        "四川话",
        "东北话",
        "河南话",
        "陕西话",
        "贵州话",
        "云南话",
        "桂林话",
        "济南话",
        "石家庄话",
        "甘肃话",
        "宁夏话",
        "青岛话",
    ],
)

DESIGN_PRESETS: list[DesignPreset] = [
    # --- Studio & Broadcast (8) ---
    DesignPreset(
        id="warm-podcast-host",
        name_id="Host Podcast Hangat",
        name_en="Warm Podcast Host",
        desc_id="Suara wanita dewasa muda bernada seimbang, jernih, dan akrab untuk podcast & wawancara.",
        desc_en="Balanced, articulate young adult female voice tailored for podcasts and interviews.",
        instruct="female, young adult, moderate pitch",
        badge="Studio",
        gradient="from-amber-500 to-amber-700",
    ),
    DesignPreset(
        id="studio-podcast-cohost",
        name_id="Co-Host Podcast Pria",
        name_en="Male Podcast Co-Host",
        desc_id="Suara pria dewasa muda yang natural dan responsif untuk obrolan dua arah di studio.",
        desc_en="Natural, conversational young adult male voice for engaging studio talk shows.",
        instruct="male, young adult, moderate pitch",
        badge="Studio",
        gradient="from-zinc-600 to-zinc-800",
    ),
    DesignPreset(
        id="news-anchor-female",
        name_id="Pembawa Berita Utama",
        name_en="Evening News Anchor",
        desc_id="Artikulasi tegas dan terpercaya dari penyiar wanita paruh baya untuk buletin berita.",
        desc_en="Poised, authoritative middle-aged female anchor for formal news bulletins.",
        instruct="female, middle-aged, moderate pitch",
        badge="Studio",
        gradient="from-stone-600 to-stone-800",
    ),
    DesignPreset(
        id="news-anchor-male",
        name_id="Jurnalis Siaran Berita",
        name_en="Broadcast Newsman",
        desc_id="Gaya penyampaian berita pria paruh baya yang lugas, stabil, dan profesional.",
        desc_en="Steady, clear middle-aged male broadcast journalist for headlines and reports.",
        instruct="male, middle-aged, moderate pitch",
        badge="Studio",
        gradient="from-neutral-600 to-neutral-800",
    ),
    DesignPreset(
        id="tech-keynote-speaker",
        name_id="Pembicara Keynote Produk",
        name_en="Tech Keynote Speaker",
        desc_id="Suara pria dewasa muda bernada rendah yang meyakinkan untuk peluncuran produk & demo.",
        desc_en="Confident low-pitched young adult male voice suited for product launches and demos.",
        instruct="male, young adult, low pitch",
        badge="Studio",
        gradient="from-zinc-700 to-zinc-900",
    ),
    DesignPreset(
        id="calm-educator",
        name_id="Edukator & Instruktur",
        name_en="Calm Studio Educator",
        desc_id="Suara wanita paruh baya bernada rendah yang sabar dan terstruktur untuk kursus & tutorial.",
        desc_en="Patient, low-pitched middle-aged female voice ideal for e-learning and tutorials.",
        instruct="female, middle-aged, low pitch",
        badge="Studio",
        gradient="from-emerald-600 to-teal-800",
    ),
    DesignPreset(
        id="radio-morning-dj",
        name_id="Penyiar Radio Pagi",
        name_en="Morning Radio Announcer",
        desc_id="Nada pria dewasa muda yang cerah dan bersemangat untuk segmen pembuka & info harian.",
        desc_en="Upbeat high-pitched young adult male voice for morning radio and live segments.",
        instruct="male, young adult, high pitch",
        badge="Studio",
        gradient="from-amber-400 to-orange-600",
    ),
    DesignPreset(
        id="commercial-voiceover",
        name_id="Pengisi Iklan Komersial",
        name_en="Commercial Brand Voice",
        desc_id="Suara wanita dewasa muda bernada cerah dan segar untuk spot iklan digital & kampanye brand.",
        desc_en="Crisp, bright young adult female voiceover crafted for brand spots and promos.",
        instruct="female, young adult, high pitch",
        badge="Studio",
        gradient="from-amber-500 to-orange-700",
    ),
    # --- Narration & Cinema (8) ---
    DesignPreset(
        id="cinema-narrator",
        name_id="Narator Sinematik Dalam",
        name_en="Deep Cinema Trailer",
        desc_id="Suara pria paruh baya bernada rendah dan berwibawa untuk dokumenter & trailer film.",
        desc_en="Resonant, authoritative middle-aged male voice with low pitch for film trailers.",
        instruct="male, middle-aged, low pitch",
        badge="Narration",
        gradient="from-zinc-700 to-zinc-950",
    ),
    DesignPreset(
        id="epic-bass-narrator",
        name_id="Narator Bass Epik",
        name_en="Epic Bass Narrator",
        desc_id="Register bass sangat rendah yang megah dan dramatis untuk pembuka sinema & kolosal.",
        desc_en="Commanding very-low-pitch middle-aged male voice for epic intros and cinema.",
        instruct="male, middle-aged, very low pitch",
        badge="Narration",
        gradient="from-neutral-700 to-neutral-950",
    ),
    DesignPreset(
        id="nature-doc-elder",
        name_id="Dokumenter Alam Klasik",
        name_en="Nature Documentary Elder",
        desc_id="Suara pria lansia bernada rendah yang reflektif untuk dokumenter satwa & sejarah alam.",
        desc_en="Reflective low-pitched elderly male narrator for wildlife and nature films.",
        instruct="male, elderly, low pitch",
        badge="Narration",
        gradient="from-emerald-700 to-stone-900",
    ),
    DesignPreset(
        id="warm-audiobook-female",
        name_id="Narator Buku Audio Hangat",
        name_en="Warm Audiobook Reader",
        desc_id="Suara wanita dewasa muda bernada rendah yang nyaman didengar berjam-jam untuk novel.",
        desc_en="Smooth low-pitched young adult female voice designed for long-form audiobooks.",
        instruct="female, young adult, low pitch",
        badge="Narration",
        gradient="from-amber-600 to-stone-800",
    ),
    DesignPreset(
        id="folklore-grandmother",
        name_id="Pendongeng Cerita Rakyat",
        name_en="Folklore Grandmother",
        desc_id="Suara wanita lansia bernada sedang yang hangat dan penuh hikmah untuk kisah klasik.",
        desc_en="Warm, expressive elderly female voice for cultural folklore and classic tales.",
        instruct="female, elderly, moderate pitch",
        badge="Narration",
        gradient="from-stone-500 to-stone-800",
    ),
    DesignPreset(
        id="classic-historian",
        name_id="Sejarawan Klasik",
        name_en="Classic Historian",
        desc_id="Karakter suara pria lansia bernada seimbang untuk esai sejarah, biografi, dan arsip.",
        desc_en="Measured elderly male voice suited for historical essays, biographies, and archives.",
        instruct="male, elderly, moderate pitch",
        badge="Narration",
        gradient="from-zinc-600 to-stone-900",
    ),
    DesignPreset(
        id="meditation-guide",
        name_id="Pemandu Relaksasi Tenang",
        name_en="Calm Meditation Guide",
        desc_id="Suara wanita paruh baya bernada sangat rendah yang menenangkan untuk latihan napas & fokus.",
        desc_en="Grounded very-low-pitch middle-aged female voice for mindfulness and relaxation.",
        instruct="female, middle-aged, very low pitch",
        badge="Narration",
        gradient="from-teal-700 to-zinc-900",
    ),
    DesignPreset(
        id="dramatic-storyteller",
        name_id="Monolog Dramatis",
        name_en="Dramatic Storyteller",
        desc_id="Suara pria dewasa muda bernada sangat rendah untuk puisi, fiksi audio, dan narasi gelap.",
        desc_en="Deep, brooding young adult male voice for audio drama, poetry, and dark fiction.",
        instruct="male, young adult, very low pitch",
        badge="Narration",
        gradient="from-neutral-600 to-zinc-900",
    ),
    # --- Character & Age (8) ---
    DesignPreset(
        id="bright-creator",
        name_id="Kreator Remaja Ceria",
        name_en="Cheerful Teen Creator",
        desc_id="Suara remaja wanita bernada tinggi yang ekspresif untuk konten pendek, vlog, dan animasi.",
        desc_en="Expressive high-pitched teenage female voice ideal for reels, vlogs, and animation.",
        instruct="female, teenager, high pitch",
        badge="Character",
        gradient="from-amber-400 to-amber-700",
    ),
    DesignPreset(
        id="energetic-gaming-host",
        name_id="Komentator Gaming Energik",
        name_en="Energetic Gaming Host",
        desc_id="Suara remaja pria bernada tinggi yang lincah untuk ulasan game dan highlight aksi.",
        desc_en="Lively high-pitched teenage male voice built for gaming commentary and highlights.",
        instruct="male, teenager, high pitch",
        badge="Character",
        gradient="from-orange-500 to-amber-800",
    ),
    DesignPreset(
        id="anime-heroine",
        name_id="Karakter Gadis Anime",
        name_en="High-Pitch Anime Heroine",
        desc_id="Register remaja wanita sangat tinggi yang ikonik untuk dubbing karakter fantasi & gim.",
        desc_en="Bright very-high-pitch teenage female voice for stylized character dubbing.",
        instruct="female, teenager, very high pitch",
        badge="Character",
        gradient="from-amber-500 to-stone-700",
    ),
    DesignPreset(
        id="adventurous-boy",
        name_id="Anak Petualang Berani",
        name_en="Adventurous Young Boy",
        desc_id="Suara anak laki-laki bernada tinggi yang antusias untuk cerita anak & animasi edukasi.",
        desc_en="Enthusiastic high-pitched young boy voice for children's stories and cartoons.",
        instruct="male, child, high pitch",
        badge="Character",
        gradient="from-emerald-500 to-teal-700",
    ),
    DesignPreset(
        id="fairytale-child",
        name_id="Suara Anak Dongeng",
        name_en="Fairytale Child Voice",
        desc_id="Suara anak perempuan bernada sangat tinggi yang polos dan ceria untuk buku cerita anak.",
        desc_en="Playful very-high-pitch young girl voice for picture books and fairytales.",
        instruct="female, child, very high pitch",
        badge="Character",
        gradient="from-amber-400 to-yellow-700",
    ),
    DesignPreset(
        id="casual-teen-guy",
        name_id="Remaja Santai Akrab",
        name_en="Casual Teenager",
        desc_id="Suara remaja pria bernada sedang yang santai seperti teman ngobrol sehari-hari.",
        desc_en="Relaxed moderate-pitch teenage male voice for everyday dialogue and skits.",
        instruct="male, teenager, moderate pitch",
        badge="Character",
        gradient="from-zinc-500 to-zinc-800",
    ),
    DesignPreset(
        id="wise-storyteller",
        name_id="Tetua Legenda Bijak",
        name_en="Wise Legend Elder",
        desc_id="Karakter pria lansia bernada sangat rendah yang kharismatik seperti mentor klasik.",
        desc_en="Resonant very-low-pitch elderly male voice evoking a timeless mentor persona.",
        instruct="male, elderly, very low pitch",
        badge="Character",
        gradient="from-stone-600 to-neutral-900",
    ),
    DesignPreset(
        id="warm-grandma-char",
        name_id="Nenek Penyayang",
        name_en="Kindly Grandmother",
        desc_id="Suara wanita lansia bernada rendah yang lembut dan menenangkan untuk dialog keluarga.",
        desc_en="Gentle low-pitched elderly female character voice for warm family scenes.",
        instruct="female, elderly, low pitch",
        badge="Character",
        gradient="from-stone-500 to-neutral-800",
    ),
    # --- Whisper & ASMR (6) ---
    DesignPreset(
        id="velvet-whisper",
        name_id="Bisikan Intim ASMR",
        name_en="Intimate Female ASMR",
        desc_id="Bisikan lembut wanita dewasa muda dekat mikrofon untuk relaksasi & monolog malam.",
        desc_en="Soft close-mic young adult female whisper for relaxation and late-night audio.",
        instruct="female, young adult, low pitch, whisper",
        badge="Whisper",
        gradient="from-stone-600 to-zinc-900",
    ),
    DesignPreset(
        id="late-night-whisper-male",
        name_id="Bisikan Malam Pria",
        name_en="Late-Night Male Whisper",
        desc_id="Bisikan tenang pria dewasa muda bernada rendah untuk cerita malam & atmosfer sinematik.",
        desc_en="Hushed low-pitched young adult male whisper for quiet nighttime storytelling.",
        instruct="male, young adult, low pitch, whisper",
        badge="Whisper",
        gradient="from-zinc-700 to-neutral-950",
    ),
    DesignPreset(
        id="dark-mystery-whisper",
        name_id="Bisikan Misteri Thriller",
        name_en="Dark Mystery Thriller",
        desc_id="Bisikan berat pria paruh baya bernada sangat rendah untuk adegan tegang & investigasi.",
        desc_en="Tense very-low-pitch middle-aged male whisper tailored for suspense and noir.",
        instruct="male, middle-aged, very low pitch, whisper",
        badge="Whisper",
        gradient="from-neutral-700 to-zinc-950",
    ),
    DesignPreset(
        id="bedtime-lullaby-whisper",
        name_id="Bisikan Pengantar Tidur",
        name_en="Bedtime Lullaby Whisper",
        desc_id="Bisikan halus wanita paruh baya bernada sedang yang meneduhkan menjelang istirahat.",
        desc_en="Soothing moderate-pitch middle-aged female whisper for sleep stories.",
        instruct="female, middle-aged, moderate pitch, whisper",
        badge="Whisper",
        gradient="from-stone-500 to-zinc-800",
    ),
    DesignPreset(
        id="teen-secret-whisper",
        name_id="Bisikan Rahasia Remaja",
        name_en="Teen Secret Whisper",
        desc_id="Bisikan ekspresif remaja wanita bernada tinggi untuk adegan rahasia & drama audio.",
        desc_en="Expressive high-pitched teenage female whisper for secretive dialogue cues.",
        instruct="female, teenager, high pitch, whisper",
        badge="Whisper",
        gradient="from-amber-600 to-zinc-800",
    ),
    DesignPreset(
        id="elder-inner-monologue",
        name_id="Monolog Batin Lansia",
        name_en="Elder Inner Monologue",
        desc_id="Bisikan reflektif pria lansia bernada rendah untuk kilas balik dan narasi puitis.",
        desc_en="Contemplative low-pitched elderly male whisper for flashbacks and inner thoughts.",
        instruct="male, elderly, low pitch, whisper",
        badge="Whisper",
        gradient="from-zinc-600 to-neutral-900",
    ),
    # --- English Accents & Chinese Dialects (10) ---
    DesignPreset(
        id="british-anchor",
        name_id="Presenter Aksen Inggris",
        name_en="British Broadcast Anchor",
        desc_id="Suara pria dewasa muda beraksen Inggris klasik untuk berita & presentasi berbahasa Inggris.",
        desc_en="Crisp young adult male voice with a classic British accent for English briefings.",
        instruct="male, young adult, moderate pitch, british accent",
        badge="EN Accent",
        gradient="from-emerald-600 to-teal-900",
    ),
    DesignPreset(
        id="london-female-host",
        name_id="Host Wanita London",
        name_en="London Cultural Host",
        desc_id="Suara wanita dewasa muda beraksen Inggris elegan untuk ulasan budaya & dokumenter.",
        desc_en="Polished young adult female voice with a British accent for arts and podcasts.",
        instruct="female, young adult, moderate pitch, british accent",
        badge="EN Accent",
        gradient="from-teal-600 to-zinc-900",
    ),
    DesignPreset(
        id="american-keynote",
        name_id="Eksekutif Aksen Amerika",
        name_en="American Keynote Voice",
        desc_id="Suara pria paruh baya beraksen Amerika bernada rendah untuk presentasi bisnis global.",
        desc_en="Grounded middle-aged male voice with an American accent for business keynotes.",
        instruct="male, middle-aged, low pitch, american accent",
        badge="EN Accent",
        gradient="from-zinc-600 to-slate-900",
    ),
    DesignPreset(
        id="australian-storyteller",
        name_id="Pencerita Aksen Australia",
        name_en="Australian Travel Host",
        desc_id="Suara pria dewasa muda beraksen Australia yang ramah untuk vlog perjalanan & alam.",
        desc_en="Warm young adult male voice with an Australian accent for travel and outdoor media.",
        instruct="male, young adult, moderate pitch, australian accent",
        badge="EN Accent",
        gradient="from-amber-600 to-emerald-900",
    ),
    DesignPreset(
        id="canadian-doc-host",
        name_id="Narator Aksen Kanada",
        name_en="Canadian Documentary Host",
        desc_id="Suara wanita dewasa muda beraksen Kanada yang jernih dan netral untuk jurnalisme audio.",
        desc_en="Clear, neutral young adult female voice with a Canadian accent for audio journalism.",
        instruct="female, young adult, moderate pitch, canadian accent",
        badge="EN Accent",
        gradient="from-stone-600 to-slate-800",
    ),
    DesignPreset(
        id="indian-tech-explainer",
        name_id="Edukator Aksen India",
        name_en="Indian Tech Explainer",
        desc_id="Suara pria dewasa muda beraksen India yang artikulatif untuk tutorial pemrograman & sains.",
        desc_en="Articulate young adult male voice with an Indian accent for engineering explainers.",
        instruct="male, young adult, moderate pitch, indian accent",
        badge="EN Accent",
        gradient="from-amber-500 to-stone-800",
    ),
    DesignPreset(
        id="japanese-accent-guide",
        name_id="Pemandu Aksen Jepang",
        name_en="Japanese Accent Guide",
        desc_id="Suara wanita dewasa muda bernada tinggi dengan aksen Jepang lembut untuk panduan wisata.",
        desc_en="Soft high-pitched young adult female voice with a Japanese accent for tour guides.",
        instruct="female, young adult, high pitch, japanese accent",
        badge="EN Accent",
        gradient="from-stone-500 to-neutral-800",
    ),
    DesignPreset(
        id="korean-global-host",
        name_id="Presenter Aksen Korea",
        name_en="Korean Global Presenter",
        desc_id="Suara wanita dewasa muda beraksen Korea modern untuk gaya hidup & hiburan internasional.",
        desc_en="Modern young adult female voice with a Korean accent for global lifestyle features.",
        instruct="female, young adult, moderate pitch, korean accent",
        badge="EN Accent",
        gradient="from-zinc-500 to-neutral-800",
    ),
    DesignPreset(
        id="sichuan-dialect-host",
        name_id="Host Dialek Sichuan",
        name_en="Sichuan Dialect Host (四川话)",
        desc_id="Suara wanita dewasa muda ekspresif dalam dialek Sichuan untuk dialog Mandarin regional.",
        desc_en="Expressive young adult female voice speaking authentic Sichuanese dialect (四川话).",
        instruct="female, young adult, moderate pitch, 四川话",
        badge="ZH Dialect",
        gradient="from-amber-700 to-stone-900",
    ),
    DesignPreset(
        id="northeast-dialect-story",
        name_id="Pencerita Dialek Dongbei",
        name_en="Northeast Storyteller (东北话)",
        desc_id="Suara pria paruh baya bernada rendah yang akrab dalam dialek Mandarin Timur Laut.",
        desc_en="Hearty low-pitched middle-aged male voice with Northeast Chinese dialect (东北话).",
        instruct="male, middle-aged, low pitch, 东北话",
        badge="ZH Dialect",
        gradient="from-neutral-600 to-stone-900",
    ),
]


_FALLBACK_INDEX_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>OmniVoice Studio — API Ready</title>
  <style>
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      background: #0B0B0C; color: #F4F4F5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .card {
      max-width: 520px; padding: 28px 32px; border-radius: 8px;
      background: #151518;
      border: 1px solid #242428;
    }
    h1 { margin: 0 0 10px; font-size: 1.25rem; font-weight: 600; color: #F4F4F5; letter-spacing: -0.01em; }
    p { margin: 0 0 12px; line-height: 1.6; color: #A1A1AA; font-size: 0.92rem; }
    code {
      background: rgba(229, 153, 52, 0.12); color: #E59934;
      border: 1px solid rgba(229, 153, 52, 0.25);
      padding: 2px 7px; border-radius: 6px; font-size: 0.85rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>OmniVoice Studio Backend Active</h1>
    <p>FastAPI + SSE server is running, but the frontend static bundle has not been built yet.</p>
    <p>Run <code>cd frontend &amp;&amp; npm run build</code> or inspect live hardware status at <code>/api/telemetry</code>.</p>
  </div>
</body>
</html>
"""


def _format_sse(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _run_sysctl(key: str) -> Optional[str]:
    if sys.platform != "darwin":
        return None
    try:
        out = subprocess.check_output(
            ["sysctl", "-n", key],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=1.5,
        ).strip()
        return out or None
    except Exception:
        return None


@functools.lru_cache(maxsize=1)
def _detect_cpu_brand() -> str:
    """Detect clean cross-platform CPU brand string (Windows, macOS, Linux)."""
    if os.name == "nt":
        try:
            import winreg

            with winreg.OpenKey(
                winreg.HKEY_LOCAL_MACHINE,
                r"HARDWARE\DESCRIPTION\System\CentralProcessor\0",
            ) as reg_key:
                val, _ = winreg.QueryValueEx(reg_key, "ProcessorNameString")
                if val and str(val).strip():
                    return re.sub(r"\s+", " ", str(val).strip())
        except Exception:
            pass
        env_cpu = os.environ.get("PROCESSOR_IDENTIFIER", "").strip()
        if env_cpu:
            return env_cpu

    if sys.platform == "darwin":
        mac_brand = _run_sysctl("machdep.cpu.brand_string")
        if mac_brand:
            return mac_brand

    if sys.platform.startswith("linux"):
        try:
            cpuinfo = Path("/proc/cpuinfo")
            if cpuinfo.is_file():
                for line in cpuinfo.read_text(encoding="utf-8", errors="ignore").splitlines():
                    if line.lower().startswith("model name"):
                        parts = line.split(":", 1)
                        if len(parts) == 2 and parts[1].strip():
                            return re.sub(r"\s+", " ", parts[1].strip())
        except Exception:
            pass

    proc = (platform.processor() or "").strip()
    return proc or "CPU"


def _parse_device_index(dev_str: str) -> int:
    if ":" in dev_str:
        try:
            return int(dev_str.split(":", 1)[1])
        except ValueError:
            return 0
    return 0


def _resolve_model_dtype_label(model: Any, default_accel: bool) -> str:
    dt = getattr(model, "dtype", None)
    if dt is None and hasattr(model, "parameters"):
        try:
            first_param = next(model.parameters(), None)
            if first_param is not None:
                dt = first_param.dtype
        except Exception:
            dt = None

    if dt == torch.float16:
        return "fp16"
    if dt == torch.bfloat16:
        return "bf16"
    if dt == torch.float32:
        return "fp32"
    if isinstance(dt, str) and dt.strip():
        s = dt.strip().lower()
        if "bfloat16" in s or "bf16" in s:
            return "bf16"
        if "float16" in s or "fp16" in s:
            return "fp16"
        if "float32" in s or "fp32" in s:
            return "fp32"
    return "fp16" if default_accel else "fp32"


class _StudioRuntime:
    """Holds model, single GPU inference lock, cancellation registry, and storage."""

    def __init__(
        self,
        *,
        model: Any,
        checkpoint: str,
        default_language: str,
        asr_enabled: bool,
        asr_model: str,
        storage_root: Optional[Path] = None,
        static_dir: Optional[Path] = None,
    ) -> None:
        self.model = model
        self.checkpoint = str(checkpoint or "k2-fsa/OmniVoice")
        self.sampling_rate = int(getattr(model, "sampling_rate", 24000) or 24000)
        self.default_language = normalize_language_display(default_language)
        self.gpu_lock = threading.RLock()
        self.state_lock = threading.Lock()
        self.active_jobs = 0
        self.cancel_events: set[threading.Event] = set()

        self.storage = StudioStorage(root_dir=storage_root)
        self.asr_manager = ASRManager(
            model=model,
            asr_enabled=asr_enabled,
            asr_model=asr_model,
            gpu_lock=self.gpu_lock,
        )
        self.static_dir = Path(static_dir).resolve() if static_dir is not None else STATIC_DIR

    def register_job(self) -> threading.Event:
        ev = threading.Event()
        with self.state_lock:
            self.cancel_events.add(ev)
        return ev

    def unregister_job(self, ev: threading.Event) -> None:
        with self.state_lock:
            self.cancel_events.discard(ev)

    def mark_busy(self, delta: int) -> None:
        with self.state_lock:
            self.active_jobs = max(0, self.active_jobs + delta)

    @property
    def is_busy(self) -> bool:
        with self.state_lock:
            return self.active_jobs > 0

    def cancel_all(self) -> int:
        with self.state_lock:
            count = len(self.cancel_events)
            for ev in self.cancel_events:
                ev.set()
            return count

    def get_telemetry(self) -> TelemetryData:
        raw_dev = str(getattr(self.model, "device", "") or "").strip()
        if not raw_dev:
            raw_dev = "cuda:0" if torch.cuda.is_available() else "cpu"
        model_dev = raw_dev.lower()
        dev_idx = _parse_device_index(model_dev)

        accelerator = "CPU"
        gpu_name = "CPU"
        cuda_avail = False
        vram_used_gb = 0.0
        vram_total_gb = 0.0
        has_vram_meter = False
        dtype_label = "fp32"

        if model_dev.startswith("cuda") and torch.cuda.is_available():
            is_rocm = bool(getattr(torch.version, "hip", None))
            accelerator = "ROCm" if is_rocm else "CUDA"
            cuda_avail = True
            gpu_name = "AMD Radeon GPU" if is_rocm else "NVIDIA GPU"
            try:
                gpu_name = torch.cuda.get_device_name(dev_idx)
            except Exception as exc:
                logger.debug("Telemetry CUDA name fallback: %s", exc)
            try:
                free_b, total_b = torch.cuda.mem_get_info(dev_idx)
                vram_total_gb = round(total_b / (1024**3), 2)
                vram_used_gb = round(max(0, total_b - free_b) / (1024**3), 2)
            except Exception:
                try:
                    props = torch.cuda.get_device_properties(dev_idx)
                    total_b = int(getattr(props, "total_memory", 0) or 0)
                    alloc_b = int(torch.cuda.memory_allocated(dev_idx))
                    vram_total_gb = round(total_b / (1024**3), 2)
                    vram_used_gb = round(max(0, alloc_b) / (1024**3), 2)
                except Exception as exc:
                    logger.debug("Telemetry CUDA memory fallback: %s", exc)
            has_vram_meter = vram_total_gb > 0
            dtype_label = _resolve_model_dtype_label(self.model, default_accel=True)

        elif model_dev.startswith("xpu") and hasattr(torch, "xpu") and torch.xpu.is_available():
            accelerator = "XPU"
            cuda_avail = False
            gpu_name = "Intel Arc XPU"
            try:
                gpu_name = torch.xpu.get_device_name(dev_idx)
            except Exception as exc:
                logger.debug("Telemetry XPU name fallback: %s", exc)
            try:
                props = torch.xpu.get_device_properties(dev_idx)
                total_b = int(getattr(props, "total_memory", 0) or 0)
                alloc_b = int(torch.xpu.memory_allocated(dev_idx))
                if hasattr(torch.xpu, "memory_reserved"):
                    alloc_b = max(alloc_b, int(torch.xpu.memory_reserved(dev_idx)))
                vram_total_gb = round(total_b / (1024**3), 2)
                vram_used_gb = round(max(0, alloc_b) / (1024**3), 2)
            except Exception as exc:
                logger.debug("Telemetry XPU memory fallback: %s", exc)
            has_vram_meter = vram_total_gb > 0
            dtype_label = _resolve_model_dtype_label(self.model, default_accel=True)

        elif (
            model_dev.startswith("mps")
            and hasattr(torch.backends, "mps")
            and torch.backends.mps.is_available()
        ):
            accelerator = "MPS"
            cuda_avail = False
            gpu_name = _run_sysctl("machdep.cpu.brand_string") or "Apple Silicon GPU"
            try:
                alloc_b = (
                    int(torch.mps.current_allocated_memory())
                    if hasattr(torch, "mps") and hasattr(torch.mps, "current_allocated_memory")
                    else 0
                )
                memsize_str = _run_sysctl("hw.memsize")
                total_b = int(memsize_str) if (memsize_str and memsize_str.isdigit()) else 0
                vram_total_gb = round(total_b / (1024**3), 2)
                vram_used_gb = round(max(0, alloc_b) / (1024**3), 2)
            except Exception as exc:
                logger.debug("Telemetry MPS memory fallback: %s", exc)
            has_vram_meter = vram_total_gb > 0
            dtype_label = _resolve_model_dtype_label(self.model, default_accel=True)

        else:
            accelerator = "CPU"
            cuda_avail = False
            gpu_name = _detect_cpu_brand()
            vram_used_gb = 0.0
            vram_total_gb = 0.0
            has_vram_meter = False
            dtype_label = _resolve_model_dtype_label(self.model, default_accel=False)

        return TelemetryData(
            device=raw_dev,
            gpu_name=gpu_name,
            cuda_available=cuda_avail,
            vram_used_gb=vram_used_gb,
            vram_total_gb=vram_total_gb,
            busy=self.is_busy,
            accelerator=accelerator,
            has_vram_meter=has_vram_meter,
            dtype=dtype_label,
        )


def create_studio_app(
    model: Any,
    checkpoint: str = "k2-fsa/OmniVoice",
    language: str = "Auto",
    asr_enabled: bool = False,
    asr_model: str = "openai/whisper-small",
    storage_root: Optional[Path] = None,
    static_dir: Optional[Path] = None,
) -> FastAPI:
    """Create and configure the OmniVoice Studio FastAPI application."""
    runtime = _StudioRuntime(
        model=model,
        checkpoint=checkpoint,
        default_language=language,
        asr_enabled=asr_enabled,
        asr_model=asr_model,
        storage_root=storage_root,
        static_dir=static_dir,
    )

    app = FastAPI(
        title="OmniVoice Studio API",
        version=STUDIO_VERSION,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )
    app.state.studio = runtime

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ------------------------------------------------------------------
    # Bootstrap & Telemetry
    # ------------------------------------------------------------------

    @app.get("/api/bootstrap", response_model=BootstrapData)
    def get_bootstrap() -> BootstrapData:
        return BootstrapData(
            app_name="OmniVoice Studio",
            version=STUDIO_VERSION,
            engine_version=ENGINE_VERSION,
            developer=DEVELOPER,
            developer_url=DEVELOPER_URL,
            checkpoint=runtime.checkpoint,
            sampling_rate=runtime.sampling_rate,
            default_language=runtime.default_language,
            asr_preloaded=runtime.asr_manager.is_preloaded,
            tn_available=is_tn_available(),
            languages=ALL_STUDIO_LANGUAGES,
            pinned_languages=PINNED_STUDIO_LANGUAGES,
            nonverbal_tags=NONVERBAL_TAGS,
            design_categories=DESIGN_CATEGORIES,
            design_presets=DESIGN_PRESETS,
            telemetry=runtime.get_telemetry(),
            voices=runtime.storage.list_voices(),
            history=runtime.storage.list_history(),
        )

    @app.get("/api/telemetry", response_model=TelemetryData)
    def get_telemetry() -> TelemetryData:
        return runtime.get_telemetry()

    # ------------------------------------------------------------------
    # Audio Upload & Staged Preview + Smart ASR
    # ------------------------------------------------------------------

    @app.post("/api/audio/upload", response_model=StagedAudio)
    async def upload_audio(file: UploadFile = File(...)) -> StagedAudio:
        raw = await file.read()
        if not raw:
            raise HTTPException(status_code=400, detail="File audio kosong.")
        try:
            return await asyncio.to_thread(
                runtime.storage.stage_uploaded_audio,
                file.filename or "reference.wav",
                raw,
                runtime.sampling_rate,
            )
        except Exception as exc:
            logger.exception("Audio upload failed")
            raise HTTPException(
                status_code=400,
                detail=f"Gagal memuat file audio: {exc}",
            ) from exc

    @app.get("/api/audio/staged/{temp_audio_id}")
    def get_staged_audio(temp_audio_id: str) -> FileResponse:
        try:
            path = runtime.storage.get_staged_path(temp_audio_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return FileResponse(str(path), media_type="audio/wav", filename=f"{temp_audio_id}.wav")

    @app.post("/api/asr/transcribe", response_model=TranscribeResponse)
    async def transcribe_audio(req: TranscribeRequest) -> TranscribeResponse:
        try:
            staged_path = runtime.storage.get_staged_path(req.temp_audio_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        def _run_asr() -> TranscribeResponse:
            runtime.mark_busy(1)
            try:
                sliced = load_and_process_audio(
                    staged_path,
                    target_sr=16000,
                    trim_start=req.trim_start,
                    trim_end=req.trim_end,
                )
                text, vram_cleaned, elapsed_ms = runtime.asr_manager.transcribe(
                    sliced["waveform"],
                    sliced["sample_rate"],
                )
                return TranscribeResponse(
                    text=text,
                    vram_cleaned=vram_cleaned,
                    elapsed_ms=elapsed_ms,
                )
            finally:
                runtime.mark_busy(-1)

        try:
            return await asyncio.to_thread(_run_asr)
        except Exception as exc:
            logger.exception("ASR transcription failed")
            raise HTTPException(
                status_code=500,
                detail=f"Gagal mentranskripsi audio: {exc}",
            ) from exc

    # ------------------------------------------------------------------
    # Voice Clone Library CRUD (/api/voices)
    # ------------------------------------------------------------------

    @app.get("/api/voices", response_model=list[VoiceProfile])
    def list_voices() -> list[VoiceProfile]:
        return runtime.storage.list_voices()

    @app.post("/api/voices", response_model=VoiceProfile)
    async def create_voice(req: CreateVoiceRequest) -> VoiceProfile:
        if not req.name or not req.name.strip():
            raise HTTPException(status_code=400, detail="Nama profil suara wajib diisi.")
        try:
            staged_path = runtime.storage.get_staged_path(req.temp_audio_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        ref_text_clean = (req.ref_text or "").strip()
        if not ref_text_clean and not runtime.asr_manager.is_preloaded:
            raise HTTPException(
                status_code=400,
                detail="Transkrip referensi wajib diisi (klik Auto-Transkrip Pintar atau ketik manual).",
            )

        def _build_voice() -> VoiceProfile:
            runtime.mark_busy(1)
            try:
                sliced = load_and_process_audio(
                    staged_path,
                    target_sr=runtime.sampling_rate,
                    trim_start=req.trim_start,
                    trim_end=req.trim_end,
                )
                wav_1d = sliced["waveform"]
                sr = int(sliced["sample_rate"])
                if wav_1d.size == 0:
                    raise ValueError("Potongan audio referensi kosong.")

                with runtime.gpu_lock:
                    prompt = runtime.model.create_voice_clone_prompt(
                        ref_audio=(torch.from_numpy(wav_1d), sr),
                        ref_text=ref_text_clean or None,
                        preprocess_prompt=bool(req.preprocess_prompt),
                    )

                return runtime.storage.create_voice_profile(
                    name=req.name,
                    description=req.description,
                    language=normalize_language_display(req.language),
                    color=req.color,
                    ref_text=prompt.ref_text or ref_text_clean,
                    prompt=prompt,
                    sample_wav_1d=wav_1d,
                    sample_rate=sr,
                    starred=req.starred,
                )
            finally:
                runtime.mark_busy(-1)

        try:
            return await asyncio.to_thread(_build_voice)
        except HTTPException:
            raise
        except Exception as exc:
            logger.exception("Failed creating voice profile")
            raise HTTPException(
                status_code=400,
                detail=f"Gagal membuat profil suara: {exc}",
            ) from exc

    @app.patch("/api/voices/{voice_id}", response_model=VoiceProfile)
    def update_voice(voice_id: str, req: UpdateVoiceRequest) -> VoiceProfile:
        patch = req.model_dump(exclude_unset=True)
        if "language" in patch and patch["language"] is not None:
            patch["language"] = normalize_language_display(patch["language"])
        try:
            return runtime.storage.update_voice_profile(voice_id, patch)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.post("/api/voices/{voice_id}/transcribe", response_model=VoiceProfile)
    async def retranscribe_voice(voice_id: str) -> VoiceProfile:
        try:
            sample_path = runtime.storage.get_voice_sample_path(voice_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        def _run_voice_asr() -> VoiceProfile:
            runtime.mark_busy(1)
            try:
                sliced = load_and_process_audio(sample_path, target_sr=16000)
                text, _vram_cleaned, _elapsed_ms = runtime.asr_manager.transcribe(
                    sliced["waveform"],
                    sliced["sample_rate"],
                )
                cleaned = (text or "").strip()
                if not cleaned:
                    raise ValueError("Tidak ada ucapan yang terdeteksi pada sampel suara.")
                return runtime.storage.update_voice_profile(
                    voice_id,
                    {"ref_text": cleaned},
                )
            finally:
                runtime.mark_busy(-1)

        try:
            return await asyncio.to_thread(_run_voice_asr)
        except HTTPException:
            raise
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except Exception as exc:
            logger.exception("Voice profile re-transcription failed")
            raise HTTPException(
                status_code=500,
                detail=f"Gagal mentranskripsi ulang profil suara: {exc}",
            ) from exc

    @app.delete("/api/voices/{voice_id}")
    def delete_voice(voice_id: str) -> dict[str, bool]:
        try:
            runtime.storage.delete_voice_profile(voice_id)
            return {"ok": True}
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.get("/api/voices/{voice_id}/sample")
    def get_voice_sample(voice_id: str) -> FileResponse:
        try:
            path = runtime.storage.get_voice_sample_path(voice_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return FileResponse(str(path), media_type="audio/wav", filename=f"{voice_id}.wav")

    # ------------------------------------------------------------------
    # SSE Synthesis: Single Take & Podcast Studio + Cancel
    # ------------------------------------------------------------------

    @app.post("/api/generate/cancel")
    def cancel_generation() -> dict[str, Any]:
        cancelled = runtime.cancel_all()
        return {"ok": True, "cancelled": cancelled}

    def _build_gen_config(params_obj: Any) -> OmniVoiceGenerationConfig:
        return OmniVoiceGenerationConfig(
            num_step=max(1, int(params_obj.num_step)),
            guidance_scale=float(params_obj.guidance_scale),
            t_shift=float(params_obj.t_shift),
            layer_penalty_factor=float(params_obj.layer_penalty_factor),
            position_temperature=float(params_obj.position_temperature),
            class_temperature=float(params_obj.class_temperature),
            denoise=bool(params_obj.denoise),
            preprocess_prompt=bool(params_obj.preprocess_prompt),
            postprocess_output=bool(params_obj.postprocess_output),
            audio_chunk_duration=float(params_obj.audio_chunk_duration),
            audio_chunk_threshold=float(params_obj.audio_chunk_threshold),
            pad_duration=float(params_obj.pad_duration),
            fade_duration=float(params_obj.fade_duration),
        )

    @app.post("/api/generate/stream")
    async def stream_generate(req: GenerateStreamRequest, request: Request) -> StreamingResponse:
        text = (req.text or "").strip()
        if not text:
            raise HTTPException(status_code=400, detail="Teks sintesis tidak boleh kosong.")

        params = req.resolve_params()
        gen_config = _build_gen_config(params)
        display_lang = normalize_language_display(req.language)
        lang_code = resolve_language_code(req.language)

        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
        cancel_ev = runtime.register_job()

        def emit(event: dict[str, Any]) -> None:
            loop.call_soon_threadsafe(queue.put_nowait, event)

        def check_cancel() -> None:
            if cancel_ev.is_set():
                raise GenerationCancelledError("Generation cancelled by user.")

        def worker() -> None:
            t_queued = time.perf_counter()
            if runtime.is_busy:
                emit(
                    {
                        "type": "status",
                        "phase": "queued",
                        "progress": 1.0,
                        "elapsed_ms": 0,
                        "message": "Menunggu giliran antrean GPU...",
                    }
                )

            try:
                with runtime.gpu_lock:
                    runtime.mark_busy(1)
                    try:
                        check_cancel()
                        t0 = time.perf_counter()
                        emit(
                            {
                                "type": "status",
                                "phase": "preparing",
                                "progress": 3.0,
                                "elapsed_ms": int((t0 - t_queued) * 1000),
                                "message": "Menyiapkan token & konteks suara...",
                            }
                        )

                        kw: dict[str, Any] = {
                            "text": text,
                            "language": lang_code,
                            "generation_config": gen_config,
                            "normalize_text": sanitize_normalize_text(bool(params.normalize_text)),
                        }
                        if params.duration is not None and float(params.duration) > 0:
                            kw["duration"] = float(params.duration)
                        elif params.speed is not None and float(params.speed) > 0 and float(params.speed) != 1.0:
                            kw["speed"] = float(params.speed)

                        voice_label = "Auto Voice"
                        used_voice_id: Optional[str] = None
                        used_instruct: Optional[str] = None

                        if req.mode == "clone":
                            if req.voice_id:
                                profile = runtime.storage.get_voice_profile(req.voice_id)
                                prompt = runtime.storage.get_voice_prompt(req.voice_id)
                                kw["voice_clone_prompt"] = prompt
                                voice_label = profile.name
                                used_voice_id = profile.id
                            elif req.temp_audio_id:
                                staged_path = runtime.storage.get_staged_path(req.temp_audio_id)
                                ref_txt = (req.ref_text or "").strip()
                                if not ref_txt and not runtime.asr_manager.is_preloaded:
                                    raise ValueError(
                                        "Mohon isi transkrip referensi atau gunakan tombol Auto-Transkrip Pintar."
                                    )
                                sliced = load_and_process_audio(
                                    staged_path,
                                    target_sr=runtime.sampling_rate,
                                    trim_start=req.trim_start,
                                    trim_end=req.trim_end,
                                )
                                wav_1d = sliced["waveform"]
                                if wav_1d.size == 0:
                                    raise ValueError("Audio referensi kosong setelah pemotongan.")
                                kw["voice_clone_prompt"] = runtime.model.create_voice_clone_prompt(
                                    ref_audio=(torch.from_numpy(wav_1d), int(sliced["sample_rate"])),
                                    ref_text=ref_txt or None,
                                    preprocess_prompt=bool(params.preprocess_prompt),
                                )
                                voice_label = "Reference Audio"
                            else:
                                raise ValueError(
                                    "Pilih suara dari Voice Library atau unggah/rekam audio referensi."
                                )

                            if req.instruct and req.instruct.strip():
                                used_instruct = req.instruct.strip()
                                kw["instruct"] = used_instruct

                        elif req.mode == "design":
                            if req.instruct and req.instruct.strip():
                                used_instruct = req.instruct.strip()
                                kw["instruct"] = used_instruct
                                voice_label = used_instruct[:42]
                            else:
                                voice_label = "Voice Design (Auto)"

                        def on_step(info: dict[str, Any]) -> None:
                            check_cancel()
                            step = int(info.get("step", 1))
                            total_steps = max(1, int(info.get("total_steps", gen_config.num_step)))
                            chunk_idx = max(1, int(info.get("chunk_index", 1)))
                            total_chunks = max(1, int(info.get("total_chunks", 1)))
                            frac = ((chunk_idx - 1) + (step / total_steps)) / total_chunks
                            progress_pct = round(min(98.5, max(4.0, frac * 100.0)), 1)
                            elapsed_ms = int((time.perf_counter() - t0) * 1000)
                            emit(
                                {
                                    "type": "step",
                                    "phase": "synthesizing",
                                    "step": step,
                                    "total_steps": total_steps,
                                    "chunk_index": chunk_idx,
                                    "total_chunks": total_chunks,
                                    "progress": progress_pct,
                                    "elapsed_ms": elapsed_ms,
                                    "message": f"Diffusion step {step}/{total_steps}"
                                    + (f" • chunk {chunk_idx}/{total_chunks}" if total_chunks > 1 else ""),
                                }
                            )

                        audios = invoke_model_generate(runtime.model, kw, step_callback=on_step)
                        check_cancel()

                        inference_ms = int(round((time.perf_counter() - t0) * 1000))
                        wav_out = to_mono_1d(audios[0])

                        emit(
                            {
                                "type": "status",
                                "phase": "saving",
                                "progress": 99.2,
                                "elapsed_ms": inference_ms,
                                "message": "Menyimpan master WAV ke folder hasil/...",
                            }
                        )

                        saved_item = runtime.storage.save_history_item(
                            waveform_1d=wav_out,
                            sample_rate=runtime.sampling_rate,
                            title=req.title,
                            text=text,
                            mode=req.mode,
                            language=display_lang,
                            voice_label=voice_label,
                            voice_id=used_voice_id,
                            instruct=used_instruct,
                            inference_ms=inference_ms,
                            params=params.model_dump(),
                            segments=[],
                        )

                        emit(
                            {
                                "type": "complete",
                                "phase": "complete",
                                "progress": 100.0,
                                "elapsed_ms": inference_ms,
                                "item": saved_item.model_dump(),
                            }
                        )
                    finally:
                        runtime.mark_busy(-1)
            except GenerationCancelledError as exc:
                emit(
                    {
                        "type": "error",
                        "cancelled": True,
                        "message": str(exc) or "Sintesis dibatalkan.",
                    }
                )
            except Exception as exc:
                logger.exception("Synthesis stream error")
                emit(
                    {
                        "type": "error",
                        "cancelled": False,
                        "message": f"{exc}",
                    }
                )
            finally:
                runtime.unregister_job(cancel_ev)
                loop.call_soon_threadsafe(queue.put_nowait, None)

        threading.Thread(target=worker, name="omnivoice-synth-worker", daemon=True).start()

        async def event_generator() -> AsyncGenerator[str, None]:
            try:
                while True:
                    if await request.is_disconnected():
                        cancel_ev.set()
                        break
                    try:
                        item = await asyncio.wait_for(queue.get(), timeout=0.5)
                    except asyncio.TimeoutError:
                        continue
                    if item is None:
                        break
                    yield _format_sse(item)
            except (asyncio.CancelledError, GeneratorExit):
                cancel_ev.set()
                raise
            finally:
                runtime.unregister_job(cancel_ev)

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @app.post("/api/podcast/stream")
    async def stream_podcast(req: PodcastStreamRequest, request: Request) -> StreamingResponse:
        valid_turns = [t for t in req.turns if (t.text or "").strip()]
        if not valid_turns:
            raise HTTPException(
                status_code=400,
                detail="Tambahkan minimal 1 dialog pembicara berisi teks.",
            )

        params = req.resolve_params()
        gen_config = _build_gen_config(params)

        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
        cancel_ev = runtime.register_job()

        def emit(event: dict[str, Any]) -> None:
            loop.call_soon_threadsafe(queue.put_nowait, event)

        def check_cancel() -> None:
            if cancel_ev.is_set():
                raise GenerationCancelledError("Podcast generation cancelled by user.")

        def resolve_turn_prompt(turn: PodcastTurnRequest) -> Any:
            if turn.voice_id:
                return runtime.storage.get_voice_prompt(turn.voice_id)
            if turn.temp_audio_id:
                staged_path = runtime.storage.get_staged_path(turn.temp_audio_id)
                sliced = load_and_process_audio(staged_path, target_sr=runtime.sampling_rate)
                ref_txt = (turn.ref_text or "").strip()
                if not ref_txt and not runtime.asr_manager.is_preloaded:
                    raise ValueError(
                        f"Turn '{turn.speaker_name}' membutuhkan transkrip referensi."
                    )
                return runtime.model.create_voice_clone_prompt(
                    ref_audio=(torch.from_numpy(sliced["waveform"]), int(sliced["sample_rate"])),
                    ref_text=ref_txt or None,
                    preprocess_prompt=bool(params.preprocess_prompt),
                )
            raise ValueError(
                f"Pilih profil suara pada Voice Library untuk pembicara '{turn.speaker_name}'."
            )

        def worker() -> None:
            total_turns = len(valid_turns)
            if runtime.is_busy:
                emit(
                    {
                        "type": "status",
                        "phase": "queued",
                        "turn_index": 0,
                        "total_turns": total_turns,
                        "progress": 1.0,
                        "elapsed_ms": 0,
                        "message": "Menunggu antrean GPU untuk Podcast Studio...",
                    }
                )

            try:
                with runtime.gpu_lock:
                    runtime.mark_busy(1)
                    try:
                        check_cancel()
                        t0 = time.perf_counter()

                        def on_turn_status(
                            turn_idx: int,
                            t_turns: int,
                            speaker_name: str,
                            msg: str,
                        ) -> None:
                            base_pct = round(((turn_idx - 1) / max(1, t_turns)) * 100.0, 1)
                            emit(
                                {
                                    "type": "status",
                                    "phase": "synthesizing",
                                    "turn_index": turn_idx,
                                    "total_turns": t_turns,
                                    "speaker_name": speaker_name,
                                    "progress": max(2.0, base_pct),
                                    "elapsed_ms": int((time.perf_counter() - t0) * 1000),
                                    "message": msg,
                                }
                            )

                        def on_turn_step(info: dict[str, Any]) -> None:
                            step = int(info.get("step", 1))
                            total_steps = max(1, int(info.get("total_steps", gen_config.num_step)))
                            chunk_idx = max(1, int(info.get("chunk_index", 1)))
                            total_chunks = max(1, int(info.get("total_chunks", 1)))
                            turn_idx = max(1, int(info.get("turn_index", 1)))
                            t_turns = max(1, int(info.get("total_turns", total_turns)))
                            speaker_name = str(info.get("speaker_name", ""))

                            chunk_frac = ((chunk_idx - 1) + (step / total_steps)) / total_chunks
                            turn_frac = ((turn_idx - 1) + chunk_frac) / t_turns
                            progress_pct = round(min(98.5, max(3.0, turn_frac * 100.0)), 1)

                            emit(
                                {
                                    "type": "step",
                                    "phase": "synthesizing",
                                    "step": step,
                                    "total_steps": total_steps,
                                    "chunk_index": chunk_idx,
                                    "total_chunks": total_chunks,
                                    "turn_index": turn_idx,
                                    "total_turns": t_turns,
                                    "speaker_name": speaker_name,
                                    "progress": progress_pct,
                                    "elapsed_ms": int((time.perf_counter() - t0) * 1000),
                                    "message": f"[{turn_idx}/{t_turns}] {speaker_name} • step {step}/{total_steps}",
                                }
                            )

                        master_wav, segments = synthesize_podcast_episode(
                            model=runtime.model,
                            turns=valid_turns,
                            gen_config=gen_config,
                            normalize_text=sanitize_normalize_text(bool(params.normalize_text)),
                            normalize_volume=bool(req.normalize_volume),
                            resolve_language_fn=resolve_language_code,
                            resolve_voice_prompt_fn=resolve_turn_prompt,
                            cancel_check_fn=check_cancel,
                            on_turn_status=on_turn_status,
                            on_turn_step=on_turn_step,
                        )

                        inference_ms = int(round((time.perf_counter() - t0) * 1000))
                        speakers = list(dict.fromkeys(t.speaker_name.strip() for t in valid_turns if t.speaker_name.strip()))
                        voice_label = " • ".join(speakers[:3]) or f"Podcast ({total_turns} turns)"
                        script_summary = "\n".join(
                            f"{t.speaker_name}: {t.text.strip()}" for t in valid_turns
                        )
                        first_lang = normalize_language_display(
                            valid_turns[0].language or req.language
                        )

                        saved_params = params.model_dump()
                        saved_params["normalize_volume"] = bool(req.normalize_volume)
                        saved_params["turns"] = [
                            {
                                "id": t.id or f"turn-{i + 1}",
                                "speaker_name": t.speaker_name,
                                "mode": t.mode,
                                "voice_id": t.voice_id,
                                "instruct": t.instruct or "",
                                "language": normalize_language_display(t.language),
                                "text": t.text,
                                "speed": float(t.speed),
                                "pause_after_ms": int(t.pause_after_ms),
                            }
                            for i, t in enumerate(valid_turns)
                        ]

                        saved_item = runtime.storage.save_history_item(
                            waveform_1d=master_wav,
                            sample_rate=runtime.sampling_rate,
                            title=req.title or f"Podcast ({total_turns} Dialog)",
                            text=script_summary,
                            mode="podcast",
                            language=first_lang,
                            voice_label=voice_label,
                            voice_id=None,
                            instruct=None,
                            inference_ms=inference_ms,
                            params=saved_params,
                            segments=segments,
                        )

                        emit(
                            {
                                "type": "complete",
                                "phase": "complete",
                                "turn_index": total_turns,
                                "total_turns": total_turns,
                                "progress": 100.0,
                                "elapsed_ms": inference_ms,
                                "item": saved_item.model_dump(),
                            }
                        )
                    finally:
                        runtime.mark_busy(-1)
            except GenerationCancelledError as exc:
                emit(
                    {
                        "type": "error",
                        "cancelled": True,
                        "message": str(exc) or "Sintesis podcast dibatalkan.",
                    }
                )
            except Exception as exc:
                logger.exception("Podcast stream error")
                emit(
                    {
                        "type": "error",
                        "cancelled": False,
                        "message": f"{exc}",
                    }
                )
            finally:
                runtime.unregister_job(cancel_ev)
                loop.call_soon_threadsafe(queue.put_nowait, None)

        threading.Thread(target=worker, name="omnivoice-podcast-worker", daemon=True).start()

        async def event_generator() -> AsyncGenerator[str, None]:
            try:
                while True:
                    if await request.is_disconnected():
                        cancel_ev.set()
                        break
                    try:
                        item = await asyncio.wait_for(queue.get(), timeout=0.5)
                    except asyncio.TimeoutError:
                        continue
                    if item is None:
                        break
                    yield _format_sse(item)
            except (asyncio.CancelledError, GeneratorExit):
                cancel_ev.set()
                raise
            finally:
                runtime.unregister_job(cancel_ev)

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    # ------------------------------------------------------------------
    # History Archive & Multi-Format Export (/api/history)
    # ------------------------------------------------------------------

    @app.get("/api/history", response_model=list[HistoryItem])
    def list_history() -> list[HistoryItem]:
        return runtime.storage.list_history()

    @app.patch("/api/history/{item_id}", response_model=HistoryItem)
    def update_history(item_id: str, req: UpdateHistoryRequest) -> HistoryItem:
        patch = req.model_dump(exclude_unset=True)
        try:
            return runtime.storage.update_history_item(item_id, patch)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.delete("/api/history/{item_id}")
    def delete_history(item_id: str) -> dict[str, bool]:
        try:
            runtime.storage.delete_history_item(item_id)
            return {"ok": True}
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.get("/api/history/{item_id}/audio")
    def get_history_audio(item_id: str) -> FileResponse:
        try:
            item = runtime.storage.get_history_item(item_id)
            path = runtime.storage.get_history_audio_path(item_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return FileResponse(str(path), media_type="audio/wav", filename=item.filename)

    @app.get("/api/history/{item_id}/export")
    async def export_history_audio(
        item_id: str,
        format: str = Query("wav", description="Export format: wav, mp3, flac, ogg"),
    ) -> Response:
        try:
            item = runtime.storage.get_history_item(item_id)
            wav_path = runtime.storage.get_history_audio_path(item_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        fmt = (format or "wav").strip().lower()
        if fmt == "wav":
            return FileResponse(
                str(wav_path),
                media_type="audio/wav",
                filename=item.filename,
                headers={"Content-Disposition": f'attachment; filename="{item.filename}"'},
            )

        try:
            raw_bytes, media_type, ext = await asyncio.to_thread(
                export_audio_bytes,
                wav_path,
                None,
                fmt,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except Exception as exc:
            logger.exception("Audio export failed")
            raise HTTPException(status_code=500, detail=f"Gagal mengekspor audio: {exc}") from exc

        stem = Path(item.filename).stem
        out_name = f"{stem}.{ext}"
        return Response(
            content=raw_bytes,
            media_type=media_type,
            headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
        )

    # ------------------------------------------------------------------
    # System Utilities
    # ------------------------------------------------------------------

    @app.post("/api/system/open-folder")
    def open_hasil_folder() -> dict[str, Any]:
        folder = runtime.storage.hasil_dir
        folder.mkdir(parents=True, exist_ok=True)
        folder_str = str(folder)
        try:
            if os.name == "nt" and hasattr(os, "startfile"):
                os.startfile(folder_str)  # type: ignore[attr-defined]
            elif sys.platform == "darwin":
                subprocess.Popen(["open", folder_str])
            else:
                subprocess.Popen(["xdg-open", folder_str])
        except Exception as exc:
            logger.warning("Could not open folder in OS file explorer: %s", exc)
        return {"ok": True, "path": folder_str}

    # ------------------------------------------------------------------
    # Compiled SPA Static Assets & Client-Side Fallback
    # ------------------------------------------------------------------

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> Response:
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")

        static_root = runtime.static_dir.resolve()
        if full_path:
            candidate = (static_root / full_path).resolve()
            try:
                is_within = candidate.is_relative_to(static_root)
            except AttributeError:
                is_within = str(candidate).startswith(str(static_root))
            if is_within and candidate.is_file():
                return FileResponse(str(candidate))

        index_file = static_root / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))

        return HTMLResponse(content=_FALLBACK_INDEX_HTML, status_code=200)

    return app


def launch_studio(
    model: Any,
    checkpoint: str = "k2-fsa/OmniVoice",
    ip: str = "127.0.0.1",
    port: int = 7860,
    language: str = "Auto",
    asr_enabled: bool = False,
    asr_model: str = "openai/whisper-small",
    inbrowser: bool = False,
    root_path: Optional[str] = None,
) -> None:
    """Launch the OmniVoice Studio Uvicorn server."""
    app = create_studio_app(
        model=model,
        checkpoint=checkpoint,
        language=language,
        asr_enabled=asr_enabled,
        asr_model=asr_model,
    )

    browse_host = "127.0.0.1" if ip in ("0.0.0.0", "::", "") else ip
    prefix = f"/{root_path.strip('/')}" if root_path and root_path.strip("/") else ""
    studio_url = f"http://{browse_host}:{port}{prefix}"

    print("\n" + "=" * 62)
    print(f"  OmniVoice Studio v{STUDIO_VERSION} (by {DEVELOPER})")
    print(f"  Studio URL              ->  {studio_url}")
    print(f"  Output Archive Folder   ->  {PROJECT_ROOT / 'hasil'}")
    print(f"  Voice Clone Library     ->  {PROJECT_ROOT / 'voices'}")
    print("=" * 62 + "\n", flush=True)

    if inbrowser:
        def _open_browser() -> None:
            try:
                webbrowser.open(studio_url)
            except Exception as exc:
                logger.warning("Could not open browser automatically: %s", exc)

        timer = threading.Timer(1.2, _open_browser)
        timer.daemon = True
        timer.start()

    uvicorn.run(
        app,
        host=ip,
        port=int(port),
        root_path=root_path or "",
        log_level="info",
    )
