<div align="center">

# OmniVoice Studio

**Production-Grade Omnilingual Zero-Shot TTS, Voice Cloning, Parametric Voice Design & Multi-Speaker Podcast Workstation**

[![Version](https://img.shields.io/badge/Studio-v1.0.0-18181B?style=flat-square&labelColor=D97706)](https://github.com/rackiet/OmniVoice-Pro-Studio)
[![Developer](https://img.shields.io/badge/Developer-%40rackiet-18181B?style=flat-square&logo=github)](https://github.com/rackiet)
[![Core Engine](https://img.shields.io/badge/Core_Engine-OmniVoice_0.2.1-27272A?style=flat-square)](https://github.com/k2-fsa/OmniVoice)
[![Model Weights](https://img.shields.io/badge/%F0%9F%A4%97_Hugging_Face-k2--fsa%2FOmniVoice-FFD21E?style=flat-square)](https://huggingface.co/k2-fsa/OmniVoice)
[![Paper](https://img.shields.io/badge/arXiv-2604.00688-B31B1B?style=flat-square)](https://arxiv.org/abs/2604.00688)
[![Languages](https://img.shields.io/badge/Languages-600%2B-059669?style=flat-square)](docs/languages.md)
[![Hardware](https://img.shields.io/badge/Compute-CUDA_%7C_ROCm_%7C_XPU_%7C_MPS_%7C_CPU-2563EB?style=flat-square)](#universal-hardware--os-compatibility)
[![License](https://img.shields.io/badge/License-Apache--2.0-52525B?style=flat-square)](LICENSE)

<p align="center">
  <a href="#visual-studio-gallery">Studio Gallery</a> •
  <a href="#whats-new-in-omnivoice-studio-v100">What's New</a> •
  <a href="#core-workstation-features">Features</a> •
  <a href="#universal-hardware--os-compatibility">Hardware Matrix</a> •
  <a href="#quick-start-1-click-launchers">Quick Start</a> •
  <a href="#cli--environment-reference">CLI & API</a> •
  <a href="#panduan-singkat-bahasa-indonesia">Bahasa Indonesia</a> •
  <a href="#credits--citation">Citation</a>
</p>

</div>

---

**OmniVoice Studio (`v1.0.0`)**, engineered by **[@rackiet](https://github.com/rackiet)** on top of the open-source **[OmniVoice `0.2.1`](https://github.com/k2-fsa/OmniVoice)** diffusion language model architecture, transforms a raw 600+ language zero-shot text-to-speech engine into a complete, self-hosted audio production workstation.

Designed with a restrained, hardware-inspired **Classic-Modern Pro Studio** aesthetic—free of clutter and built for long creative sessions—OmniVoice Studio runs locally out of the box across **NVIDIA CUDA**, **AMD ROCm**, **Intel Arc XPU**, **Apple Silicon MPS**, and **CPU (FP32)** on Windows, Linux, and macOS.

---

## Visual Studio Gallery

### 1. Carbon Dark Pro Workstation & Real-Time Hardware Telemetry
![Carbon Dark Studio Overview](docs/screenshots/01-carbon-dark-studio.png)
*Three-zone studio layout in Carbon Dark (`#0B0B0C` / `#151518`) featuring live GPU/VRAM telemetry, precision dB waveform monitor, script keycap editor, and persistent master player deck.*

### 2. Warm Paper Light Theme & Bilingual (`EN / ID`) Interface
![Warm Paper Light Mode in English](docs/screenshots/02-paper-light-english.png)
*Instant theme switching to architectural Warm Paper Light (`#F6F6F5` / `#FFFFFF`) alongside full English and Bahasa Indonesia localization.*

### 3. Precision Voice Cloning & Tape-Splice Waveform Trimmer
![Voice Clone Waveform Trimmer](docs/screenshots/03-voice-clone-trimmer.png)
*Upload reference audio or record lossless 24 kHz mono PCM directly in-browser, crop the optimal 3–10s window with draggable trim handles, run VRAM-safe Smart Auto-Transcribe, and save reusable `.pt` voice profiles.*

### 4. Parametric Voice Design & 40 Studio Character Presets
![Voice Design Studio](docs/screenshots/04-voice-design-studio.png)
*40 validated Studio Character Presets across 5 categories (`Studio`, `Narration`, `Character`, `Whisper`, `Accents & Dialects`) paired with tactile attribute controls and live SSE step progress.*

### 5. Multi-Speaker Podcast & Dialogue Timeline Studio
![Podcast Multi-Speaker Studio](docs/screenshots/05-podcast-multi-speaker.png)
*Compose multi-turn conversations mixing saved `.pt` cloned voices, Voice Design personas, and Auto voices—complete with per-turn speed, millisecond pause gaps, RMS loudness normalization, and chapter markers.*

### 6. Production History Archive, A/B Comparator & Multi-Format Export
![History Archive and Multi-Format Export](docs/screenshots/06-history-archive-export.png)
*Every take is automatically archived to `hasil/` with waveform previews, RTF/duration badges, side-by-side `[A]/[B]` audio comparison, 1-click parameter Remix, and native `WAV`, `MP3`, `FLAC`, and `OGG` export.*

### 7. Native Zero-GPU CPU (`FP32`) Fallback Mode
![Native CPU Fallback Mode](docs/screenshots/07-cpu-fallback-mode.png)
*Automatic hardware fallback on systems without a dedicated GPU—cleanly adapting precision to `float32` and hiding irrelevant VRAM meters on CPU and unified-memory devices.*

---

## What's New in OmniVoice Studio v1.0.0

Built by **[@rackiet](https://github.com/rackiet)**, `v1.0.0` replaces the minimal single-tab prototype demo with a full FastAPI + React/TypeScript studio stack while keeping 100% backwards compatibility with the upstream Python API and CLI (`--gradio`).

| Capability | Stock Upstream Demo (`0.2.1`) | OmniVoice Studio `v1.0.0` (by `@rackiet`) |
| :--- | :--- | :--- |
| **Web Architecture** | Basic 2-tab Gradio form | **FastAPI + Async SSE Backend** & **React + TypeScript SPA** |
| **Visual Design** | Default Gradio blocks | **Classic-Modern Pro Studio** (Carbon Dark & Warm Paper Light, zero visual bloat) |
| **Live Progress & Cancel** | Blocking spinner until completion | **Real-time per-step SSE progress** (`step / total_steps`, chunk/turn tracking) + **Instant Cancel** |
| **Onboarding** | None | **Interactive 8-Step Spotlight Guided Tour** (`Back` / `Next` / `Close`) + Shortcuts Modal (`?`) |
| **Voice Clone Library** | Re-upload WAV every session | **Persistent `.pt` Voice Library (`voices/`)** with RAM caching, audio sample, & editable `ref_text` |
| **Reference Audio Prep** | External audio editor required | **In-browser 24 kHz WAV Mic Recorder** + **Interactive HiDPI Waveform Trimmer** |
| **Low-VRAM Transcription** | Preloads heavy Whisper (`--no-asr` disables it) | **VRAM-Safe On-Demand Whisper** (loads `whisper-small`, transcribes trim, & frees VRAM to `0 MB`) |
| **Voice Design Catalog** | 6 raw dropdown menus | **40 Validated Character Presets** (with Category Tabs & Search) + Attribute Sculptor |
| **Multi-Speaker Dialogue** | Single utterance only | **Podcast Timeline Studio** (multi-speaker turns, ms pause control, RMS leveling, chapter markers) |
| **Take Management & Export** | Ephemeral browser audio | **Auto-indexed `hasil/` Gallery**, **A/B Comparison**, **1-Click Remix**, & **`WAV / MP3 / FLAC / OGG` Export** |
| **Hardware Compatibility** | Hardcoded FP16 / CUDA launcher | **Automatic `CUDA`, `ROCm`, `XPU`, `MPS`, & `CPU (FP32)`** (`--dtype auto` + cross-platform `START.bat` & `start.sh`) |

---

## Core Workstation Features

### Classic-Modern Studio Interface & Guided Onboarding
- **Dual Architectural Themes**: Switch instantaneously between **Carbon Dark** (`#0B0B0C` canvas, `#151518` cards, crisp `#242428` hairlines) and **Warm Paper Light** (`#F6F6F5` canvas, `#FFFFFF` cards), using **Classic Studio Amber** (`#D97706` / `#E59934`) strictly for active waveforms, trim handles, and transport indicators.
- **Bilingual Auto-Locale (`EN` / `ID`)**: Automatically detects browser locale on first visit with a 1-click `ID | EN` header toggle.
- **Interactive 8-Step Spotlight Tour**: Built-in guided walkthrough highlighting every studio zone live (`Panduan / Tour` button in the top bar).
- **Keyboard-Driven Workflow**: `Ctrl+Enter` (`Cmd+Enter`) to synthesize, `Space` to play/pause the master deck, and `?` to inspect shortcuts.

### Precision Zero-Shot Voice Cloning & `.pt` Voice Library
- **Studio Microphone & Multi-Format Upload**: Drag-and-drop `WAV`, `MP3`, `FLAC`, or `OGG` files, or record directly in the browser via a lossless 24 kHz 16-bit mono PCM WebAudio recorder with live RMS metering.
- **HiDPI Tape-Splice Waveform Trimmer**: Crop reference clips to the ideal `3–10s` window and audition the exact trimmed selection before encoding.
- **VRAM-Safe Smart Auto-Transcribe**: Even when launched with `--no-asr` to conserve GPU memory on 6–8 GB cards, clicking **Smart Auto-Transcribe** transiently runs `openai/whisper-small` (using CUDA when >= 1.5 GB free VRAM is available, otherwise CPU) and immediately purges weights + CUDA cache in a `finally:` block.
- **Reusable `.pt` Voice Profiles**: Save encoded `VoiceClonePrompt` tensors (`prompt.pt` + `sample.wav` + `meta.json`) into `voices/` for zero-latency voice cloning across sessions, complete with inline `ref_text` editing and 1-click re-transcription.

### Parametric Voice Design & 40 Validated Character Presets
- **40 Ready-to-Use Personas**: Curated across **Studio & Broadcast**, **Narration & Cinema**, **Character & Age**, **Whisper & ASMR**, and **Global English Accents & Chinese Dialects** (`四川话`, `东北话`, etc.)—every preset verified against OmniVoice's instruction validator.
- **Conflict-Free Attribute Sculptor**: Combine gender, age (`child` to `elderly`), 5-step pitch (`very low pitch` to `very high pitch`), `whisper` style, and mutually-exclusive English accents / Chinese dialects.
- **Tactile Expression Keycaps & Phonetic Control**: Insert non-verbal cues (`[laughter]`, `[sigh]`, `[surprise-wa]`, `[question-en]`, `[confirmation-en]`, `[dissatisfaction-hnn]`, etc.) directly at your cursor, alongside English CMU ARPAbet (`[B EY1 S]`) and Chinese Pinyin tone overrides.

### Multi-Speaker Podcast & Dialogue Studio
- **Turn-by-Turn Script Timeline**: Add, reorder, duplicate, or remove dialogue turns—assigning each speaker a saved `.pt` cloned voice, a Voice Design preset, or Auto voice.
- **Acoustic Mastering**: Configure per-turn speaking speed (`0.5x–1.5x`) and inter-turn silence (`0–2000 ms`), apply automatic **RMS Loudness Normalization**, and navigate completed episodes via interactive speaker segment markers on the bottom transport bar.

### `hasil/` Archive Gallery, A/B Comparator & Multi-Format Export
- **Persistent Auto-Archiving**: Every generated clip and podcast episode is saved to `hasil/` with sidecar metadata (`hasil/.metadata/`)—plus automatic startup discovery for any pre-existing `.wav` files in `hasil/`.
- **A/B Slot Comparison & 1-Click Remix**: Load any two takes into `[A]` and `[B]` comparison slots, or restore a take's exact script, voice, instruct string, and diffusion settings back into the studio with one click.
- **Lossless & Compressed Export**: Download any generation directly as **`WAV` (16-bit PCM)**, **`MP3`**, **`FLAC`**, or **`OGG`**.

---

## Universal Hardware & OS Compatibility

OmniVoice Studio automatically detects the best available compute backend (`CUDA > XPU > MPS > CPU`) and selects the optimal tensor precision (`--dtype auto`):

| Compute Backend | Supported Hardware | OS Support | Auto Precision (`--dtype auto`) | Live VRAM Meter | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **NVIDIA CUDA** | GeForce RTX 20/30/40/50 Series, Tesla, L4, A100, H100 | Windows, Linux | `float16` | Yes | Recommended (>= 4 GB VRAM; 8 GB+ ideal). |
| **AMD ROCm** | Radeon RX 7000/9000, Instinct MI Series (`torch.version.hip`) | Linux (Windows HIP) | `float16` | Yes | Install ROCm PyTorch wheel in `.venv`, run with `OMNIVOICE_SKIP_SYNC=1`. |
| **Intel Arc XPU** | Intel Arc Alchemist (A-Series) & Battlemage (B-Series) | Windows, Linux | `float16` | Yes | Uses native PyTorch XPU + SDPA attention fallback. |
| **Apple Silicon MPS** | Apple M1, M2, M3, M4 (MacBook Air/Pro, Mac Mini/Studio) | macOS (13.0+) | `float16` | Unified Memory | Native Metal acceleration via `uv sync` or `pip`. |
| **CPU Fallback** | Intel Core / Xeon, AMD Ryzen / EPYC, ARM64 | Windows, Linux, macOS | `float32` | Hidden (Native) | Automatic `float32` avoids unsupported/slow half-precision CPU ops. |

---

## Quick Start (1-Click Launchers)

> **First-Run Note**: On initial launch, OmniVoice downloads the pretrained weights (`k2-fsa/OmniVoice` and audio tokenizer) from Hugging Face automatically. If Hugging Face is slow in your region, set `HF_ENDPOINT=https://hf-mirror.com` beforehand.

### Windows (`START.bat` / `STOP.bat`)

1. Double-click **`START.bat`** (or run it from Command Prompt / PowerShell).
2. `START.bat` automatically:
   - Installs/uses `uv` to provision **Python 3.11** and all dependencies in `.venv/`,
   - Runs `scripts/check_hardware.py` to verify your GPU/CPU and precision,
   - Launches **OmniVoice Studio** at **`http://127.0.0.1:7860`** and opens your browser.
3. To shut down cleanly, double-click **`STOP.bat`** or press `Ctrl+C` in the console window.

### Linux & macOS (`./start.sh` / `./stop.sh`)

```bash
chmod +x start.sh stop.sh
./start.sh
```

- Automatically syncs via `uv` (or falls back to `.venv` / `python3 -m venv`), verifies `CUDA` / `ROCm` / `XPU` / `MPS` / `CPU`, and opens **`http://127.0.0.1:7860`**.
- Stop anytime from another terminal with `./stop.sh` or press `Ctrl+C`.

---

## Manual Installation (`uv` or `pip`)

### Option A: Using `uv` (Recommended)

```bash
git clone https://github.com/rackiet/OmniVoice-Pro-Studio.git
cd OmniVoice-Pro-Studio
uv sync --python 3.11

# Launch OmniVoice Studio
uv run omnivoice-demo --ip 127.0.0.1 --port 7860 --no-asr --inbrowser
```

### Option B: Using `pip` + `venv` (Custom CUDA / ROCm / Intel XPU Wheels)

```bash
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# 1. Install PyTorch for your accelerator:
# NVIDIA CUDA 12.8:
pip install torch==2.8.0+cu128 torchaudio==2.8.0+cu128 --extra-index-url https://download.pytorch.org/whl/cu128
# Apple Silicon (macOS) or Standard CPU:
# pip install torch==2.8.0 torchaudio==2.8.0
# Intel Arc GPU (XPU):
# pip install torch torchaudio --index-url https://pytorch-extension.intel.com/release-whl/stable/xpu/us/

# 2. Install OmniVoice Studio (includes FastAPI, Uvicorn, Gradio, & CLI tools):
pip install -e .

# Optional: Install text normalization extras for automatic number-to-words conversion
# pip install -e ".[tn]"

# 3. Launch Studio (use OMNIVOICE_SKIP_SYNC=1 when using ./start.sh with custom wheels)
omnivoice-demo --ip 127.0.0.1 --port 7860 --no-asr --inbrowser
```

### Rebuilding the Frontend SPA (Optional for Contributors)

Pre-compiled static assets are already bundled inside `omnivoice/web/static/`—**Node.js is NOT required to run OmniVoice Studio**. If you modify files under `frontend/`:

```bash
cd frontend
npm install
npm run build
# Emits production bundle directly to ../omnivoice/web/static/
```

---

## CLI & Environment Reference

### Web Studio & Legacy Gradio CLI (`omnivoice-demo`)

```bash
# Launch OmniVoice Studio (default UI, auto-detects device & dtype)
omnivoice-demo --ip 127.0.0.1 --port 7860 --no-asr --inbrowser

# Force CPU mode (automatically selects float32 via --dtype auto)
omnivoice-demo --device cpu --port 7865 --no-asr

# Preload Whisper large-v3-turbo in VRAM on high-memory GPUs (12 GB+)
omnivoice-demo --ip 0.0.0.0 --port 7860

# Launch the legacy upstream Gradio interface
omnivoice-demo --gradio --port 7860
```

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--model` | `k2-fsa/OmniVoice` | Local checkpoint directory or Hugging Face repo ID. |
| `--device` | `None` (Auto) | Compute target (`cuda`, `cuda:0`, `xpu`, `mps`, `cpu`). Auto-detects best device when omitted. |
| `--dtype` | `auto` | Precision (`auto`, `float16`, `bfloat16`, `float32`). `auto` uses `float16` on accelerators and `float32` on CPU. |
| `--ui` | `studio` | Web interface mode: `studio` (OmniVoice Studio) or `gradio` (legacy Gradio UI). |
| `--gradio` | `False` | Shorthand alias for `--ui gradio`. |
| `--ip` | `0.0.0.0` | Bind address (`START.bat` and `start.sh` bind to `127.0.0.1` for local safety). |
| `--port` | `7860` | HTTP server port. |
| `--language` | `Auto` | Initial synthesis language code or name (e.g. `Auto`, `id`, `en`, `ja`, `zh`). |
| `--no-asr` | `False` | Skip preloading Whisper at startup (Studio's on-demand Smart Auto-Transcribe still works!). |
| `--asr-model` | `openai/whisper-large-v3-turbo` | Whisper model ID when preloading ASR. |
| `--inbrowser` | `False` | Open default web browser automatically when server is ready. |
| `--root-path` | `None` | FastAPI / reverse-proxy root path prefix. |

### Launcher Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `OMNIVOICE_HOST` | `127.0.0.1` | Bind host in `start.sh`. |
| `OMNIVOICE_PORT` | `7860` | Server port in `START.bat` (`start_omnivoice.ps1`) and `start.sh`. |
| `OMNIVOICE_LANG` | `Auto` | Default speech language on startup (e.g., `id`, `en`, `ja`). |
| `OMNIVOICE_SKIP_SYNC` | `0` | Set to `1` to skip `uv sync` and preserve custom PyTorch wheels (ROCm / XPU) in `.venv`. |
| `OMNIVOICE_DRY_RUN` | `0` | Set to `1` to run environment + hardware verification (`Steps [1/3] & [2/3]`) and exit cleanly. |

### Python API (with Real-Time `step_callback` Hook)

All upstream `OmniVoice` Python APIs work identically, plus `v1.0.0` adds `step_callback` and `GenerationCancelledError` for streaming integrations:

```python
import soundfile as sf
import torch
from omnivoice import GenerationCancelledError, OmniVoice, VoiceClonePrompt

model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cuda:0", dtype=torch.float16)

def on_step(info: dict):
    print(f"Chunk {info['chunk_index']}/{info['total_chunks']} — Step {info['step']}/{info['total_steps']}")

# 1. Voice Design with non-verbal expression tag
audios = model.generate(
    text="[laughter] Welcome to OmniVoice Studio, running locally at 24 kHz!",
    language="en",
    instruct="female, young adult, moderate pitch, british accent",
    num_step=32,
    step_callback=on_step,
)
sf.write("design_out.wav", audios[0], model.sampling_rate)

# 2. Reusable .pt Voice Clone Prompt
prompt = model.create_voice_clone_prompt(ref_audio="sample_ref.wav", ref_text="Reference transcript here.")
prompt.save("my_speaker.pt")

restored = VoiceClonePrompt.load("my_speaker.pt")
cloned = model.generate(text="Synthesizing with an instant cached voice prompt.", voice_clone_prompt=restored)
sf.write("cloned_out.wav", cloned[0], model.sampling_rate)
```

For batch and CLI inference without the web server, see [`omnivoice/cli/infer.py`](omnivoice/cli/infer.py), [`omnivoice/cli/infer_batch.py`](omnivoice/cli/infer_batch.py), [`docs/voice-design.md`](docs/voice-design.md), [`docs/generation-parameters.md`](docs/generation-parameters.md), [`docs/tips.md`](docs/tips.md), and [`examples/`](examples/).

---

## Panduan Singkat Bahasa Indonesia

**OmniVoice Studio v1.0.0** (dikembangkan oleh **[@rackiet](https://github.com/rackiet)**) siap digunakan langsung untuk Bahasa Indonesia, Bahasa Daerah (Jawa, Sunda, dll.), serta **600+ bahasa dunia**:

1. **Menjalankan di Windows**: Klik dua kali **`START.bat`**. Skrip akan menyiapkan Python 3.11, mendeteksi perangkat keras secara otomatis (`NVIDIA CUDA`, `AMD ROCm`, `Intel Arc XPU`, `Apple MPS`, atau `CPU`), lalu membuka browser ke `http://127.0.0.1:7860`. Untuk menghentikan aplikasi, klik dua kali **`STOP.bat`**.
2. **Menjalankan di Linux / macOS**: Jalankan `./start.sh` di terminal, dan hentikan kapan saja dengan `./stop.sh`.
3. **Fitur Utama Studio**:
   - **Panduan Interaktif (Tour)**: Klik tombol **`Panduan`** di bilah atas untuk tur langkah-demi-langkah (`Back` / `Next` / `Close`).
   - **Voice Clone & Voice Library (`.pt`)**: Rekam suara langsung dari mikrofon browser (24 kHz WAV) atau unggah file audio, potong durasi terbaik (`3–10 detik`) dengan **Waveform Trimmer**, gunakan **Auto-Transkrip Pintar (Hemat VRAM)**, lalu simpan ke **Voice Library** agar dapat dipakai berulang kali secara instan.
   - **Voice Design (40 Preset Karakter)**: Pilih dari 40 preset suara profesional (Berita, Narator Sinema, Karakter, Whisper/ASMR, hingga Aksen Internasional) lengkap dengan tombol ekspresi seperti `[laughter]` dan `[sigh]`.
   - **Podcast Studio & Arsip `hasil/`**: Buat dialog multi-pembicara otomatis dalam satu episode utuh, bandingkan kualitas audio dengan fitur **A/B Compare**, dan unduh dalam format **`WAV`**, **`MP3`**, **`FLAC`**, atau **`OGG`**.

---

## Project Structure

```text
OmniVoice-Pro-Studio/
├── omnivoice/
│   ├── models/              # Core OmniVoice diffusion model + step_callback hooks
│   ├── cli/                 # omnivoice-demo (Studio + Gradio), infer, & infer_batch CLIs
│   ├── web/                 # FastAPI + SSE Studio backend (server, storage, audio_tools, asr_manager)
│   │   └── static/          # Pre-compiled production React SPA bundle
│   ├── training/            # Distributed training & finetuning builder/trainer
│   └── utils/               # Audio DSP, 600+ language map, text & voice design validators
├── frontend/                # React + TypeScript + Tailwind CSS Studio source code
│   └── src/
│       ├── components/      # TopHeader, LeftSidebar, DualSonicVisualizer, RightInspector, BottomPlayer, StudioTour
│       └── panels/          # VoiceClone, VoiceDesign (40 presets), PodcastStudio, VoiceLibrary, HistoryGallery
├── scripts/
│   ├── check_hardware.py    # Cross-platform CUDA / ROCm / XPU / MPS / CPU verifier
│   ├── start_omnivoice.ps1  # Windows PowerShell 5.1+ launcher
│   └── stop_omnivoice.ps1   # Safe session-scoped process terminator
├── docs/                    # Language list, voice design guide, parameter docs, & screenshots/
├── examples/                # Training, evaluation, & finetuning recipes
├── voices/                  # Persistent .pt Voice Clone Library (user profiles gitignored)
├── hasil/                   # Auto-archived audio generations & metadata (user takes gitignored)
├── START.bat / STOP.bat     # 1-click Windows launchers
├── start.sh / stop.sh       # 1-click Linux & macOS launchers
├── NOTICE                   # Apache-2.0 attribution notices (@rackiet & Xiaomi Corp.)
└── LICENSE                  # Apache License, Version 2.0
```

---

## Credits & Citation

### OmniVoice Studio v1.0.0
- **Creator & Lead Developer**: **[@rackiet](https://github.com/rackiet)** — Studio Web Workstation, FastAPI + SSE Streaming Architecture, 40 Studio Character Presets, Multi-Speaker Podcast Studio, `.pt` Voice Library, VRAM-Safe Smart ASR, Interactive Guided Tour, and Universal Multi-Device Launchers.

### Core TTS Model & Research (`OmniVoice 0.2.1`)
- **Upstream Authors**: **Han Zhu** and the **Xiaomi AI Lab Next-gen Kaldi team** ([`k2-fsa/OmniVoice`](https://github.com/k2-fsa/OmniVoice), [Community Projects](docs/community-projects.md)).

If you use OmniVoice in academic research, please cite the foundational paper:

```bibtex
@article{zhu2026omnivoice,
  title={OmniVoice: Towards Omnilingual Zero-Shot Text-to-Speech with Diffusion Language Models},
  author={Zhu, Han and Ye, Lingxuan and Kang, Wei and Yao, Zengwei and Guo, Liyong and Kuang, Fangjun and Han, Zhifeng and Zhuang, Weiji and Lin, Long and Povey, Daniel},
  journal={arXiv preprint arXiv:2604.00688},
  year={2026}
}
```

---

## License & Ethical Use Disclaimer

Licensed under the **[Apache License, Version 2.0](LICENSE)**. See **[NOTICE](NOTICE)** for full copyright and attribution details.

**Ethical Use Disclaimer**: Users are strictly prohibited from using this software or underlying speech synthesis models for unauthorized voice cloning, non-consensual impersonation, fraud, deception, or any unlawful activity. Always obtain explicit permission from the voice owner when cloning a real person's voice and comply with all applicable local and international regulations regarding synthetic media.
