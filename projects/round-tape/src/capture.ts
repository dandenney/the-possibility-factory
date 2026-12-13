import type { GpsFix } from "./types.ts";

export interface AudioFormat {
  mimeType: string;
  ext: string;
}

export function pickAudioFormat(): AudioFormat {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return { mimeType: "audio/webm", ext: "webm" };
  }
  const candidates: readonly AudioFormat[] = [
    { mimeType: "audio/mp4", ext: "m4a" },
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return { mimeType: "", ext: "webm" };
}

export function extForMediaFile(file: File): string {
  const lower = file.name.toLowerCase();
  const match = lower.match(/\.([a-z0-9]{2,5})$/);
  if (match?.[1]) return match[1];
  if (file.type.includes("mp4")) return "mp4";
  if (file.type.includes("quicktime")) return "mov";
  if (file.type.includes("webm")) return "webm";
  return "mp4";
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface VoiceRecordingResult {
  blob: Blob;
  durationMs: number;
  mimeType: string;
  ext: string;
  transcript: string;
}

export class VoiceRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private speech: SpeechRecognitionLike | null = null;
  private chunks: BlobPart[] = [];
  private startedAt = 0;
  private format: AudioFormat = { mimeType: "audio/webm", ext: "webm" };
  private liveTranscript = "";
  private onTranscript?: (text: string) => void;

  get isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === "recording";
  }

  get elapsedMs(): number {
    return this.startedAt > 0 ? Date.now() - this.startedAt : 0;
  }

  async start(onTranscript?: (text: string) => void): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone capture is unavailable in this browser. Use Quick Note instead.");
    }

    this.onTranscript = onTranscript;
    this.liveTranscript = "";
    this.chunks = [];
    this.format = pickAudioFormat();

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const opts: MediaRecorderOptions = this.format.mimeType ? { mimeType: this.format.mimeType } : {};
    this.recorder = new MediaRecorder(this.stream, opts);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };
    this.startedAt = Date.now();
    this.recorder.start(250);

    // Optional live draft transcript (runs only when supported + online; audio is always saved)
    const Speech = getSpeechCtor();
    if (Speech) {
      try {
        const rec = new Speech();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "en-US";
        rec.onresult = (ev) => {
          const parts: string[] = [];
          for (let i = 0; i < ev.results.length; i++) {
            const item = ev.results[i];
            if (item?.[0]?.transcript) {
              parts.push(item[0].transcript.trim());
            }
          }
          this.liveTranscript = parts.join(" ").trim();
          this.onTranscript?.(this.liveTranscript);
        };
        rec.onerror = () => {
          // Ignore speech errors offline; audio recording continues unaffected.
        };
        rec.start();
        this.speech = rec;
      } catch {
        this.speech = null;
      }
    }
  }

  async stop(): Promise<VoiceRecordingResult> {
    const rec = this.recorder;
    if (!rec) {
      throw new Error("No active recording.");
    }

    if (this.speech) {
      try {
        this.speech.stop();
      } catch {
        // ignore
      }
      this.speech = null;
    }

    const durationMs = Math.max(300, Date.now() - this.startedAt);
    const mimeType = rec.mimeType || this.format.mimeType || "audio/webm";

    const blob = await new Promise<Blob>((resolve) => {
      rec.onstop = () => {
        resolve(new Blob(this.chunks, { type: mimeType }));
      };
      rec.stop();
    });

    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
    this.startedAt = 0;

    return {
      blob,
      durationMs,
      mimeType,
      ext: this.format.ext,
      transcript: this.liveTranscript,
    };
  }

  cancel(): void {
    if (this.speech) {
      try {
        this.speech.stop();
      } catch {
        // ignore
      }
      this.speech = null;
    }
    if (this.recorder && this.recorder.state !== "inactive") {
      this.recorder.onstop = null;
      this.recorder.stop();
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
    this.startedAt = 0;
  }
}

export function getOptionalGps(timeoutMs = 3500): Promise<GpsFix | undefined> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(undefined), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(timer);
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
          capturedAt: new Date(pos.timestamp).toISOString(),
        });
      },
      () => {
        window.clearTimeout(timer);
        resolve(undefined);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    );
  });
}
