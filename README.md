# mobile-tracking-sdk

- [kotlin-sdk](kotlin-sdk/) — Android (Kotlin) SDK for AdsShare event tracking
- [js-sdk](js-sdk/) — JavaScript SDK (browser, React Native, Node)

## Click ID / Referrer Convention

| Input | `kotlin-sdk` | `js-sdk` | Notes |
| --- | --- | --- | --- |
| Play Store bare referrer `referrer=c{clickId}` | Omits single leading `c` (`c123` → `123`, `cc123` → `c123`) | Omits single leading `c` in `extractClickId(referrer)` | Google Play strips `referrer=` and hands the app the bare string |
| `key=value` referrer / URL query (`?clickId=cat123`, `utm_source=x&clickId=abc`) | Keeps value as-is (`c` is **not** stripped) | Keeps value as-is (`c` is **not** stripped) | Prevents corrupting real click IDs that start with `c` |
| Browser `AdsShare.init()` | N/A | Reads `location.search` + `localStorage` | Does **not** read `document.referrer`; `?debug` or URLs without `?` return `null` |
| Organic Play Store referrer `utm_source=google-play&utm_medium=organic` | `null` (nothing sent) | `null` (nothing sent) | Contains `=` without the `clickId` key |
