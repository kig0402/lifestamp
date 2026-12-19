package com.lifestamp.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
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
    private val paperBg = Color.parseColor("#FAF8F5")
    private val whiteBg = Color.parseColor("#FFFFFF")
    private val darkBg = Color.parseColor("#141312")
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

        val initialTab = intent?.getStringExtra("open_tab")
        val initialUrl = if (initialTab in listOf("map", "book", "calendar", "stats")) {
            "${appUrl}?tab=$initialTab"
        } else {
            appUrl
        }
        webView.loadUrl(initialUrl)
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
