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

        findViewById<MaterialButton>(R.id.btnMentari).setOnClickListener {
            webView.loadUrl(URL_MENTARI)
        }
        findViewById<MaterialButton>(R.id.btnMyUnpam).setOnClickListener {
            webView.loadUrl(URL_MYUNPAM)
        }
        findViewById<MaterialButton>(R.id.btnRefresh).setOnClickListener {
            webView.reload()
        }
        findViewById<MaterialButton>(R.id.btnSettings).setOnClickListener {
            showNativeSettingsDialog()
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

    private fun showNativeSettingsDialog() {
        val prefs = getSharedPreferences("mentari_chrome_storage", MODE_PRIVATE)
        val container = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding(48, 32, 48, 16)
        }

        val swQuiz = com.google.android.material.switchmaterial.SwitchMaterial(this).apply {
            text = "Auto Selesai Kuis"
            isChecked = prefs.getBoolean("native_auto_finish_quiz", false)
        }
        val swSurvey = com.google.android.material.switchmaterial.SwitchMaterial(this).apply {
            text = "Auto Isi Kuesioner"
            isChecked = prefs.getBoolean("native_auto_fill_survey", false)
        }
        val swHaptic = com.google.android.material.switchmaterial.SwitchMaterial(this).apply {
            text = "Haptic Feedback"
            isChecked = prefs.getBoolean("native_haptic_enabled", true)
        }
        val etGemini = android.widget.EditText(this).apply {
            hint = "Gemini API Key (opsional)"
            setText(prefs.getString("geminiApiKey", "") ?: "")
            setSingleLine(true)
        }

        container.addView(swQuiz)
        container.addView(swSurvey)
        container.addView(swHaptic)
        container.addView(etGemini)

        com.google.android.material.dialog.MaterialAlertDialogBuilder(this)
            .setTitle("Pengaturan Mentari Enhancer")
            .setView(container)
            .setPositiveButton("Simpan") { _, _ ->
                val quizOn = swQuiz.isChecked
                val surveyOn = swSurvey.isChecked
                val hapticOn = swHaptic.isChecked
                val apiKey = etGemini.text.toString().trim()

                prefs.edit()
                    .putBoolean("native_auto_finish_quiz", quizOn)
                    .putBoolean("native_auto_fill_survey", surveyOn)
                    .putBoolean("native_haptic_enabled", hapticOn)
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
            }
            .setNegativeButton("Tutup", null)
            .show()
    }
}
