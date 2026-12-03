import {
  BootstrapData,
  ExportFormat,
  GenerationParams,
  HistoryItem,
  PodcastTurnInput,
  StagedAudio,
  TelemetryData,
  VoiceProfile,
} from '../types/studio';

export interface GenerateStreamPayload {
  mode: 'clone' | 'design' | 'auto';
  text: string;
  language: string;
  title?: string;
  voice_id?: string | null;
  temp_audio_id?: string | null;
  ref_text?: string | null;
  trim_start?: number | null;
  trim_end?: number | null;
  instruct?: string | null;
  params: GenerationParams;
}

export interface PodcastStreamPayload {
  title: string;
  turns: PodcastTurnInput[];
  normalize_volume: boolean;
  params: GenerationParams;
}

export interface StreamCallbacks {
  onStatus?: (event: Record<string, any>) => void;
  onStep?: (event: Record<string, any>) => void;
  onComplete?: (item: HistoryItem, rawEvent: Record<string, any>) => void;
  onError?: (message: string, cancelled?: boolean) => void;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      errText = body.detail || body.error || body.message || errText;
    } catch {
      const txt = await res.text().catch(() => '');
      if (txt) errText = txt;
    }
    throw new Error(errText);
  }
  return res.json() as Promise<T>;
}

async function consumeSsePost(
  url: string,
  payload: Record<string, any>,
  callbacks: StreamCallbacks
): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      errText = body.detail || body.error || body.message || errText;
    } catch {
      const txt = await res.text().catch(() => '');
      if (txt) errText = txt;
    }
    throw new Error(errText);
  }

  if (!res.body) {
    throw new Error('ReadableStream tidak tersedia pada browser ini.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const dispatchFrame = (rawBlock: string) => {
    const lines = rawBlock.split(/\r?\n/);
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const jsonStr = dataLines.join('\n').trim();
    if (!jsonStr || jsonStr === '[DONE]') return;

    let parsed: Record<string, any>;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return;
    }

    const evType = parsed.type;
    if (evType === 'status') {
      callbacks.onStatus?.(parsed);
    } else if (evType === 'step') {
      callbacks.onStep?.(parsed);
    } else if (evType === 'complete') {
      const item: HistoryItem = parsed.item ?? (parsed.data as HistoryItem) ?? (parsed as unknown as HistoryItem);
      callbacks.onComplete?.(item, parsed);
    } else if (evType === 'error') {
      const msg = parsed.message || parsed.detail || parsed.error || 'Terjadi kesalahan saat sintesis.';
      callbacks.onError?.(msg, Boolean(parsed.cancelled));
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex: number;
    while ((sepIndex = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      if (frame.trim()) {
        dispatchFrame(frame);
      }
    }
    // Also handle CRLF double-newline if emitted
    while ((sepIndex = buffer.indexOf('\r\n\r\n')) !== -1) {
      const frame = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 4);
      if (frame.trim()) {
        dispatchFrame(frame);
      }
    }
  }

  if (buffer.trim()) {
    dispatchFrame(buffer);
  }
}

export const studioApi = {
  getBootstrap(): Promise<BootstrapData> {
    return requestJson<BootstrapData>('/api/bootstrap');
  },

  getTelemetry(): Promise<TelemetryData> {
    return requestJson<TelemetryData>('/api/telemetry');
  },

  async uploadAudio(file: File): Promise<StagedAudio> {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<StagedAudio>('/api/audio/upload', {
      method: 'POST',
      body: formData,
    });
  },

  transcribeStagedAudio(payload: {
    temp_audio_id: string;
    trim_start?: number | null;
    trim_end?: number | null;
  }): Promise<{ text: string; vram_cleaned: boolean; elapsed_ms: number }> {
    return requestJson('/api/asr/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  listVoices(): Promise<VoiceProfile[]> {
    return requestJson<VoiceProfile[]>('/api/voices');
  },

  createVoiceProfile(payload: {
    name: string;
    description: string;
    language: string;
    color: string;
    temp_audio_id: string;
    ref_text: string;
    trim_start?: number | null;
    trim_end?: number | null;
    denoise?: boolean;
    preprocess_prompt?: boolean;
  }): Promise<VoiceProfile> {
    return requestJson<VoiceProfile>('/api/voices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  updateVoiceProfile(
    voiceId: string,
    patch: {
      name?: string;
      description?: string;
      color?: string;
      starred?: boolean;
      ref_text?: string;
      language?: string;
    }
  ): Promise<VoiceProfile> {
    return requestJson<VoiceProfile>(`/api/voices/${encodeURIComponent(voiceId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  },

  retranscribeVoiceProfile(voiceId: string): Promise<VoiceProfile> {
    return requestJson<VoiceProfile>(
      `/api/voices/${encodeURIComponent(voiceId)}/transcribe`,
      {
        method: 'POST',
      }
    );
  },

  deleteVoiceProfile(voiceId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/voices/${encodeURIComponent(voiceId)}`, {
      method: 'DELETE',
    });
  },

  streamGenerate(payload: GenerateStreamPayload, callbacks: StreamCallbacks): Promise<void> {
    // Flatten params alongside nested `params` so backend Pydantic model works whether flat or nested
    const body = {
      ...payload.params,
      ...payload,
      params: payload.params,
    };
    return consumeSsePost('/api/generate/stream', body, callbacks);
  },

  streamPodcast(payload: PodcastStreamPayload, callbacks: StreamCallbacks): Promise<void> {
    const body = {
      ...payload.params,
      ...payload,
      params: payload.params,
    };
    return consumeSsePost('/api/podcast/stream', body, callbacks);
  },

  cancelGeneration(): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/generate/cancel', {
      method: 'POST',
    });
  },

  listHistory(): Promise<HistoryItem[]> {
    return requestJson<HistoryItem[]>('/api/history');
  },

  updateHistoryItem(
    itemId: string,
    patch: { title?: string; starred?: boolean }
  ): Promise<HistoryItem> {
    return requestJson<HistoryItem>(`/api/history/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  },

  deleteHistoryItem(itemId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/history/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
  },

  getExportUrl(itemId: string, format: ExportFormat): string {
    return `/api/history/${encodeURIComponent(itemId)}/export?format=${encodeURIComponent(format)}`;
  },

  openOutputFolder(): Promise<{ ok: boolean; path: string }> {
    return requestJson<{ ok: boolean; path: string }>('/api/system/open-folder', {
      method: 'POST',
    });
  },
};
