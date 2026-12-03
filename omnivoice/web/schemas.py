"""Pydantic request and response schemas for OmniVoice Studio API."""

from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


STUDIO_VERSION = "1.0.0"
ENGINE_VERSION = "0.2.1"
DEVELOPER = "rackiet"
DEVELOPER_URL = "https://github.com/rackiet"


class NonVerbalTag(BaseModel):
    tag: str
    label_id: str
    label_en: str


class DesignCategories(BaseModel):
    gender: list[str]
    age: list[str]
    pitch: list[str]
    style: list[str]
    accent: list[str]
    dialect: list[str]


class DesignPreset(BaseModel):
    id: str
    name_id: str
    name_en: str
    desc_id: str
    desc_en: str
    instruct: str
    badge: str
    gradient: str


class TelemetryData(BaseModel):
    device: str
    gpu_name: str
    cuda_available: bool
    vram_used_gb: float
    vram_total_gb: float
    busy: bool
    accelerator: str = "CPU"
    has_vram_meter: bool = False
    dtype: str = "fp16"


class StagedAudio(BaseModel):
    temp_audio_id: str
    filename: str
    duration: float
    sample_rate: int
    rms: float
    peaks: list[float]
    preview_url: str
    optimal_range: bool


class VoiceProfile(BaseModel):
    id: str
    name: str
    description: str = ""
    language: str = "Auto"
    color: str = "#D97706"
    ref_text: str = ""
    duration: float
    peaks: list[float]
    sample_url: str
    starred: bool = False
    created_at: str


class PodcastSegment(BaseModel):
    turn_index: int
    speaker_name: str
    text: str
    start_sec: float
    end_sec: float


class HistoryItem(BaseModel):
    id: str
    title: str
    filename: str
    text: str
    mode: Literal["clone", "design", "auto", "podcast"]
    language: str
    voice_label: str
    voice_id: Optional[str] = None
    instruct: Optional[str] = None
    duration: float
    inference_ms: int
    rtf: float
    sample_rate: int
    starred: bool = False
    created_at: str
    peaks: list[float]
    audio_url: str
    params: dict[str, Any] = Field(default_factory=dict)
    segments: list[PodcastSegment] = Field(default_factory=list)


class GenerationParamsModel(BaseModel):
    model_config = ConfigDict(extra="ignore")

    speed: float = 1.0
    duration: Optional[float] = None
    num_step: int = 32
    guidance_scale: float = 2.0
    denoise: bool = True
    preprocess_prompt: bool = True
    postprocess_output: bool = True
    normalize_text: bool = False
    t_shift: float = 0.1
    position_temperature: float = 5.0
    class_temperature: float = 0.0
    layer_penalty_factor: float = 5.0
    pad_duration: float = 0.1
    fade_duration: float = 0.1
    audio_chunk_duration: float = 15.0
    audio_chunk_threshold: float = 30.0


class BootstrapData(BaseModel):
    app_name: str = "OmniVoice Studio"
    version: str = STUDIO_VERSION
    engine_version: str = ENGINE_VERSION
    developer: str = DEVELOPER
    developer_url: str = DEVELOPER_URL
    checkpoint: str
    sampling_rate: int
    default_language: str
    asr_preloaded: bool
    tn_available: bool = False
    languages: list[str]
    pinned_languages: list[str]
    nonverbal_tags: list[NonVerbalTag]
    design_categories: DesignCategories
    design_presets: list[DesignPreset]
    telemetry: TelemetryData
    voices: list[VoiceProfile]
    history: list[HistoryItem]


class TranscribeRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    temp_audio_id: str
    trim_start: Optional[float] = None
    trim_end: Optional[float] = None


class TranscribeResponse(BaseModel):
    text: str
    vram_cleaned: bool
    elapsed_ms: int


class CreateVoiceRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str
    description: str = ""
    language: str = "Auto"
    color: str = "#D97706"
    temp_audio_id: str
    ref_text: Optional[str] = None
    trim_start: Optional[float] = None
    trim_end: Optional[float] = None
    preprocess_prompt: bool = True
    starred: bool = False


class UpdateVoiceRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: Optional[str] = None
    description: Optional[str] = None
    language: Optional[str] = None
    color: Optional[str] = None
    starred: Optional[bool] = None
    ref_text: Optional[str] = None


VoiceUpdateRequest = UpdateVoiceRequest


class UpdateHistoryRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: Optional[str] = None
    starred: Optional[bool] = None


_PARAM_FIELD_NAMES = tuple(GenerationParamsModel.model_fields.keys())


class GenerateStreamRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    text: str
    mode: Literal["clone", "design", "auto"] = "auto"
    language: Optional[str] = "Auto"
    title: Optional[str] = None

    # Clone options (either saved voice_id or staged temp_audio_id)
    voice_id: Optional[str] = None
    temp_audio_id: Optional[str] = None
    ref_text: Optional[str] = None
    trim_start: Optional[float] = None
    trim_end: Optional[float] = None

    # Design / Clone style boost
    instruct: Optional[str] = None

    # Nested params OR flat top-level overrides
    params: Optional[GenerationParamsModel] = None
    speed: Optional[float] = None
    duration: Optional[float] = None
    num_step: Optional[int] = None
    guidance_scale: Optional[float] = None
    denoise: Optional[bool] = None
    preprocess_prompt: Optional[bool] = None
    postprocess_output: Optional[bool] = None
    normalize_text: Optional[bool] = None
    t_shift: Optional[float] = None
    position_temperature: Optional[float] = None
    class_temperature: Optional[float] = None
    layer_penalty_factor: Optional[float] = None
    pad_duration: Optional[float] = None
    fade_duration: Optional[float] = None
    audio_chunk_duration: Optional[float] = None
    audio_chunk_threshold: Optional[float] = None

    def resolve_params(self) -> GenerationParamsModel:
        base = (
            self.params.model_dump()
            if self.params is not None
            else GenerationParamsModel().model_dump()
        )
        for key in _PARAM_FIELD_NAMES:
            val = getattr(self, key, None)
            if val is not None:
                base[key] = val
        return GenerationParamsModel(**base)


class PodcastTurnRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: Optional[str] = None
    speaker_name: str = "Speaker"
    mode: Literal["clone", "design", "auto"] = "auto"
    voice_id: Optional[str] = None
    temp_audio_id: Optional[str] = None
    ref_text: Optional[str] = None
    instruct: Optional[str] = None
    language: Optional[str] = "Auto"
    text: str
    speed: float = 1.0
    pause_after_ms: int = 400


class PodcastStreamRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: Optional[str] = None
    turns: list[PodcastTurnRequest]
    normalize_volume: bool = True
    language: Optional[str] = "Auto"

    params: Optional[GenerationParamsModel] = None
    num_step: Optional[int] = None
    guidance_scale: Optional[float] = None
    denoise: Optional[bool] = None
    preprocess_prompt: Optional[bool] = None
    postprocess_output: Optional[bool] = None
    normalize_text: Optional[bool] = None
    t_shift: Optional[float] = None
    position_temperature: Optional[float] = None
    class_temperature: Optional[float] = None
    layer_penalty_factor: Optional[float] = None
    pad_duration: Optional[float] = None
    fade_duration: Optional[float] = None
    audio_chunk_duration: Optional[float] = None
    audio_chunk_threshold: Optional[float] = None

    def resolve_params(self) -> GenerationParamsModel:
        base = (
            self.params.model_dump()
            if self.params is not None
            else GenerationParamsModel().model_dump()
        )
        for key in _PARAM_FIELD_NAMES:
            val = getattr(self, key, None)
            if val is not None:
                base[key] = val
        return GenerationParamsModel(**base)
