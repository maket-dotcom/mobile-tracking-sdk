export interface InitOptions {
  /** Your AdsShare token, sent with every event. */
  token: string;
  /** Click id you already have (React Native: from the install referrer). */
  clickId?: string;
  /** Name of the URL parameter carrying the click id. Default `clickId`. */
  clickIdParam?: string;
}

/** Call once when the app or page starts. */
export function init(options: InitOptions): void;

/** Sends the event. Resolves to true when it was sent; never rejects. */
export function trackEvent(eventName: string): Promise<boolean>;

/** The click id events are attributed to, or null. */
export function getClickId(): string | null;

/** Sets the click id by hand and saves it for later visits. */
export function setClickId(clickId: string): void;

/**
 * Finds `key` in a query string or Play install referrer.
 * Bare referrers without `=` (e.g. `c{clickId}`) omit a single leading `c` prefix.
 */
export function extractClickId(query: string | null | undefined, key?: string): string | null;

/** Builds the event-conversion URL. */
export function buildUrl(clickId: string, eventName: string, token: string): string;

declare const AdsShare: {
  init: typeof init;
  trackEvent: typeof trackEvent;
  getClickId: typeof getClickId;
  setClickId: typeof setClickId;
  extractClickId: typeof extractClickId;
};
export default AdsShare;
