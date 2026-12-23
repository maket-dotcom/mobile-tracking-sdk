# AdsShare JS SDK

JavaScript SDK that reports events to AdsShare:

```
https://visit.adsshare.in/api/event-conversion?clickId={clickId}&event={eventName}&token={token}
```

No dependencies. Works in browsers, React Native and Node 18+.

## Usage

```js
import AdsShare from 'adsshare-tracking-sdk';

AdsShare.init({ token: 'YOUR_TOKEN' });

AdsShare.trackEvent('purchase');

// optional result
const sent = await AdsShare.trackEvent('purchase');
```

Straight in a page, without a bundler:

```html
<script type="module">
  import AdsShare from './src/index.js';
  AdsShare.init({ token: 'YOUR_TOKEN' });
  AdsShare.trackEvent('page_view');
</script>
```

## Where the click id comes from

`init` takes the first of these that exists:

1. `clickId` passed to `init`.
2. The page URL: `https://your.site/landing?clickId=abc123` (browser only).
3. The value saved in `localStorage` by an earlier visit.

A URL parameter with another name: `AdsShare.init({ token, clickIdParam: 'click_id' })`.

### React Native / hybrid apps

JavaScript cannot read the Play Store install referrer itself. Read it with a native module
(for example `react-native-play-install-referrer`) and hand it over:

```js
const clickId = AdsShare.extractClickId(installReferrer); // "utm_source=x&clickId=abc123" -> "abc123"
AdsShare.init({ token: 'YOUR_TOKEN', clickId });
```

There is no `localStorage` in React Native, so pass `clickId` on every app start
(keep it in AsyncStorage after the first read).

## Behaviour

- `trackEvent` never throws; it resolves to `true` or `false`.
- With no click id, nothing is sent and the result is `false`.
- Each event is one GET with no automatic retry, so an event is never counted twice.
- In a browser the request is cross-origin and sent in `no-cors` mode, so the server's answer
  cannot be read: `true` means the request was sent. In React Native and Node it means a 2xx answer.

## Test

```bash
npm test
```
