package com.mentari.enhancer

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bridges `chrome.storage.local` calls from injected extension scripts
 * to Android SharedPreferences, and provides native haptic vibration & keyboard trigger.
 */
class ChromeStorageBridge(private val context: Context, private val webView: WebView) {
    private val prefs = context.getSharedPreferences("mentari_chrome_storage", Context.MODE_PRIVATE)

    @JavascriptInterface
    fun showKeyboard() {
        webView.post {
            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT)
        }
    }

    @JavascriptInterface
    fun promptInput(inputId: String, title: String, currentValue: String) {
        webView.post {
            val editText = android.widget.EditText(context).apply {
                setText(currentValue)
                setSelection(text.length)
                setSingleLine(true)
            }
            android.app.AlertDialog.Builder(context)
                .setTitle(title)
                .setView(editText)
                .setPositiveButton("OK") { _, _ ->
                    val escaped = JSONObject.quote(editText.text.toString())
                    val idEscaped = JSONObject.quote(inputId)
                    webView.evaluateJavascript(
                        """
                        (function() {
                            var el = document.getElementById($idEscaped);
                            if (el) {
                                el.value = $escaped;
                                el.dispatchEvent(new Event('input', { bubbles: true }));
                                el.dispatchEvent(new Event('change', { bubbles: true }));
                            }
                        })();
                        """.trimIndent(),
                        null
                    )
                }
                .setNegativeButton("Batal", null)
                .show()
        }
    }

    @JavascriptInterface
    fun vibrate(durationMs: Long) {
        val ms = durationMs.coerceIn(10L, 1000L)
        val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vm?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        } ?: return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
        } else {
            @Suppress("DEPRECATION")
            vibrator.vibrate(ms)
        }
    }

    @JavascriptInterface
    fun getItems(keysJson: String): String {
        val result = JSONObject()
        val all = prefs.all

        when {
            keysJson == "null" || keysJson.isBlank() -> {
                for ((k, v) in all) {
                    result.put(k, parseStoredValue(v?.toString()))
                }
            }
            keysJson.startsWith("[") -> {
                val arr = JSONArray(keysJson)
                for (i in 0 until arr.length()) {
                    val key = arr.getString(i)
                    if (prefs.contains(key)) {
                        result.put(key, parseStoredValue(prefs.getString(key, null)))
                    }
                }
            }
            keysJson.startsWith("{") -> {
                val defaults = JSONObject(keysJson)
                val keys = defaults.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    if (prefs.contains(key)) {
                        result.put(key, parseStoredValue(prefs.getString(key, null)))
                    } else {
                        result.put(key, defaults.get(key))
                    }
                }
            }
            else -> {
                val key = keysJson.trim('"')
                if (prefs.contains(key)) {
                    result.put(key, parseStoredValue(prefs.getString(key, null)))
                }
            }
        }
        return result.toString()
    }

    @JavascriptInterface
    fun setItems(itemsJson: String) {
        val obj = JSONObject(itemsJson)
        val editor = prefs.edit()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            editor.putString(key, obj.get(key).toString())
        }
        editor.apply()
    }

    @JavascriptInterface
    fun removeItems(keysJson: String) {
        val editor = prefs.edit()
        if (keysJson.startsWith("[")) {
            val arr = JSONArray(keysJson)
            for (i in 0 until arr.length()) {
                editor.remove(arr.getString(i))
            }
        } else {
            editor.remove(keysJson.trim('"'))
        }
        editor.apply()
    }

    private fun parseStoredValue(raw: String?): Any {
        if (raw == null) return JSONObject.NULL
        return when {
            raw == "true" -> true
            raw == "false" -> false
            raw.toLongOrNull() != null -> raw.toLong()
            raw.toDoubleOrNull() != null -> raw.toDouble()
            raw.startsWith("{") -> runCatching { JSONObject(raw) }.getOrDefault(raw)
            raw.startsWith("[") -> runCatching { JSONArray(raw) }.getOrDefault(raw)
            else -> raw
        }
    }
}
