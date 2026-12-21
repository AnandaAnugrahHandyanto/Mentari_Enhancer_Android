<div align="center">

# Mentari Enhancer Android

**Native Kotlin Android wrapper with WebView script injection for MENTARI & MyUNPAM**

[![Latest Release](https://img.shields.io/github/v/release/AnandaAnugrahHandyanto/Mentari_Enhancer_Android?style=flat-square&color=FF4F00)](https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer_Android/releases/latest)
[![Build Android APK](https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer_Android/actions/workflows/build.yml/badge.svg)](https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer_Android/actions/workflows/build.yml)
[![Kotlin](https://img.shields.io/badge/Kotlin-1.9.24-7F52FF?style=flat-square&logo=kotlin&logoColor=white)](https://kotlinlang.org/)
[![Android](https://img.shields.io/badge/Android-API%2024%2B-3DDC84?style=flat-square&logo=android&logoColor=white)](https://developer.android.com/)

</div>

---

## Overview

**Mentari Enhancer Android** is the Android port of [Mentari Enhancer](https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer), built with **Kotlin** and **Material 3**. It wraps `mentari.unpam.ac.id` and `my.unpam.ac.id` in an Android `WebView` while injecting the extension's content scripts and bridging `chrome.storage.local` to Android `SharedPreferences`.

## Features

- **Unified Portal Navigation** — Quick switching between **MENTARI** and **MyUNPAM** with swipe-to-refresh, progress indicator, and hardware back-button support.
- **Automatic Script Injection** — URL-matched injection for dashboard enhancements, forum discussion helpers, quiz assistance, attendance (`presensi`), questionnaires, and auto-login.
- **Chrome Storage Bridge** — Lightweight `@JavascriptInterface` (`ChromeStorageBridge`) persisting `chrome.storage.local` data natively via `SharedPreferences`.
- **Automated Cloud Builds** — GitHub Actions CI/CD workflow builds the debug APK on every push without requiring local Android SDK/Gradle setup.

## Architecture

```text
app/src/main/
├── assets/src/                 # Ported extension scripts (content, auth, features, utils)
├── java/com/mentari/enhancer/
│   ├── MainActivity.kt         # WebView host, cookie management, navigation, and UI
│   ├── ScriptInjector.kt       # chrome.* polyfill + URL-based script injector
│   └── ChromeStorageBridge.kt  # SharedPreferences bridge for chrome.storage.local
└── res/                        # Material 3 theme, layouts, and app icon
```

## Download & Build (CI/CD)

You do not need Android Studio or Gradle installed locally:

1. Open the **[Actions](https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer_Android/actions)** tab in this repository.
2. Select the latest **Build Android APK** workflow run.
3. Download the **`mentari-enhancer-debug-apk`** artifact and install `app-debug.apk` on your Android device.

### Local Build (Optional)

```bash
gradle assembleDebug --no-daemon
```

The output APK will be generated at `app/build/outputs/apk/debug/app-debug.apk`.
