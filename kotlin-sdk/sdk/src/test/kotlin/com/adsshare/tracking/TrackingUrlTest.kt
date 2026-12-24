package com.adsshare.tracking

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TrackingUrlTest {

    @Test
    fun readsClickIdFromReferrer() {
        assertEquals("abc123", TrackingUrl.extractClickId("utm_source=adsshare&clickId=abc123", "clickId"))
    }

    @Test
    fun keyMatchIgnoresCaseAndDecodesValue() {
        assertEquals("a b/c", TrackingUrl.extractClickId("clickid=a%20b%2Fc&utm_medium=cpi", "clickId"))
    }

    @Test
    fun bareReferrerIsTheClickId() {
        assertEquals("abc123", TrackingUrl.extractClickId("abc123", "clickId"))
    }

    @Test
    fun bareReferrerOmitsSingleLeadingC() {
        assertEquals("abc123", TrackingUrl.extractClickId("cabc123", "clickId"))
        assertEquals("12345", TrackingUrl.extractClickId("c12345", "clickId"))
        assertEquals("c123", TrackingUrl.extractClickId("cc123", "clickId"))
        assertNull(TrackingUrl.extractClickId("c", "clickId"))
        assertNull(TrackingUrl.extractClickId("c   ", "clickId"))
    }

    @Test
    fun organicInstallHasNoClickId() {
        assertNull(TrackingUrl.extractClickId("utm_source=google-play&utm_medium=organic", "clickId"))
        assertNull(TrackingUrl.extractClickId("clickId=", "clickId"))
        assertNull(TrackingUrl.extractClickId(null, "clickId"))
        assertNull(TrackingUrl.extractClickId("", "clickId"))
    }

    @Test
    fun buildsEncodedUrl() {
        assertEquals(
            "https://visit.adsshare.in/api/event-conversion?clickId=abc123&event=first+purchase&token=t%26k",
            TrackingUrl.build("abc123", "first purchase", "t&k"),
        )
    }
}
