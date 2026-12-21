# Mentari Enhancer Android (Kotlin)

Versi Android dari **Mentari Enhancer** yang ditulis menggunakan **Kotlin** dengan pendekatan **WebView + JS Injection** serta jembatan `chrome.storage.local` ke Android `SharedPreferences`.

## Cara Build APK (via GitHub Actions)

Anda tidak perlu menginstal Android Studio atau Gradle di laptop/server:
1. Push repository ini ke GitHub.
2. Buka tab **Actions** di repository GitHub Anda.
3. Workflow **Build Android APK** akan berjalan otomatis dan menghasilkan artifact `mentari-enhancer-debug-apk` (`app-debug.apk`) yang siap diunduh dan dipasang di Android.
