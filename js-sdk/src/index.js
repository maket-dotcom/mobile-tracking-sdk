/**
 * AdsShare event tracking.
 *
 *   AdsShare.init({ token: 'YOUR_TOKEN' });
 *   AdsShare.trackEvent('purchase');
 *
 * No dependencies. Works in browsers, React Native and Node 18+ (anything with `fetch`).
 */

const ENDPOINT = 'https://visit.adsshare.in/api/event-conversion';
const STORAGE_KEY = 'adsshare_click_id';
const DEFAULT_CLICK_ID_PARAM = 'clickId';
const TAG = '[AdsShare]';

let token = null;
let clickId = null;

/**
 * Finds `key` in a query string or Play install referrer such as `utm_source=x&clickId=abc123`.
 * A leading `?` or a full URL is accepted, and the key match ignores case.
 * A bare Play install referrer with no `key=value` pairs (and no URL/`?`/`#`) is taken to be
 * the click id itself, omitting a single leading `c` prefix if present (`c{clickId}` -> `{clickId}`).
 * @returns {string|null} null when the key is missing or empty
 */
export function extractClickId(query, key = DEFAULT_CLICK_ID_PARAM) {
  if (typeof query !== 'string') return null;
  const trimmed = query.trim();
  if (trimmed === '') return null;

  const queryStart = trimmed.indexOf('?');
  let raw = queryStart >= 0 ? trimmed.slice(queryStart + 1) : trimmed;
  const hashStart = raw.indexOf('#');
  if (hashStart >= 0) raw = raw.slice(0, hashStart);

  if (!raw.includes('=')) {
    // Bare Play install referrer such as "cabc123" or "abc123" (not a URL or ?query).
    if (queryStart >= 0 || hashStart >= 0 || trimmed.includes('://')) return null;
    const decoded = decode(raw);
    const stripped = decoded.startsWith('c') ? decoded.slice(1) : decoded;
    return stripped.trim() ? stripped : null;
  }

  for (const pair of raw.split('&')) {
    const separator = pair.indexOf('=');
    if (separator <= 0) continue;
    if (decode(pair.slice(0, separator)).toLowerCase() === key.toLowerCase()) {
      const value = decode(pair.slice(separator + 1));
      return value.trim() ? value : null;
    }
  }
  return null;
}

/** Builds the event-conversion URL with every value URL-encoded. */
export function buildUrl(clickIdValue, eventName, tokenValue) {
  return (
    `${ENDPOINT}?clickId=${encodeURIComponent(clickIdValue)}` +
    `&event=${encodeURIComponent(eventName)}` +
    `&token=${encodeURIComponent(tokenValue)}`
  );
}

/**
 * Call once when the app or page starts.
 *
 * The click id is taken, in order, from: `options.clickId`, the page URL
 * (`?clickId=...`), the value saved by an earlier visit.
 *
 * @param {object} options
 * @param {string} options.token          your AdsShare token, sent with every event
 * @param {string} [options.clickId]      click id you already have (React Native: from the install referrer)
 * @param {string} [options.clickIdParam] name of the URL parameter carrying the click id, default `clickId`
 */
export function init(options) {
  if (!options || typeof options.token !== 'string' || options.token === '') {
    throw new Error(`${TAG} init() needs a token`);
  }
  token = options.token;

  const fromUrl = extractClickId(currentQuery(), options.clickIdParam || DEFAULT_CLICK_ID_PARAM);
  const found = options.clickId || fromUrl;
  if (found) {
    setClickId(found);
  } else {
    clickId = readSaved();
  }
}

/**
 * Hits `/api/event-conversion?clickId=..&event=<eventName>&token=..`.
 *
 * Never throws and never rejects.
 * @param {string} eventName
 * @returns {Promise<boolean>} true when the event was sent. In a browser the response of a
 *   cross-origin request cannot be read, so true means "sent"; elsewhere it means a 2xx answer.
 */
export async function trackEvent(eventName) {
  if (token === null) {
    console.error(`${TAG} trackEvent("${eventName}") ignored: call AdsShare.init() first`);
    return false;
  }
  if (!clickId) {
    console.warn(`${TAG} Event "${eventName}" not sent: no clickId`);
    return false;
  }

  try {
    const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
    const response = await fetch(buildUrl(clickId, eventName, token), {
      method: 'GET',
      // keepalive lets the request finish even if the page is being closed.
      keepalive: true,
      // The tracking host is another origin: no-cors sends the request without needing CORS headers.
      ...(inBrowser ? { mode: 'no-cors', credentials: 'omit' } : {}),
    });
    if (response.type === 'opaque') return true;
    if (!response.ok) console.warn(`${TAG} Event "${eventName}" rejected: HTTP ${response.status}`);
    return response.ok;
  } catch (error) {
    console.warn(`${TAG} Event "${eventName}" failed`, error);
    return false;
  }
}

/** The click id events are attributed to, or null. */
export function getClickId() {
  return clickId;
}

/** Sets the click id by hand and saves it for later visits. */
export function setClickId(value) {
  clickId = value;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, value);
  } catch (ignored) {
    // storage blocked (private mode): the id still works for this page load
  }
}

function readSaved() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(STORAGE_KEY);
  } catch (ignored) {
    // storage blocked
  }
  return null;
}

function currentQuery() {
  // React Native defines `window` but not `location`.
  if (typeof location !== 'undefined' && location && typeof location.search === 'string') {
    return location.search;
  }
  return '';
}

function decode(value) {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch (error) {
    return value;
  }
}

const AdsShare = { init, trackEvent, getClickId, setClickId, extractClickId };
export default AdsShare;
