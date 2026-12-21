package com.mentari.enhancer

import android.content.Context
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bridges `chrome.storage.local` calls from injected extension scripts
 * to Android SharedPreferences.
 */
class ChromeStorageBridge(context: Context) {
    private val prefs = context.getSharedPreferences("mentari_chrome_storage", Context.MODE_PRIVATE)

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
