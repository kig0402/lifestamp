package com.lifestamp.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.location.Location
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import org.json.JSONObject
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var rootContainer: FrameLayout
    private val appUrl = "https://kig0402.github.io/lifestamp/"
    private val paperBg = Color.parseColor("#EFE6D5")
    private val whiteBg = Color.parseColor("#F4F6F9")
    private val darkBg = Color.parseColor("#0F141A")
    private var currentThemeId = "paper"

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private val filePickerLauncher = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        val cb = fileUploadCallback
        fileUploadCallback = null
        if (uri != null) cb?.onReceiveValue(arrayOf(uri)) else cb?.onReceiveValue(null)
    }

    private var geoOrigin: String? = null
    private var geoCallback: GeolocationPermissions.Callback? = null
    private val locationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
            val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
            geoCallback?.invoke(geoOrigin, granted, false)
            geoOrigin = null
            geoCallback = null
        }

    private val notifPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }

    private val bgLocationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            StayAlertStore.restartServiceIfEnabled(this)
        }

    private val stayPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { _ ->
            if (StayAlertStore.hasLocationPermission(this)) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
                    ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.ACCESS_BACKGROUND_LOCATION
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    bgLocationPermissionLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                } else {
                    StayAlertStore.restartServiceIfEnabled(this)
                }
            }
        }

    private var pendingStampPlaceJson: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        window.statusBarColor = paperBg
        @Suppress("DEPRECATION")
        window.navigationBarColor = paperBg

        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = true
        insetsController.isAppearanceLightNavigationBars = true

        val root = FrameLayout(this).apply {
            setBackgroundColor(if (isSystemNightMode()) darkBg else paperBg)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        rootContainer = root

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(paperBg)
            overScrollMode = WebView.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                setGeolocationEnabled(true)
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
                builtInZoomControls = false
                displayZoomControls = false
                setSupportZoom(false)
            }

            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            webChromeClient = object : WebChromeClient() {
                override fun onGeolocationPermissionsShowPrompt(
                    origin: String?,
                    callback: GeolocationPermissions.Callback?
                ) {
                    val hasFine = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.ACCESS_FINE_LOCATION
                    ) == PackageManager.PERMISSION_GRANTED
                    val hasCoarse = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    ) == PackageManager.PERMISSION_GRANTED

                    if (hasFine || hasCoarse) {
                        callback?.invoke(origin, true, false)
                    } else {
                        geoOrigin = origin
                        geoCallback = callback
                        locationPermissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                            )
                        )
                    }
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    fileUploadCallback?.onReceiveValue(null)
                    fileUploadCallback = filePathCallback
                    filePickerLauncher.launch("*/*")
                    return true
                }
            }

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    if (uri.host == "kig0402.github.io" || uri.host?.endsWith("firebaseapp.com") == true) {
                        return false
                    }
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                    }
                    return true
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    val pending = pendingStampPlaceJson
                    if (!pending.isNullOrBlank()) {
                        pendingStampPlaceJson = null
                        deliverStampPlaceToWeb(pending)
                    }
                }
            }
        }

        root.addView(webView)
        setContentView(root)

        webView.addJavascriptInterface(DownloadBridge(), "LifeStampAndroid")

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val sysBars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(sysBars.left, sysBars.top, sysBars.right, sysBars.bottom)
            insets
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val closeModalJs = """
                    (function() {
                      if (typeof window.__lifestampCloseModal === 'function') {
                        return window.__lifestampCloseModal();
                      }
                      return 'none';
                    })();
                """.trimIndent()
                webView.evaluateJavascript(closeModalJs) { result ->
                    if (result != "\"closed\"") {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            finish()
                        }
                    }
                }
            }
        })

        pendingStampPlaceJson = intent?.getStringExtra("open_stamp_place")
        val initialTab = intent?.getStringExtra("open_tab")
        val initialUrl = if (initialTab in listOf("map", "book", "calendar", "stats")) {
            "${appUrl}?tab=$initialTab"
        } else {
            appUrl
        }
        webView.loadUrl(initialUrl)
        StayAlertStore.restartServiceIfEnabled(this)
    }

    private fun deliverStampPlaceToWeb(placeJson: String) {
        val quoted = JSONObject.quote(placeJson)
        val js = "if (typeof window.__lifestampOpenStampPlace === 'function') { window.__lifestampOpenStampPlace($quoted); }"
        webView.postDelayed({
            webView.evaluateJavascript(js, null)
        }, 250)
    }

    private fun isSystemNightMode(): Boolean {
        val mask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return mask == Configuration.UI_MODE_NIGHT_YES
    }

    private fun applySystemBars(themeId: String) {
        currentThemeId = themeId
        val isDark = when (themeId) {
            "dark" -> true
            "auto" -> isSystemNightMode()
            else -> false
        }
        val bgColor = when {
            isDark -> darkBg
            themeId == "white" -> whiteBg
            else -> paperBg
        }
        @Suppress("DEPRECATION")
        window.statusBarColor = bgColor
        @Suppress("DEPRECATION")
        window.navigationBarColor = bgColor
        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = !isDark
        insetsController.isAppearanceLightNavigationBars = !isDark
        if (::rootContainer.isInitialized) {
            rootContainer.setBackgroundColor(bgColor)
        }
        if (::webView.isInitialized) {
            webView.setBackgroundColor(bgColor)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val nightNow = (newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        if (currentThemeId == "auto") {
            applySystemBars("auto")
        }
        if (::webView.isInitialized) {
            webView.evaluateJavascript(
                "if (typeof window.__onNativeThemeChange === 'function') { window.__onNativeThemeChange($nightNow); }",
                null
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val stampPlace = intent.getStringExtra("open_stamp_place")
        if (!stampPlace.isNullOrBlank()) {
            deliverStampPlaceToWeb(stampPlace)
            return
        }
        val tab = intent.getStringExtra("open_tab")
        if (tab in listOf("map", "book", "calendar", "stats")) {
            val js = "if (typeof window.__lifestampOpenTab === 'function') { window.__lifestampOpenTab('$tab'); }"
            webView.evaluateJavascript(js, null)
        }
    }

    inner class DownloadBridge {
        @JavascriptInterface
        fun isSystemDark(): Boolean {
            return isSystemNightMode()
        }

        @JavascriptInterface
        fun setAppTheme(themeId: String) {
            runOnUiThread {
                applySystemBars(themeId)
            }
        }

        @JavascriptInterface
        fun syncWidgetSummary(jsonStr: String) {
            runOnUiThread {
                LifeStampWidgetProvider.saveAndRefresh(this@MainActivity, jsonStr)
                StayAlertStore.saveTodayStampedFromSummary(this@MainActivity, jsonStr)
            }
        }

        @JavascriptInterface
        fun syncStayAlertConfig(jsonStr: String) {
            runOnUiThread {
                StayAlertStore.saveConfigAndSyncService(this@MainActivity, jsonStr)
            }
        }

        @JavascriptInterface
        fun requestStayAlertPermissions() {
            runOnUiThread {
                val perms = mutableListOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    perms.add(Manifest.permission.POST_NOTIFICATIONS)
                }
                stayPermissionLauncher.launch(perms.toTypedArray())
            }
        }

        @JavascriptInterface
        @SuppressLint("MissingPermission")
        fun getLastKnownLocationJson(): String {
            if (!StayAlertStore.hasLocationPermission(this@MainActivity)) return "{}"
            val lm = getSystemService(LOCATION_SERVICE) as LocationManager
            val providers = listOf(
                LocationManager.GPS_PROVIDER,
                LocationManager.NETWORK_PROVIDER,
                LocationManager.PASSIVE_PROVIDER
            )
            var best: Location? = null
            for (p in providers) {
                val l = try { lm.getLastKnownLocation(p) } catch (_: Exception) { null } ?: continue
                if (best == null || l.time > best.time) best = l
            }
            return if (best != null) {
                JSONObject().apply {
                    put("lat", best.latitude)
                    put("lng", best.longitude)
                }.toString()
            } else {
                "{}"
            }
        }

        @JavascriptInterface
        fun reloadLatest() {
            runOnUiThread {
                webView.clearCache(true)
                webView.loadUrl(appUrl)
            }
        }

        @JavascriptInterface
        fun syncReminders(jsonStr: String) {
            runOnUiThread {
                ReminderScheduler.ensureChannel(this@MainActivity)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    jsonStr.trim() != "[]" &&
                    ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
                ReminderScheduler.saveAndScheduleAll(this@MainActivity, jsonStr)
            }
        }

        /**
         * 매월 1일 자동백업(JSON) 덮어쓰기 저장: Download/<folder>/<fileName>
         * - Android 10+ (API 29+): MediaStore.Downloads 에서 같은 RELATIVE_PATH·DISPLAY_NAME 항목을 먼저 삭제한 뒤
         *   IS_PENDING 으로 새로 만들어 쓴다 → OS 가 "(1)" 사본을 만들지 않고 항상 최신 1벌만 남는다.
         * - Android 9 이하: 공용 Downloads/<folder> 직접 덮어쓰기(권한 없으면 앱 전용 폴더로 폴백).
         * 반환값: "ok" 또는 실패 사유 문자열
         */
        @JavascriptInterface
        fun saveBackupJSON(folder: String, fileName: String, content: String): String {
            return try {
                val cleanFolder = folder.trim().replace(Regex("[^A-Za-z0-9_-]"), "").ifBlank { "LifeStamp" }
                val safeName = fileName.trim().replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "lifestamp-latest-backup.json" }
                val bytes = content.toByteArray(Charsets.UTF_8)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val relPath = Environment.DIRECTORY_DOWNLOADS + "/" + cleanFolder + "/"
                    // 1) 같은 이름의 기존 항목(이 앱이 만든 것) 제거 → 덮어쓰기
                    try {
                        val sel = MediaStore.Downloads.RELATIVE_PATH + " = ? AND " + MediaStore.Downloads.DISPLAY_NAME + " = ?"
                        contentResolver.delete(MediaStore.Downloads.EXTERNAL_CONTENT_URI, sel, arrayOf(relPath, safeName))
                    } catch (_: Exception) {
                    }
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                        put(MediaStore.Downloads.MIME_TYPE, "application/json")
                        put(MediaStore.Downloads.RELATIVE_PATH, relPath)
                        put(MediaStore.Downloads.IS_PENDING, 1)
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                        ?: return "파일을 만들 수 없어요"
                    val ok = try {
                        contentResolver.openOutputStream(uri)?.use { out ->
                            out.write(bytes)
                            true
                        } ?: false
                    } catch (_: Exception) {
                        false
                    }
                    if (ok) {
                        val done = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
                        contentResolver.update(uri, done, null, null)
                        "ok"
                    } else {
                        try { contentResolver.delete(uri, null, null) } catch (_: Exception) {}
                        "파일에 쓸 수 없어요"
                    }
                } else {
                    val granted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.WRITE_EXTERNAL_STORAGE
                    ) == PackageManager.PERMISSION_GRANTED
                    @Suppress("DEPRECATION")
                    val baseDir = if (granted) {
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                    } else {
                        getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
                    }
                    val dir = java.io.File(baseDir, cleanFolder)
                    if (!dir.exists()) dir.mkdirs()
                    java.io.File(dir, safeName).writeBytes(bytes)
                    "ok"
                }
            } catch (e: Exception) {
                e.message ?: "알 수 없는 오류"
            }
        }

        @JavascriptInterface
        fun saveToDownloads(fileName: String, content: String): String {
            return try {
                val safeName = fileName.replace(Regex("[\\\\/:*?\"<>|]"), "_")
                val bytes = content.toByteArray(Charsets.UTF_8)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, safeName)
                        put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                        ?: return "파일을 만들 수 없어요"
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                        ?: return "파일에 쓸 수 없어요"
                } else {
                    @Suppress("DEPRECATION")
                    val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                    dir.mkdirs()
                    java.io.File(dir, safeName).writeBytes(bytes)
                }
                "ok"
            } catch (e: Exception) {
                e.message ?: "알 수 없는 오류"
            }
        }
    }
}
