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
    if (!response.ok) throw new Error(`HTTP ${response.status} for${url}`);
    return response.json();
  });
}

function resolveMediaTitle(tmdbId, mediaType, settings) {
  return __async(this, null, function* () {
    if (!tmdbId || !settings || !settings.tmdbApiKey) return "";
    const type = mediaType === "series" ? "tv" : mediaType;
    try {
      const url = `
