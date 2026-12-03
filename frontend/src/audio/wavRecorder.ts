/**
 * Pure WebAudio 24kHz 16-bit Mono PCM WAV Recorder.
 * Avoids MediaRecorder WebM/Opus container issues on Windows/FFmpegless setups.
 */

export interface WavRecorderCallbacks {
  onLevel?: (rmsNormalized: number) => void;
  onTick?: (seconds: number) => void;
}

function downsampleToTargetRate(
  buffer: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number
): Float32Array {
  if (inputSampleRate === targetSampleRate) {
    return buffer;
  }
  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.max(1, Math.round(buffer.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function encodeMonoWavPcm16(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const bytesPerSample = 2;
  const dataSize = numSamples * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');

  // fmt sub-chunk
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // ByteRate
  view.setUint16(32, bytesPerSample, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample = 16

  // data sub-chunk
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export class StudioWavRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private chunks: Float32Array[] = [];
  private inputSampleRate = 48000;
  private startTimeMs = 0;
  private tickTimer: number | null = null;
  private active = false;

  async start(callbacks: WavRecorderCallbacks = {}): Promise<void> {
    if (this.active) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    this.stream = stream;
    this.audioCtx = audioCtx;
    this.inputSampleRate = audioCtx.sampleRate;
    this.chunks = [];
    this.active = true;
    this.startTimeMs = performance.now();

    const source = audioCtx.createMediaStreamSource(stream);
    const processor = audioCtx.createScriptProcessor(4096, 1, 1);
    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.active) return;
      const input = event.inputBuffer.getChannelData(0);
      const copy = new Float32Array(input.length);
      copy.set(input);
      this.chunks.push(copy);

      if (callbacks.onLevel) {
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, input.length));
        // Normalize RMS smoothly into 0..1 visual meter range
        const level = Math.min(1, Math.pow(rms * 5.2, 0.75));
        callbacks.onLevel(level);
      }
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(audioCtx.destination);

    this.sourceNode = source;
    this.processorNode = processor;
    this.silentGain = silentGain;

    if (callbacks.onTick) {
      callbacks.onTick(0);
      this.tickTimer = window.setInterval(() => {
        if (!this.active) return;
        const elapsedSec = (performance.now() - this.startTimeMs) / 1000;
        callbacks.onTick?.(elapsedSec);
      }, 100);
    }
  }

  async stop(targetSampleRate = 24000): Promise<File> {
    this.active = false;

    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }

    try {
      this.processorNode?.disconnect();
      this.sourceNode?.disconnect();
      this.silentGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
    }

    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      try {
        await this.audioCtx.close();
      } catch {
        // Ignore close errors
      }
    }

    const totalLen = this.chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of this.chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const resampled = downsampleToTargetRate(
      merged,
      this.inputSampleRate,
      targetSampleRate
    );
    const wavBlob = encodeMonoWavPcm16(resampled, targetSampleRate);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

    this.stream = null;
    this.audioCtx = null;
    this.sourceNode = null;
    this.processorNode = null;
    this.silentGain = null;
    this.chunks = [];

    return new File([wavBlob], `mic-rekaman-${stamp}.wav`, {
      type: 'audio/wav',
    });
  }

  isRecording(): boolean {
    return this.active;
  }
}
