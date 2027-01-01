import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import {
  encodeNormalizedMp3AndQa,
  extractPcmFromWav,
  prepareVietnameseTextForChirp,
  splitIntoParagraphChunks,
  TARGET_SAMPLE_RATE,
  wrapPcmAsWav,
} from "./cloudChirpTts";

/** About 240 Vietnamese characters: longer pieces are more often cut short or repeated. */
const MAX_PIECE_BYTES = 330;
const SENTENCE_PAUSE_MS = 200;
const PARAGRAPH_PAUSE_MS = 500;

/** The time given to this run is over. Finished pieces stay on disk for the next run. */
export class TimeUpError extends Error {}

interface Job {
  text: string;
  voice: string;
  wav: string;
  resolve: () => void;
  reject: (err: Error) => void;
}

/** Several `vieneu_worker.py` processes that share one queue. */
export class VieneuWorkers {
  private readonly queue: Job[] = [];
  private readonly workers: ChildProcess[] = [];
  private readonly idle: ChildProcess[] = [];
  private readonly active = new Map<ChildProcess, Job>();

  constructor(
    count: number,
    private readonly stopAt = Infinity,
    command: string[] = [process.env.VIENEU_PYTHON || "python3", path.join(process.cwd(), "scripts", "vieneu_worker.py")],
  ) {
    for (let i = 0; i < count; i += 1) {
      const worker = spawn(command[0], command.slice(1), {
        stdio: ["pipe", "pipe", "inherit"],
        // One thread each: the processes already use every core.
        env: { ...process.env, OMP_NUM_THREADS: "1" },
      });
      this.workers.push(worker);
      this.idle.push(worker);
      createInterface({ input: worker.stdout! }).on("line", (line) => this.finish(worker, line));
      worker.stdin!.on("error", () => undefined);
      worker.on("error", (err) => this.lose(worker, err.message));
      worker.on("exit", (code) => this.lose(worker, `exit code ${code}`));
    }
  }

  synthesize(text: string, voice: string, wav: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.queue.push({ text, voice, wav, resolve, reject });
      this.next();
    });
  }

  close(): void {
    for (const worker of this.workers) worker.stdin!.end();
  }

  private next(): void {
    if (this.workers.length === 0) {
      for (const job of this.queue.splice(0)) job.reject(new Error("Every VieNeu process has stopped."));
      return;
    }
    while (this.idle.length > 0 && this.queue.length > 0) {
      const job = this.queue.shift()!;
      if (Date.now() >= this.stopAt) {
        job.reject(new TimeUpError("The time for this run is over."));
        continue;
      }
      const worker = this.idle.shift()!;
      this.active.set(worker, job);
      worker.stdin!.write(`${JSON.stringify({ id: 1, text: job.text, voice: job.voice, wav: job.wav })}\n`);
    }
  }

  private finish(worker: ChildProcess, line: string): void {
    const job = this.active.get(worker);
    this.active.delete(worker);
    this.idle.push(worker);
    const { error } = JSON.parse(line) as { error?: string };
    if (error) job?.reject(new Error(`${error} in "${job.text.slice(0, 80)}"`));
    else job?.resolve();
    this.next();
  }

  private lose(worker: ChildProcess, reason: string): void {
    const at = this.workers.indexOf(worker);
    if (at < 0) return;
    this.workers.splice(at, 1);
    if (this.idle.includes(worker)) this.idle.splice(this.idle.indexOf(worker), 1);
    this.active.get(worker)?.reject(new Error(`A VieNeu process stopped: ${reason}`));
    this.active.delete(worker);
    this.next();
  }
}

export function vietnamesePieces(rawText: string): Array<{ text: string; isParagraphEnd: boolean }> {
  return splitIntoParagraphChunks(prepareVietnameseTextForChirp(rawText), MAX_PIECE_BYTES)
    // A line of only marks has nothing to read.
    .filter((piece) => /[\p{L}\p{N}]/u.test(piece.text));
}

export async function generateVietnameseMp3(opts: {
  rawText: string;
  voice: string;
  outputMp3Path: string;
  /** Holds one WAV per piece, named after its text and voice, so an edit remakes only what changed. */
  piecesDir: string;
  workers: VieneuWorkers;
  maxPieces?: number;
}): Promise<void> {
  const pieces = vietnamesePieces(opts.rawText).slice(0, opts.maxPieces);
  if (pieces.length === 0) throw new Error("There is no Vietnamese text to read.");
  fs.mkdirSync(opts.piecesDir, { recursive: true });
  const wavs = pieces.map(({ text }) =>
    path.join(opts.piecesDir, `${createHash("sha256").update(`${opts.voice}\n${text}`).digest("hex").slice(0, 32)}.wav`),
  );
  const results = await Promise.allSettled(
    [...new Map(wavs.map((wav, i) => [wav, pieces[i].text]))]
      .filter(([wav]) => !fs.existsSync(wav))
      .map(([wav, text]) => opts.workers.synthesize(text, opts.voice, wav)),
  );
  const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason as Error] : []));
  if (errors.length > 0) throw errors.find((e) => !(e instanceof TimeUpError)) ?? errors[0];

  const pause = (ms: number): Buffer => Buffer.alloc(Math.round((TARGET_SAMPLE_RATE * ms) / 1000) * 2);
  const pcm = pieces.flatMap((piece, i) => [
    extractPcmFromWav(fs.readFileSync(wavs[i])),
    pause(piece.isParagraphEnd ? PARAGRAPH_PAUSE_MS : SENTENCE_PAUSE_MS),
  ]);
  encodeNormalizedMp3AndQa(wrapPcmAsWav(Buffer.concat(pcm), TARGET_SAMPLE_RATE, 1, 16), opts.outputMp3Path);
  fs.rmSync(opts.piecesDir, { recursive: true, force: true });
}
