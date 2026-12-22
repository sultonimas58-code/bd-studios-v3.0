/**
 * Whisper (multilingual tiny) without any runtime of its own: the log-mel
 * front end, the tokenizer's decoding half and greedy decoding with timestamp
 * rules. The two ONNX sessions are passed in as functions.
 */
import type { CaptionCue } from "../captions";

export const SAMPLE_RATE = 16000;
export const CHUNK_SECONDS = 30;
const CHUNK_SAMPLES = SAMPLE_RATE * CHUNK_SECONDS;
const N_FFT = 400;
const HOP = 160;
const N_MELS = 80;
const N_FREQS = N_FFT / 2 + 1;
export const N_FRAMES = CHUNK_SAMPLES / HOP;

const EOT = 50257;
const SOT = 50258;
const FIRST_LANGUAGE = 50259;
const TRANSCRIBE = 50359;
const NO_SPEECH = 50362;
const TIMESTAMP_ZERO = 50364;
const VOCAB = 51865;
const TIME_STEP = 0.02;
const MAX_NEW_TOKENS = 200;

/** Whisper's language order; the index is the offset from the first language token. */
const LANGUAGE_CODES = ["en", "zh", "de", "es", "ru", "ko", "fr", "ja", "pt", "tr", "pl", "ca", "nl", "ar", "sv", "it", "id", "hi", "fi", "vi", "he", "uk", "el", "ms"];

export const WHISPER_LANGUAGES = [
  { code: "auto", name: "Otomatis" },
  { code: "id", name: "Indonesia" },
  { code: "ms", name: "Melayu" },
  { code: "en", name: "English" },
  { code: "ar", name: "العربية" },
  { code: "zh", name: "中文" },
  { code: "ja", name: "日本語" },
  { code: "ko", name: "한국어" },
  { code: "es", name: "Español" },
  { code: "hi", name: "हिन्दी" },
] as const;

/** Slaney mel filterbank from openai/whisper (80 × 201 float32, row major). */
export function logMelSpectrogram(samples: Float32Array, filters: Float32Array): Float32Array {
  if (filters.length !== N_MELS * N_FREQS) throw new Error("Filter mel tidak valid.");
  const half = N_FFT / 2;
  const padded = new Float32Array(CHUNK_SAMPLES + N_FFT);
  padded.set(samples.subarray(0, CHUNK_SAMPLES), half);
  // Reflect padding at both ends, as torch.stft(center=True) does.
  for (let i = 0; i < half; i += 1) {
    padded[half - 1 - i] = padded[half + 1 + i]!;
    padded[half + CHUNK_SAMPLES + i] = padded[half + CHUNK_SAMPLES - 2 - i]!;
  }

  const window = new Float64Array(N_FFT);
  const cos = new Float64Array(N_FFT);
  const sin = new Float64Array(N_FFT);
  for (let i = 0; i < N_FFT; i += 1) {
    const angle = (2 * Math.PI * i) / N_FFT;
    window[i] = 0.5 - 0.5 * Math.cos(angle);
    cos[i] = Math.cos(angle);
    sin[i] = Math.sin(angle);
  }
  // Only the non-zero span of each triangular filter is summed.
  const spans = Array.from({ length: N_MELS }, (_, mel) => {
    let from = N_FREQS;
    let to = 0;
    for (let k = 0; k < N_FREQS; k += 1) {
      if (filters[mel * N_FREQS + k]! > 0) {
        from = Math.min(from, k);
        to = k + 1;
      }
    }
    return [from, to] as const;
  });

  const out = new Float32Array(N_MELS * N_FRAMES);
  const frame = new Float64Array(N_FFT);
  const power = new Float64Array(N_FREQS);
  let max = -Infinity;
  for (let t = 0; t < N_FRAMES; t += 1) {
    let silent = true;
    for (let i = 0; i < N_FFT; i += 1) {
      frame[i] = padded[t * HOP + i]! * window[i]!;
      if (frame[i] !== 0) silent = false;
    }
    for (let k = 0; k < N_FREQS; k += 1) {
      let re = 0;
      let im = 0;
      if (!silent) {
        let phase = 0;
        for (let i = 0; i < N_FFT; i += 1) {
          re += frame[i]! * cos[phase]!;
          im -= frame[i]! * sin[phase]!;
          phase += k;
          if (phase >= N_FFT) phase -= N_FFT;
        }
      }
      power[k] = re * re + im * im;
    }
    for (let mel = 0; mel < N_MELS; mel += 1) {
      const [from, to] = spans[mel]!;
      let sum = 0;
      for (let k = from; k < to; k += 1) sum += filters[mel * N_FREQS + k]! * power[k]!;
      const value = Math.log10(Math.max(sum, 1e-10));
      out[mel * N_FRAMES + t] = value;
      if (value > max) max = value;
    }
  }
  for (let i = 0; i < out.length; i += 1) out[i] = (Math.max(out[i]!, max - 8) + 4) / 4;
  return out;
}

/** Each line of the tiktoken file is "base64-bytes rank". */
export function parseVocabulary(source: string): Uint8Array[] {
  const tokens: Uint8Array[] = [];
  for (const line of source.split("\n")) {
    const [encoded, rank] = line.trim().split(" ");
    if (!encoded || rank === undefined) continue;
    // The last entry is written as a bare "=": an empty token.
    const binary = encoded === "=" ? "" : atob(encoded);
    tokens[Number(rank)] = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }
  return tokens;
}

export function decodeTokens(ids: readonly number[], vocabulary: Uint8Array[]): string {
  const bytes: number[] = [];
  for (const id of ids) if (id < EOT) bytes.push(...(vocabulary[id] ?? []));
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export interface WhisperModel<Encoded> {
  encode(mel: Float32Array): Promise<Encoded>;
  /** Logits of the last position only. */
  decode(tokens: number[], encoded: Encoded): Promise<Float32Array>;
}

function argmax(values: Float32Array | Float64Array, from = 0, to = values.length): number {
  let best = from;
  for (let i = from + 1; i < to; i += 1) if (values[i]! > values[best]!) best = i;
  return best;
}

function logSoftmax(logits: Float64Array): Float64Array {
  const max = logits[argmax(logits)]!;
  let sum = 0;
  for (let i = 0; i < logits.length; i += 1) sum += Math.exp(logits[i]! - max);
  const norm = max + Math.log(sum);
  return logits.map((value) => value - norm);
}

/** Whisper's timestamp grammar applied to one step's logits, then the greedy pick. */
export function pickToken(logits: Float32Array, generated: readonly number[]): { token: number; logProb: number } {
  const scores = Float64Array.from(logits.subarray(0, VOCAB));
  const ban = (from: number, to: number) => scores.fill(-Infinity, from, to);
  // Control tokens (sot, languages, task, no-speech, notimestamps) are never text.
  ban(SOT, TIMESTAMP_ZERO);

  if (generated.length === 0) {
    // The first token is a timestamp within the first second.
    ban(0, TIMESTAMP_ZERO);
    ban(TIMESTAMP_ZERO + 51, VOCAB);
  } else {
    const last = generated[generated.length - 1]!;
    const before = generated[generated.length - 2];
    if (last >= TIMESTAMP_ZERO) {
      if (before === undefined || before >= TIMESTAMP_ZERO) {
        // A pair just closed (or the opening stamp): text or end comes next.
        ban(TIMESTAMP_ZERO, VOCAB);
      } else {
        // Text then a closing stamp: its partner or the end comes next.
        ban(0, EOT);
      }
    }
    // Timestamps never go backwards.
    for (let i = generated.length - 1; i >= 0; i -= 1) {
      if (generated[i]! >= TIMESTAMP_ZERO) {
        const closed = i > 0 && generated[i - 1]! < TIMESTAMP_ZERO;
        ban(TIMESTAMP_ZERO, generated[i]! + (closed ? 0 : 1));
        break;
      }
    }
  }

  const logProbs = logSoftmax(scores);
  // If all timestamps together outweigh the best word, it is time for one.
  let timestampMass = 0;
  for (let i = TIMESTAMP_ZERO; i < VOCAB; i += 1) timestampMass += Math.exp(logProbs[i]!);
  const bestText = argmax(logProbs, 0, TIMESTAMP_ZERO);
  const token = timestampMass > Math.exp(logProbs[bestText]!) ? argmax(logProbs, TIMESTAMP_ZERO, VOCAB) : argmax(logProbs);
  return { token, logProb: logProbs[token]! };
}

/** A tail that keeps repeating is a decoding loop, not speech. */
export function isLooping(tokens: readonly number[]): boolean {
  const text = tokens.filter((t) => t < EOT);
  for (let size = 1; size <= 8; size += 1) {
    const repeats = size <= 2 ? 6 : 4;
    if (text.length < size * repeats) continue;
    const tail = text.slice(-size * repeats);
    if (tail.every((t, i) => t === tail[i % size])) return true;
  }
  return false;
}

/** Splits decoded tokens into cues; `advance` is how many seconds were consumed. */
export function segmentsFromTokens(tokens: readonly number[], vocabulary: Uint8Array[], chunkLength: number): { cues: CaptionCue[]; advance: number } {
  const cues: CaptionCue[] = [];
  let start: number | null = null;
  let words: number[] = [];
  let lastClosed = 0;
  const push = (end: number) => {
    const text = decodeTokens(words, vocabulary).replace(/\s+/g, " ").trim();
    const from = start ?? 0;
    const to = Math.min(end, chunkLength);
    if (text && to > from) cues.push({ start: from, end: to, text });
    words = [];
  };
  for (const token of tokens) {
    if (token < EOT) {
      words.push(token);
      continue;
    }
    if (token < TIMESTAMP_ZERO) continue;
    const time = (token - TIMESTAMP_ZERO) * TIME_STEP;
    if (words.length === 0) start = time;
    else {
      push(time);
      lastClosed = time;
      start = null;
    }
  }
  // Text still open at the end: if earlier segments closed, redo it from
  // there in the next window; otherwise close it at the end of this one.
  const unfinished = words.length > 0 || (start !== null && start > lastClosed);
  if (words.length > 0 && cues.length === 0) push(chunkLength);
  const advance = unfinished && lastClosed > 1 ? lastClosed : chunkLength;
  return { cues, advance };
}

export interface TranscribeOptions {
  language?: string;
  onProgress?: (fraction: number) => void;
  onCues?: (cues: CaptionCue[]) => void;
  signal?: AbortSignal;
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Stretches of sound, in samples, found by loudness. Pauses of 0.5 s or more
 * separate them, so each cue can be timed from where its speech really starts.
 */
export function speechRegions(samples: Float32Array): Array<[number, number]> {
  const window = SAMPLE_RATE / 50; // 20 ms
  const levels: number[] = [];
  for (let at = 0; at < samples.length; at += window) {
    const end = Math.min(at + window, samples.length);
    let sum = 0;
    for (let i = at; i < end; i += 1) sum += samples[i]! * samples[i]!;
    levels.push(Math.sqrt(sum / (end - at)));
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  if (loud < 0.002) return [];
  // Relative to this recording, so quiet voices and steady noise both work.
  const floor = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const threshold = Math.max(0.002, Math.min(loud * 0.25, Math.max(loud * 0.06, floor * 2.5)));

  const minGap = 25; // windows
  const pad = 8;
  const found: Array<[number, number]> = [];
  let start = -1;
  let lastLoud = -1;
  levels.forEach((level, index) => {
    if (level < threshold) return;
    if (start >= 0 && index - lastLoud > minGap) {
      found.push([start, lastLoud]);
      start = index;
    }
    if (start < 0) start = index;
    lastLoud = index;
  });
  if (start >= 0) found.push([start, lastLoud]);
  return found
    .filter(([from, to]) => to - from >= 5)
    .map(([from, to]) => [Math.max(0, (from - pad) * window), Math.min(samples.length, (to + 1 + pad) * window)]);
}

/** Transcribes 16 kHz mono samples into cues timed in seconds. */
export async function transcribe<Encoded>(
  samples: Float32Array,
  model: WhisperModel<Encoded>,
  vocabulary: Uint8Array[],
  filters: Float32Array,
  options: TranscribeOptions = {}
): Promise<CaptionCue[]> {
  const throwIfAborted = () => {
    if (options.signal?.aborted) throw new DOMException("Dibatalkan", "AbortError");
  };
  const all: CaptionCue[] = [];
  const regions = speechRegions(samples);
  const speech = regions.reduce((sum, [from, to]) => sum + (to - from), 0);
  let done = 0;
  let language = options.language && options.language !== "auto" ? LANGUAGE_CODES.indexOf(options.language) : -1;

  for (const [regionStart, regionEnd] of regions) {
    let position = regionStart;
    while (regionEnd - position > SAMPLE_RATE / 10) {
      throwIfAborted();
      const chunk = samples.subarray(position, Math.min(regionEnd, position + CHUNK_SAMPLES));
      const chunkLength = chunk.length / SAMPLE_RATE;
      const offset = position / SAMPLE_RATE;
      await pause();
      const encoded = await model.encode(logMelSpectrogram(chunk, filters));
      throwIfAborted();
      const opening = await model.decode([SOT], encoded);
      if (language < 0) language = argmax(opening, FIRST_LANGUAGE, FIRST_LANGUAGE + 99) - FIRST_LANGUAGE;
      const noSpeech = Math.exp(logSoftmax(Float64Array.from(opening.subarray(0, VOCAB)))[NO_SPEECH]!);
      const prompt = [SOT, FIRST_LANGUAGE + language, TRANSCRIBE];

      const generated: number[] = [];
      let logProbSum = 0;
      for (let step = 0; step < MAX_NEW_TOKENS; step += 1) {
        throwIfAborted();
        const { token, logProb } = pickToken(await model.decode([...prompt, ...generated], encoded), generated);
        logProbSum += logProb;
        if (token === EOT) break;
        generated.push(token);
        const inside = chunk.length * Math.min(0.95, step / 80);
        options.onProgress?.(Math.min(0.99, (done + inside) / speech));
        if (isLooping(generated)) break;
        if (step % 4 === 0) await pause();
      }

      let advance = chunkLength;
      const average = logProbSum / Math.max(1, generated.length);
      if (!(noSpeech > 0.6 && average < -1)) {
        const result = segmentsFromTokens(generated, vocabulary, chunkLength);
        // Only a full window can cut a sentence off; a shorter one is complete.
        if (chunk.length === CHUNK_SAMPLES && position + chunk.length < regionEnd) advance = result.advance;
        const shifted = result.cues
          .filter((cue) => cue.start < advance)
          .map((cue) => ({ ...cue, start: offset + cue.start, end: offset + cue.end }));
        all.push(...shifted);
        if (shifted.length) options.onCues?.(shifted);
      }
      const step = Math.min(chunk.length, Math.max(SAMPLE_RATE, Math.round(advance * SAMPLE_RATE)));
      position += step;
      done += step;
      options.onProgress?.(Math.min(1, done / speech));
    }
  }
  options.onProgress?.(1);
  return all;
}

/**
 * Breaks long segments into readable cues. Time is shared by text length, so
 * the inner boundaries are estimates within the segment Whisper timed.
 */
export function splitCues(cues: readonly CaptionCue[], maxChars: number): CaptionCue[] {
  return cues.flatMap((cue) => {
    // Aim for lines of similar length rather than a long one and a stub.
    const lines = Math.ceil(cue.text.length / Math.max(1, maxChars));
    const limit = Math.min(maxChars, Math.ceil(cue.text.length / lines) + 6);
    const parts: string[] = [];
    for (const word of cue.text.split(/\s+/).filter(Boolean)) {
      const current = parts[parts.length - 1];
      if (current !== undefined && current.length + word.length + 1 <= limit) parts[parts.length - 1] = `${current} ${word}`;
      else parts.push(word);
    }
    if (parts.length <= 1) return [cue];
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    let at = cue.start;
    return parts.map((text, index) => {
      const end = index === parts.length - 1 ? cue.end : at + ((cue.end - cue.start) * text.length) / total;
      const part = { start: at, end, text };
      at = end;
      return part;
    });
  });
}
