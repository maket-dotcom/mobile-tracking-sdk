import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import AdsShare, { buildUrl, extractClickId } from '../src/index.js';

let requests;

beforeEach(() => {
  requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, status: 200, type: 'basic' };
  };
  delete globalThis.location;
  delete globalThis.window;
  delete globalThis.document;
  const saved = new Map();
  globalThis.localStorage = {
    getItem: (key) => (saved.has(key) ? saved.get(key) : null),
    setItem: (key, value) => saved.set(key, String(value)),
  };
});

test('extractClickId reads the key from a query or referrer', () => {
  assert.equal(extractClickId('?utm_source=adsshare&clickId=abc123'), 'abc123');
  assert.equal(extractClickId('clickid=a%20b%2Fc&x=1'), 'a b/c');
  assert.equal(extractClickId('https://shop.example/p?x=1&click_id=zz#top', 'click_id'), 'zz');
  assert.equal(extractClickId('clickId=cat123'), 'cat123');
});

test('extractClickId handles bare Play install referrers and omits a single leading c', () => {
  assert.equal(extractClickId('abc123'), 'abc123');
  assert.equal(extractClickId('cabc123'), 'abc123');
  assert.equal(extractClickId('c12345'), '12345');
  assert.equal(extractClickId('cc123'), 'c123');
  assert.equal(extractClickId('c'), null);
  assert.equal(extractClickId('c   '), null);
  assert.equal(extractClickId('c%20%20'), null);
});

test('extractClickId returns null when there is no click id', () => {
  assert.equal(extractClickId('utm_source=google-play&utm_medium=organic'), null);
  assert.equal(extractClickId('https://shop.example/p'), null);
  assert.equal(extractClickId('https://shop.example/p#top'), null);
  assert.equal(extractClickId('?debug'), null);
  assert.equal(extractClickId('clickId='), null);
  assert.equal(extractClickId(''), null);
  assert.equal(extractClickId(null), null);
});

test('buildUrl encodes every value', () => {
  assert.equal(
    buildUrl('abc123', 'first purchase', 't&k'),
    'https://visit.adsshare.in/api/event-conversion?clickId=abc123&event=first%20purchase&token=t%26k',
  );
});

test('trackEvent hits the tracking url with the click id given to init', async () => {
  AdsShare.init({ token: 'tok', clickId: 'abc123' });
  assert.equal(await AdsShare.trackEvent('purchase'), true);
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    'https://visit.adsshare.in/api/event-conversion?clickId=abc123&event=purchase&token=tok',
  );
  assert.equal(requests[0].options.mode, undefined);
});

test('click id comes from the page url and is remembered on the next visit', async () => {
  globalThis.location = { search: '?clickId=fromUrl' };
  AdsShare.init({ token: 'tok' });
  assert.equal(AdsShare.getClickId(), 'fromUrl');

  globalThis.location = { search: '' };
  AdsShare.init({ token: 'tok' });
  assert.equal(AdsShare.getClickId(), 'fromUrl');
});

test('browser requests use no-cors and count an opaque response as sent', async () => {
  globalThis.window = {};
  globalThis.document = {};
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: false, status: 0, type: 'opaque' };
  };
  AdsShare.init({ token: 'tok', clickId: 'abc123' });
  assert.equal(await AdsShare.trackEvent('signup'), true);
  assert.equal(requests[0].options.mode, 'no-cors');
});

test('nothing is sent without a click id', async () => {
  AdsShare.init({ token: 'tok' });
  assert.equal(AdsShare.getClickId(), null);
  assert.equal(await AdsShare.trackEvent('purchase'), false);
  assert.equal(requests.length, 0);
});

test('a failed or rejected request resolves to false', async () => {
  AdsShare.init({ token: 'tok', clickId: 'abc123' });
  globalThis.fetch = async () => ({ ok: false, status: 500, type: 'basic' });
  assert.equal(await AdsShare.trackEvent('purchase'), false);
  globalThis.fetch = async () => {
    throw new Error('offline');
  };
  assert.equal(await AdsShare.trackEvent('purchase'), false);
});

test('init without a token throws', () => {
  assert.throws(() => AdsShare.init({}));
});
