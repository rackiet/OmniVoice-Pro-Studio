"""Persistent local storage for Voice Clone Library (voices/) and History (hasil/)."""

from __future__ import annotations

import hashlib
import json
import logging
import re
import shutil
import tempfile
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import numpy as np
import soundfile as sf

from omnivoice.models.omnivoice import VoiceClonePrompt
from omnivoice.utils.text import add_punctuation
from omnivoice.web.audio_tools import compute_peaks, load_and_process_audio, to_mono_1d
from omnivoice.web.schemas import HistoryItem, PodcastSegment, StagedAudio, VoiceProfile

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,80}$")


def _now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def _mtime_iso(path: Path) -> str:
    ts = path.stat().st_mtime
    return datetime.fromtimestamp(ts, tz=timezone.utc).astimezone().isoformat(timespec="seconds")


def _slugify(value: str, max_len: int = 28) -> str:
    cleaned = re.sub(r"\[[^\]]*\]", " ", value or "")
    cleaned = re.sub(r"[^A-Za-z0-9]+", "-", cleaned).strip("-").lower()
    if not cleaned:
        return "take"
    return cleaned[:max_len].rstrip("-") or "take"


def _validate_safe_id(raw_id: str) -> str:
    val = (raw_id or "").strip()
    if not _SAFE_ID_RE.match(val):
        raise KeyError(f"Invalid resource id: {raw_id!r}")
    return val


class StudioStorage:
    """Thread-safe manager for staged uploads, `voices/` profiles, and `hasil/` takes."""

    def __init__(
        self,
        root_dir: Optional[Path] = None,
        staging_dir: Optional[Path] = None,
    ) -> None:
        self.root_dir = Path(root_dir).resolve() if root_dir is not None else PROJECT_ROOT
        self.voices_dir = self.root_dir / "voices"
        self.hasil_dir = self.root_dir / "hasil"
        self.history_meta_dir = self.hasil_dir / ".metadata"

        self._owns_staging = staging_dir is None
        self.staging_dir = (
            Path(staging_dir).resolve()
            if staging_dir is not None
            else Path(tempfile.mkdtemp(prefix="omnivoice_studio_stage_")).resolve()
        )

        self.voices_dir.mkdir(parents=True, exist_ok=True)
        self.hasil_dir.mkdir(parents=True, exist_ok=True)
        self.history_meta_dir.mkdir(parents=True, exist_ok=True)
        self.staging_dir.mkdir(parents=True, exist_ok=True)

        self._lock = threading.RLock()
        self._staged: dict[str, StagedAudio] = {}
        self._staged_order: list[str] = []
        # Maps voice_id -> (prompt.pt st_mtime_ns, loaded VoiceClonePrompt)
        self._prompt_cache: dict[str, tuple[int, VoiceClonePrompt]] = {}

        self.sync_existing_wavs()

    def cleanup_staging(self) -> None:
        if self._owns_staging and self.staging_dir.exists():
            shutil.rmtree(self.staging_dir, ignore_errors=True)

    # ------------------------------------------------------------------
    # Staged Reference Uploads
    # ------------------------------------------------------------------

    def stage_uploaded_audio(
        self,
        filename: str,
        raw_bytes: bytes,
        target_sr: int = 24000,
    ) -> StagedAudio:
        info = load_and_process_audio(raw_bytes, target_sr=target_sr)
        wav_1d = info["waveform"]
        if wav_1d.size == 0:
            raise ValueError("Audio file is empty or unreadable.")

        temp_id = f"stg_{uuid.uuid4().hex[:12]}"
        dest = self.staging_dir / f"{temp_id}.wav"
        sf.write(
            str(dest),
            np.clip(wav_1d, -1.0, 1.0),
            int(info["sample_rate"]),
            format="WAV",
            subtype="PCM_16",
        )

        staged = StagedAudio(
            temp_audio_id=temp_id,
            filename=filename or "reference.wav",
            duration=info["duration"],
            sample_rate=info["sample_rate"],
            rms=info["rms"],
            peaks=info["peaks"],
            preview_url=f"/api/audio/staged/{temp_id}",
            optimal_range=info["optimal_range"],
        )

        with self._lock:
            self._staged[temp_id] = staged
            self._staged_order.append(temp_id)
            while len(self._staged_order) > 64:
                old_id = self._staged_order.pop(0)
                self._staged.pop(old_id, None)
                old_path = self.staging_dir / f"{old_id}.wav"
                if old_path.exists():
                    try:
                        old_path.unlink()
                    except OSError:
                        pass

        return staged

    def get_staged_path(self, temp_audio_id: str) -> Path:
        safe_id = _validate_safe_id(temp_audio_id)
        path = self.staging_dir / f"{safe_id}.wav"
        if not path.is_file():
            raise KeyError(f"Staged audio '{temp_audio_id}' not found or expired.")
        return path

    # ------------------------------------------------------------------
    # Voice Clone Library (<root>/voices/)
    # ------------------------------------------------------------------

    def _voice_dir(self, voice_id: str) -> Path:
        safe_id = _validate_safe_id(voice_id)
        return self.voices_dir / safe_id

    def _read_voice_meta(self, vdir: Path) -> Optional[VoiceProfile]:
        meta_path = vdir / "meta.json"
        prompt_path = vdir / "prompt.pt"
        if not meta_path.is_file() or not prompt_path.is_file():
            return None
        try:
            data = json.loads(meta_path.read_text(encoding="utf-8"))
            vid = str(data.get("id") or vdir.name)
            data["id"] = vid
            data["sample_url"] = f"/api/voices/{vid}/sample"
            return VoiceProfile(**data)
        except Exception as exc:
            logger.warning("Failed reading voice profile at %s: %s", vdir, exc)
            return None

    def list_voices(self) -> list[VoiceProfile]:
        with self._lock:
            if not self.voices_dir.exists():
                return []
            profiles: list[VoiceProfile] = []
            for child in self.voices_dir.iterdir():
                if child.is_dir() and not child.name.startswith("."):
                    vp = self._read_voice_meta(child)
                    if vp is not None:
                        profiles.append(vp)
            profiles.sort(key=lambda v: (not v.starred, v.created_at), reverse=False)
            # Within starred and non-starred groups, sort newest first
            starred = sorted(
                (v for v in profiles if v.starred),
                key=lambda v: v.created_at,
                reverse=True,
            )
            regular = sorted(
                (v for v in profiles if not v.starred),
                key=lambda v: v.created_at,
                reverse=True,
            )
            return starred + regular

    def get_voice_profile(self, voice_id: str) -> VoiceProfile:
        with self._lock:
            vdir = self._voice_dir(voice_id)
            vp = self._read_voice_meta(vdir)
            if vp is None:
                raise KeyError(f"Voice profile '{voice_id}' not found.")
            return vp

    def get_voice_sample_path(self, voice_id: str) -> Path:
        vdir = self._voice_dir(voice_id)
        sample_path = vdir / "sample.wav"
        if not sample_path.is_file():
            raise KeyError(f"Voice sample for '{voice_id}' not found.")
        return sample_path

    def get_voice_prompt(self, voice_id: str) -> VoiceClonePrompt:
        safe_id = _validate_safe_id(voice_id)
        with self._lock:
            prompt_path = (self.voices_dir / safe_id) / "prompt.pt"
            if not prompt_path.is_file():
                self._prompt_cache.pop(safe_id, None)
                raise KeyError(f"Voice prompt '{voice_id}' not found.")

            mtime_ns = prompt_path.stat().st_mtime_ns
            cached = self._prompt_cache.get(safe_id)
            if cached is not None and cached[0] == mtime_ns:
                return cached[1]

            prompt = VoiceClonePrompt.load(str(prompt_path), map_location="cpu")
            self._prompt_cache[safe_id] = (mtime_ns, prompt)
            return prompt

    def create_voice_profile(
        self,
        *,
        name: str,
        description: str,
        language: str,
        color: str,
        ref_text: str,
        prompt: VoiceClonePrompt,
        sample_wav_1d: np.ndarray,
        sample_rate: int = 24000,
        starred: bool = False,
    ) -> VoiceProfile:
        clean_name = (name or "").strip() or "Custom Voice"
        slug = _slugify(clean_name, max_len=18)
        voice_id = f"vc_{slug}_{uuid.uuid4().hex[:6]}"

        wav_1d = to_mono_1d(sample_wav_1d)
        duration = round(float(wav_1d.shape[0]) / float(sample_rate), 3) if sample_rate > 0 else 0.0
        peaks = compute_peaks(wav_1d, num_bars=180)
        created_at = _now_iso()

        profile = VoiceProfile(
            id=voice_id,
            name=clean_name,
            description=(description or "").strip(),
            language=(language or "Auto").strip() or "Auto",
            color=(color or "#D97706").strip() or "#D97706",
            ref_text=(ref_text or prompt.ref_text or "").strip(),
            duration=duration,
            peaks=peaks,
            sample_url=f"/api/voices/{voice_id}/sample",
            starred=bool(starred),
            created_at=created_at,
        )

        with self._lock:
            vdir = self.voices_dir / voice_id
            vdir.mkdir(parents=True, exist_ok=True)
            prompt_path = vdir / "prompt.pt"
            prompt.save(str(prompt_path))
            sf.write(
                str(vdir / "sample.wav"),
                np.clip(wav_1d, -1.0, 1.0),
                int(sample_rate),
                format="WAV",
                subtype="PCM_16",
            )
            (vdir / "meta.json").write_text(
                json.dumps(profile.model_dump(), ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            self._prompt_cache[voice_id] = (prompt_path.stat().st_mtime_ns, prompt)

        return profile

    def update_voice_profile(self, voice_id: str, patch: dict[str, Any]) -> VoiceProfile:
        with self._lock:
            vdir = self._voice_dir(voice_id)
            current = self._read_voice_meta(vdir)
            if current is None:
                raise KeyError(f"Voice profile '{voice_id}' not found.")

            data = current.model_dump()
            new_ref_text: Optional[str] = None
            for field_name in ("name", "description", "language", "color", "starred", "ref_text"):
                if field_name in patch and patch[field_name] is not None:
                    val = patch[field_name]
                    if field_name == "ref_text":
                        cleaned_ref = str(val).strip()
                        if cleaned_ref:
                            new_ref_text = add_punctuation(cleaned_ref)
                            data["ref_text"] = new_ref_text
                    else:
                        data[field_name] = val.strip() if isinstance(val, str) else val

            updated = VoiceProfile(**data)
            (vdir / "meta.json").write_text(
                json.dumps(updated.model_dump(), ensure_ascii=False, indent=2),
                encoding="utf-8",
            )

            if new_ref_text is not None:
                prompt_path = vdir / "prompt.pt"
                prompt = self.get_voice_prompt(updated.id)
                new_prompt = VoiceClonePrompt(
                    ref_audio_tokens=prompt.ref_audio_tokens,
                    ref_text=new_ref_text,
                    ref_rms=prompt.ref_rms,
                )
                new_prompt.save(str(prompt_path))
                self._prompt_cache[updated.id] = (prompt_path.stat().st_mtime_ns, new_prompt)

            return updated

    def delete_voice_profile(self, voice_id: str) -> None:
        with self._lock:
            vdir = self._voice_dir(voice_id)
            if not vdir.is_dir():
                raise KeyError(f"Voice profile '{voice_id}' not found.")
            self._prompt_cache.pop(vdir.name, None)
            shutil.rmtree(vdir, ignore_errors=True)

    # ------------------------------------------------------------------
    # History Archive (<root>/hasil/)
    # ------------------------------------------------------------------

    def _history_meta_path(self, item_id: str) -> Path:
        safe_id = _validate_safe_id(item_id)
        return self.history_meta_dir / f"{safe_id}.json"

    def _read_history_meta(self, meta_path: Path) -> Optional[HistoryItem]:
        try:
            data = json.loads(meta_path.read_text(encoding="utf-8"))
            filename = str(data.get("filename", ""))
            if not filename or not (self.hasil_dir / filename).is_file():
                return None
            item_id = str(data.get("id") or meta_path.stem)
            data["id"] = item_id
            data["audio_url"] = f"/api/history/{item_id}/audio"
            if data.get("segments") is None:
                data["segments"] = []
            return HistoryItem(**data)
        except Exception as exc:
            logger.warning("Failed reading history metadata %s: %s", meta_path, exc)
            return None

    def sync_existing_wavs(self) -> int:
        """Discover unindexed .wav files in `hasil/` and prune orphaned sidecars."""
        discovered = 0
        with self._lock:
            self.hasil_dir.mkdir(parents=True, exist_ok=True)
            self.history_meta_dir.mkdir(parents=True, exist_ok=True)

            indexed_filenames: set[str] = set()
            for meta_file in list(self.history_meta_dir.glob("*.json")):
                item = self._read_history_meta(meta_file)
                if item is None:
                    try:
                        meta_file.unlink()
                    except OSError:
                        pass
                else:
                    indexed_filenames.add(item.filename)

            for wav_path in sorted(self.hasil_dir.glob("*.wav")):
                if not wav_path.is_file() or wav_path.name in indexed_filenames:
                    continue

                try:
                    info = load_and_process_audio(wav_path, target_sr=None)
                    digest = hashlib.sha1(wav_path.name.encode("utf-8")).hexdigest()[:10]
                    item_id = f"disc_{digest}"
                    stem_lower = wav_path.stem.lower()

                    mode: str = "auto"
                    for candidate in ("clone", "design", "podcast", "auto"):
                        if f"_{candidate}_" in stem_lower or stem_lower.startswith(f"{candidate}-"):
                            mode = candidate
                            break

                    lang = "Indonesian (id)" if "indonesia" in stem_lower else "Auto"
                    pretty_title = wav_path.stem.replace("_", " ").replace("-", " ").strip().title()

                    item = HistoryItem(
                        id=item_id,
                        title=pretty_title or wav_path.stem,
                        filename=wav_path.name,
                        text=f"[Audio dari folder hasil/: {wav_path.name}]",
                        mode=mode,  # type: ignore[arg-type]
                        language=lang,
                        voice_label="Arsip Lokal (hasil/)",
                        voice_id=None,
                        instruct=None,
                        duration=info["duration"],
                        inference_ms=0,
                        rtf=0.0,
                        sample_rate=info["sample_rate"],
                        starred=False,
                        created_at=_mtime_iso(wav_path),
                        peaks=info["peaks"],
                        audio_url=f"/api/history/{item_id}/audio",
                        params={},
                        segments=[],
                    )
                    (self.history_meta_dir / f"{item_id}.json").write_text(
                        json.dumps(item.model_dump(), ensure_ascii=False, indent=2),
                        encoding="utf-8",
                    )
                    indexed_filenames.add(wav_path.name)
                    discovered += 1
                except Exception as exc:
                    logger.warning("Skipping unreadable WAV %s during discovery: %s", wav_path, exc)

        return discovered

    def list_history(self) -> list[HistoryItem]:
        with self._lock:
            self.sync_existing_wavs()
            items: list[HistoryItem] = []
            for meta_file in self.history_meta_dir.glob("*.json"):
                item = self._read_history_meta(meta_file)
                if item is not None:
                    items.append(item)
            items.sort(key=lambda x: x.created_at, reverse=True)
            return items

    def get_history_item(self, item_id: str) -> HistoryItem:
        with self._lock:
            meta_path = self._history_meta_path(item_id)
            if not meta_path.is_file():
                raise KeyError(f"History item '{item_id}' not found.")
            item = self._read_history_meta(meta_path)
            if item is None:
                raise KeyError(f"History audio for '{item_id}' no longer exists.")
            return item

    def get_history_audio_path(self, item_id: str) -> Path:
        item = self.get_history_item(item_id)
        audio_path = self.hasil_dir / item.filename
        if not audio_path.is_file():
            raise KeyError(f"Audio file '{item.filename}' not found.")
        return audio_path

    def save_history_item(
        self,
        *,
        waveform_1d: np.ndarray,
        sample_rate: int,
        title: Optional[str],
        text: str,
        mode: str,
        language: str,
        voice_label: str,
        voice_id: Optional[str] = None,
        instruct: Optional[str] = None,
        inference_ms: int = 0,
        params: Optional[dict[str, Any]] = None,
        segments: Optional[list[dict[str, Any]]] = None,
    ) -> HistoryItem:
        wav_1d = to_mono_1d(waveform_1d)
        sr = int(sample_rate or 24000)
        now = datetime.now(timezone.utc).astimezone()
        ts_prefix = now.strftime("%Y%m%d-%H%M%S")

        clean_title = (title or "").strip()
        if not clean_title:
            snippet = re.sub(r"\s+", " ", re.sub(r"\[[^\]]*\]", "", text or "")).strip()
            clean_title = (snippet[:48] + ("..." if len(snippet) > 48 else "")) or f"OmniVoice {mode.title()}"

        slug = _slugify(clean_title, max_len=28)
        base_name = f"{ts_prefix}_{mode}_{slug}"

        with self._lock:
            self.hasil_dir.mkdir(parents=True, exist_ok=True)
            self.history_meta_dir.mkdir(parents=True, exist_ok=True)

            filename = f"{base_name}.wav"
            counter = 2
            while (self.hasil_dir / filename).exists():
                filename = f"{base_name}_{counter}.wav"
                counter += 1

            wav_path = self.hasil_dir / filename
            sf.write(
                str(wav_path),
                np.clip(wav_1d, -1.0, 1.0),
                sr,
                format="WAV",
                subtype="PCM_16",
            )

            duration = round(float(wav_1d.shape[0]) / float(sr), 3) if sr > 0 else 0.0
            inf_ms = max(0, int(inference_ms))
            rtf = round((inf_ms / 1000.0) / max(duration, 0.01), 3) if duration > 0 else 0.0
            peaks = compute_peaks(wav_1d, num_bars=180)
            item_id = f"take_{ts_prefix.replace('-', '')}_{uuid.uuid4().hex[:6]}"

            seg_models = [PodcastSegment(**s) for s in (segments or [])]
            item = HistoryItem(
                id=item_id,
                title=clean_title,
                filename=filename,
                text=text,
                mode=mode,  # type: ignore[arg-type]
                language=language or "Auto",
                voice_label=voice_label,
                voice_id=voice_id,
                instruct=instruct,
                duration=duration,
                inference_ms=inf_ms,
                rtf=rtf,
                sample_rate=sr,
                starred=False,
                created_at=now.isoformat(timespec="seconds"),
                peaks=peaks,
                audio_url=f"/api/history/{item_id}/audio",
                params=params or {},
                segments=seg_models,
            )

            (self.history_meta_dir / f"{item_id}.json").write_text(
                json.dumps(item.model_dump(), ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            return item

    def update_history_item(self, item_id: str, patch: dict[str, Any]) -> HistoryItem:
        with self._lock:
            meta_path = self._history_meta_path(item_id)
            item = self._read_history_meta(meta_path)
            if item is None:
                raise KeyError(f"History item '{item_id}' not found.")

            data = item.model_dump()
            if "title" in patch and patch["title"] is not None:
                cleaned = str(patch["title"]).strip()
                if cleaned:
                    data["title"] = cleaned
            if "starred" in patch and patch["starred"] is not None:
                data["starred"] = bool(patch["starred"])

            updated = HistoryItem(**data)
            meta_path.write_text(
                json.dumps(updated.model_dump(), ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            return updated

    def delete_history_item(self, item_id: str) -> None:
        with self._lock:
            meta_path = self._history_meta_path(item_id)
            item = self._read_history_meta(meta_path)
            if item is None:
                raise KeyError(f"History item '{item_id}' not found.")

            wav_path = self.hasil_dir / item.filename
            if wav_path.exists():
                try:
                    wav_path.unlink()
                except OSError:
                    pass
            if meta_path.exists():
                try:
                    meta_path.unlink()
                except OSError:
                    pass
