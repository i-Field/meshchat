export type AcousticBand = 'audible' | 'ultrasonic';

export interface AcousticFrameData {
  priority: 'public' | 'sos';
  senderId: string;
  ttl: number;
  text: string;
  band: AcousticBand;
  receivedAt: number;
}

interface BandConfig {
  syncA: number;
  syncB: number;
  base: number;
  step: number;
}

const BAND_CONFIGS: Record<AcousticBand, BandConfig> = {
  audible: { syncA: 1440, syncB: 3960, base: 1800, step: 120 },
  ultrasonic: { syncA: 14640, syncB: 17160, base: 15000, step: 120 },
};

const SYMBOL_SEC = 0.048; // 48 ms per nibble (~10.4 bytes/sec)
const SYNC_A_SEC = 0.096;
const SYNC_B_SEC = 0.096;

function crc16Ccitt(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc;
}

function goertzelPower(samples: Float32Array, targetFreq: number, sampleRate: number): number {
  const k = Math.round((samples.length * targetFreq) / sampleRate);
  const omega = (2 * Math.PI * k) / samples.length;
  const coeff = 2 * Math.cos(omega);
  let q0 = 0;
  let q1 = 0;
  let q2 = 0;

  for (let i = 0; i < samples.length; i += 1) {
    // Hann window reduces spectral leakage
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (samples.length - 1)));
    q0 = coeff * q1 - q2 + samples[i] * w;
    q2 = q1;
    q1 = q0;
  }
  return q1 * q1 + q2 * q2 - q1 * q2 * coeff;
}

function hexTo4Bytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '').padEnd(8, '0').slice(0, 8);
  const out = new Uint8Array(4);
  for (let i = 0; i < 4; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function bytes4ToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function encodeAcousticPayload(params: {
  priority: 'public' | 'sos';
  senderId: string;
  ttl: number;
  text: string;
}): Uint8Array {
  const utf8 = new TextEncoder().encode(params.text.trim());
  const clipped = utf8.slice(0, 120);
  const bodyLen = 9 + clipped.length;
  const frame = new Uint8Array(bodyLen + 2);

  frame[0] = 0x4d; // 'M'
  frame[1] = 0x41; // 'A'
  frame[2] = params.priority === 'sos' ? 1 : 0;
  frame.set(hexTo4Bytes(params.senderId), 3);
  frame[7] = Math.max(0, Math.min(255, params.ttl));
  frame[8] = clipped.length;
  frame.set(clipped, 9);

  const crc = crc16Ccitt(frame.subarray(0, bodyLen));
  frame[bodyLen] = (crc >> 8) & 0xff;
  frame[bodyLen + 1] = crc & 0xff;
  return frame;
}

export function decodeAcousticPayload(
  frame: Uint8Array,
  band: AcousticBand
): AcousticFrameData | null {
  if (frame.length < 11 || frame[0] !== 0x4d || frame[1] !== 0x41) return null;
  const payloadLen = frame[8];
  const expectedTotal = 9 + payloadLen + 2;
  if (frame.length < expectedTotal) return null;

  const expectedCrc = crc16Ccitt(frame.subarray(0, 9 + payloadLen));
  const gotCrc = (frame[9 + payloadLen] << 8) | frame[9 + payloadLen + 1];
  if (expectedCrc !== gotCrc) return null;

  const text = new TextDecoder().decode(frame.subarray(9, 9 + payloadLen));
  return {
    priority: frame[2] === 1 ? 'sos' : 'public',
    senderId: bytes4ToHex(frame.subarray(3, 7)),
    ttl: frame[7],
    text,
    band,
    receivedAt: Date.now(),
  };
}

export class AcousticModem {
  private rxCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private listening = false;
  private activeBand: AcousticBand = 'audible';

  // Ring/FIFO sample accumulator for sliding window decoding
  private pcmQueue: number[] = [];
  private rxState: 'IDLE' | 'WAIT_SYNC_B' | 'ALIGN_DATA' | 'DATA' = 'IDLE';
  private syncAConsec = 0;
  private syncBConsec = 0;
  private nibbles: number[] = [];
  private decodedBytes: number[] = [];
  private expectedBytes = 0;

  private listeners = {
    onFrame: new Set<(frame: AcousticFrameData) => void>(),
    onLevel: new Set<(rms: number) => void>(),
    onState: new Set<(listening: boolean) => void>(),
    onRxProgress: new Set<(bytesSoFar: number, totalBytes: number) => void>(),
  };

  isListening(): boolean {
    return this.listening;
  }

  subscribe(handlers: {
    onFrame?: (frame: AcousticFrameData) => void;
    onLevel?: (rms: number) => void;
    onState?: (listening: boolean) => void;
    onRxProgress?: (bytesSoFar: number, totalBytes: number) => void;
  }): () => void {
    if (handlers.onFrame) this.listeners.onFrame.add(handlers.onFrame);
    if (handlers.onLevel) this.listeners.onLevel.add(handlers.onLevel);
    if (handlers.onState) this.listeners.onState.add(handlers.onState);
    if (handlers.onRxProgress) this.listeners.onRxProgress.add(handlers.onRxProgress);
    return () => {
      if (handlers.onFrame) this.listeners.onFrame.delete(handlers.onFrame);
      if (handlers.onLevel) this.listeners.onLevel.delete(handlers.onLevel);
      if (handlers.onState) this.listeners.onState.delete(handlers.onState);
      if (handlers.onRxProgress) this.listeners.onRxProgress.delete(handlers.onRxProgress);
    };
  }

  setBand(band: AcousticBand): void {
    this.activeBand = band;
    this.resetRxState();
  }

  async startListening(band: AcousticBand): Promise<void> {
    this.activeBand = band;
    if (this.listening) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone API is unavailable in this browser.');
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Web Audio API is unavailable.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(2048, 1, 1);

    // Keep graph alive with zero-gain sink so speakers don't feedback
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (ev) => {
      const input = ev.inputBuffer.getChannelData(0);
      this.processIncomingSamples(input, ctx.sampleRate);
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);

    this.micStream = stream;
    this.rxCtx = ctx;
    this.sourceNode = source;
    this.processor = processor;
    this.listening = true;
    this.resetRxState();
    this.listeners.onState.forEach((cb) => cb(true));
  }

  stopListening(): void {
    this.listening = false;
    try {
      this.processor?.disconnect();
      this.sourceNode?.disconnect();
      this.micStream?.getTracks().forEach((t) => t.stop());
      void this.rxCtx?.close();
    } catch {
      // ignore
    }
    this.processor = null;
    this.sourceNode = null;
    this.micStream = null;
    this.rxCtx = null;
    this.resetRxState();
    this.listeners.onLevel.forEach((cb) => cb(0));
    this.listeners.onState.forEach((cb) => cb(false));
  }

  async transmit(
    params: {
      priority: 'public' | 'sos';
      senderId: string;
      ttl: number;
      text: string;
      band: AcousticBand;
    },
    onProgress?: (pct: number) => void
  ): Promise<{ bytes: number; durationMs: number }> {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Web Audio API is unavailable.');
    }

    const frame = encodeAcousticPayload(params);
    const cfg = BAND_CONFIGS[params.band];

    const nibbles: number[] = [];
    for (let i = 0; i < frame.length; i += 1) {
      nibbles.push((frame[i] >> 4) & 0x0f);
      nibbles.push(frame[i] & 0x0f);
    }

    const txCtx = new AudioCtx();
    if (txCtx.state === 'suspended') {
      await txCtx.resume();
    }

    const sr = txCtx.sampleRate;
    const totalSec = SYNC_A_SEC + SYNC_B_SEC + nibbles.length * SYMBOL_SEC + 0.05;
    const totalSamples = Math.ceil(totalSec * sr);
    const buffer = txCtx.createBuffer(1, totalSamples, sr);
    const channel = buffer.getChannelData(0);

    let cursor = 0;
    const writeTone = (freq: number, sec: number, amp = 0.75) => {
      const count = Math.floor(sec * sr);
      const ramp = Math.min(Math.floor(0.004 * sr), Math.floor(count / 4));
      for (let i = 0; i < count && cursor < totalSamples; i += 1) {
        let env = 1;
        if (i < ramp) env = i / ramp;
        else if (i > count - ramp) env = (count - i) / ramp;
        channel[cursor] = amp * env * Math.sin((2 * Math.PI * freq * i) / sr);
        cursor += 1;
      }
    };

    writeTone(cfg.syncA, SYNC_A_SEC, 0.8);
    writeTone(cfg.syncB, SYNC_B_SEC, 0.8);
    for (const nib of nibbles) {
      writeTone(cfg.base + nib * cfg.step, SYMBOL_SEC, 0.72);
    }

    const src = txCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(txCtx.destination);

    const durationMs = Math.round(totalSec * 1000);
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const pct = Math.min(99, Math.round(((Date.now() - startedAt) / durationMs) * 100));
      onProgress?.(pct);
    }, 80);

    await new Promise<void>((resolve) => {
      src.onended = () => resolve();
      src.start();
    });

    clearInterval(timer);
    onProgress?.(100);
    void txCtx.close();
    return { bytes: frame.length, durationMs };
  }

  private resetRxState(): void {
    this.pcmQueue = [];
    this.rxState = 'IDLE';
    this.syncAConsec = 0;
    this.syncBConsec = 0;
    this.nibbles = [];
    this.decodedBytes = [];
    this.expectedBytes = 0;
    this.listeners.onRxProgress.forEach((cb) => cb(0, 0));
  }

  private processIncomingSamples(chunk: Float32Array, sampleRate: number): void {
    let sumSq = 0;
    for (let i = 0; i < chunk.length; i += 1) {
      sumSq += chunk[i] * chunk[i];
      this.pcmQueue.push(chunk[i]);
    }
    const rms = Math.min(1, Math.sqrt(sumSq / chunk.length) * 4);
    this.listeners.onLevel.forEach((cb) => cb(rms));

    const cfg = BAND_CONFIGS[this.activeBand];
    const hopSamples = Math.round(0.012 * sampleRate); // 12 ms hop
    const syncWinSamples = Math.round(0.036 * sampleRate);
    const symSamples = Math.round(SYMBOL_SEC * sampleRate);
    const dataWinSamples = Math.round(0.036 * sampleRate);

    while (true) {
      if (this.rxState === 'IDLE') {
        if (this.pcmQueue.length < syncWinSamples) break;
        const win = Float32Array.from(this.pcmQueue.slice(0, syncWinSamples));
        this.pcmQueue.splice(0, hopSamples);

        const pA = goertzelPower(win, cfg.syncA, sampleRate);
        const pB = goertzelPower(win, cfg.syncB, sampleRate);
        const pMid = goertzelPower(win, cfg.base + 7 * cfg.step, sampleRate);
        if (pA > 0.08 && pA > pB * 3 && pA > pMid * 3) {
          this.syncAConsec += 1;
          if (this.syncAConsec >= 3) {
            this.rxState = 'WAIT_SYNC_B';
            this.syncBConsec = 0;
          }
        } else {
          this.syncAConsec = 0;
        }
      } else if (this.rxState === 'WAIT_SYNC_B') {
        if (this.pcmQueue.length < syncWinSamples) break;
        const win = Float32Array.from(this.pcmQueue.slice(0, syncWinSamples));
        this.pcmQueue.splice(0, hopSamples);

        const pA = goertzelPower(win, cfg.syncA, sampleRate);
        const pB = goertzelPower(win, cfg.syncB, sampleRate);
        const pMid = goertzelPower(win, cfg.base + 7 * cfg.step, sampleRate);

        if (pB > 0.08 && pB > pA * 2.5 && pB > pMid * 2.5) {
          this.syncBConsec += 1;
          if (this.syncBConsec >= 3) {
            this.rxState = 'ALIGN_DATA';
          }
        } else if (this.syncBConsec > 0 && pB < pA) {
          this.syncBConsec = 0;
        } else if (this.pcmQueue.length > sampleRate * 0.4 && this.syncBConsec === 0) {
          this.resetRxState();
        }
      } else if (this.rxState === 'ALIGN_DATA') {
        // Wait until SyncB finishes before sampling symbol windows
        const remainingSyncB = Math.round(0.056 * sampleRate);
        if (this.pcmQueue.length < remainingSyncB) break;
        this.pcmQueue.splice(0, remainingSyncB);
        this.rxState = 'DATA';
        this.nibbles = [];
        this.decodedBytes = [];
        this.expectedBytes = 0;
      } else if (this.rxState === 'DATA') {
        if (this.pcmQueue.length < symSamples) break;
        const symSlice = this.pcmQueue.splice(0, symSamples);
        // Analyze center 36ms of 48ms symbol to avoid edge transitions
        const margin = Math.max(0, Math.floor((symSamples - dataWinSamples) / 2));
        const win = Float32Array.from(symSlice.slice(margin, margin + dataWinSamples));

        let bestNib = 0;
        let bestPower = -1;
        for (let k = 0; k < 16; k += 1) {
          const p = goertzelPower(win, cfg.base + k * cfg.step, sampleRate);
          if (p > bestPower) {
            bestPower = p;
            bestNib = k;
          }
        }
        this.nibbles.push(bestNib);

        if (this.nibbles.length === 2) {
          const byteVal = (this.nibbles[0] << 4) | this.nibbles[1];
          this.nibbles = [];
          this.decodedBytes.push(byteVal);

          // Check magic immediately on byte 2
          if (this.decodedBytes.length === 2) {
            if (this.decodedBytes[0] !== 0x4d || this.decodedBytes[1] !== 0x41) {
              this.resetRxState();
              continue;
            }
          }

          // Byte index 8 holds payload length
          if (this.decodedBytes.length === 9) {
            const len = this.decodedBytes[8];
            if (len > 125) {
              this.resetRxState();
              continue;
            }
            this.expectedBytes = 9 + len + 2;
          }

          if (this.expectedBytes > 0) {
            this.listeners.onRxProgress.forEach((cb) =>
              cb(this.decodedBytes.length, this.expectedBytes)
            );
          }

          if (this.expectedBytes > 0 && this.decodedBytes.length >= this.expectedBytes) {
            const decoded = decodeAcousticPayload(
              Uint8Array.from(this.decodedBytes),
              this.activeBand
            );
            this.resetRxState();
            if (decoded) {
              this.listeners.onFrame.forEach((cb) => cb(decoded));
            }
          } else if (this.decodedBytes.length > 150) {
            this.resetRxState();
          }
        }
      }
    }
  }
}

export const acousticModem = new AcousticModem();
