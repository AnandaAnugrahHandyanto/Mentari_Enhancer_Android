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

            if (!document.getElementById('mm-fa-cdn')) {
                var fa = document.createElement('link');
                fa.id = 'mm-fa-cdn';
                fa.rel = 'stylesheet';
                fa.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css';
                (document.head || document.documentElement).appendChild(fa);
            }

            if (!document.getElementById('mm-android-input-fix')) {
                var st = document.createElement('style');
                st.id = 'mm-android-input-fix';
                st.textContent = 'input, textarea, [contenteditable] { -webkit-user-select: text !important; user-select: text !important; pointer-events: auto !important; } #gemini_chatbot, .gemini_chatbot-container { background: rgba(9, 13, 22, 0.96) !important; border: 1px solid rgba(249, 115, 22, 0.45) !important; border-radius: 20px !important; box-shadow: 0 20px 50px rgba(0,0,0,0.6) !important; }';
                (document.head || document.documentElement).appendChild(st);
                document.addEventListener('focusin', function(e) {
                    if (e.target && e.target.matches && e.target.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, [contenteditable]')) {
                        try { AndroidStorage.showKeyboard(); } catch (err) {}
                    }
                }, true);
            }

            if (typeof navigator !== 'undefined') {
                navigator.vibrate = function(pattern) {
                    try {
                        var ms = Array.isArray(pattern) ? (pattern[0] || 20) : (Number(pattern) || 20);
                        AndroidStorage.vibrate(ms);
                    } catch (e) {}
                    return true;
                };
            }

            try {
                if (!localStorage.getItem('mentari_auth_token')) {
                    var storages = [localStorage, sessionStorage];
                    for (var s = 0; s < storages.length; s++) {
                        var st = storages[s];
                        for (var i = 0; i < st.length; i++) {
                            var k = st.key(i);
                            var v = st.getItem(k);
                            if (v && v.indexOf('eyJ') === 0 && v.split('.').length === 3) {
                                localStorage.setItem('mentari_auth_token', v);
                                break;
                            }
                        }
                    }
                }
            } catch (e) {}

            if (!document.getElementById('mentari-mod-token-script')) {
                var target = document.body || document.documentElement;
                if (target) {
                    var marker = document.createElement('div');
                    marker.id = 'mentari-mod-token-script';
                    marker.dataset.version = '7.4';
                    marker.style.display = 'none';
                    target.appendChild(marker);
                }
            }

            window.__mmMessageListeners = window.__mmMessageListeners || [];
            window.chrome = window.chrome || {};
            window.chrome.runtime = window.chrome.runtime || {
                lastError: null,
                getManifest: function() { return { version: '7.4' }; },
                getURL: function(path) {
                    return 'file:///android_asset/' + path.replace(/^\/+/, '');
                },
                sendMessage: function(message, callback) {
                    var cb = typeof message === 'function' ? message : callback;
                    var msg = typeof message === 'object' && message !== null ? message : {};
                    return new Promise(function(resolve) {
                        var responded = false;
                        var sendResponse = function(res) {
                            if (responded) return;
                            responded = true;
                            if (typeof cb === 'function') {
                                try { cb(res); } catch (e) {}
                            }
                            resolve(res);
                        };
                        var listeners = window.__mmMessageListeners || [];
                        if (listeners.length === 0) {
                            sendResponse({ ok: false, error: 'No background listener' });
                            return;
                        }
                        for (var i = 0; i < listeners.length; i++) {
                            try {
                                listeners[i](msg, {}, sendResponse);
                            } catch (e) {
                                sendResponse({ ok: false, error: e.message });
                            }
                        }
                    });
                },
                onMessage: {
                    addListener: function(fn) {
                        if (typeof fn === 'function') {
                            window.__mmMessageListeners.push(fn);
                        }
                    }
                }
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
            val skipOnLogin = assetPath != "src/auth/pw.js" && assetPath != "src/utils/haptic.js" && assetPath != "src/background/serviceWorker.js"
            val loginGuard = if (skipOnLogin) "if (location.pathname.indexOf('/login') !== -1) return;" else ""
            val guardedJs = """
                (function() {
                    $loginGuard
                    window.__mmInjected = window.__mmInjected || {};
                    if (!window.__mmInjected['$assetPath']) {
                        window.__mmInjected['$assetPath'] = true;
                        $js
                    }
                })();
            """.trimIndent()
            webView.evaluateJavascript(guardedJs, null)
        }
    }

    private fun resolveScriptsForUrl(url: String): List<String> {
        val list = mutableListOf<String>()
        val isMentari = url.startsWith("https://mentari.unpam.ac.id")
        val isMyUnpam = url.startsWith("https://my.unpam.ac.id")
        val isLogin = url.contains("/login")

        if (!isMentari && !isMyUnpam) return emptyList()

        list.add("src/background/serviceWorker.js")
        list.add("src/utils/haptic.js")

        if (isMentari && !isLogin) {
            list.add("src/utils/hologramTheme.js")
            list.add("src/auth/apiKeyManager.js")
            list.add("src/auth/token.js")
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
