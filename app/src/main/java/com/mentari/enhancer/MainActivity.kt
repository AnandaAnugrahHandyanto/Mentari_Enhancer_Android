package com.mentari.enhancer

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ProgressBar
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.button.MaterialButton

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar

    companion object {
        private const val URL_MENTARI = "https://mentari.unpam.ac.id/"
        private const val URL_MYUNPAM = "https://my.unpam.ac.id/"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        webView.isFocusable = true
        webView.isFocusableInTouchMode = true
        progressBar = findViewById(R.id.progressBar)

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = true
            displayZoomControls = false
            allowFileAccess = true
        }

        webView.addJavascriptInterface(ChromeStorageBridge(this, webView), "AndroidStorage")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                return false
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                if (url != null && url.startsWith("https://mentari.unpam.ac.id") && view != null) {
                    view.evaluateJavascript(
                        """
                        (function() {
                            if (window.__mmAuthSniffer) return;
                            window.__mmAuthSniffer = true;
                            var origFetch = window.fetch;
                            if (origFetch) {
                                window.fetch = function(input, init) {
                                    try {
                                        var h = (init && init.headers) || (input && input.headers);
                                        var auth = null;
                                        if (h) {
                                            if (typeof h.get === 'function') {
                                                auth = h.get('Authorization') || h.get('authorization');
                                            } else {
                                                auth = h.Authorization || h.authorization;
                                            }
                                        }
                                        if (auth && String(auth).indexOf('Bearer ') === 0) {
                                            var tok = String(auth).slice(7);
                                            if (localStorage.getItem('mentari_auth_token') !== tok) {
                                                localStorage.setItem('mentari_auth_token', tok);
                                            }
                                        }
                                    } catch (e) {}
                                    return origFetch.apply(this, arguments);
                                };
                            }
                            var origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
                            XMLHttpRequest.prototype.setRequestHeader = function(k, v) {
                                try {
                                    if (String(k).toLowerCase() === 'authorization' && String(v).indexOf('Bearer ') === 0) {
                                        localStorage.setItem('mentari_auth_token', String(v).slice(7));
                                    }
                                } catch (e) {}
                                return origSetHeader.apply(this, arguments);
                            };
                        })();
                        """.trimIndent(),
                        null
                    )
                }
            }

            override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
                super.doUpdateVisitedHistory(view, url, isReload)
                if (url != null && view != null) {
                    ScriptInjector.injectForUrl(this@MainActivity, view, url)
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (url != null && view != null) {
                    ScriptInjector.injectForUrl(this@MainActivity, view, url)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress < 100) {
                    progressBar.visibility = View.VISIBLE
                    progressBar.progress = newProgress
                } else {
                    progressBar.visibility = View.GONE
                }
            }
        }

        val dock = findViewById<android.widget.LinearLayout>(R.id.floatingBottomDock)
        dock.background = android.graphics.drawable.GradientDrawable().apply {
            setColor(android.graphics.Color.parseColor("#CC1E293B"))
            cornerRadius = 72f
            setStroke(2, android.graphics.Color.parseColor("#33FFFFFF"))
        }

        dock.background = android.graphics.drawable.GradientDrawable().apply {
            setColor(android.graphics.Color.parseColor("#E61C1C1F"))
            cornerRadius = 56f
            setStroke(2, android.graphics.Color.parseColor("#2EFFFFFF"))
        }

        fun animateTap(view: View, action: () -> Unit) {
            view.animate().scaleX(0.90f).scaleY(0.90f).setDuration(75).withEndAction {
                view.animate()
                    .scaleX(1f)
                    .scaleY(1f)
                    .setDuration(180)
                    .setInterpolator(android.view.animation.OvershootInterpolator(1.6f))
                    .start()
                action()
            }.start()
        }

        val btnMentari = findViewById<MaterialButton>(R.id.btnMentari)
        val btnMyUnpam = findViewById<MaterialButton>(R.id.btnMyUnpam)
        val btnRefresh = findViewById<MaterialButton>(R.id.btnRefresh)

        fun setActiveDockTab(active: MaterialButton) {
            listOf(btnMentari, btnMyUnpam, btnRefresh).forEach { btn ->
                val isSelected = btn == active
                btn.setTextColor(
                    android.graphics.Color.parseColor(if (isSelected) "#F5F5F6" else "#9E9EA4")
                )
                btn.setBackgroundColor(
                    if (isSelected) android.graphics.Color.parseColor("#26FFFFFF")
                    else android.graphics.Color.TRANSPARENT
                )
            }
        }
        setActiveDockTab(btnMentari)

        btnMentari.setOnClickListener { v ->
            setActiveDockTab(btnMentari)
            animateTap(v) { webView.loadUrl(URL_MENTARI) }
        }
        btnMyUnpam.setOnClickListener { v ->
            setActiveDockTab(btnMyUnpam)
            animateTap(v) { webView.loadUrl(URL_MYUNPAM) }
        }
        btnRefresh.setOnClickListener { v ->
            animateTap(v) { webView.reload() }
        }

        findViewById<View>(R.id.tlClose).setOnClickListener { v ->
            animateTap(v) {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        }
        findViewById<View>(R.id.tlMin).setOnClickListener { v ->
            animateTap(v) {
                if (dock.visibility == View.VISIBLE) {
                    dock.animate().alpha(0f).translationY(24f).setDuration(180).withEndAction {
                        dock.visibility = View.GONE
                    }.start()
                } else {
                    dock.alpha = 0f
                    dock.translationY = 24f
                    dock.visibility = View.VISIBLE
                    dock.animate().alpha(1f).translationY(0f).setDuration(220)
                        .setInterpolator(android.view.animation.OvershootInterpolator(1.2f)).start()
                }
            }
        }
        findViewById<View>(R.id.tlMax).setOnClickListener { v ->
            animateTap(v) { webView.reload() }
        }
        findViewById<MaterialButton>(R.id.btnHub).setOnClickListener { v ->
            animateTap(v) { showNativeHubSheet() }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        webView.loadUrl(URL_MENTARI)
    }

    private fun showNativeHubSheet() {
        val sheet = com.google.android.material.bottomsheet.BottomSheetDialog(this)
        val prefs = getSharedPreferences("mentari_chrome_storage", MODE_PRIVATE)

        val root = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(android.graphics.Color.parseColor("#1C1C1F"))
                cornerRadii = floatArrayOf(48f, 48f, 48f, 48f, 0f, 0f, 0f, 0f)
                setStroke(2, android.graphics.Color.parseColor("#26FFFFFF"))
            }
            setPadding(44, 24, 44, 40)
        }

        val handle = View(this).apply {
            layoutParams = android.widget.LinearLayout.LayoutParams(96, 10).apply {
                gravity = android.view.Gravity.CENTER_HORIZONTAL
                bottomMargin = 20
            }
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(android.graphics.Color.parseColor("#555558"))
                cornerRadius = 10f
            }
        }
        val title = android.widget.TextView(this).apply {
            text = "Mentari Mod Hub • macOS"
            textSize = 17f
            setTextColor(android.graphics.Color.parseColor("#F5F5F6"))
            setTypeface(null, android.graphics.Typeface.BOLD)
            setPadding(0, 0, 0, 16)
        }

        val quickRow = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, 20)
        }
        fun addQuickTab(label: String, tabId: String) {
            val btn = MaterialButton(this).apply {
                text = label
                textSize = 11f
                setTextColor(android.graphics.Color.WHITE)
                setBackgroundColor(android.graphics.Color.parseColor("#1E293B"))
                cornerRadius = 24
                layoutParams = android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginEnd = 10
                }
                setOnClickListener {
                    sheet.dismiss()
                    webView.evaluateJavascript(
                        """
                        (function() {
                            if (window.toggleTokenPopup) {
                                var p = document.getElementById('token-runner-popup');
                                if (!p || p.classList.contains('collapsed')) window.toggleTokenPopup();
                                var t = document.querySelector('.token-tab[data-tab="$tabId"]');
                                if (t) t.click();
                            }
                        })();
                        """.trimIndent(),
                        null
                    )
                }
            }
            quickRow.addView(btn)
        }
        addQuickTab("Forum", "forum-data")
        addQuickTab("Mhs", "student-data")
        addQuickTab("Notif", "notifications")
        addQuickTab("Catatan", "notes-data")

        val swQuiz = com.google.android.material.switchmaterial.SwitchMaterial(this).apply {
            text = "Auto Selesai Kuis"
            setTextColor(android.graphics.Color.parseColor("#E2E8F0"))
            isChecked = prefs.getBoolean("native_auto_finish_quiz", false)
        }
        val swSurvey = com.google.android.material.switchmaterial.SwitchMaterial(this).apply {
            text = "Auto Isi Kuesioner"
            setTextColor(android.graphics.Color.parseColor("#E2E8F0"))
            isChecked = prefs.getBoolean("native_auto_fill_survey", false)
        }
        val swHaptic = com.google.android.material.switchmaterial.SwitchMaterial(this).apply {
            text = "Haptic Feedback"
            setTextColor(android.graphics.Color.parseColor("#E2E8F0"))
            isChecked = prefs.getBoolean("native_haptic_enabled", true)
        }
        val etGemini = android.widget.EditText(this).apply {
            hint = "Gemini API Key (opsional)"
            setHintTextColor(android.graphics.Color.parseColor("#64748B"))
            setTextColor(android.graphics.Color.parseColor("#F8FAFC"))
            setText(prefs.getString("geminiApiKey", "") ?: "")
            setSingleLine(true)
            setPadding(0, 20, 0, 20)
        }
        val etNotes = android.widget.EditText(this).apply {
            hint = "Catatan Pribadi..."
            setHintTextColor(android.graphics.Color.parseColor("#64748B"))
            setTextColor(android.graphics.Color.parseColor("#F8FAFC"))
            setText(prefs.getString("native_notes", "") ?: "")
            minLines = 2
            maxLines = 4
            setPadding(0, 12, 0, 16)
        }
        val btnSave = MaterialButton(this).apply {
            text = "Simpan Semua"
            setTextColor(android.graphics.Color.WHITE)
            setBackgroundColor(android.graphics.Color.parseColor("#4F46E5"))
            cornerRadius = 24
            setOnClickListener {
                val quizOn = swQuiz.isChecked
                val surveyOn = swSurvey.isChecked
                val hapticOn = swHaptic.isChecked
                val apiKey = etGemini.text.toString().trim()
                val notes = etNotes.text.toString()

                prefs.edit()
                    .putBoolean("native_auto_finish_quiz", quizOn)
                    .putBoolean("native_auto_fill_survey", surveyOn)
                    .putBoolean("native_haptic_enabled", hapticOn)
                    .putString("native_notes", notes)
                    .apply()
                if (apiKey.isNotEmpty()) {
                    prefs.edit().putString("geminiApiKey", apiKey).apply()
                }
                webView.evaluateJavascript(
                    """
                    (function() {
                        localStorage.setItem('auto_finish_quiz', '$quizOn');
                        localStorage.setItem('auto_fill_survey', '$surveyOn');
                        localStorage.setItem('mentari_haptic_enabled', '$hapticOn');
                    })();
                    """.trimIndent(),
                    null
                )
                sheet.dismiss()
            }
        }

        root.addView(handle)
        root.addView(title)
        root.addView(quickRow)
        root.addView(swQuiz)
        root.addView(swSurvey)
        root.addView(swHaptic)
        root.addView(etGemini)
        root.addView(etNotes)
        root.addView(btnSave)

        sheet.setContentView(root)
        sheet.show()
    }
}
