/**
 * TorBox Lookup Scraper for Nuvio (NZB & TreasureMaps removed)
 * - Includes TorBox API Key in Nuvio plugin settings.
 *
 * Key resolution order:
 *   1. In-code overrides below (CODE_* constants) – if you fill them in, they win.
 *   2. onSettings() values (Worker URL / TorBox API Key / TMDB API Key).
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
const CODE_TMDB_API_KEY = "";
const CODE_TORBOX_API_KEY = "";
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

function getSettings() {
  const settings = (typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS) || {};
  const clean = (value) => (typeof value === "string" ? value.trim() : "");
  return {
    tmdbApiKey: clean(CODE_TMDB_API_KEY) || clean(settings.tmdbApiKey),
    torboxApiKey: clean(CODE_TORBOX_API_KEY) || clean(settings.torboxApiKey),
    workerUrl: clean(CODE_WORKER_URL) || clean(settings.workerUrl)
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

function resolveMediaTitle(tmdbId, mediaType, settings) {
  return __async(this, null, function* () {
    if (!tmdbId || !settings || !settings.tmdbApiKey) return "";
    const type = mediaType === "series" ? "tv" : mediaType;
    try {
      const url = `https://api.themoviedb.org/3/${type}/${encodeURIComponent(tmdbId)}?api_key=${encodeURIComponent(settings.tmdbApiKey)}&language=en-US`;
      const info = yield fetchJson(url).catch(() => ({}));
      return (info && (info.name || info.title || info.original_name || info.original_title)) || "";
    } catch (_) {
      return "";
    }
  });
}

function workerLookupUrl(cleanWorkerUrl, tmdbId, season, episode, title, torboxApiKey) {
  const params = new URLSearchParams();
  if (tmdbId) params.set("tmdb", String(tmdbId));
  if (season != null && season !== "") params.set("s", String(season));
  if (episode != null && episode !== "") params.set("e", String(episode));
  if (title) params.set("title", String(title));
  if (torboxApiKey) params.set("apikey", String(torboxApiKey));
  params.set("redirect", "false");
  return `${cleanWorkerUrl}/?${params.toString()}`;
}

function buildStreamObject(json, cleanWorkerUrl, tmdbId, season, episode, title, torboxApiKey) {
  const label = json.file_name || json.release_name || "TorBox Stream";
  const directUrl = json.stream_url || "";

  const redirectParams = new URLSearchParams();
  if (tmdbId) redirectParams.set("tmdb", String(tmdbId));
  if (season != null && season !== "") redirectParams.set("s", String(season));
  if (episode != null && episode !== "") redirectParams.set("e", String(episode));
  if (title) redirectParams.set("title", String(title));
  if (torboxApiKey) redirectParams.set("apikey", String(torboxApiKey));
  redirectParams.set("redirect", "true");

  const finalUrl = directUrl || `${cleanWorkerUrl}/?${redirectParams.toString()}`;
  const lower = label.toLowerCase();
  const quality = lower.includes("2160p") || lower.includes("4k")
    ? "2160p"
    : lower.includes("1080p")
      ? "1080p"
      : lower.includes("720p")
        ? "720p"
        : "Cached";

  return {
    id: `torbox-${json.source || "lib"}-${tmdbId || "item"}-${season || 0}-${episode || 0}`,
    name: `TorBox · ${label}`,
    title: `TorBox · ${label}`,
    url: finalUrl,
    quality,
    headers: STREAM_HEADERS,
    description: `TorBox (${json.source || "library"})`,
    provider: "torbox"
  };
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
    const lookupUrl = workerLookupUrl(cleanWorkerUrl, tmdbId, season, episode, mediaTitle, settings.torboxApiKey);

    let data = null;
    try {
      const headers = settings.torboxApiKey
        ? __spreadValues(__spreadValues({}, DEFAULT_HEADERS), { Authorization: `Bearer ${settings.torboxApiKey}` })
        : DEFAULT_HEADERS;
      const res = yield fetch(lookupUrl, { headers });
      if (!res.ok) return [];
      data = yield res.json();
    } catch (err) {
      console.warn(`[TorBox] Worker lookup failed: ${err && (err.message || err)}`);
      return [];
    }

    if (!data || data.status !== "ready" || (!data.stream_url && !cleanWorkerUrl)) {
      return [];
    }

    return [buildStreamObject(data, cleanWorkerUrl, tmdbId, season, episode, mediaTitle, settings.torboxApiKey)];
  });
}

function getSearchResults(tmdbId, mediaType = "movie", season = null, episode = null) {
  return __async(this, null, function* () {
    return yield getStreams(tmdbId, mediaType, season, episode);
  });
}

function onSettings() {
  return [
    { type: "header", label: "TorBox Worker Lookup" },
    {
      type: "text",
      key: "workerUrl",
      label: "Worker URL",
      placeholder: "https://your-worker.workers.dev",
      description: "Cloudflare Worker URL that checks TorBox Usenet/Torrents and returns stream_url."
    },
    {
      type: "text",
      key: "torboxApiKey",
      label: "TorBox API Key",
      placeholder: "Enter TorBox API key",
      description: "Sent to the worker via apikey query param and Authorization header."
    },
    {
      type: "text",
      key: "tmdbApiKey",
      label: "TMDB API Key (Optional)",
      placeholder: "Enter TMDB API key",
      description: "Optional title resolution so the worker can match scene names without TMDB IDs."
    }
  ];
}

if (typeof globalThis !== "undefined") {
  globalThis.onSettings = onSettings;
  globalThis.getStreams = getStreams;
  globalThis.getSearchResults = getSearchResults;
  globalThis.torbox = { getStreams, getSearchResults, onSettings, __get_scraper_id };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { getStreams, getSearchResults, onSettings, __get_scraper_id };
}
