package com.adsshare.tracking

import java.net.URLDecoder
import java.net.URLEncoder

/** Pure helpers: reading the clickId out of the install referrer and building the event URL. */
internal object TrackingUrl {

    const val ENDPOINT = "https://visit.adsshare.in/api/event-conversion"

    /**
     * Finds [key] in a Play install referrer such as `utm_source=x&clickId=abc123`.
     * A referrer with no `key=value` pairs at all is taken to be the click id itself,
     * omitting a single leading `c` prefix if present (`c{clickId}` -> `{clickId}`).
     * Returns null when there is no click id (for example an organic install).
     */
    fun extractClickId(referrer: String?, key: String): String? {
        val raw = referrer?.trim().orEmpty()
        if (raw.isEmpty()) return null
        if (!raw.contains('=')) return decode(raw).removePrefix("c").ifBlank { null }

        for (pair in raw.split('&')) {
            val separator = pair.indexOf('=')
            if (separator <= 0) continue
            if (decode(pair.substring(0, separator)).equals(key, ignoreCase = true)) {
                return decode(pair.substring(separator + 1)).ifBlank { null }
            }
        }
        return null
    }

    fun build(clickId: String, eventName: String, token: String): String =
        "$ENDPOINT?clickId=${encode(clickId)}&event=${encode(eventName)}&token=${encode(token)}"

    private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

    private fun decode(value: String): String = try {
        URLDecoder.decode(value, "UTF-8")
    } catch (e: IllegalArgumentException) {
        value
    }
}
