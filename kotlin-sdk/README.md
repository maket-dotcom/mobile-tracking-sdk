# AdsShare Kotlin SDK

Kotlin (Android) SDK that reports in-app events to AdsShare:

```
https://visit.adsshare.in/api/event-conversion?clickId={clickId}&event={eventName}&token={token}
```

- `token` — given once in `AdsShare.init()`.
- `event` — the string passed to `AdsShare.trackEvent()`.
- `clickId` — read once from the Play Store install referrer (`referrer=c{clickId}` with leading `c` omitted, bare `referrer={clickId}`, or `key=value` with default key `clickId`) and saved on the device.

## Usage

```kotlin
class MyApp : Application() {
    override fun onCreate() {
        super.onCreate()
        AdsShare.init(this, "YOUR_TOKEN")
    }
}

// anywhere, any thread
AdsShare.trackEvent("purchase")

// optional result, delivered on the main thread
AdsShare.trackEvent("purchase") { success -> Log.d("App", "sent: $success") }
```

The Play Store link of the campaign has to carry the click id in its referrer:

```
https://play.google.com/store/apps/details?id=com.your.app&referrer=c{clickId}
```

Or as a `key=value` pair:

```
https://play.google.com/store/apps/details?id=com.your.app&referrer=clickId%3D{clickId}
```

For bare referrers without `=`, a single leading `c` prefix is omitted automatically (`cabc123` → `abc123`, `cc123` → `c123`, `c` → `null`). `key=value` referrers (e.g. `clickId=cat123`) keep their value untouched without stripping `c`. Organic Play Store installs (`utm_source=google-play&utm_medium=organic`) contain `=` without the configured key and resolve to `null`.

If the referrer uses another key, pass it: `AdsShare.init(this, "YOUR_TOKEN", referrerKey = "click_id")`.

## Behaviour

- Events tracked before the referrer has been read are held and sent once the click id is known.
- An install with no click id (organic) sends nothing; the callback gets `false`.
- Each event is one GET with no automatic retry, so an event is never counted twice.
- Sideloaded builds have no install referrer. To test, call `AdsShare.setClickId("test-click-id")` after `init`.

## Build

Run from this folder (`kotlin-sdk`):

```bash
./gradlew :sdk:assembleRelease
```

The AAR is written to `sdk/build/outputs/aar/sdk-release.aar`. An app using the AAR file directly
also needs `implementation("com.android.installreferrer:installreferrer:2.2")`.
