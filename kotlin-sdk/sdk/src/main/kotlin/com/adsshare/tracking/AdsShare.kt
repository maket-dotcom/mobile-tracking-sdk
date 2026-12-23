package com.adsshare.tracking

import android.content.Context
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * AdsShare event tracking.
 *
 * ```
 * // Application.onCreate()
 * AdsShare.init(this, "YOUR_TOKEN")
 *
 * // anywhere, any thread
 * AdsShare.trackEvent("purchase")
 * ```
 *
 * The clickId is read once from the Play install referrer and saved on the device.
 * Events tracked before it is known are held and sent as soon as it is.
 */
object AdsShare {

    private const val TAG = "AdsShare"
    private const val PREFS = "adsshare_tracking"
    private const val KEY_CLICK_ID = "click_id"
    private const val KEY_REFERRER_READ = "referrer_read"
    private const val DEFAULT_REFERRER_KEY = "clickId"
    private const val TIMEOUT_MS = 10_000

    private class Pending(val eventName: String, val callback: EventCallback?)

    private val lock = Any()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newSingleThreadExecutor { runnable ->
        Thread(runnable, "adsshare-tracking").apply { isDaemon = true }
    }

    private var token: String? = null
    private var prefs: SharedPreferences? = null
    private var clickId: String? = null
    private var clickIdResolved = false
    private val pending = ArrayList<Pending>()

    /**
     * Call once, in `Application.onCreate()`.
     *
     * @param token your AdsShare token, sent with every event.
     * @param referrerKey name of the install-referrer parameter that carries the click id.
     */
    @JvmStatic
    @JvmOverloads
    fun init(context: Context, token: String, referrerKey: String = DEFAULT_REFERRER_KEY) {
        val appContext = context.applicationContext
        synchronized(lock) {
            this.token = token
            if (prefs != null) return // already initialised, only the token is refreshed
            prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        }
        executor.execute { loadClickId(appContext, referrerKey) }
    }

    /**
     * Hits `/api/event-conversion?clickId=..&event=[eventName]&token=..`.
     * Safe to call from any thread; the request runs in the background.
     *
     * @param callback optional, told on the main thread whether the server accepted the event.
     */
    @JvmStatic
    @JvmOverloads
    fun trackEvent(eventName: String, callback: EventCallback? = null) {
        val event = Pending(eventName, callback)
        synchronized(lock) {
            if (token == null) {
                Log.e(TAG, "trackEvent(\"$eventName\") ignored: call AdsShare.init() first")
                report(callback, false)
                return
            }
            if (!clickIdResolved) {
                pending.add(event)
                return
            }
        }
        executor.execute { send(event) }
    }

    /** The click id this install was attributed to, or null if unknown (yet) or organic. */
    @JvmStatic
    fun getClickId(): String? = synchronized(lock) { clickId }

    /**
     * Sets the click id by hand, replacing the one from the install referrer.
     * Meant for testing: a sideloaded build has no Play install referrer.
     */
    @JvmStatic
    fun setClickId(clickId: String) {
        synchronized(lock) {
            prefs?.edit()?.putString(KEY_CLICK_ID, clickId)?.putBoolean(KEY_REFERRER_READ, true)?.apply()
        }
        resolveClickId(clickId)
    }

    // ---- click id ----------------------------------------------------------------------------

    private fun loadClickId(context: Context, referrerKey: String) {
        val prefs = synchronized(lock) { prefs } ?: return
        val saved = prefs.getString(KEY_CLICK_ID, null)
        if (saved != null || prefs.getBoolean(KEY_REFERRER_READ, false)) {
            resolveClickId(saved)
            return
        }
        readInstallReferrer(context, referrerKey, prefs)
    }

    private fun readInstallReferrer(context: Context, referrerKey: String, prefs: SharedPreferences) {
        try {
            val client = InstallReferrerClient.newBuilder(context).build()
            client.startConnection(object : InstallReferrerStateListener {
                override fun onInstallReferrerSetupFinished(responseCode: Int) {
                    var found: String? = null
                    // Play answered for good (with or without a referrer): do not ask again.
                    var final = responseCode == InstallReferrerClient.InstallReferrerResponse.FEATURE_NOT_SUPPORTED
                    if (responseCode == InstallReferrerClient.InstallReferrerResponse.OK) {
                        try {
                            found = TrackingUrl.extractClickId(client.installReferrer.installReferrer, referrerKey)
                            final = true
                        } catch (e: Exception) {
                            Log.w(TAG, "Could not read the install referrer", e)
                        }
                    } else {
                        Log.w(TAG, "Install referrer unavailable, response code $responseCode")
                    }
                    try {
                        client.endConnection()
                    } catch (ignored: Exception) {
                    }
                    if (final) {
                        prefs.edit().putString(KEY_CLICK_ID, found).putBoolean(KEY_REFERRER_READ, true).apply()
                    }
                    resolveClickId(found)
                }

                override fun onInstallReferrerServiceDisconnected() {
                    // Never answered: give up for this launch, try again on the next one.
                    resolveClickId(null)
                }
            })
        } catch (e: Exception) {
            Log.w(TAG, "Could not connect to the install referrer service", e)
            resolveClickId(null)
        }
    }

    /** Records the click id (null = none) and sends every event that was waiting for it. */
    private fun resolveClickId(value: String?) {
        val waiting: List<Pending>
        synchronized(lock) {
            if (clickIdResolved && value == null) return
            clickId = value
            clickIdResolved = true
            waiting = ArrayList(pending)
            pending.clear()
        }
        for (event in waiting) executor.execute { send(event) }
    }

    // ---- request -----------------------------------------------------------------------------

    private fun send(event: Pending) {
        val token: String?
        val clickId: String?
        synchronized(lock) {
            token = this.token
            clickId = this.clickId
        }
        if (token == null || clickId == null) {
            Log.w(TAG, "Event \"${event.eventName}\" not sent: this install has no clickId")
            report(event.callback, false)
            return
        }

        var success = false
        var connection: HttpURLConnection? = null
        try {
            connection = URL(TrackingUrl.build(clickId, event.eventName, token)).openConnection() as HttpURLConnection
            connection.requestMethod = "GET"
            connection.connectTimeout = TIMEOUT_MS
            connection.readTimeout = TIMEOUT_MS
            val status = connection.responseCode
            success = status in 200..299
            if (!success) Log.w(TAG, "Event \"${event.eventName}\" rejected: HTTP $status")
        } catch (e: Exception) {
            Log.w(TAG, "Event \"${event.eventName}\" failed", e)
        } finally {
            connection?.disconnect()
        }
        report(event.callback, success)
    }

    private fun report(callback: EventCallback?, success: Boolean) {
        if (callback != null) mainHandler.post { callback.onResult(success) }
    }
}
