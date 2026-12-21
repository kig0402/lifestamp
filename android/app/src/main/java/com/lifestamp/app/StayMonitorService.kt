package com.lifestamp.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

data class ExcludedZone(
    val name: String,
    val lat: Double,
    val lng: Double,
    val radiusMeters: Float
)

data class StayAlertConfig(
    val enabled: Boolean,
    val dwellMinutes: Int,
    val categories: Set<String>,
    val kakaoRestKey: String,
    val excludedZones: List<ExcludedZone>
)

object StayAlertStore {
    private const val PREFS_NAME = "lifestamp_stay_alert_prefs"
    private const val KEY_CONFIG_JSON = "config_json"
    private const val KEY_HISTORY_JSON = "notified_history_json"
    private const val KEY_STAMPED_DATE = "today_stamped_date"
    private const val KEY_STAMPED_IDS = "today_stamped_ids"
    private const val COOLDOWN_MS = 6L * 60L * 60L * 1000L // 6 hours

    private fun todayIso(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date())

    fun saveConfigAndSyncService(context: Context, jsonStr: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_CONFIG_JSON, jsonStr)
            .apply()

        val cfg = loadConfig(context)
        if (cfg.enabled && cfg.kakaoRestKey.isNotBlank() && hasLocationPermission(context)) {
            startMonitorService(context)
        } else {
            stopMonitorService(context)
        }
    }

    fun restartServiceIfEnabled(context: Context) {
        val cfg = loadConfig(context)
        if (cfg.enabled && cfg.kakaoRestKey.isNotBlank() && hasLocationPermission(context)) {
            startMonitorService(context)
        }
    }

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    fun startMonitorService(context: Context) {
        val intent = Intent(context, StayMonitorService::class.java)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        } catch (_: Exception) {
        }
    }

    fun stopMonitorService(context: Context) {
        try {
            context.stopService(Intent(context, StayMonitorService::class.java))
        } catch (_: Exception) {
        }
    }

    fun loadConfig(context: Context): StayAlertConfig {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_CONFIG_JSON, null)
            ?: return StayAlertConfig(false, 10, setOf("카페", "음식점", "관광지", "문화", "사찰"), "", emptyList())

        return try {
            val obj = JSONObject(raw)
            val enabled = obj.optBoolean("enabled", false)
            val dwellMinutes = obj.optInt("dwellMinutes", 10).coerceIn(5, 120)
            val restKey = obj.optString("kakaoRestKey", "").trim()

            val cats = mutableSetOf<String>()
            val catArr = obj.optJSONArray("categories")
            if (catArr != null) {
                for (i in 0 until catArr.length()) {
                    val c = catArr.optString(i, "").trim()
                    if (c.isNotEmpty()) cats.add(c)
                }
            }
            if (cats.isEmpty()) {
                cats.addAll(listOf("카페", "음식점", "관광지", "문화", "사찰"))
            }

            val zones = mutableListOf<ExcludedZone>()
            val zoneArr = obj.optJSONArray("excludedZones")
            if (zoneArr != null) {
                for (i in 0 until zoneArr.length()) {
                    val z = zoneArr.optJSONObject(i) ?: continue
                    val lat = z.optDouble("lat", Double.NaN)
                    val lng = z.optDouble("lng", Double.NaN)
                    if (!lat.isNaN() && !lng.isNaN()) {
                        zones.add(
                            ExcludedZone(
                                name = z.optString("name", "제외구역"),
                                lat = lat,
                                lng = lng,
                                radiusMeters = z.optDouble("radius", 150.0).toFloat()
                            )
                        )
                    }
                }
            }

            StayAlertConfig(enabled, dwellMinutes, cats, restKey, zones)
        } catch (_: Exception) {
            StayAlertConfig(false, 10, setOf("카페", "음식점", "관광지", "문화", "사찰"), "", emptyList())
        }
    }

    fun saveTodayStampedFromSummary(context: Context, summaryJson: String) {
        try {
            val obj = JSONObject(summaryJson)
            val date = obj.optString("date", todayIso())
            val idsArr = obj.optJSONArray("todayPlaceIds") ?: JSONArray()
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_STAMPED_DATE, date)
                .putString(KEY_STAMPED_IDS, idsArr.toString())
                .apply()
        } catch (_: Exception) {
        }
    }

    fun isAlreadyStampedToday(context: Context, placeId: String): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val savedDate = prefs.getString(KEY_STAMPED_DATE, "") ?: ""
        if (savedDate != todayIso()) return false
        val rawIds = prefs.getString(KEY_STAMPED_IDS, "[]") ?: "[]"
        return try {
            val arr = JSONArray(rawIds)
            for (i in 0 until arr.length()) {
                val id = arr.optString(i, "")
                if (id == placeId || id == "kakao_$placeId") return true
            }
            false
        } catch (_: Exception) {
            false
        }
    }

    fun wasRecentlyNotified(context: Context, placeId: String): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_HISTORY_JSON, "{}") ?: "{}"
        return try {
            val obj = JSONObject(raw)
            val lastTs = obj.optLong(placeId, 0L)
            lastTs > 0L && (System.currentTimeMillis() - lastTs) < COOLDOWN_MS
        } catch (_: Exception) {
            false
        }
    }

    fun markNotified(context: Context, placeId: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_HISTORY_JSON, "{}") ?: "{}"
        val now = System.currentTimeMillis()
        val updated = JSONObject()
        try {
            val old = JSONObject(raw)
            val keys = old.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val ts = old.optLong(k, 0L)
                if (now - ts < COOLDOWN_MS * 2) {
                    updated.put(k, ts)
                }
            }
        } catch (_: Exception) {
        }
        updated.put(placeId, now)
        prefs.edit().putString(KEY_HISTORY_JSON, updated.toString()).apply()
    }
}

class StayMonitorService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var anchorLat: Double? = null
    private var anchorLng: Double? = null
    private var anchorStartMs: Long = 0L
    private var notifiedForCurrentAnchor: Boolean = false
    private var currentPollIntervalMs: Long = POLL_INTERVAL_NORMAL_MS

    private val pollRunnable = Runnable {
        runMonitorCycle()
    }

    private fun scheduleNextPoll(delayMs: Long) {
        handler.removeCallbacks(pollRunnable)
        handler.postDelayed(pollRunnable, delayMs)
    }

    private fun millisUntilQuietHoursEnd(): Long? {
        val now = Calendar.getInstance()
        val hour = now.get(Calendar.HOUR_OF_DAY)
        if (hour < QUIET_START_HOUR && hour >= QUIET_END_HOUR) {
            return null // Active daytime (06:00 ~ 22:59)
        }
        val nextWake = Calendar.getInstance().apply {
            if (hour >= QUIET_START_HOUR) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
            set(Calendar.HOUR_OF_DAY, QUIET_END_HOUR)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 5)
            set(Calendar.MILLISECOND, 0)
        }
        return (nextWake.timeInMillis - now.timeInMillis).coerceAtLeast(60_000L)
    }

    private fun runMonitorCycle() {
        val quietWaitMs = millisUntilQuietHoursEnd()
        if (quietWaitMs != null) {
            // Night pause (23:00 ~ 06:00): skip GPS/network lookup completely until 06:00
            resetAnchor()
            currentPollIntervalMs = POLL_INTERVAL_NORMAL_MS
            scheduleNextPoll(quietWaitMs)
            return
        }
        checkLocationOnce()
    }

    override fun onCreate() {
        super.onCreate()
        ensureChannels()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val cfg = StayAlertStore.loadConfig(this)
        if (!cfg.enabled || cfg.kakaoRestKey.isBlank() || !StayAlertStore.hasLocationPermission(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        val notif = buildForegroundNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIF_ID_FOREGROUND,
                    notif,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
                )
            } else {
                startForeground(NOTIF_ID_FOREGROUND, notif)
            }
        } catch (_: Exception) {
            stopSelf()
            return START_NOT_STICKY
        }

        handler.removeCallbacks(pollRunnable)
        handler.post(pollRunnable)
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(pollRunnable)
        ioExecutor.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun ensureChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (nm.getNotificationChannel(CHANNEL_BG_ID) == null) {
                val bgCh = NotificationChannel(
                    CHANNEL_BG_ID,
                    "체류 감지 상태",
                    NotificationManager.IMPORTANCE_MIN
                ).apply {
                    description = "장소 체류 자동 감지가 실행 중임을 표시합니다."
                    setShowBadge(false)
                }
                nm.createNotificationChannel(bgCh)
            }

            if (nm.getNotificationChannel(CHANNEL_POPUP_ID) == null) {
                val popupCh = NotificationChannel(
                    CHANNEL_POPUP_ID,
                    "장소 체류 스탬프 알림",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "특정 장소에 머물렀을 때 스탬프 찍기 팝업 알림을 표시합니다."
                    enableVibration(true)
                }
                nm.createNotificationChannel(popupCh)
            }
        }
    }

    private fun buildForegroundNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            this,
            2001,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_BG_ID)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("라이프 스탬프")
            .setContentText("장소 체류 자동 감지 실행 중")
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setContentIntent(pi)
            .build()
    }

    @SuppressLint("MissingPermission")
    private fun checkLocationOnce() {
        if (!StayAlertStore.hasLocationPermission(this)) {
            stopSelf()
            return
        }
        val lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager

        // Prefer low-power network provider first, fallback to GPS
        val provider = when {
            lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
            lm.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
            else -> null
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && provider != null) {
            try {
                lm.getCurrentLocation(provider, null, mainExecutor) { loc ->
                    val target = loc ?: getBestLastKnownLocation(lm)
                    if (target != null) {
                        processLocation(target)
                    } else {
                        scheduleNextPoll(currentPollIntervalMs)
                    }
                }
                return
            } catch (_: Exception) {
            }
        }

        val fallback = getBestLastKnownLocation(lm)
        if (fallback != null) {
            processLocation(fallback)
        } else {
            scheduleNextPoll(currentPollIntervalMs)
        }
    }

    @SuppressLint("MissingPermission")
    private fun getBestLastKnownLocation(lm: LocationManager): Location? {
        val providers = listOf(
            LocationManager.NETWORK_PROVIDER,
            LocationManager.GPS_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        )
        var best: Location? = null
        for (p in providers) {
            val l = try { lm.getLastKnownLocation(p) } catch (_: Exception) { null } ?: continue
            if (best == null || l.time > best.time) {
                best = l
            }
        }
        return best
    }

    private fun processLocation(location: Location) {
        val cfg = StayAlertStore.loadConfig(this)
        if (!cfg.enabled || cfg.kakaoRestKey.isBlank()) {
            stopSelf()
            return
        }

        val lat = location.latitude
        val lng = location.longitude

        // 1. Excluded Zone Check (Home / Work / Custom) -> relax polling to 20 minutes
        for (zone in cfg.excludedZones) {
            val dist = distanceMeters(lat, lng, zone.lat, zone.lng)
            if (dist <= zone.radiusMeters) {
                resetAnchor()
                currentPollIntervalMs = POLL_INTERVAL_EXCLUDED_MS
                scheduleNextPoll(currentPollIntervalMs)
                return
            }
        }

        // Outside excluded zones -> normal 3-minute polling
        currentPollIntervalMs = POLL_INTERVAL_NORMAL_MS

        val now = System.currentTimeMillis()
        val aLat = anchorLat
        val aLng = anchorLng

        if (aLat == null || aLng == null) {
            anchorLat = lat
            anchorLng = lng
            anchorStartMs = now
            notifiedForCurrentAnchor = false
            scheduleNextPoll(currentPollIntervalMs)
            return
        }

        val movedMeters = distanceMeters(aLat, aLng, lat, lng)
        if (movedMeters > STAY_RADIUS_METERS) {
            // User moved away -> reset anchor
            anchorLat = lat
            anchorLng = lng
            anchorStartMs = now
            notifiedForCurrentAnchor = false
            scheduleNextPoll(currentPollIntervalMs)
            return
        }

        // Still within stay radius (allow 30s timer tolerance so 10-min poll triggers on 2nd check)
        val dwellMs = (cfg.dwellMinutes * 60_000L - 30_000L).coerceAtLeast(60_000L)
        if (!notifiedForCurrentAnchor && (now - anchorStartMs) >= dwellMs) {
            notifiedForCurrentAnchor = true
            ioExecutor.execute {
                lookupAndNotifyIfMatched(cfg, lat, lng)
            }
        }

        scheduleNextPoll(currentPollIntervalMs)
    }

    private fun resetAnchor() {
        anchorLat = null
        anchorLng = null
        anchorStartMs = 0L
        notifiedForCurrentAnchor = false
    }

    private fun distanceMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Float {
        val out = FloatArray(1)
        Location.distanceBetween(lat1, lng1, lat2, lng2, out)
        return out[0]
    }

    private fun lookupAndNotifyIfMatched(cfg: StayAlertConfig, lat: Double, lng: Double) {
        val candidates = mutableListOf<Pair<Int, Pair<String, JSONObject>>>()

        val categoryCodeMap = mapOf(
            "카페" to "CE7",
            "음식점" to "FD6",
            "관광지" to "AT4",
            "문화" to "CT1"
        )

        for (cat in cfg.categories) {
            val code = categoryCodeMap[cat]
            if (code != null) {
                val url =
                    "https://dapi.kakao.com/v2/local/search/category.json?category_group_code=$code&x=$lng&y=$lat&radius=$PLACE_MATCH_RADIUS_METERS&sort=distance&size=3"
                fetchFirstKakaoPlace(url, cfg.kakaoRestKey)?.let { (dist, doc) ->
                    candidates.add(dist to (cat to doc))
                }
            } else if (cat == "사찰") {
                val q = URLEncoder.encode("사찰", "UTF-8")
                val url =
                    "https://dapi.kakao.com/v2/local/search/keyword.json?query=$q&x=$lng&y=$lat&radius=120&sort=distance&size=3"
                fetchFirstKakaoPlace(url, cfg.kakaoRestKey)?.let { (dist, doc) ->
                    candidates.add(dist to ("사찰" to doc))
                }
            }
        }

        if (candidates.isEmpty()) return

        // Pick closest place across selected categories
        val best = candidates.minByOrNull { it.first } ?: return
        val appCategory = best.second.first
        val doc = best.second.second
        val placeId = doc.optString("id", "").trim()
        val placeName = doc.optString("place_name", "").trim()
        if (placeId.isEmpty() || placeName.isEmpty()) return

        // Duplicate / already-stamped protection
        if (StayAlertStore.isAlreadyStampedToday(this, placeId)) return
        if (StayAlertStore.wasRecentlyNotified(this, placeId)) return

        StayAlertStore.markNotified(this, placeId)
        showStampPopupNotification(placeId, placeName, appCategory, cfg.dwellMinutes, doc)
    }

    private fun fetchFirstKakaoPlace(urlStr: String, restKey: String): Pair<Int, JSONObject>? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 8000
                setRequestProperty("Authorization", "KakaoAK $restKey")
            }
            if (conn.responseCode != 200) return null
            val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val docs = JSONObject(body).optJSONArray("documents") ?: return null
            if (docs.length() == 0) return null
            val first = docs.optJSONObject(0) ?: return null
            val dist = first.optString("distance", "9999").toIntOrNull() ?: 9999
            dist to first
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun showStampPopupNotification(
        placeId: String,
        placeName: String,
        category: String,
        dwellMinutes: Int,
        placeDoc: JSONObject
    ) {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            action = "com.lifestamp.app.ACTION_STAY_STAMP_$placeId"
            putExtra("open_stamp_place", placeDoc.toString())
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP
        }

        val reqCode = 3000 + (placeId.hashCode() and 0x0FFF)
        val pi = PendingIntent.getActivity(
            this,
            reqCode,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(this, CHANNEL_POPUP_ID)
            .setSmallIcon(android.R.drawable.ic_menu_myplaces)
            .setContentTitle("📍 $placeName ($category)")
            .setContentText("${dwellMinutes}분 이상 머무르셨네요. 스탬프를 찍을까요?")
            .setStyle(
                NotificationCompat.BigTextStyle()
                    .bigText("${dwellMinutes}분 이상 머무르셨네요. 탭해서 바로 스탬프를 찍어보세요!")
            )
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setContentIntent(pi)
            .build()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(reqCode, notif)
    }

    companion object {
        private const val CHANNEL_BG_ID = "lifestamp_stay_monitor_bg"
        private const val CHANNEL_POPUP_ID = "lifestamp_stay_alert_popup"
        private const val NOTIF_ID_FOREGROUND = 2001
        private const val POLL_INTERVAL_NORMAL_MS = 10L * 60L * 1000L // 10 minutes
        private const val POLL_INTERVAL_EXCLUDED_MS = 20L * 60L * 1000L // 20 minutes (Home/Work)
        private const val QUIET_START_HOUR = 23 // 23:00
        private const val QUIET_END_HOUR = 6    // 06:00
        private const val STAY_RADIUS_METERS = 70f
        private const val PLACE_MATCH_RADIUS_METERS = 60
    }
}
