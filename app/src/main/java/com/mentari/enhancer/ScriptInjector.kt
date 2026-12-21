package com.mentari.enhancer

import android.content.Context
import android.webkit.WebView

/**
 * Injects the Chrome extension polyfill and URL-matched content scripts
 * into the active WebView.
 */
object ScriptInjector {

    private val chromePolyfill = """
        (function() {
            if (window.__mentariAndroidPolyfill) return;
            window.__mentariAndroidPolyfill = true;

            window.chrome = window.chrome || {};
            window.chrome.runtime = window.chrome.runtime || {
                lastError: null,
                getURL: function(path) {
                    return 'file:///android_asset/' + path.replace(/^\/+/, '');
                },
                sendMessage: function(message, callback) {
                    var cb = typeof message === 'function' ? message : callback;
                    var msg = typeof message === 'object' && message !== null ? message : {};
                    var res = { ok: true };
                    if (msg.type === 'MM_CHECK_SESSION') {
                        var activated = false;
                        try {
                            var stored = JSON.parse(AndroidStorage.getItems('["mm_activated"]') || '{}');
                            activated = stored.mm_activated === true || stored.mm_activated === 'true';
                        } catch (e) {}
                        res = { ok: activated };
                    } else if (msg.type === 'MM_ACTIVATE') {
                        try {
                            AndroidStorage.setItems(JSON.stringify({
                                mm_activated: true,
                                mm_activation_key: msg.activationKey || ''
                            }));
                        } catch (e) {}
                        res = { ok: true };
                    } else if (msg.type === 'MM_GET_GEMINI_KEY_STATUS') {
                        var hasKey = false;
                        try {
                            var storedKey = JSON.parse(AndroidStorage.getItems('["geminiApiKey"]') || '{}');
                            hasKey = !!storedKey.geminiApiKey;
                        } catch (e) {}
                        res = { ok: true, hasKey: hasKey };
                    }
                    if (typeof cb === 'function') {
                        try { cb(res); } catch (e) {}
                    }
                    return Promise.resolve(res);
                },
                onMessage: { addListener: function() {} }
            };

            window.chrome.storage = window.chrome.storage || {};
            window.chrome.storage.local = {
                get: function(keys, callback) {
                    var res = {};
                    try {
                        var raw = AndroidStorage.getItems(JSON.stringify(keys === undefined ? null : keys));
                        res = JSON.parse(raw || '{}');
                    } catch (e) {}
                    if (typeof callback === 'function') callback(res);
                    return Promise.resolve(res);
                },
                set: function(items, callback) {
                    try {
                        AndroidStorage.setItems(JSON.stringify(items || {}));
                    } catch (e) {}
                    if (typeof callback === 'function') callback();
                    return Promise.resolve();
                },
                remove: function(keys, callback) {
                    try {
                        AndroidStorage.removeItems(JSON.stringify(keys));
                    } catch (e) {}
                    if (typeof callback === 'function') callback();
                    return Promise.resolve();
                }
            };
        })();
    """.trimIndent()

    fun injectForUrl(context: Context, webView: WebView, url: String) {
        val scripts = resolveScriptsForUrl(url)
        if (scripts.isEmpty()) return

        webView.evaluateJavascript(chromePolyfill, null)
        for (assetPath in scripts) {
            val js = readAsset(context, assetPath) ?: continue
            webView.evaluateJavascript(js, null)
        }
    }

    private fun resolveScriptsForUrl(url: String): List<String> {
        val list = mutableListOf<String>()
        val isMentari = url.startsWith("https://mentari.unpam.ac.id")
        val isMyUnpam = url.startsWith("https://my.unpam.ac.id")
        val isLogin = url.contains("/login")

        if (!isMentari && !isMyUnpam) return emptyList()

        list.add("src/utils/haptic.js")

        if (isMentari && !isLogin) {
            list.add("src/utils/hologramTheme.js")
            list.add("src/auth/apiKeyManager.js")
            list.add("src/content/content.js")
            list.add("src/features/gemini.js")
            list.add("src/content/home.js")
        } else if (isMentari) {
            list.add("src/content/home.js")
        }

        if (isMentari && url.contains("/u-courses/") && url.contains("/exam/")) {
            list.add("src/content/quiz.js")
        }
        if (isMentari && url.contains("/u-courses/") && url.contains("/kuesioner/")) {
            list.add("src/content/kuisioner.js")
        }
        if (isMentari && url.contains("/u-courses/") && url.contains("/forum/") && url.contains("/topics/")) {
            list.add("src/content/discus.js")
        }
        if (isMyUnpam && !isLogin) {
            list.add("src/content/presensi.js")
            list.add("src/content/QuickSurvey.js")
        }
        if (isLogin) {
            list.add("src/auth/pw.js")
        }

        return list.distinct()
    }

    private fun readAsset(context: Context, path: String): String? =
        runCatching {
            context.assets.open(path).bufferedReader().use { it.readText() }
        }.getOrNull()
}
