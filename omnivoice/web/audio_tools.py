"""Audio waveform analysis, slicing, multi-format export, and podcast stitching."""

from __future__ import annotations

import importlib.util
import inspect
import io
import logging
import os
import tempfile
from pathlib import Path
from typing import Any, Callable, Optional, Union

import numpy as np
import soundfile as sf
import torch
import torchaudio

from omnivoice.models.omnivoice import OmniVoiceGenerationConfig
from omnivoice.utils.audio import load_waveform

try:
    from omnivoice.models.omnivoice import GenerationCancelledError
except ImportError:

    class GenerationCancelledError(RuntimeError):  # type: ignore[no-redef]
        pass


OPTIMAL_MIN_SEC = 2.5
OPTIMAL_MAX_SEC = 12.0

logger = logging.getLogger(__name__)
_TN_WARNED = False


def is_tn_available() -> bool:
    """Return True if optional `WeTextProcessing` (`tn`) package is installed."""
    try:
        return importlib.util.find_spec("tn") is not None
    except (ImportError, ValueError):
        return False


def sanitize_normalize_text(requested: bool) -> bool:
    """Coerce `normalize_text=False` when optional `tn` (`WeTextProcessing`) is absent."""
    global _TN_WARNED
    if not requested:
        return False
    if is_tn_available():
        return True
    if not _TN_WARNED:
        logger.info(
            "WeTextProcessing ('tn') is not installed; coercing normalize_text=False."
        )
        _TN_WARNED = True
    return False


def to_mono_1d(waveform: Union[np.ndarray, torch.Tensor]) -> np.ndarray:
    """Convert any 1D/2D waveform into a contiguous 1D float32 numpy array."""
    if isinstance(waveform, torch.Tensor):
        arr = waveform.detach().cpu().float().numpy()
    else:
        arr = np.asarray(waveform, dtype=np.float32)

    if arr.ndim == 0:
        return np.zeros(0, dtype=np.float32)
    if arr.ndim == 2:
        # Handle both (C, T) and (T, C) heuristics cleanly
        if arr.shape[0] <= 8 and arr.shape[1] > arr.shape[0]:
            arr = np.mean(arr, axis=0)
        elif arr.shape[1] <= 8 and arr.shape[0] > arr.shape[1]:
            arr = np.mean(arr, axis=1)
        else:
            arr = np.mean(arr, axis=0)
    elif arr.ndim > 2:
        arr = arr.reshape(-1)

    arr = np.nan_to_num(arr, nan=0.0, posinf=0.0, neginf=0.0).astype(np.float32)
    return np.ascontiguousarray(arr)


def compute_peaks(waveform_1d: Union[np.ndarray, torch.Tensor], num_bars: int = 180) -> list[float]:
    """Compute normalized [0.02..1.0] waveform peak bars for UI canvas rendering."""
    num_bars = max(8, int(num_bars))
    wav = to_mono_1d(waveform_1d)
    n = wav.shape[0]
    if n == 0:
        return [0.02] * num_bars

    abs_wav = np.abs(wav)
    if n < num_bars:
        indices = np.linspace(0, n - 1, num_bars).astype(int)
        raw_peaks = abs_wav[indices]
    else:
        edges = np.linspace(0, n, num_bars + 1, dtype=int)
        raw_peaks = np.empty(num_bars, dtype=np.float32)
        for i in range(num_bars):
            seg = abs_wav[edges[i] : max(edges[i] + 1, edges[i + 1])]
            # Blend peak (75%) and RMS (25%) for punchy yet musical studio bars
            peak_val = float(np.max(seg)) if seg.size else 0.0
            rms_val = float(np.sqrt(np.mean(seg * seg))) if seg.size else 0.0
            raw_peaks[i] = 0.75 * peak_val + 0.25 * rms_val

    max_peak = float(np.max(raw_peaks))
    if max_peak <= 1e-6:
        return [0.02] * num_bars

    normalized = np.clip(raw_peaks / max_peak, 0.02, 1.0)
    return [round(float(v), 4) for v in normalized]


def load_and_process_audio(
    source: Union[str, Path, bytes],
    target_sr: Optional[int] = 24000,
    trim_start: Optional[float] = None,
    trim_end: Optional[float] = None,
) -> dict[str, Any]:
    """Load uploaded/recorded audio, optionally resample & slice, and compute metrics.

    Supports WAV/FLAC/OGG/MP3 via ``load_waveform`` (soundfile + librosa) plus
    torchaudio/temp-file fallback for browser recordings.
    """
    tmp_path: Optional[str] = None
    try:
        if isinstance(source, (bytes, bytearray)):
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp.write(source)
                tmp_path = tmp.name
            audio_path = tmp_path
        else:
            audio_path = str(source)

        try:
            data, sr = load_waveform(audio_path)
        except Exception:
            tensor, sr = torchaudio.load(audio_path)
            data = tensor.detach().cpu().numpy()

        wav_1d = to_mono_1d(data)
        orig_sr = int(sr)

        if target_sr is not None and orig_sr != int(target_sr) and wav_1d.size > 0:
            wav_t = torch.from_numpy(wav_1d).unsqueeze(0)
            wav_1d = (
                torchaudio.functional.resample(
                    wav_t, orig_freq=orig_sr, new_freq=int(target_sr)
                )
                .squeeze(0)
                .numpy()
            )
            sr = int(target_sr)
        else:
            sr = orig_sr

        total_samples = wav_1d.shape[0]
        start_idx = 0
        end_idx = total_samples

        if trim_start is not None and trim_start > 0:
            start_idx = min(total_samples, max(0, int(round(float(trim_start) * sr))))
        if trim_end is not None and trim_end > 0:
            end_idx = min(total_samples, max(0, int(round(float(trim_end) * sr))))

        if end_idx > start_idx:
            wav_1d = np.ascontiguousarray(wav_1d[start_idx:end_idx])
        elif start_idx < total_samples:
            wav_1d = np.ascontiguousarray(wav_1d[start_idx:])

        duration = round(float(wav_1d.shape[0]) / float(sr), 3) if sr > 0 else 0.0
        rms = round(float(np.sqrt(np.mean(wav_1d * wav_1d))), 5) if wav_1d.size > 0 else 0.0
        optimal_range = bool(OPTIMAL_MIN_SEC <= duration <= OPTIMAL_MAX_SEC)
        peaks = compute_peaks(wav_1d, num_bars=180)

        return {
            "waveform": wav_1d,
            "sample_rate": sr,
            "duration": duration,
            "rms": rms,
            "optimal_range": optimal_range,
            "peaks": peaks,
        }
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


_EXPORT_SPECS: dict[str, tuple[str, Optional[str], str, str]] = {
    "wav": ("WAV", "PCM_16", "audio/wav", "wav"),
    "flac": ("FLAC", "PCM_16", "audio/flac", "flac"),
    "ogg": ("OGG", "VORBIS", "audio/ogg", "ogg"),
    "mp3": ("MP3", None, "audio/mpeg", "mp3"),
}


def export_audio_bytes(
    audio_source: Union[np.ndarray, str, Path],
    sample_rate: Optional[int] = None,
    fmt: str = "wav",
) -> tuple[bytes, str, str]:
    """Export audio waveform or WAV path to WAV/MP3/FLAC/OGG bytes via soundfile.

    Returns:
        ``(audio_bytes, media_type, extension)``
    """
    fmt_key = (fmt or "wav").strip().lower().lstrip(".")
    if fmt_key not in _EXPORT_SPECS:
        raise ValueError(
            f"Unsupported export format '{fmt}'. Choose from: wav, mp3, flac, ogg."
        )

    sf_format, sf_subtype, media_type, ext = _EXPORT_SPECS[fmt_key]

    if isinstance(audio_source, (str, Path)):
        data, sr = load_waveform(str(audio_source))
        wav_1d = to_mono_1d(data)
    else:
        if sample_rate is None or sample_rate <= 0:
            raise ValueError("sample_rate is required when exporting numpy waveform.")
        wav_1d = to_mono_1d(audio_source)
        sr = int(sample_rate)

    wav_1d = np.clip(wav_1d, -1.0, 1.0)

    try:
        buf = io.BytesIO()
        if sf_subtype:
            sf.write(buf, wav_1d, sr, format=sf_format, subtype=sf_subtype)
        else:
            sf.write(buf, wav_1d, sr, format=sf_format)
        return buf.getvalue(), media_type, ext
    except Exception:
        with tempfile.NamedTemporaryFile(suffix=f".{ext}", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            if sf_subtype:
                sf.write(tmp_path, wav_1d, sr, format=sf_format, subtype=sf_subtype)
            else:
                sf.write(tmp_path, wav_1d, sr, format=sf_format)
            return Path(tmp_path).read_bytes(), media_type, ext
        finally:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass


def normalize_turn_rms(waveform_1d: np.ndarray, target_rms: float = 0.085) -> np.ndarray:
    """RMS-normalize a single speaker turn with gentle peak limiting."""
    wav = to_mono_1d(waveform_1d)
    if wav.size == 0:
        return wav

    # Measure RMS over non-silent frames if available so pauses don't skew gain
    active = wav[np.abs(wav) > 0.008]
    sample_for_rms = active if active.size > 200 else wav
    rms = float(np.sqrt(np.mean(sample_for_rms * sample_for_rms)))
    if rms > 1e-5:
        gain = float(np.clip(target_rms / rms, 0.25, 3.5))
        wav = wav * gain

    peak = float(np.max(np.abs(wav)))
    if peak > 0.95:
        wav = wav * (0.95 / peak)

    return wav.astype(np.float32)


def _apply_micro_fade(waveform_1d: np.ndarray, sample_rate: int, fade_ms: float = 12.0) -> np.ndarray:
    wav = waveform_1d.copy()
    fade_n = min(int(sample_rate * fade_ms / 1000.0), wav.shape[0] // 2)
    if fade_n > 1:
        wav[:fade_n] *= np.linspace(0.0, 1.0, fade_n, dtype=np.float32)
        wav[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)
    return wav


def stitch_podcast_turns(
    rendered_turns: list[dict[str, Any]],
    sample_rate: int,
    normalize_volume: bool = True,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    """Stitch synthesized turns with silence gaps and return (master_wav, segments)."""
    if not rendered_turns:
        return np.zeros(0, dtype=np.float32), []

    pieces: list[np.ndarray] = []
    segments: list[dict[str, Any]] = []
    cursor_samples = 0

    for idx, item in enumerate(rendered_turns):
        wav = to_mono_1d(item["waveform"])
        if normalize_volume and wav.size > 0:
            wav = normalize_turn_rms(wav)
        if wav.size > 0:
            wav = _apply_micro_fade(wav, sample_rate)

        start_sec = round(cursor_samples / float(sample_rate), 3)
        end_sec = round((cursor_samples + wav.shape[0]) / float(sample_rate), 3)

        segments.append(
            {
                "turn_index": int(item.get("turn_index", idx + 1)),
                "speaker_name": str(item.get("speaker_name", f"Speaker {idx + 1}")),
                "text": str(item.get("text", "")),
                "start_sec": start_sec,
                "end_sec": end_sec,
            }
        )

        pieces.append(wav)
        cursor_samples += wav.shape[0]

        if idx < len(rendered_turns) - 1:
            pause_ms = max(0, int(item.get("pause_after_ms", 0) or 0))
            if pause_ms > 0:
                gap_samples = int(round((pause_ms / 1000.0) * sample_rate))
                if gap_samples > 0:
                    pieces.append(np.zeros(gap_samples, dtype=np.float32))
                    cursor_samples += gap_samples

    master = np.concatenate(pieces, axis=0) if pieces else np.zeros(0, dtype=np.float32)
    return master.astype(np.float32), segments


def invoke_model_generate(
    model: Any,
    generate_kwargs: dict[str, Any],
    step_callback: Optional[Callable[[dict[str, Any]], None]] = None,
) -> list[np.ndarray]:
    """Call ``model.generate(...)`` passing ``step_callback`` safely."""
    call_kwargs = dict(generate_kwargs)
    if call_kwargs.get("normalize_text"):
        call_kwargs["normalize_text"] = sanitize_normalize_text(True)
    if step_callback is not None:
        try:
            sig = inspect.signature(model.generate)
            accepts_var_kw = any(
                p.kind == inspect.Parameter.VAR_KEYWORD
                for p in sig.parameters.values()
            )
            if "step_callback" in sig.parameters or accepts_var_kw:
                call_kwargs["step_callback"] = step_callback
        except (TypeError, ValueError):
            call_kwargs["step_callback"] = step_callback

    try:
        return model.generate(**call_kwargs)
    except TypeError as exc:
        if "step_callback" in str(exc) and "step_callback" in call_kwargs:
            call_kwargs.pop("step_callback", None)
            return model.generate(**call_kwargs)
        raise


def synthesize_podcast_episode(
    *,
    model: Any,
    turns: list[Any],
    gen_config: OmniVoiceGenerationConfig,
    normalize_text: bool,
    normalize_volume: bool,
    resolve_language_fn: Callable[[Optional[str]], Optional[str]],
    resolve_voice_prompt_fn: Callable[[Any], Any],
    cancel_check_fn: Callable[[], None],
    on_turn_status: Optional[Callable[[int, int, str, str], None]] = None,
    on_turn_step: Optional[Callable[[dict[str, Any]], None]] = None,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    """Synthesize a multi-turn podcast episode and stitch into a master waveform."""
    total_turns = len(turns)
    sampling_rate = int(getattr(model, "sampling_rate", 24000) or 24000)
    rendered_turns: list[dict[str, Any]] = []

    for idx, turn in enumerate(turns):
        cancel_check_fn()
        turn_index = idx + 1
        speaker_name = (turn.speaker_name or f"Speaker {turn_index}").strip()
        text = (turn.text or "").strip()
        if not text:
            continue

        if on_turn_status is not None:
            on_turn_status(
                turn_index,
                total_turns,
                speaker_name,
                f"Synthesizing turn {turn_index}/{total_turns} ({speaker_name})...",
            )

        lang_code = resolve_language_fn(turn.language)
        kw: dict[str, Any] = {
            "text": text,
            "language": lang_code,
            "generation_config": gen_config,
            "normalize_text": normalize_text,
        }
        if turn.speed is not None and float(turn.speed) > 0 and float(turn.speed) != 1.0:
            kw["speed"] = float(turn.speed)

        if turn.mode == "clone":
            kw["voice_clone_prompt"] = resolve_voice_prompt_fn(turn)
            if turn.instruct and turn.instruct.strip():
                kw["instruct"] = turn.instruct.strip()
        elif turn.mode == "design":
            if turn.instruct and turn.instruct.strip():
                kw["instruct"] = turn.instruct.strip()

        def _turn_cb(
            info: dict[str, Any],
            _t_idx: int = turn_index,
            _sp_name: str = speaker_name,
        ) -> None:
            cancel_check_fn()
            if on_turn_step is not None:
                payload = dict(info)
                payload["turn_index"] = _t_idx
                payload["total_turns"] = total_turns
                payload["speaker_name"] = _sp_name
                on_turn_step(payload)

        audios = invoke_model_generate(model, kw, step_callback=_turn_cb)
        cancel_check_fn()

        turn_wav = to_mono_1d(audios[0])
        rendered_turns.append(
            {
                "turn_index": turn_index,
                "speaker_name": speaker_name,
                "text": text,
                "waveform": turn_wav,
                "pause_after_ms": turn.pause_after_ms,
            }
        )

    return stitch_podcast_turns(
        rendered_turns=rendered_turns,
        sample_rate=sampling_rate,
        normalize_volume=normalize_volume,
    )
