package com.adsshare.tracking

/** Result of one [AdsShare.trackEvent] call. Invoked on the main thread. */
fun interface EventCallback {
    /** @param success true when the tracking server answered with a 2xx status. */
    fun onResult(success: Boolean)
}
