"""VRAM-safe on-demand Whisper ASR manager across CUDA, ROCm, XPU, MPS, and CPU."""

from __future__ import annotations

import gc
import logging
import os
import threading
import time
from typing import Any, Optional

import numpy as np
import torch

from omnivoice.web.audio_tools import to_mono_1d

logger = logging.getLogger(__name__)

MIN_FREE_VRAM_GB = 1.5
DEFAULT_ONDEMAND_WHISPER = "openai/whisper-small"


def _resolve_hf_model_safe(name_or_path: str) -> str:
    """Resolve HF model locally first; avoid Windows symlink race on download."""
    if os.path.isdir(name_or_path):
        return name_or_path
    try:
        from huggingface_hub import snapshot_download

        if os.name == "nt":
            return snapshot_download(name_or_path, max_workers=1)
        return snapshot_download(name_or_path)
    except Exception:
        return name_or_path


def _create_asr_pipeline(model_path: str, dtype: torch.dtype, device: str) -> Any:
    """Instantiate HuggingFace ASR pipeline."""
    from transformers import pipeline as hf_pipeline

    return hf_pipeline(
        "automatic-speech-recognition",
        model=model_path,
        dtype=dtype,
        device=device,
    )


def _parse_dev_index(dev_str: str, prefix: str) -> int:
    if dev_str.startswith(prefix) and ":" in dev_str:
        try:
            return int(dev_str.split(":", 1)[1])
        except ValueError:
            return 0
    return 0


def _empty_accelerator_caches() -> None:
    """Release transient memory caches on whichever accelerator backend is active."""
    try:
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except Exception:
        pass
    try:
        if hasattr(torch, "xpu") and torch.xpu.is_available() and hasattr(torch.xpu, "empty_cache"):
            torch.xpu.empty_cache()
    except Exception:
        pass
    try:
        if (
            hasattr(torch, "mps")
            and hasattr(torch.backends, "mps")
            and torch.backends.mps.is_available()
            and hasattr(torch.mps, "empty_cache")
        ):
            torch.mps.empty_cache()
    except Exception:
        pass


class ASRManager:
    """Uses preloaded `model._asr_pipe` if available, else runs transient Whisper."""

    def __init__(
        self,
        model: Any,
        asr_enabled: bool = False,
        asr_model: str = DEFAULT_ONDEMAND_WHISPER,
        gpu_lock: Optional[threading.RLock] = None,
    ) -> None:
        self.model = model
        self.asr_enabled = bool(asr_enabled)
        self.asr_model = (asr_model or DEFAULT_ONDEMAND_WHISPER).strip()
        self.gpu_lock = gpu_lock or threading.RLock()

    @property
    def is_preloaded(self) -> bool:
        return bool(getattr(self.model, "_asr_pipe", None) is not None)

    def _select_ondemand_model_id(self) -> str:
        # When launched with `--no-asr`, demo.py's untouched CLI default is
        # `openai/whisper-large-v3-turbo`; swap to lightweight `openai/whisper-small`
        # so 8 GB GPUs and laptops transcribe rapidly with minimal memory footprint.
        if not self.asr_model or self.asr_model == "openai/whisper-large-v3-turbo":
            return DEFAULT_ONDEMAND_WHISPER
        return self.asr_model

    def _select_transient_device(self) -> tuple[str, torch.dtype]:
        """Select transient Whisper device across CUDA/ROCm -> XPU -> MPS -> CPU."""
        model_dev_str = str(getattr(self.model, "device", "") or "").lower()

        # 1. NVIDIA CUDA / AMD ROCm (requires >= 1.5 GB free VRAM, else CPU fallback)
        if torch.cuda.is_available():
            try:
                dev_idx = _parse_dev_index(model_dev_str, "cuda")
                free_bytes, _ = torch.cuda.mem_get_info(dev_idx)
                free_gb = free_bytes / (1024**3)
                if free_gb >= MIN_FREE_VRAM_GB:
                    return f"cuda:{dev_idx}", torch.float16
                logger.info(
                    "Free CUDA/ROCm VRAM %.2f GB < %.2f GB threshold; running temporary ASR on CPU.",
                    free_gb,
                    MIN_FREE_VRAM_GB,
                )
                return "cpu", torch.float32
            except Exception as exc:
                logger.warning("Could not query CUDA free memory (%s); falling back to CPU.", exc)
                return "cpu", torch.float32

        # 2. Intel Arc XPU
        if hasattr(torch, "xpu") and torch.xpu.is_available():
            try:
                dev_idx = _parse_dev_index(model_dev_str, "xpu")
                if hasattr(torch.xpu, "mem_get_info"):
                    free_bytes, _ = torch.xpu.mem_get_info(dev_idx)
                    if (free_bytes / (1024**3)) < MIN_FREE_VRAM_GB:
                        return "cpu", torch.float32
                return f"xpu:{dev_idx}", torch.float16
            except Exception as exc:
                logger.warning("Could not select XPU for temporary ASR (%s); using CPU.", exc)
                return "cpu", torch.float32

        # 3. Apple Silicon MPS
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps", torch.float16

        # 4. Universal CPU fallback (float32 for fast native CPU execution)
        return "cpu", torch.float32

    def transcribe(
        self,
        waveform_1d: np.ndarray,
        sample_rate: int,
    ) -> tuple[str, bool, int]:
        """Transcribe audio and return `(text, vram_cleaned, elapsed_ms)`."""
        wav = to_mono_1d(waveform_1d)
        if wav.size == 0:
            raise ValueError("Reference audio segment is empty.")

        t0 = time.perf_counter()
        with self.gpu_lock:
            if getattr(self.model, "_asr_pipe", None) is not None:
                text = str(self.model.transcribe((wav, int(sample_rate)))).strip()
                elapsed_ms = int(round((time.perf_counter() - t0) * 1000))
                return text, False, elapsed_ms

            model_id = self._select_ondemand_model_id()
            asr_dev, dtype = self._select_transient_device()
            resolved_path = _resolve_hf_model_safe(model_id)

            logger.info(
                "Loading transient Whisper ASR (%s) on %s (dtype=%s)...",
                model_id,
                asr_dev,
                dtype,
            )
            pipe = None
            try:
                pipe = _create_asr_pipeline(
                    model_path=resolved_path,
                    dtype=dtype,
                    device=asr_dev,
                )
                duration_sec = float(wav.shape[0]) / float(max(1, int(sample_rate)))
                extra_kw: dict[str, Any] = {}
                if duration_sec > 29.0:
                    extra_kw["return_timestamps"] = True

                with torch.inference_mode():
                    result = pipe(
                        {"array": wav.astype(np.float32), "sampling_rate": int(sample_rate)},
                        **extra_kw,
                    )
                if isinstance(result, dict):
                    text = str(result.get("text", "")).strip()
                else:
                    text = str(result).strip()
            finally:
                if pipe is not None:
                    del pipe
                gc.collect()
                _empty_accelerator_caches()

            elapsed_ms = int(round((time.perf_counter() - t0) * 1000))
            return text, True, elapsed_ms
