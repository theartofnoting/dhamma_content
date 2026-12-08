import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GITHUB_OWNER = "theartofnoting";
const GITHUB_REPO = "dhamma_content";
const GITHUB_BRANCH = "main";
const SERIES_PATH = "content/media/Aung_Thu_Kha/03";
const STT_PATH = `${SERIES_PATH}/STT`;
const RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}`;

const ALLOWED_MODELS = new Set([
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
]);

const ALLOWED_VOICES = new Set([
  "Charon",
  "Kore",
  "Zephyr",
  "Fenrir",
  "Puck",
]);

// Dedicated TTS client using v1beta (required for speechMetadata & speechConfig in @google/genai 3.x)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

interface GitHubDirItem {
  name: string;
  path: string;
  size: number;
  type: "file" | "dir";
  download_url: string | null;
}

interface DiscoveredSeriesItem {
  id: string;
  number: string;
  baseFilename: string;
  dateRaw: string;
  sttFiles: {
    burm?: string;
    eng?: string;
    viet?: string;
  };
  hostedAudio: {
    burm?: { url: string; filename: string; size: number };
    eng?: { url: string; filename: string; size: number };
    viet?: { url: string; filename: string; size: number };
  };
  docxUrl?: string;
}

// Resilient fallback manifest matching content/media/Aung_Thu_Kha/03 if GitHub API rate limits
const FALLBACK_SERIES_ITEMS: DiscoveredSeriesItem[] = [
  {
    id: "001",
    number: "001",
    baseFilename: "001_Ovada_Katha_21.9.2024",
    dateRaw: "21.9.2024",
    sttFiles: {
      burm: "001_Ovada_Katha_21.9.2024_burm.txt",
      eng: "001_Ovada_Katha_21.9.2024_eng.txt",
      viet: "001_Ovada_Katha_21.9.2024_viet.txt",
    },
    hostedAudio: {
      eng: {
        url: `${RAW_BASE}/${SERIES_PATH}/001_Ovada_Katha_21.9.2024_eng.wav`,
        filename: "001_Ovada_Katha_21.9.2024_eng.wav",
        size: 11688080,
      },
      viet: {
        url: `${RAW_BASE}/${SERIES_PATH}/001_Ovada_Katha_21.9.2024_viet.wav`,
        filename: "001_Ovada_Katha_21.9.2024_viet.wav",
        size: 11037680,
      },
    },
    docxUrl: `${RAW_BASE}/${SERIES_PATH}/001_Ovada_Katha_21.9.2024.docx`,
  },
  {
    id: "002",
    number: "002",
    baseFilename: "002_Ovada_Katha_27.11.2024",
    dateRaw: "27.11.2024",
    sttFiles: {
      burm: "002_Ovada_Katha_27.11.2024_burm.txt",
      eng: "002_Ovada_Katha_27.11.2024_eng.txt",
      viet: "002_Ovada_Katha_27.11.2024_viet.txt",
    },
    hostedAudio: {
      eng: {
        url: `${RAW_BASE}/${SERIES_PATH}/002_Ovada_Katha_27.11.2024_eng.wav`,
        filename: "002_Ovada_Katha_27.11.2024_eng.wav",
        size: 6070272,
      },
      viet: {
        url: `${RAW_BASE}/${SERIES_PATH}/002_Ovada_Katha_27.11.2024_viet.wav`,
        filename: "002_Ovada_Katha_27.11.2024_viet.wav",
        size: 7496704,
      },
    },
    docxUrl: `${RAW_BASE}/${SERIES_PATH}/002_Ovada_Katha_27.11.2024.docx`,
  },
  {
    id: "003",
    number: "003",
    baseFilename: "003_Ovada_Katha_4.4.2025",
    dateRaw: "4.4.2025",
    sttFiles: {
      burm: "003_Ovada_Katha_4.4.2025_burm.txt",
      eng: "003_Ovada_Katha_4.4.2025_eng.txt",
      viet: "003_Ovada_Katha_4.4.2025_viet.txt",
    },
    hostedAudio: {
      eng: {
        url: `${RAW_BASE}/${SERIES_PATH}/003_Ovada_Katha_4.4.2025_eng.wav`,
        filename: "003_Ovada_Katha_4.4.2025_eng.wav",
        size: 6299648,
      },
    },
    docxUrl: `${RAW_BASE}/${SERIES_PATH}/003_Ovada_Katha_4.4.2025.docx`,
  },
  {
    id: "004",
    number: "004",
    baseFilename: "004_Ovada_Katha_20.7.2025",
    dateRaw: "20.7.2025",
    sttFiles: {
      burm: "004_Ovada_Katha_20.7.2025_burm.txt",
      eng: "004_Ovada_Katha_20.7.2025_eng.txt",
      viet: "004_Ovada_Katha_20.7.2025_viet.txt",
    },
    hostedAudio: {},
    docxUrl: `${RAW_BASE}/${SERIES_PATH}/004_Ovada_Katha_20.7.2025.docx`,
  },
  {
    id: "005",
    number: "005",
    baseFilename: "005_Ovada_Katha_21.8.2025",
    dateRaw: "21.8.2025",
    sttFiles: {
      burm: "005_Ovada_Katha_21.8.2025_burm.txt",
      eng: "005_Ovada_Katha_21.8.2025_eng.txt",
      viet: "005_Ovada_Katha_21.8.2025_viet.txt",
    },
    hostedAudio: {},
    docxUrl: `${RAW_BASE}/${SERIES_PATH}/005_Ovada_Katha_21.8.2025.docx`,
  },
  {
    id: "006",
    number: "006",
    baseFilename: "006_Ovada_Katha_22.9.2025",
    dateRaw: "22.9.2025",
    sttFiles: {
      burm: "006_Ovada_Katha_22.9.2025_burm.txt",
      eng: "006_Ovada_Katha_22.9.2025_eng.txt",
      viet: "006_Ovada_Katha_22.9.2025_viet.txt",
    },
    hostedAudio: {},
    docxUrl: `${RAW_BASE}/${SERIES_PATH}/006_Ovada_Katha_22.9.2025.docx`,
  },
];

const AUDIO_FORMAT_PRIORITY: Record<string, number> = {
  ".m4a": 4,
  ".opus": 3,
  ".mp3": 2,
  ".wav": 1,
};

let seriesCache: {
  fetchedAt: number;
  source: "github-live" | "fallback-manifest";
  items: DiscoveredSeriesItem[];
} | null = null;

const textCache = new Map<string, { fetchedAt: number; text: string }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function discoverGitHubSeries(forceRefresh = false): Promise<{
  source: "github-live" | "fallback-manifest";
  items: DiscoveredSeriesItem[];
}> {
  if (
    !forceRefresh &&
    seriesCache &&
    Date.now() - seriesCache.fetchedAt < CACHE_TTL_MS
  ) {
    return { source: seriesCache.source, items: seriesCache.items };
  }

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "vipassana-bhavana-discourse-app",
    };

    const [mediaRes, sttRes] = await Promise.all([
      fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${SERIES_PATH}?ref=${GITHUB_BRANCH}`,
        { headers }
      ),
      fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${STT_PATH}?ref=${GITHUB_BRANCH}`,
        { headers }
      ),
    ]);

    if (!mediaRes.ok || !sttRes.ok) {
      throw new Error(
        `GitHub API responded with ${mediaRes.status}/${sttRes.status}`
      );
    }

    const mediaFiles = (await mediaRes.json()) as GitHubDirItem[];
    const sttFiles = (await sttRes.json()) as GitHubDirItem[];

    const byBase = new Map<string, DiscoveredSeriesItem>();
    const audioPriorityMap = new Map<string, number>();

    const ensureEntry = (base: string): DiscoveredSeriesItem => {
      let existing = byBase.get(base);
      if (!existing) {
        const numMatch = base.match(/^(\d+)/);
        const dateMatch = base.match(/(\d{1,2}\.\d{1,2}\.\d{4})$/);
        const number = numMatch ? numMatch[1].padStart(3, "0") : base;
        existing = {
          id: number,
          number,
          baseFilename: base,
          dateRaw: dateMatch ? dateMatch[1] : "",
          sttFiles: {},
          hostedAudio: {},
        };
        byBase.set(base, existing);
      }
      return existing;
    };

    for (const item of sttFiles) {
      if (item.type !== "file") continue;
      const match = item.name.match(/^(.+)_(burm|eng|viet)\.txt$/i);
      if (!match) continue;
      const base = match[1];
      const lang = match[2].toLowerCase() as "burm" | "eng" | "viet";
      const entry = ensureEntry(base);
      entry.sttFiles[lang] = item.name;
    }

    for (const item of mediaFiles) {
      if (item.type !== "file") continue;

      if (item.name.toLowerCase().endsWith(".docx")) {
        const base = item.name.slice(0, -5);
        const entry = ensureEntry(base);
        entry.docxUrl = `${RAW_BASE}/${SERIES_PATH}/${encodeURIComponent(item.name)}`;
        continue;
      }

      const audioMatch = item.name.match(
        /^(.+)_(burm|eng|viet)(\.(?:m4a|opus|mp3|wav))$/i
      );
      if (!audioMatch) continue;
      const base = audioMatch[1];
      const lang = audioMatch[2].toLowerCase() as "burm" | "eng" | "viet";
      const ext = audioMatch[3].toLowerCase();
      const priority = AUDIO_FORMAT_PRIORITY[ext] ?? 0;
      const key = `${base}:${lang}`;

      if (priority >= (audioPriorityMap.get(key) ?? 0)) {
        audioPriorityMap.set(key, priority);
        const entry = ensureEntry(base);
        entry.hostedAudio[lang] = {
          url: `${RAW_BASE}/${SERIES_PATH}/${encodeURIComponent(item.name)}`,
          filename: item.name,
          size: item.size,
        };
      }
    }

    const sorted = Array.from(byBase.values()).sort((a, b) =>
      a.number.localeCompare(b.number, undefined, { numeric: true })
    );

    if (sorted.length === 0) {
      throw new Error("No lectures found in STT folder.");
    }

    seriesCache = {
      fetchedAt: Date.now(),
      source: "github-live",
      items: sorted,
    };
    return { source: "github-live", items: sorted };
  } catch (err) {
    console.warn("GitHub live discovery fell back to static manifest:", err);
    seriesCache = {
      fetchedAt: Date.now(),
      source: "fallback-manifest",
      items: FALLBACK_SERIES_ITEMS,
    };
    return { source: "fallback-manifest", items: FALLBACK_SERIES_ITEMS };
  }
}

function splitIntoChunks(text: string, maxChars = 3400): string[] {
  const normalized = text.trim();
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const sentences = para.split(/(?<=[.!?])\s+/);
      let sentenceBuf = "";
      for (const s of sentences) {
        if ((sentenceBuf + " " + s).trim().length > maxChars && sentenceBuf) {
          chunks.push(sentenceBuf.trim());
          sentenceBuf = s;
        } else {
          sentenceBuf = (sentenceBuf ? sentenceBuf + " " : "") + s;
        }
      }
      if (sentenceBuf.trim()) chunks.push(sentenceBuf.trim());
      continue;
    }

    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length > maxChars && current) {
      chunks.push(current);
      current = para;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function extractWavParts(wav: Buffer): { header: Buffer; pcm: Buffer } {
  if (wav.length >= 44 && wav.toString("ascii", 0, 4) === "RIFF") {
    let offset = 12;
    while (offset + 8 <= wav.length) {
      const chunkId = wav.toString("ascii", offset, offset + 4);
      const chunkSize = wav.readUInt32LE(offset + 4);
      if (chunkId === "data") {
        const dataStart = offset + 8;
        const dataEnd = Math.min(wav.length, dataStart + chunkSize);
        return {
          header: Buffer.from(wav.subarray(0, dataStart)),
          pcm: wav.subarray(dataStart, dataEnd),
        };
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return {
      header: Buffer.from(wav.subarray(0, 44)),
      pcm: wav.subarray(44),
    };
  }
  return { header: Buffer.alloc(0), pcm: wav };
}

function concatenateWavBuffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 1) return buffers[0];
  const first = extractWavParts(buffers[0]);
  if (first.header.length < 44) {
    return Buffer.concat(buffers);
  }

  const pcmParts: Buffer[] = [first.pcm];
  for (let i = 1; i < buffers.length; i++) {
    const next = extractWavParts(buffers[i]);
    pcmParts.push(next.pcm);
  }

  const combinedPcm = Buffer.concat(pcmParts);
  const header = Buffer.from(first.header);
  const dataSizeOffset = header.length - 4;
  header.writeUInt32LE(header.length - 8 + combinedPcm.length, 4);
  header.writeUInt32LE(combinedPcm.length, dataSizeOffset);
  return Buffer.concat([header, combinedPcm]);
}

async function synthesizeChunkWithRetry(params: {
  text: string;
  model: string;
  voiceName: string;
  style?: string;
}): Promise<Buffer> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const part: Record<string, unknown> = { text: params.text };
      if (params.style && params.style.trim().length > 0) {
        part.speechMetadata = { style: params.style.trim() };
      }

      const response = await ttsAi.models.generateContent({
        model: params.model,
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: params.voiceName,
              },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        throw new Error("Gemini TTS returned an empty audio response.");
      }

      return Buffer.from(base64Audio, "base64");
    } catch (error: unknown) {
      lastError = error;
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? Number((error as { status?: number }).status)
          : undefined;
      const isRetryable =
        status === 429 || (status !== undefined && status >= 500);
      if (!isRetryable || attempt === maxAttempts) {
        break;
      }
      const delayMs = 700 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Live GitHub series discovery (STT trilingual transcripts + hosted WAV files)
  app.get("/api/github/series", async (req, res) => {
    const forceRefresh = req.query.refresh === "1";
    const result = await discoverGitHubSeries(forceRefresh);
    res.json({
      repo: `${GITHUB_OWNER}/${GITHUB_REPO}`,
      seriesPath: SERIES_PATH,
      sttPath: STT_PATH,
      source: result.source,
      items: result.items,
    });
  });

  // Safe UTF-8 proxy for STT transcript files from GitHub
  app.get("/api/github/text", async (req, res) => {
    const rawFile = typeof req.query.file === "string" ? req.query.file.trim() : "";
    const forceRefresh = req.query.refresh === "1";

    // Strict allowlist filename validation (no path traversal)
    if (!/^[a-zA-Z0-9._-]+\.txt$/.test(rawFile)) {
      res.status(400).json({ error: "Invalid transcript filename." });
      return;
    }

    const cached = textCache.get(rawFile);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(cached.text);
      return;
    }

    try {
      const url = `${RAW_BASE}/${STT_PATH}/${encodeURIComponent(rawFile)}`;
      const upstream = await fetch(url, {
        headers: { "User-Agent": "vipassana-bhavana-discourse-app" },
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Could not fetch ${rawFile} from GitHub (HTTP ${upstream.status}).`,
        });
        return;
      }
      const text = await upstream.text();
      textCache.set(rawFile, { fetchedAt: Date.now(), text });
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(text);
    } catch (error: unknown) {
      console.error("Failed to fetch GitHub transcript:", error);
      res.status(502).json({
        error: "Unable to reach GitHub raw content for this transcript.",
      });
    }
  });

  // Server-side Gemini 3.8 TTS synthesis endpoint (for missing tracks & Studio auditioning)
  app.post("/api/tts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            "GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.",
        });
        return;
      }

      const {
        text,
        model = "gemini-3.8-flash-lite-tts",
        voiceName = "Charon",
        style = "",
      } = req.body ?? {};

      if (typeof text !== "string" || text.trim().length === 0) {
        res.status(400).json({
          error: "Please provide non-empty text to convert to speech.",
        });
        return;
      }

      if (text.length > 25000) {
        res.status(400).json({
          error: "Text exceeds the 25,000-character single request limit.",
        });
        return;
      }

      const selectedModel = ALLOWED_MODELS.has(model)
        ? model
        : "gemini-3.8-flash-lite-tts";
      const selectedVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : "Charon";
      const sanitizedStyle =
        typeof style === "string" ? style.slice(0, 280) : "";

      const chunks = splitIntoChunks(text);
      const wavBuffers: Buffer[] = [];

      for (const chunk of chunks) {
        const wav = await synthesizeChunkWithRetry({
          text: chunk,
          model: selectedModel,
          voiceName: selectedVoice,
          style: sanitizedStyle,
        });
        wavBuffers.push(wav);
      }

      const finalWav = concatenateWavBuffers(wavBuffers);
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Content-Length", String(finalWav.length));
      res.setHeader("Cache-Control", "no-store");
      res.send(finalWav);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to synthesize speech.";
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? Number((error as { status?: number }).status)
          : 500;
      const safeStatus = status >= 400 && status < 600 ? status : 500;

      console.error("TTS synthesis error:", error);
      res.status(safeStatus).json({
        error:
          safeStatus === 403 || safeStatus === 401
            ? "API key authentication failed. Please check your Gemini API key in Settings > Secrets."
            : safeStatus === 429
              ? "Rate limit reached. Please pause briefly and try again, or switch to a billing-enabled API key in Settings > Secrets."
              : message,
      });
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found. Run npm run build.");
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(
      `Vipassana Bhavana Discourse Archive listening on http://0.0.0.0:${port}`
    );
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
