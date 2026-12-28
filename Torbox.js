/**
 * TorBox Lookup Only – Minimized & Clean
 * - Queries the Cloudflare Worker for ready/downloading TorBox streams.
 * - Optional TMDB API Key lets the worker match scene titles when TMDB IDs aren't in item names.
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

function getSettings() {
  const settings = (typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS) || {};
  const clean = (value) => (typeof value === "string" ? value.trim() : "");
  return {
    tmdbApiKey: clean(CODE_TMDB_API_KEY) || clean(settings.tmdbApiKey),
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

function workerLookupUrl(cleanWorkerUrl, tmdbId, season, episode, title) {
  const titleParam = title ? `&title=${encodeURIComponent(title)}` : "";
  return `${cleanWorkerUrl}/?tmdb=${encodeURIComponent(tmdbId || "")}&s=${encodeURIComponent(season || "")}&e=${encodeURIComponent(episode || "")}&redirect=false${titleParam}`;
}

function makeReadyStream(json) {
  const label = json.file_name || json.release_name || "Stream";
  return [{
    name: `TorBox · ${label}`,
    title: `TorBox · ${label}`,
    url: json.stream_url,
    quality: "Cached",
    headers: DEFAULT_HEADERS,
    description: `Ready to play from TorBox (${json.source || "library"})`,
    provider: "torbox-library"
  }];
}

function resolveMediaTitle(tmdbId, mediaType, settings) {
  return __async(this, null, function* () {
    if (!tmdbId || !settings || !settings.tmdbApiKey) return "";
    try {
      const url = `https://api.themoviedb.org/3/${mediaType}/${tmdbId}?api_key=${encodeURIComponent(settings.tmdbApiKey)}&language=en-US`;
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
      console.warn(`[TorBox] Worker lookup failed: ${err.message || err}`);
      return [];
    }

    if (localJson && localJson.status === "ready" && localJson.stream_url) {
      return makeReadyStream(localJson);
    }

    if (localJson && localJson.status === "downloading") {
      console.log(`[TorBox] Already queued (${localJson.file_name || localJson.release_name || "downloading"}).`);
    }

    return [];
  });
}

function getSearchResults(tmdbId, mediaType = "movie", season = null, episode = null) {
  return __async(this, null, function* () {
    return yield getStreams(tmdbId, mediaType, season, episode);
  });
}

function onSettings() {
  return [
    { type: "header", label: "TorBox Worker Configuration" },
    {
      type: "text",
      key: "workerUrl",
      label: "TorBox Worker URL",
      placeholder: "https://your-worker.workers.dev",
      description: "Cloudflare Worker URL that checks your TorBox library."
    },
    {
      type: "text",
      key: "tmdbApiKey",
      label: "TMDB API Key (Optional)",
      placeholder: "Enter TMDB API key",
      description: "Optional title lookup so the worker can match scene names without TMDB IDs."
    }
  ];
}

if (typeof globalThis !== "undefined") {
  globalThis.onSettings = onSettings;
  globalThis.getStreams = getStreams;
  globalThis.getSearchResults = getSearchResults;
  globalThis.torbox = { getStreams, getSearchResults, onSettings, __get_scraper_id };
}

module.exports = { getStreams, getSearchResults, onSettings, __get_scraper_id };
