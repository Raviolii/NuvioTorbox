/**
 * TorBox – Minimized & Clean
 * - TMDB API Key, Worker integration, and Language mode.
 * - Configured via onSettings().
 *
 * Key resolution order:
 *   1. In-code overrides below (CODE_* constants) – if you fill them in, they win.
 *   2. onSettings() values (TMDB API Key / Worker URL).
 *
 * NOTE: This file is for GitHub – keep the CODE_* constants EMPTY by default.
 * Fill them in only in your private/local copy if you want them to override settings.
 */
var __defProp = Object.defineProperty;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};

// ─── In-code overrides (OPTIONAL) ─────────────────────────────────────────────
// If any of these are non-empty, they override the values from onSettings().
// Keep them empty for the GitHub copy – then the onSettings values are used.
const CODE_TMDB_API_KEY = "";
const CODE_WORKER_URL = "";

var SCRAPER_ID = "torbox";

function __get_scraper_id() {
  return "torbox";
}

if (typeof globalThis !== "undefined") {
  globalThis.__get_scraper_id = __get_scraper_id;
  globalThis.__scraper_id = "torbox";
  globalThis.SCRAPER_ID = "torbox";
}

var DEFAULT_HEADERS = {
  "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  "Accept": "application/json,text/plain,*/*"
};

var STREAM_HEADERS = {
  "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
};

function getRuntimePlatform() {
  const settings = typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS || {};
  const values = [
    settings.platform,
    settings.devicePlatform,
    typeof globalThis !== "undefined" && globalThis.__NUVIO_PLATFORM,
    typeof globalThis !== "undefined" && globalThis.Platform && globalThis.Platform.OS,
    typeof globalThis !== "undefined" && globalThis.devicePlatform,
    typeof globalThis !== "undefined" && globalThis.navigator &&
    (globalThis.navigator.userAgent || globalThis.navigator.platform)
  ];
  return values.filter(Boolean).join(" ").toLowerCase();
}

// Detect Nuvio running on a Samsung Tizen TV. On Tizen, chunked uploads must
// be small and strictly sequential (parallel fetches / big in-memory buffers
// are unreliable), so we switch to the proven Tizen upload method.
function isTizenRuntime() {
  const platform = getRuntimePlatform();
  if (/ios|iphone|ipad|ipod/.test(platform)) return false;
  return /tizen|samsung.?tv/.test(platform) ||
    !!(typeof globalThis !== "undefined" && (globalThis.tizen || globalThis.TIZEN));
}

// --- TIZEN-SAFE DELAY -------------------------------------------------------
// On Tizen TV (Nuvio sandbox) the `setTimeout` identifier can be completely
// undefined, which crashes the upload with "setTimeout is not defined".
// This helper resolves a timer function defensively and falls back to
// microtasks / a capped synchronous wait so delays never throw.
function resolveSetTimeout() {
  if (typeof setTimeout === "function") return setTimeout;
  const sources = [
    typeof globalThis !== "undefined" ? globalThis : null,
    typeof window !== "undefined" ? window : null,
    typeof self !== "undefined" ? self : null
  ];
  for (const src of sources) {
    if (src && typeof src.setTimeout === "function") return src.setTimeout;
  }
  return null;
}

function waitMs(ms) {
  const timer = resolveSetTimeout();
  if (timer) return new Promise((resolve) => timer(resolve, ms));

  // No timer API available (e.g. Tizen plugin sandbox): yield via microtasks.
  if (typeof queueMicrotask === "function") {
    return new Promise((resolve) => {
      let ticks = 0;
      const step = () => { if (++ticks >= 24) return resolve(); queueMicrotask(step); };
      queueMicrotask(step);
    });
  }

  // Last resort: bounded synchronous wait (capped at 100 ms so we never
  // lock the TV's UI thread for long).
  const end = Date.now() + Math.min(Math.max(0, ms | 0), 100);
  while (Date.now() < end) { /* spin */ }
  return Promise.resolve();
}

function getSettings() {
  const settings = (typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS) || {};
  const clean = (value) => (typeof value === "string" ? value.trim() : "");
  const toInt = (value, fallback) => {
    const n = parseInt(clean(value), 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    tmdbApiKey: clean(CODE_TMDB_API_KEY) || clean(settings.tmdbApiKey),
    workerUrl: clean(CODE_WORKER_URL) || clean(settings.workerUrl),
    languageMode: clean(settings.languageMode) || "de_first",
    chunkSizeKB: toInt(settings.chunkSizeKB, 350),
    uploadConcurrency: toInt(settings.uploadConcurrency, 3)
  };
}

function fetchJson(url, headers = {}) {
  return __async(this, null, function* () {
    const response = yield fetch(url, {
      headers: __spreadValues(__spreadValues({}, DEFAULT_HEADERS), headers)
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return response.json();
  });
}

function readBodyAsBytes(response) {
  return __async(this, null, function* () {
    if (response && response.body && typeof response.body.getReader === "function") {
      try {
        const reader = response.body.getReader();
        const parts = [];
        let total = 0;
        while (true) {
          const readResult = yield reader.read();
          if (readResult.done) break;
          if (readResult.value && readResult.value.length > 0) {
            const piece = new Uint8Array(readResult.value);
            parts.push(piece);
            total += piece.length;
          }
        }
        if (total > 0) {
          const out = new Uint8Array(total);
          let off = 0;
          for (const p of parts) { out.set(p, off); off += p.length; }
          return out;
        }
      } catch (_) { /* fall through to the non-streaming fallbacks */ }
    }

    if (response && typeof response.arrayBuffer === "function") {
      try {
        const buf = yield response.arrayBuffer();
        if (buf && buf.byteLength > 0) return new Uint8Array(buf);
      } catch (_) { /* fall through */ }
    }

    if (response && typeof response.text === "function") {
      try {
        const txt = yield response.text();
        if (txt && txt.length > 0 && typeof TextEncoder !== "undefined") return new TextEncoder().encode(txt);
      } catch (_) { /* fall through */ }
    }

    const b = response && response.body;
    if (b) {
      if (b instanceof Uint8Array && b.length > 0) return b;
      if (typeof ArrayBuffer !== "undefined" && b instanceof ArrayBuffer && b.byteLength > 0) return new Uint8Array(b);
      if (typeof b === "string" && b.length > 0 && typeof TextEncoder !== "undefined") return new TextEncoder().encode(b);
      if (b.buffer && b.byteLength > 0) {
        try { return new Uint8Array(b.buffer, b.byteOffset || 0, b.byteLength); } catch (_) { /* ignore */ }
      }
    }

    throw new Error("No readable NZB body available (tried stream, arrayBuffer, text, body).");
  });
}

function postChunk(cleanWorkerUrl, sessionId, index, totalChunks, slice, metaHeader, maxRetries) {
  return __async(this, null, function* () {
    let attempt = 0;
    let lastError = null;
    while (attempt <= maxRetries) {
      try {
        const res = yield fetch(`${cleanWorkerUrl}/upload-chunk`, {
          method: "POST",
          headers: {
            "X-Session-Id": sessionId,
            "X-Chunk-Index": String(index),
            "X-Total-Chunks": String(totalChunks),
            "X-Metadata": metaHeader,
            "Content-Type": "application/octet-stream"
          },
          body: slice
        });
        let rawBody = "";
        try {
          rawBody = yield res.text();
        } catch (_) {
          rawBody = "";
        }
        let parsed = null;
        try {
          parsed = rawBody ? JSON.parse(rawBody) : null;
        } catch (_) {
          parsed = null;
        }
        if (!res.ok) {
          const detail = (parsed && (parsed.error || parsed.detail || parsed.message)) || rawBody || res.statusText || "no response";
          throw new Error(`TorBox upload failed (HTTP ${res.status}): ${detail}`);
        }
        if (parsed && (parsed.error || parsed.success === false)) {
          throw new Error(`TorBox upload rejected: ${parsed.error || JSON.stringify(parsed)}`);
        }
        return { index, json: parsed || { status: "chunk_received", chunkIndex: index } };
      } catch (err) {
        lastError = err;
        attempt += 1;
        if (attempt <= maxRetries) {
          yield waitMs(300 * attempt);
        }
      }
    }
    throw new Error(`Chunk ${index} failed after ${maxRetries + 1} attempts: ${lastError && (lastError.message || lastError)}`);
  });
}

function uploadNzbToWorker(cleanWorkerUrl, nzbBytes, metadata, opts = {}) {
  return __async(this, null, function* () {
    const isTizen = isTizenRuntime();
    const TIZEN_CHUNK_SIZE = 350 * 1024;
    const chunkSize = Math.max(16 * 1024, isTizen ? TIZEN_CHUNK_SIZE : (opts.chunkSize || (350 * 1024)));
    const concurrency = Math.max(1, isTizen ? 1 : (opts.concurrency || 3));
    const maxRetries = isTizen ? (opts.maxRetries != null ? Math.max(opts.maxRetries, 3) : 3) : (opts.maxRetries != null ? opts.maxRetries : 2);

    if (isTizen) {
      console.log("[TorBox] Tizen TV detected — using sequential 350KB chunk upload method.");
    }

    const totalChunks = Math.max(1, Math.ceil(nzbBytes.length / chunkSize));
    const sessionId = `nuvio-stream-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const metaHeader = encodeURIComponent(JSON.stringify(metadata || {}));

    const MAX_ROUNDS = isTizen ? 3 : 2;
    let lastError = null;

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const results = [];
      let roundError = null;
      try {
        for (let start = 0; start < totalChunks; start += concurrency) {
          const end = Math.min(start + concurrency, totalChunks);
          const batch = [];
          for (let i = start; i < end; i++) {
            batch.push(
              postChunk(
                cleanWorkerUrl,
                sessionId,
                i,
                totalChunks,
                nzbBytes.slice(i * chunkSize, (i + 1) * chunkSize),
                metaHeader,
                maxRetries
              )
            );
          }
          const batchResults = yield Promise.all(batch);
          for (const r of batchResults) results.push(r);
        }
      } catch (err) {
        roundError = err;
      }

      if (!roundError) {
        const nonAck = results.filter((r) => r.json && r.json.status !== "chunk_received");
        if (nonAck.length > 0) {
          const finalJson = nonAck[0].json;
          if (finalJson.error || finalJson.success === false) {
            throw new Error(`TorBox upload rejected: ${finalJson.error || JSON.stringify(finalJson)}`);
          }
          return finalJson;
        }
        lastError = new Error("Worker accepted all chunks but the TorBox forward did not complete (transient failure).");
      } else {
        lastError = roundError;
      }

      if (round < MAX_ROUNDS - 1) {
        console.log(`[TorBox] Upload round ${round + 1}/${MAX_ROUNDS} did not reach TorBox — resending chunks to retry the forward.`);
        yield waitMs(1000 * (round + 1));
      }
    }

    throw new Error(`Chunked upload to TorBox failed after ${MAX_ROUNDS} round(s): ${lastError && (lastError.message || lastError)}`);
  });
}

function queueNzbToTorBoxFromDevice(downloadUrl, releaseTitle, apiKey, metadata = {}) {
  return __async(this, null, function* () {
    if (!downloadUrl) throw new Error("Missing downloadUrl");

    const settings = getSettings();
    const workerUrl = (metadata && metadata.workerUrl) || settings.workerUrl || "";
    const cleanWorkerUrl = workerUrl && /^https?:\/\//i.test(workerUrl.trim()) ? workerUrl.trim().replace(/\/+$/, "") : "";

    if (!cleanWorkerUrl) throw new Error("Worker URL is not configured.");

    try {
      const headers = { "Content-Type": "application/json" };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

      const relayRes = yield fetch(`${cleanWorkerUrl}/relay-url`, {
        method: "POST",
        headers,
        body: JSON.stringify({ downloadUrl, torboxApiKey: apiKey || undefined, metadata })
      });

      if (relayRes.ok) {
        let relayJson = null;
        try { relayJson = yield relayRes.json(); } catch (_) { relayJson = null; }
        if (relayJson) {
          const relayErrText = [relayJson.error, relayJson.code, relayJson.torboxCode, relayJson.detail]
            .filter(Boolean)
            .map((v) => String(v))
            .join(" ");
          if (/DUPLICATE_ITEM/i.test(relayErrText)) return { duplicate: true, response: relayJson };
          if (relayJson.success === false) {
            throw new Error(`TorBox relay rejected: ${relayJson.detail || relayJson.error || JSON.stringify(relayJson)}`);
          }
          return relayJson;
        }
      }

      const relayDetail = yield relayRes.text();
      console.warn(`[TorBox] /relay-url returned HTTP ${relayRes.status}${relayDetail ? ` — ${relayDetail}` : ""}. Falling back to chunked device upload.`);
    } catch (relayErr) {
      if (relayErr && /TorBox relay rejected/.test(relayErr.message || "")) throw relayErr;
      console.warn(`[TorBox] /relay-url failed, falling back to chunked device upload: ${relayErr && (relayErr.message || relayErr)}`);
    }

    const nzbResponse = yield fetch(downloadUrl, { headers: DEFAULT_HEADERS });
    if (!nzbResponse.ok) {
      throw new Error(`Failed to fetch NZB file from provider (${nzbResponse.status})`);
    }

    const nzbBytes = yield readBodyAsBytes(nzbResponse);
    if (!nzbBytes || nzbBytes.length === 0) {
      throw new Error("Empty NZB body — nothing to upload.");
    }

    return uploadNzbToWorker(cleanWorkerUrl, nzbBytes, metadata, {
      chunkSize: (settings.chunkSizeKB || 350) * 1024,
      concurrency: settings.uploadConcurrency || 3
    });
  });
}

function workerLookupUrl(cleanWorkerUrl, tmdbId, season, episode, title) {
  const titleParam = title ? `&title=${encodeURIComponent(title)}` : "";
  return `${cleanWorkerUrl}/?tmdb=${tmdbId}&s=${season || ""}&e=${episode || ""}&redirect=false${titleParam}`;
}

function makeReadyStream(json) {
  return [{
    name: `TorBox · ${json.file_name || json.release_name}`,
    title: `TorBox · ${json.file_name || json.release_name}`,
    url: json.stream_url,
    quality: "Cached",
    headers: DEFAULT_HEADERS,
    description: `Ready to play from TorBox (${json.source})`,
    provider: "torbox-library"
  }];
}

function pollWorkerForReady(cleanWorkerUrl, tmdbId, season, episode, maxAttempts, delayMs, title) {
  return __async(this, null, function* () {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (attempt > 0) yield waitMs(delayMs);
      try {
        const res = yield fetch(workerLookupUrl(cleanWorkerUrl, tmdbId, season, episode, title));
        if (res.ok) {
          const json = yield res.json();
          if (json && json.status === "ready" && json.stream_url) {
            return makeReadyStream(json);
          }
        }
      } catch (_) {}
    }
    return null;
  });
}

function resolveMediaTitle(tmdbId, mediaType, settings) {
  return __async(this, null, function* () {
    if (!tmdbId || !settings || !settings.tmdbApiKey) return "";
    try {
      const url = `https://api.themoviedb.org/3/${mediaType}/${tmdbId}?api_key=${settings.tmdbApiKey}&language=en-US`;
      const info = yield fetchJson(url).catch(() => ({}));
      return (info && (info.name || info.title || info.original_name || info.original_title)) || "";
    } catch (_) {
      return "";
    }
  });
}

function getStreams(tmdbId, mediaType = "movie", season = null, episode = null) {
  return __async(this, null, function* () {
    const settings = getSettings();
    const cleanWorkerUrl = settings.workerUrl && /^https?:\/\//i.test(settings.workerUrl.trim())
      ? settings.workerUrl.trim().replace(/\/+$/, "")
      : "";

    if (!cleanWorkerUrl) {
      console.warn("[TorBox] Worker URL is not configured.");
      return [];
    }

    const mediaTitle = yield resolveMediaTitle(tmdbId, mediaType, settings);

    let localJson = null;
    try {
      const res = yield fetch(workerLookupUrl(cleanWorkerUrl, tmdbId, season, episode, mediaTitle));
      if (res.ok) {
        localJson = yield res.json();
      }
    } catch (err) {
      console.warn(`[TorBox] Worker local stream check failed: ${err.message || err}`);
    }

    const localStatus = (localJson && localJson.status) || null;

    if (localStatus === "ready" && localJson.stream_url) {
      return makeReadyStream(localJson);
    }

    if (localStatus === "downloading") {
      console.log(`[TorBox] Already queued on TorBox (${localJson.file_name || localJson.release_name || "queued"}) — polling; will NOT re-upload.`);
      const isTizen = isTizenRuntime();
      const readyStream = yield pollWorkerForReady(cleanWorkerUrl, tmdbId, season, episode, isTizen ? 8 : 6, isTizen ? 2500 : 2000, mediaTitle);
      if (readyStream) {
        return readyStream;
      }
      const label = localJson.file_name || localJson.release_name || "queued";
      const placeholderUrl = localJson.stream_url || localJson.streamUrl || "";
      console.log(`[TorBox] Still processing on TorBox — skipping upload, returning Downloading placeholder.`);
      return [{
        name: `TorBox · Downloading 0% · ${label}`,
        title: `TorBox · [0%] · ${label}`,
        url: placeholderUrl,
        quality: "Downloading (0%)",
        headers: STREAM_HEADERS,
        description: "Already in TorBox queue (not re-uploaded). Processing...",
        provider: "torbox"
      }];
    }

    return [];
  });
}

function getSearchResults() {
  return __async(this, null, function* () {
    return [];
  });
}

function onSettings() {
  return [
    { type: "header", label: "TorBox Configuration" },
    { type: "text", key: "tmdbApiKey", label: "TMDB API Key", placeholder: "Enter TMDB API key", description: "Used unless overridden by the in-code CODE_TMDB_API_KEY constant." },
    { type: "text", key: "workerUrl", label: "TorBox Worker URL", placeholder: "https://your-worker.workers.dev", description: "Cloudflare Worker URL handling lookups and relays. Used unless overridden by the in-code CODE_WORKER_URL constant." },
    { type: "text", key: "languageMode", label: "Language Mode", placeholder: "de_first (or de_only)", description: "Set to 'de_first' for German first, or 'de_only' for strictly German." },
    { type: "text", key: "chunkSizeKB", label: "Upload Chunk Size (KB)", placeholder: "350", description: "KB per chunk. 350 KB is the safe default (proven with Nuvio). Larger = fewer round trips but riskier; keep at 1024 or below." },
    { type: "text", key: "uploadConcurrency", label: "Upload Concurrency", placeholder: "3", description: "How many chunks upload at once. 1 = sequential (safest). Higher = faster; lower if uploads fail. (Tizen TVs always use 1 — sequential — automatically.)" }
  ];
}

if (typeof globalThis !== "undefined") {
  globalThis.onSettings = onSettings;
  globalThis.getStreams = getStreams;
  globalThis.getSearchResults = getSearchResults;
  globalThis.torbox = { getStreams, getSearchResults, onSettings, __get_scraper_id };
}

module.exports = { getStreams, getSearchResults, onSettings, __get_scraper_id };
