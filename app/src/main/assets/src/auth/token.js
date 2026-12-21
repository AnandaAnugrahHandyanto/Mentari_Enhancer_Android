console.log("Token.js sedang dijalankan!");

// Inisialisasi UI dan logic token
(function () {
  let authToken = null;
  let isHandlingCourseApiRequest = false;
  let courseDataList = [];
  let userInfo = null;
  let lecturerNotifications =
    getFromLocalStorage("mentari_lecturer_notifications") || [];

  const STORAGE_KEYS = {
    AUTH_TOKEN: "mentari_auth_token",
    USER_INFO: "mentari_user_info",
    COURSE_DATA: "mentari_course_data",
    LAST_UPDATE: "mentari_last_update",
    STUDENT_GROUPS: "mentari_student_groups",
    ACTIVATION_KEY: "mentariUserKey",
  };

  // ============================================================
  // THEME MANAGEMENT  –  'dark' | 'light' | 'auto'
  // ============================================================
  const THEME_KEY = "mentari_theme";
  const DEFAULT_THEME = "dark";

  function _mmGetEffectiveTheme() {
    const pref = localStorage.getItem(THEME_KEY) || DEFAULT_THEME;
    if (pref === "auto") {
      return window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : DEFAULT_THEME;
    }
    return pref;
  }

  function applyMentariTheme() {
    const theme = _mmGetEffectiveTheme();
    const popup = document.getElementById("token-runner-popup");
    if (!popup) return;
    popup.classList.remove("mentari-light", "mentari-dark");
    popup.classList.add("mentari-" + theme);
    document.documentElement.setAttribute("data-mm-theme", theme);
  }

  function setMentariTheme(newTheme) {
    localStorage.setItem(THEME_KEY, newTheme);
    applyMentariTheme();
    document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
      btn.classList.toggle(
        "theme-btn-active",
        btn.dataset.themeBtn === newTheme,
      );
    });
  }

  // Keep theme in sync when the OS preference changes
  window
    .matchMedia("(prefers-color-scheme: light)")
    .addEventListener("change", () => {
      if ((localStorage.getItem(THEME_KEY) || DEFAULT_THEME) === "auto")
        applyMentariTheme();
    });

  async function checkForNotificationUpdate() {
    try {
      let localVersion = "0.0.0";
      if (typeof window.mentariModVersion !== "undefined") {
        localVersion = window.mentariModVersion;
      } else {
        const tokenScriptElement = document.getElementById(
          "mentari-mod-token-script",
        );
        if (tokenScriptElement && tokenScriptElement.dataset.version) {
          localVersion = tokenScriptElement.dataset.version;
        }
      }

      let latestVersion = null;
      try {
        const releaseRes = await fetch(
          "https://api.github.com/repos/AnandaAnugrahHandyanto/Mentari_Enhancer/releases/latest"
        );
        if (releaseRes.ok) {
          const releaseData = await releaseRes.json();
          if (releaseData && releaseData.tag_name) {
            latestVersion = releaseData.tag_name.replace(/^v/i, "");
          }
        }
      } catch (_) {}

      if (!latestVersion) {
        const manifestUrl =
          "https://raw.githubusercontent.com/AnandaAnugrahHandyanto/Mentari_Enhancer/main/manifest.json?_=" +
          new Date().getTime();
        const manifestResponse = await fetch(manifestUrl);
        const remoteManifest = await manifestResponse.json();
        latestVersion = remoteManifest.version;
      }

      const isOutdated = (local, ref) => {
        if (!local || !ref) return false;
        const partsLocal = local.split(".").map(Number);
        const partsRef = ref.split(".").map(Number);
        const len = Math.max(partsLocal.length, partsRef.length);
        for (let i = 0; i < len; i++) {
          const p1 = partsLocal[i] || 0;
          const p2 = partsRef[i] || 0;
          if (p1 < p2) return true;
          if (p1 > p2) return false;
        }
        return false;
      };

      if (isOutdated(localVersion, latestVersion)) {
        return { updateAvailable: latestVersion };
      }
    } catch (error) {
      console.error("[Token.js] Gagal memeriksa pembaruan notifikasi:", error);
    }
    return { updateAvailable: null };
  }

  async function performExtensionKillSwitchCheck() {
    if (typeof window.mentariModVersion !== "undefined") {
      return true;
    }

    try {
      const versionInfoUrl =
        "https://raw.githubusercontent.com/AnandaAnugrahHandyanto/Mentari_Enhancer/main/version_info.json?_=" +
        new Date().getTime();
      const versionResponse = await fetch(versionInfoUrl);
      if (!versionResponse.ok) return true;

      const versionInfo = await versionResponse.json();
      const minVersion = versionInfo.min_version;

      const tokenScriptElement = document.getElementById(
        "mentari-mod-token-script",
      );
      const localVersion = tokenScriptElement
        ? tokenScriptElement.dataset.version
        : "0.0.0";

      const isOutdated = (local, ref) => {
        const partsLocal = local.split(".").map(Number);
        const partsRef = ref.split(".").map(Number);
        const len = Math.max(partsLocal.length, partsRef.length);
        for (let i = 0; i < len; i++) {
          const p1 = partsLocal[i] || 0;
          const p2 = partsRef[i] || 0;
          if (p1 < p2) return true;
          if (p1 > p2) return false;
        }
        return false;
      };

      if (isOutdated(localVersion, minVersion)) {
        showForceUpdatePopup();
        return false;
      }
    } catch (error) {
      console.error("[Token.js] Gagal memeriksa kill switch ekstensi:", error);
    }
    return true;
  }

  function showForceUpdatePopup() {
    const existingPopup = document.getElementById("token-runner-popup");
    if (existingPopup) existingPopup.remove();

    // Inject liquid-glass force-update styles
    if (!document.getElementById("mm-force-update-styles")) {
      const s = document.createElement("style");
      s.id = "mm-force-update-styles";
      s.textContent = `
        @keyframes mm-fuOverlayIn { from { opacity:0 } to { opacity:1 } }
        @keyframes mm-fuCardIn    { from { opacity:0; transform:translateY(28px) scale(.96) } to { opacity:1; transform:translateY(0) scale(1) } }
        #mm-force-update-overlay {
          position:fixed; inset:0; z-index:1000002;
          background: rgba(5,5,10,.82);
          backdrop-filter: blur(18px) saturate(160%);
          -webkit-backdrop-filter: blur(18px) saturate(160%);
          display:flex; align-items:center; justify-content:center;
          animation: mm-fuOverlayIn .35s ease;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        #mm-force-update-card {
          background: rgba(20,20,30,.88);
          border: 1px solid rgba(255,255,255,.12);
          border-radius: 20px;
          padding: 36px 32px 28px;
          max-width: 420px;
          width: calc(100% - 48px);
          text-align: center;
          box-shadow: 0 32px 80px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.08);
          animation: mm-fuCardIn .4s cubic-bezier(.22,1,.36,1);
          position: relative;
          overflow: hidden;
        }
        #mm-force-update-card::before {
          content:'';
          position:absolute; inset:0;
          background: radial-gradient(ellipse 160% 80% at 50% -20%, rgba(231,76,60,.15) 0%, transparent 65%);
          pointer-events:none;
        }
        #mm-force-update-card .fu-icon {
          width:56px; height:56px; margin:0 auto 16px;
          background: rgba(231,76,60,.15);
          border-radius:50%;
          display:flex; align-items:center; justify-content:center;
          border: 1px solid rgba(231,76,60,.3);
          font-size:26px;
        }
        #mm-force-update-card h2 {
          margin:0 0 10px; font-size:20px; font-weight:700; color:#fff;
        }
        #mm-force-update-card p {
          color:rgba(255,255,255,.62); font-size:14px; line-height:1.65; margin:0 0 24px;
        }
        #mm-force-update-card .fu-btn {
          display:inline-flex; align-items:center; gap:8px;
          background: linear-gradient(135deg, #e74c3c, #c0392b);
          color:#fff; text-decoration:none;
          padding:12px 28px; border-radius:12px;
          font-weight:700; font-size:15px;
          box-shadow: 0 6px 24px rgba(231,76,60,.45);
          transition: transform .18s, box-shadow .18s;
        }
        #mm-force-update-card .fu-btn:hover {
          transform:translateY(-2px);
          box-shadow: 0 10px 30px rgba(231,76,60,.55);
        }
      `;
      document.head.appendChild(s);
    }

    const overlay = document.createElement("div");
    overlay.id = "mm-force-update-overlay";
    overlay.innerHTML = `
      <div id="mm-force-update-card">
        <div class="fu-icon"><span role="img" aria-label="Warning">⚠️</span></div>
        <h2>Versi Ekstensi Usang</h2>
        <p>Anda menggunakan versi <strong>MENTARI ENHANCER</strong> yang sudah tidak didukung. Silakan perbarui ke versi terbaru untuk melanjutkan menggunakan semua fitur.</p>
        <a href="https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer/releases/latest" target="_blank" class="fu-btn">
          <i class="fas fa-download"></i> Update Sekarang
        </a>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  function createConfirmationModal() {
    if (document.getElementById("custom-confirm-modal")) return;

    const modalHTML = `
      <div id="custom-confirm-overlay" class="custom-confirm-overlay"></div>
      <div id="custom-confirm-box" class="custom-confirm-box">
        <div class="custom-confirm-header">
          <h3 id="custom-confirm-title">Konfirmasi Tindakan</h3>
        </div>
        <div class="custom-confirm-content">
          <p id="custom-confirm-message">Apakah Anda yakin?</p>
        </div>
        <div class="custom-confirm-actions">
          <button id="custom-confirm-cancel" class="custom-confirm-btn custom-confirm-btn-cancel">Batal</button>
          <button id="custom-confirm-ok" class="custom-confirm-btn custom-confirm-btn-ok">Hapus</button>
        </div>
      </div>
    `;

    const modalContainer = document.createElement("div");
    modalContainer.id = "custom-confirm-modal";
    modalContainer.innerHTML = modalHTML;
    document.body.appendChild(modalContainer);

    const modal = document.getElementById("custom-confirm-modal");
    const cancelBtn = document.getElementById("custom-confirm-cancel");
    const overlay = document.getElementById("custom-confirm-overlay");

    const hideModal = () => modal.classList.remove("visible");

    cancelBtn.onclick = hideModal;
    overlay.onclick = hideModal;
  }

  function showConfirmationDialog(message, onConfirm) {
    const modal = document.getElementById("custom-confirm-modal");
    const messageEl = document.getElementById("custom-confirm-message");
    const confirmBtn = document.getElementById("custom-confirm-ok");

    if (!modal || !messageEl || !confirmBtn) {
      if (confirm(message.replace(/<br\s*\/?>/gi, "\n"))) {
        onConfirm();
      }
      return;
    }

    messageEl.innerHTML = message;
    modal.classList.add("visible");

    confirmBtn.replaceWith(confirmBtn.cloneNode(true));
    document
      .getElementById("custom-confirm-ok")
      .addEventListener("click", () => {
        onConfirm();
        modal.classList.remove("visible");
      });
  }

  function injectNotesUI() {
    if (document.getElementById("catatan-mentari-container")) {
      document
        .getElementById("catatan-mentari-container")
        .scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const cssRules = `
        #catatan-mentari-container { background-color: #2a2a2a; border: 1px solid #444; border-radius: 8px; padding: 15px; margin-top: 20px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2); color: #f0f0f0; }
        #catatan-mentari-container h3 { margin-top: 0; color: #f0f0f0; border-bottom: 1px solid #444; padding-bottom: 10px; }
        #catatan-mentari-textarea { width: 100%; min-height: 120px; box-sizing: border-box; background-color: #1e1e1e; color: #f0f0f0; border: 1px solid #555; border-radius: 4px; padding: 10px; font-size: 14px; margin-bottom: 10px; }
        #catatan-mentari-simpan-btn { background-color: #FF6B00; color: white; border: none; padding: 10px 15px; border-radius: 8px; cursor: pointer; font-weight: bold; }
    `;
    const styleElement = document.createElement("style");
    styleElement.id = "catatan-mentari-styles";
    if (!document.getElementById(styleElement.id)) {
      document.head.appendChild(styleElement);
    }
    styleElement.textContent = cssRules;

    const mainContentArea = document.querySelector(
      "h6.MuiTypography-subtitle1",
    );
    if (!mainContentArea) {
      showCustomAlert(
        "Judul mata kuliah tidak ditemukan. Pastikan Anda berada di halaman utama sebuah mata kuliah.",
        "error",
      );
      return;
    }

    const noteContainer = document.createElement("div");
    noteContainer.id = "catatan-mentari-container";
    noteContainer.innerHTML = `
        <h3>Catatan Pribadi untuk Mata Kuliah Ini</h3>
        <textarea id="catatan-mentari-textarea" placeholder="Tulis apapun di sini..."></textarea>
        <button id="catatan-mentari-simpan-btn">Simpan Catatan</button>
        <span id="simpan-status" style="margin-left: 10px; color: #2ecc71;"></span>
    `;

    mainContentArea.parentNode.insertBefore(
      noteContainer,
      mainContentArea.nextSibling,
    );

    const noteTextarea = document.getElementById("catatan-mentari-textarea");
    const saveButton = document.getElementById("catatan-mentari-simpan-btn");
    const saveStatus = document.getElementById("simpan-status");
    const courseTitle = mainContentArea.textContent.trim();
    const storageKey = "catatan_mentari_" + courseTitle;

    function loadCatatan() {
      const savedNote = localStorage.getItem(storageKey);
      if (savedNote) {
        noteTextarea.value = savedNote;
      }
    }

    saveButton.addEventListener("click", function () {
      const catatanTeks = noteTextarea.value;
      localStorage.setItem(storageKey, catatanTeks);

      saveStatus.textContent = "Tersimpan!";
      setTimeout(() => {
        saveStatus.textContent = "";
      }, 2000);
    });

    loadCatatan();
  }

  function saveToLocalStorage(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error(`Error menyimpan data ke ${key}:`, error);
    }
  }

  function getFromLocalStorage(key) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error(`Error mengambil data dari ${key}:`, error);
      return null;
    }
  }

  window.refreshAndTrack = function () {
    clearCacheData();
    authToken = null;
    userInfo = null;
    courseDataList = [];
    checkStorages();
    fetchCoursesListAndDetails(true);
  };

  function showCustomAlert(message, type = "error", duration = 5000) {
    const existingAlert = document.getElementById("custom-alert-mentari");
    if (existingAlert) {
      existingAlert.remove();
    }

    const alertElement = document.createElement("div");
    alertElement.id = "custom-alert-mentari";
    alertElement.className = `custom-alert-mentari ${type}`;

    const icons = {
      error: `<svg fill="#e74c3c" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10,10-4.48,10-10S17.52,2,12,2Zm1,15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg>`,
      success: `<svg fill="#2ecc71" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10,10-4.48,10-10S17.52,2,12,2Zm-2,15-5-5,1.41-1.41L10,14.17l7.59-7.59L19,8l-9,9Z"/></svg>`,
    };

    alertElement.innerHTML = `
    <div class="alert-icon">${icons[type] || ""}</div>
    <div class="alert-message">${message}</div>
    <button class="alert-close-btn">&times;</button>
  `;

    document.body.appendChild(alertElement);

    const removeAlert = () => {
      alertElement.classList.add("fade-out");
      setTimeout(() => {
        if (alertElement) alertElement.remove();
      }, 300);
    };

    const timeoutId = setTimeout(removeAlert, duration);

    alertElement
      .querySelector(".alert-close-btn")
      .addEventListener("click", () => {
        clearTimeout(timeoutId);
        removeAlert();
      });
  }

  function createPopupUI() {
    if (document.getElementById("token-runner-popup")) return;
    const fontLink = document.createElement("link");
    fontLink.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";
    fontLink.rel = "stylesheet";
    document.head.appendChild(fontLink);

    let script = document.createElement("script");
    script.src = "https://kit.fontawesome.com/f59e2d85df.js";
    script.crossOrigin = "anonymous";
    document.head.appendChild(script);

    const popup = document.createElement("div");
    popup.id = "token-runner-popup";
    popup.className = "collapsed";
    popup.innerHTML = `
    <div class="popup-toggle" id="popup-toggle" title="Buka Mentari Enhancer">
      <svg width="28" height="28" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="mmBoltGrad" x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
            <stop stop-color="#FFD08A"/>
            <stop offset="0.5" stop-color="#FF7A00"/>
            <stop offset="1" stop-color="#E04800"/>
          </linearGradient>
        </defs>
        <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" stroke="url(#mmBoltGrad)" stroke-width="2.4" fill="rgba(255,122,0,0.12)"/>
        <path d="M35 13L18 35H31L28 51L46 28H33L35 13Z" fill="url(#mmBoltGrad)"/>
      </svg>
      <div class="glow-point"></div>
    </div>
    <div class="token-loading-bar"></div>
    <div class="popup-content">
      <div class="mm-token-bg-holo" aria-hidden="true">
        <div class="mm-token-bg-orb"></div>
        <div class="mm-token-bg-ring"></div>
        <svg class="mm-token-bg-ico" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
          <polygon points="60,8 108,35 108,85 60,112 12,85 12,35" stroke="#FF7A00" stroke-width="1.5" fill="rgba(255,122,0,0.04)"/>
          <polygon points="60,8 108,35 60,60" stroke="#FFB347" stroke-width="1"/>
          <polygon points="60,8 12,35 60,60" stroke="#FF7A00" stroke-width="1"/>
          <polygon points="12,35 12,85 60,60" stroke="#FF5500" stroke-width="1"/>
          <polygon points="108,35 108,85 60,60" stroke="#FFB347" stroke-width="1"/>
          <polygon points="12,85 60,112 60,60" stroke="#FF7A00" stroke-width="1"/>
          <polygon points="108,85 60,112 60,60" stroke="#FF5500" stroke-width="1"/>
          <circle cx="60" cy="60" r="4" fill="#FFB347"/>
        </svg>
        <div class="mm-token-helix">
          <span></span><span></span><span></span><span></span>
          <span></span><span></span><span></span><span></span>
        </div>
      </div>
      <div class="popup-header mm-token-macos-header">
        <div class="mm-tl-group" aria-hidden="true">
          <span class="mm-tl-dot mm-tl-r"></span>
          <span class="mm-tl-dot mm-tl-y"></span>
          <span class="mm-tl-dot mm-tl-g"></span>
        </div>
        <span class="popup-title">MENTARI <strong>ENHANCER</strong></span>
        <div class="token-popup-actions" style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="mm-theme-toggle" aria-label="Ubah tema terang atau gelap" title="Ubah tema"></button>
          <button id="token-reset-btn" title="Reset Cache & Track Ulang"><i class="fa-solid fa-rotate-right fa-fw"></i></button>
          <button id="mm-close-popup-btn" title="Tutup" style="background:rgba(239,68,68,0.18);color:#f87171;border:1px solid rgba(239,68,68,0.35);border-radius:8px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;font-weight:bold;">&times;</button>
        </div>
      </div>
      <div class="mm-macos-split">
      <div class="token-tabs">
        <button class="token-tab active" data-tab="forum-data"><i class="fas fa-comments fa-fw"></i><span>Forum</span></button>
        <button class="token-tab" data-tab="student-data"><i class="fas fa-users fa-fw"></i><span>Mahasiswa</span></button>
        <button class="token-tab" data-tab="notifications"><i class="fas fa-bell fa-fw"></i><span>Notifikasi</span></button>
        <button class="token-tab" data-tab="notes-data"><i class="fas fa-book-open fa-fw"></i><span>Catatan</span></button>
        <button class="token-tab" data-tab="feedback-data"><i class="fas fa-paper-plane fa-fw"></i><span>Umpan Balik</span></button>
        <button class="token-tab" data-tab="user-info"><i class="fas fa-cog fa-fw"></i><span>Setting</span></button>
      </div>
      <div class="tab-content-wrapper">
        <div class="token-tab-content" id="user-info-tab"></div>
        <div class="token-tab-content" id="token-data-tab"></div>
        <div class="token-tab-content active" id="forum-data-tab">
          <div id="forum-list"></div>
        </div>
        <div class="token-tab-content" id="notifications-tab">
          <div class="token-info-section mm-macos-section-header">
            <div class="mm-macos-header-badge"><i class="fas fa-bell"></i></div>
            <div>
              <h3 style="margin:0 0 2px 0;font-size:15px;font-weight:600;">Notifikasi Forum</h3>
              <p style="margin:0;font-size:12.5px;color:var(--mm-text-muted,#9E9EA4);">Pantau balasan terbaru dari dosen dan teman sekelas di forum diskusi.</p>
            </div>
          </div>
          <div id="notifications-list"></div>
        </div>
        <div class="token-tab-content" id="student-data-tab"></div>
        <div class="token-tab-content" id="notes-data-tab">
          <div class="token-info-section centered-box mm-macos-empty-state">
            <div class="mm-macos-empty-icon"><i class="fas fa-feather-alt"></i></div>
            <h3 style="margin:0;font-size:16px;font-weight:600;">Catatan Kuliah</h3>
            <p style="margin:0;max-width:340px;font-size:13px;color:var(--mm-text-muted,#9E9EA4);">Simpan ringkasan materi, tenggat tugas, atau poin penting untuk mata kuliah yang sedang dibuka.</p>
            <button id="add-notes-section-btn" class="token-button"><i class="fas fa-plus"></i> Buat Catatan Baru</button>
          </div>
        </div>
        <div class="token-tab-content" id="feedback-data-tab">
          <div class="feedback-container">
            <div class="token-info-section mm-macos-section-header" style="margin-bottom:4px;">
              <div class="mm-macos-header-badge"><i class="fas fa-paper-plane"></i></div>
              <div>
                <h3 style="margin:0 0 2px 0;font-size:15px;font-weight:600;">Pusat Masukan &amp; Bantuan</h3>
                <p style="margin:0;font-size:12.5px;color:var(--mm-text-muted,#9E9EA4);">Laporkan kendala teknis atau ajukan ide fitur baru untuk pengembangan MENTARI ENHANCER.</p>
              </div>
            </div>
            <div class="feedback-actions">
                <a href="https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer/issues/new?template=bug_report.md&title=[BUG]%20Judul%20Bug" target="_blank" class="feedback-button bug">
                    <i class="fas fa-bug"></i>
                    <div><span>Laporkan Bug</span><small>Menemukan sesuatu yang tidak berfungsi?</small></div>
                </a>
                <a href="https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer/issues/new?template=feature_request.md&title=[FITUR]%20Saran%20Fitur" target="_blank" class="feedback-button feature">
                    <i class="fas fa-lightbulb"></i>
                    <div><span>Saran Fitur Baru</span><small>Punya ide cemerlang untuk kami?</small></div>
                </a>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  `;

    (function addSkeletonLoaderStyles() {
      const style = document.createElement("style");
      style.textContent = `
        .skeleton {
          background: linear-gradient(110deg, rgba(255, 255, 255, 0.05) 8%, rgba(255, 255, 255, 0.1) 18%, rgba(255, 255, 255, 0.05) 33%);
          background-size: 200% 100%;
          animation: 1.5s skeleton-loading-shine infinite linear;
          border-radius: 12px;
        }
        .skeleton-card { height: 80px; margin-bottom: 12px; width: 100%; }
        @keyframes skeleton-loading-shine { to { background-position-x: -200%; } }
      `;
      document.head.appendChild(style);
    })();

    function showSkeletonLoading(containerId, count = 4) {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.innerHTML = Array.from(
        { length: count },
        () => `<div class="skeleton skeleton-card"></div>`,
      ).join("");
    }

    showSkeletonLoading("forum-list");

    const commonStyles = `
.version-info-banner {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 12px;
    padding: 16px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
}
.version-info-banner .version-details {
    display: flex;
    align-items: center;
    gap: 12px;
}
.version-info-banner .version-icon {
    width: 36px;
    height: 36px;
    flex-shrink: 0;
}
.version-info-banner .version-text .label {
    font-size: 12px;
    color: #888;
}
.version-info-banner .version-text .version-number {
    font-size: 16px;
    font-weight: 600;
    color: #f0f0f0;
}
.version-info-banner .status-badge {
    padding: 4px 10px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
}
.status-badge.latest {
    background: rgba(46, 204, 113, 0.15);
    color: #2ecc71;
}
.status-badge.update-available {
    background: rgba(241, 196, 15, 0.15);
    color: #f1c40f;
    cursor: pointer;
    text-decoration: none;
    transition: background 0.2s;
}
.status-badge.update-available:hover {
    background: rgba(241, 196, 15, 0.25);
}
      .custom-alert-mentari {
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            padding: 12px 20px;
            border-radius: 8px;
            background-color: #2a2a2a;
            color: #f0f0f0;
            border: 1px solid #444;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 10002;
            display: flex;
            align-items: center;
            gap: 10px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            animation: fadeInDown 0.3s ease-out forwards;
            width: auto;
            max-width: calc(100% - 40px);
            box-sizing: border-box;
            text-align: center;
        }

        .custom-alert-mentari.fade-out {
            animation: fadeOutUp 0.3s ease-in forwards;
        }

        .custom-alert-mentari.error {
            border-left: 4px solid #e74c3c;
        }
        .custom-alert-mentari.success {
            border-left: 4px solid #2ecc71;
        }

        .custom-alert-mentari .alert-icon {
            flex-shrink: 0;
        }
        .custom-alert-mentari .alert-icon svg {
            width: 20px;
            height: 20px;
        }

        .custom-alert-mentari .alert-message {
            font-size: 14px;
        }

        .custom-alert-mentari .alert-close-btn {
            background: transparent;
            border: none;
            color: #888;
            font-size: 20px;
            cursor: pointer;
            padding: 0 0 0 10px;
            line-height: 1;
            transition: color 0.2s ease;
        }
        .custom-alert-mentari .alert-close-btn:hover {
            color: #fff;
        }
        .tombol-baru { background-color: #ff5722; color: white; border-radius: 20px; }
        .switch { position: relative; display: inline-block; width: 50px; height: 24px; }
        .switch input { opacity: 0; width: 0; height: 0; }
        .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(255,255,255,0.2); transition: .4s; }
        .slider:before { position: absolute; content: ""; height: 16px; width: 16px; left: 4px; bottom: 4px; background-color: white; transition: .4s; }
        input:checked + .slider { background: linear-gradient(90deg, #FF6B00, #FF9E2C, #FF6B00); background-size: 300% 300%; animation: sliderGradient 3s linear infinite; }
        @keyframes sliderGradient { 0%   { background-position: 0% 50%; } 50%  { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
        input:checked + .slider:before { transform: translateX(26px); }
        .slider.round { border-radius: 24px; }
        .slider.round:before { border-radius: 50%; }
    `;

    const style = document.createElement("style");
    style.textContent = `
        #token-runner-popup {
            position: fixed;
            left: 15px !important;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            z-index: 10001;
            width: 480px;
            max-width: 95%;
            border-radius: 18px;
            overflow: hidden;
            cursor: move;
            background: rgba(20, 18, 26, 0.58);
            backdrop-filter: blur(32px) saturate(190%);
            -webkit-backdrop-filter: blur(32px) saturate(190%);
            border: 1px solid rgba(255, 145, 40, 0.28);
            box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.22);
            transition: all 0.4s cubic-bezier(0.25, 1, 0.5, 1);
        }

        #token-runner-popup.collapsed {
            width: 56px;
            height: 56px;
            border-radius: 18px;
            bottom: 22px !important;
            left: 20px !important;
            top: auto !important;
            right: auto !important;
            background: radial-gradient(circle at 30% 25%, rgba(255, 158, 44, 0.35), rgba(18, 16, 24, 0.82)) !important;
            border: 1px solid rgba(255, 158, 44, 0.45) !important;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 20px rgba(255, 107, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.30) !important;
        }
        #token-runner-popup.collapsed .popup-toggle {
            width: 56px;
            height: 56px;
            border-radius: 18px;
            background: transparent;
        }
        .mm-header-dock-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 12px;
            margin: 0 4px;
            border-radius: 10px;
            background: rgba(255, 107, 0, 0.16);
            border: 1px solid rgba(255, 145, 40, 0.35);
            color: #FF9E2C;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            transition: all 0.2s ease;
        }
        .mm-header-dock-btn:hover {
            background: rgba(255, 107, 0, 0.28);
            box-shadow: 0 0 12px rgba(255, 107, 0, 0.35);
            transform: translateY(-1px);
        }
        .mm-header-dock-btn img { width: 18px; height: 18px; border-radius: 4px; }
        
        .popup-toggle {
            width: 60px;
            height: 60px;
            border-radius: 50%;
            background: #121212;
            position: absolute;
            top: 0; left: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            z-index: 10002;
            transition: transform 0.3s ease;
        }
        .popup-toggle:hover { transform: scale(1.1) rotate(5deg); }
        .popup-toggle img { width: 35px; height: 35px; }
        .glow-point {
            width: 12px; height: 12px;
            background: #FF7A00;
            border-radius: 50%;
            position: absolute;
            top: 6px; right: 6px;
            border: 2px solid #121218;
            box-shadow: 0 0 10px #FF7A00, 0 0 20px #FF7A00;
        }

        .popup-content {
            position: relative;
            z-index: 1;
            display: flex;
            flex-direction: column;
            opacity: 0;
            pointer-events: none;
            height: 600px;
            max-height: 85vh;
            transition: opacity 0.3s ease;
        }
        #token-runner-popup:not(.collapsed) .popup-content {
            opacity: 1;
            pointer-events: all;
        }
        
        .popup-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 14px 16px 12px 72px;
            background: linear-gradient(180deg, rgba(255,107,0,0.10) 0%, rgba(18,18,24,0.95) 100%);
            border-bottom: 1px solid rgba(255, 122, 0, 0.18);
            flex-shrink: 0;
            gap: 10px;
        }
        .mm-tl-group { display: flex; align-items: center; gap: 6px; }
        .mm-tl-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
        .mm-tl-r { background: #FF5F56; }
        .mm-tl-y { background: #FFBD2E; }
        .mm-tl-g { background: #27C93F; }
        .token-popup-actions { display: flex; align-items: center; gap: 8px; }
        .mm-token-bg-holo {
            position: absolute;
            inset: 0;
            pointer-events: none;
            z-index: 0;
            overflow: hidden;
            perspective: 600px;
        }
        .mm-token-bg-orb {
            position: absolute;
            width: 240px; height: 240px;
            top: 52%; left: 50%;
            transform: translate(-50%, -50%);
            background: radial-gradient(circle, rgba(255, 107, 0, 0.20) 0%, transparent 70%);
            filter: blur(20px);
        }
        .mm-token-bg-ring {
            position: absolute;
            width: 250px; height: 250px;
            top: 52%; left: 50%;
            margin: -125px 0 0 -125px;
            border-radius: 50%;
            border: 1px solid rgba(255, 145, 40, 0.22);
            animation: mm-t-ring 12s linear infinite;
        }
        @keyframes mm-t-ring {
            0%   { transform: rotateX(68deg) rotateZ(0deg); }
            100% { transform: rotateX(68deg) rotateZ(360deg); }
        }
        .mm-token-bg-ico {
            position: absolute;
            width: 190px; height: 190px;
            top: 52%; left: 50%;
            margin: -95px 0 0 -95px;
            opacity: 0.26;
            animation: mm-t-ico 18s linear infinite;
            transform-style: preserve-3d;
        }
        @keyframes mm-t-ico {
            0%   { transform: rotateY(0deg) rotateX(12deg) rotateZ(0deg); }
            100% { transform: rotateY(360deg) rotateX(12deg) rotateZ(360deg); }
        }
        .mm-token-helix {
            position: absolute;
            bottom: 18px; left: 50%;
            transform: translateX(-50%);
            display: flex; align-items: center; gap: 8px;
            opacity: 0.35;
        }
        .mm-token-helix span {
            width: 5px; height: 5px; border-radius: 50%;
            background: #FF9E2C;
            box-shadow: 0 0 6px rgba(255,107,0,0.75);
            animation: mm-t-helix 1.6s ease-in-out infinite;
        }
        .mm-token-helix span:nth-child(2) { animation-delay: 0.15s; }
        .mm-token-helix span:nth-child(3) { animation-delay: 0.30s; }
        .mm-token-helix span:nth-child(4) { animation-delay: 0.45s; }
        .mm-token-helix span:nth-child(5) { animation-delay: 0.60s; }
        .mm-token-helix span:nth-child(6) { animation-delay: 0.75s; }
        .mm-token-helix span:nth-child(7) { animation-delay: 0.90s; }
        .mm-token-helix span:nth-child(8) { animation-delay: 1.05s; }
        @keyframes mm-t-helix {
            0%, 100% { transform: translateY(-5px) scale(0.75); opacity: 0.45; }
            50%      { transform: translateY(5px) scale(1.15); opacity: 1; }
        }
        .popup-title {
            font-size: 15px;
            font-weight: 700;
            color: #F4F4F6;
        }
        .popup-title strong {
            font-weight: 800;
            background: linear-gradient(90deg, #FF6B00, #FFB347, #FF6B00);
            background-size: 200% 200%;
            background-clip: text;
            -webkit-background-clip: text;
            color: transparent;
            -webkit-text-fill-color: transparent;
            animation: popupGradient 4s linear infinite;
        }
        @keyframes popupGradient {
            0%   { background-position: 0% 50%; }
            50%  { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }

        #token-reset-btn {
            background: rgba(255, 107, 0, 0.14);
            border: 1px solid rgba(255, 145, 40, 0.30);
            cursor: pointer;
            color: #FF9E2C;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
            transition: all 0.2s ease;
        }
        #token-reset-btn:hover {
            background: rgba(255, 255, 255, 0.15);
            color: #fff;
            transform: rotate(180deg);
        }
        
        .token-loading-bar {
            position: absolute;
            top: 0; left: 0;
            height: 2px;
            width: 0%;
            background: #FF6B00;
            z-index: 10003;
            display: none;
        }
        .token-loading-bar.active { display: block; animation: loading-progress 1.5s ease-in-out infinite; }
        @keyframes loading-progress { 0%{left:0;width:0} 50%{left:25%;width:75%} 100%{left:100%;width:0} }

        .token-tabs {
            display: flex;
            padding: 8px 16px;
            gap: 8px;
            overflow-x: auto;
            scrollbar-width: none;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            flex-shrink: 0;
        }
        .token-tabs::-webkit-scrollbar { display: none; }
        .token-tab {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 14px;
            background: transparent;
            border: none;
            border-radius: 8px;
            color: #888;
            cursor: pointer;
            font-size: 13px;
            font-weight: 500;
            white-space: nowrap;
            transition: all 0.2s ease;
        }
        .token-tab:hover { background: rgba(255, 255, 255, 0.05); color: #ccc; }
        .token-tab.active {
            background: rgba(255, 255, 255, 0.1);
            color: #fff;
        }
        .token-tab.active i {
          background: linear-gradient(90deg, #FF7A00, #FFB347, #FF7A00);
          background-size: 300% 300%;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: iconGradient 3s linear infinite;
        }

        @keyframes iconGradient {
          0%   { background-position: 0% 50%; }
          50%  { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        .tab-content-wrapper {
            flex: 1;
            overflow: hidden;
            position: relative;
        }
        .token-tab-content {
            position: absolute;
            top:0; left:0; right:0; bottom:0;
            padding: 16px;
            overflow-y: auto;
            visibility: hidden;
            opacity: 0;
            transform: translateY(10px);
            transition: opacity 0.3s ease, transform 0.3s ease, visibility 0.3s;
        }
        .token-tab-content.active {
            visibility: visible;
            opacity: 1;
            transform: translateY(0);
        }
        .token-tab-content::-webkit-scrollbar { width: 6px; }
        .token-tab-content::-webkit-scrollbar-track { background: transparent; }
        .token-tab-content::-webkit-scrollbar-thumb { background-color: rgba(255, 255, 255, 0.15); border-radius: 6px; }

        .token-info-section {
            margin-bottom: 15px;
            font-size: 13px;
            color: #aaa;
        }
        .centered-box {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            height: 100%;
            color: #888;
        }
        .big-icon { font-size: 48px; margin-bottom: 16px; color: rgba(255, 255, 255, 0.1); }
        .token-button {
          background: linear-gradient(90deg, #FF7A00, #E05200, #FF7A00);
          background-size: 300% 300%;
          color: #fff;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
          font-size: 14px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.3s ease;
          box-shadow: 0 4px 15px rgba(0,0,0,0.2);
          animation: gradientMove 6s ease infinite;
        }

      .token-button:hover {
        animation-duration: 3s;
        transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(0,0,0,0.3);
        }

      .token-button:active {
        animation-play-state: paused;
        transform: translateY(1px);
        box-shadow: 0 3px 10px rgba(0,0,0,0.25);
      }

      @keyframes gradientMove {
        0%   { background-position: 0% 50%; }
        50%  { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }

        #forum-list, #notifications-list {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .course-card, .notification-item, .student-item-card {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 12px;
            padding: 16px;
            transition: all 0.25s ease;
            position: relative;
        }
        .course-card:hover, .notification-item.clickable:hover {
            transform: translateY(-3px);
            background: rgba(255, 255, 255, 0.07);
            border-color: rgba(255, 255, 255, 0.15);
            box-shadow: 0 8px 25px rgba(0, 0, 0, 0.2);
        }
        .course-header h2 { font-size: 15px; font-weight: 600; color: #eee; margin:0 0 4px 0; }
        .course-code { font-size: 12px; color: #888; font-family: monospace; }
        .section-card { margin-top: 16px; background: rgba(0,0,0,0.2); border-radius: 10px; overflow:hidden; }
        .section-header { padding: 12px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; }
        .section-header h3 { font-size: 13px; font-weight: 500; margin: 0; color: #ccc; }
        .section-toggle { transition: transform 0.3s; }
        .section-toggle.collapsed { transform: rotate(-90deg); }
        .section-content { padding: 0 12px 12px; display: none; }
        .section-content.active { display: block; animation: fadeIn 0.5s; }
        
        .item-card {
            background: rgba(0, 0, 0, 0.3);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 8px; padding: 12px; margin-top: 8px;
        }
        .item-icon {
            background: linear-gradient(145deg, #FF7A00, #E05200);
            width: 36px; height: 36px; border-radius: 50%; display: flex;
            align-items: center; justify-content: center; margin-right: 12px;
            color: white; flex-shrink: 0;
        }

        .feedback-container { padding: 15px; text-align: center; }
        .feedback-container h3 { font-size: 18px; color: #fff; }
        .feedback-container p { font-size: 13px; color: #aaa; max-width: 350px; margin: 10px auto 20px auto; }
        .feedback-actions { display: flex; flex-direction: column; gap: 12px; }
        .feedback-button {
            position: relative;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 10px;
            padding: 15px;
            text-decoration: none;
            color: #f0f0f0;
            display: flex;
            align-items: center;
            gap: 15px;
            transition: color 0.3s ease;
            overflow: hidden;
            z-index: 1;
        }
        .feedback-button::before {
            content: "";
            position: absolute;
            inset: 0;
            border-radius: 10px;
            padding: 2px;
            background: linear-gradient(90deg, #FF7A00, #FFB347, #FF7A00);
            background-size: 300% 300%;
            animation: none;
            -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            -webkit-mask-composite: xor;
            mask-composite: exclude;
            z-index: -1;
        }
        .feedback-button:hover::before {
            animation: borderGradient 3s linear infinite;
        }
        @keyframes borderGradient {
            0%   { background-position: 0% 50%; }
            50%  { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }
        .feedback-button i { font-size: 24px; width: 30px; text-align: center; }
        .feedback-button.bug i { color: #e74c3c; }
        .feedback-button.feature i { color: #f1c40f; }
        .feedback-button div { display: flex; flex-direction: column; text-align: left; }
        .feedback-button span { font-weight: 600; }
        .feedback-button small { font-size: 12px; color: #888; }
        
        .settings-grid {
            display: flex !important;
            flex-direction: column !important;
            gap: 14px !important;
            padding: 8px 4px !important;
        }
        .setting-card {
            background: rgba(15, 23, 42, 0.85) !important;
            border: 1px solid rgba(99, 102, 241, 0.28) !important;
            border-radius: 18px !important;
            padding: 16px !important;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25) !important;
            overflow: hidden !important;
        }
        .setting-card .toggle-item {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            padding: 10px 0 !important;
            border-bottom: 1px solid rgba(148, 163, 184, 0.12) !important;
        }
        .setting-card .toggle-item:last-child {
            border-bottom: none !important;
            padding-bottom: 0 !important;
        }
        .setting-card .theme-selector {
            display: grid !important;
            grid-template-columns: repeat(3, 1fr) !important;
            gap: 8px !important;
            background: rgba(15, 23, 42, 0.5) !important;
            padding: 4px !important;
            border-radius: 12px !important;
        }
        .setting-card .settings-input {
            padding: 12px 14px !important;
            font-size: 13px !important;
            border-radius: 12px !important;
            border: 1px solid rgba(148, 163, 184, 0.2) !important;
        }
        #token-runner-popup.mentari-light .setting-card {
            background: rgba(255, 255, 255, 0.94) !important;
            border: 1px solid rgba(15, 23, 42, 0.08) !important;
            box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06) !important;
        }
        #token-runner-popup.mentari-light .card-header-title h3,
        #token-runner-popup.mentari-light .user-name,
        #token-runner-popup.mentari-light .toggle-info h4 {
            color: #0f172a !important;
        }
        #token-runner-popup.mentari-light .user-nim,
        #token-runner-popup.mentari-light .toggle-info p,
        #token-runner-popup.mentari-light .input-field label {
            color: #475569 !important;
        }
        /* Obsidian & Orange Hologram Overhaul */
        @keyframes mmOrangeHolo {
            0% { box-shadow: 0 0 24px rgba(249, 115, 22, 0.35), 0 24px 60px rgba(0, 0, 0, 0.7); border-color: rgba(249, 115, 22, 0.55); }
            50% { box-shadow: 0 0 38px rgba(251, 146, 60, 0.55), 0 24px 60px rgba(0, 0, 0, 0.7); border-color: rgba(251, 191, 36, 0.75); }
            100% { box-shadow: 0 0 24px rgba(249, 115, 22, 0.35), 0 24px 60px rgba(0, 0, 0, 0.7); border-color: rgba(249, 115, 22, 0.55); }
        }
        #token-runner-popup {
            background: rgba(9, 13, 22, 0.96) !important;
            border: 1.5px solid rgba(249, 115, 22, 0.55) !important;
            border-radius: 24px !important;
            animation: mmOrangeHolo 4s ease-in-out infinite !important;
        }
        #token-runner-popup .mm-macos-split {
            display: flex !important;
            flex-direction: column !important;
        }
        #token-runner-popup .popup-header {
            background: linear-gradient(90deg, rgba(249, 115, 22, 0.16), rgba(15, 23, 42, 0.95)) !important;
            border-bottom: 1px solid rgba(249, 115, 22, 0.25) !important;
            padding: 12px 16px !important;
        }
        #token-runner-popup .token-tabs {
            display: flex !important;
            flex-direction: row !important;
            width: 100% !important;
            overflow-x: auto !important;
            background: rgba(15, 23, 42, 0.8) !important;
            padding: 8px !important;
            gap: 6px !important;
            border-right: none !important;
            border-bottom: 1px solid rgba(249, 115, 22, 0.2) !important;
        }
        #token-runner-popup .token-tab {
            flex: 0 0 auto !important;
            border-radius: 999px !important;
            padding: 7px 14px !important;
            font-weight: 600 !important;
            transition: transform 0.2s ease, background 0.2s ease !important;
        }
        #token-runner-popup .token-tab.active {
            background: linear-gradient(135deg, #F97316, #EA580C) !important;
            color: #FFFFFF !important;
            transform: scale(1.03) !important;
            box-shadow: 0 4px 16px rgba(249, 115, 22, 0.45) !important;
        }
        #token-runner-popup.mentari-light {
            background: rgba(248, 250, 252, 0.97) !important;
            border-color: rgba(99, 102, 241, 0.25) !important;
        }
        #token-runner-popup.mentari-light .popup-header,
        #token-runner-popup.mentari-light .token-tabs {
            background: rgba(241, 245, 249, 0.95) !important;
        }
        .animated-card {
            opacity: 0;
            transform: translateY(20px);
            animation: fadeInUp 0.5s ease-out forwards;
        }
        @keyframes fadeInUp {
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        .user-card {
            text-align: center;
            padding: 0;
        }
        .user-card-header {
            background: linear-gradient(135deg, #3a3a3a 0%, #1e1e1e 100%);
            height: 80px;
            display: flex;
            justify-content: center;
            align-items: flex-end;
            position: relative;
        }
        .user-card-header .user-initial, .user-card-header img {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            border: 4px solid #1a1a1a;
            background: linear-gradient(145deg, #FF7A00, #E05200);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 36px;
            font-weight: 600;
            color: white;
            transform: translateY(50%);
        }
        .user-card-header img { object-fit: cover; }
        .user-card-body {
            padding: 50px 20px 20px 20px;
        }
        .user-name { margin: 0; font-size: 18px; color: #f0f0f0; }
        .user-nim { margin: 4px 0 8px 0; font-size: 14px; color: #888; }
        .user-role-badge { background: rgba(255, 255, 255, 0.1); background-clip: padding-box; color: transparent; background-image: linear-gradient(90deg, #FF7A00, #FFB347); -webkit-background-clip: text; -webkit-text-fill-color: transparent; padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; text-transform: capitalize; }
        .card-header-title {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px;
            background: rgba(255, 255, 255, 0.02);
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .card-header-title h3 {
            margin: 0;
            font-size: 15px;
            font-weight: 600;
            color: #eee;
        }
        .card-icon {
            background: linear-gradient(90deg, #FF7A00, #FFB347, #FF7A00);
            background-size: 300% 300%;
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            animation: textGradient 3s linear infinite;
        }
        @keyframes textGradient {
            0%   { background-position: 0% 50%; }
            50%  { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }
        .card-body {
            padding: 16px;
            display: flex;
            flex-direction: column;
            gap: 16px;
        }
        .input-field {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        .input-field label {
            font-size: 13px;
            font-weight: 500;
            color: #aaa;
            display: flex;
            align-items: center;
            gap: 6px;
        }
        .settings-input {
            background: rgba(0,0,0,0.3);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 8px;
            color: #fff; font-size: 14px;
            padding: 10px 14px;
            transition: all 0.2s ease;
        }
        .settings-input:focus {
            border-color: #FF7A00;
            background: rgba(0,0,0,0.4);
            box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.3);
        }
        .save-button {
            width: 100%;
            margin-top: 8px;
        }
        .toggle-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 12px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.05);
        }
        .toggle-item:last-child {
            border-bottom: none;
            padding-bottom: 0;
        }
        .toggle-info {
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .toggle-icon {
            font-size: 16px;
            color: #888;
            width: 20px;
            text-align: center;
        }
        .toggle-info h4 {
            margin: 0;
            font-size: 14px;
            font-weight: 500;
            color: #eee;
        }
        .toggle-info p {
            margin: 2px 0 0 0;
            font-size: 12px;
            color: #888;
        }
        .credits-section .developer {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .dev-info h4 { margin: 0; font-size: 14px; color: #eee; }
        .dev-info span { font-size: 12px; color: #888; }
        .dev-links a {
            color: #aaa;
            text-decoration: none;
            margin-left: 12px;
            transition: color 0.2s ease;
        }
        .dev-links a:hover { color: #FF7A00; }
        .love-footer {
            text-align: center;
            font-size: 13px;
            color: #888;
            padding-top: 12px;
            margin-top: 12px;
            border-top: 1px solid rgba(255, 255, 255, 0.05);
        }
        .love-footer .fa-heart {
            color: #e74c3c;
            animation: pulse 1.5s infinite ease-in-out;
        }
        @keyframes pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.2); }
        }
        #student-dashboard-container {
            display: flex;
            flex-direction: column;
            gap: 16px;
        }
        .stats-header {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 12px;
        }
        .stat-card {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 12px;
            padding: 12px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
            animation: fadeInUp 0.5s ease-out forwards;
        }
        .stat-icon {
          font-size: 20px;
          margin-bottom: 4px;
          background: linear-gradient(90deg, #FF7A00, #FFB347, #FF7A00);
          background-size: 300% 300%;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: statGradient 3s linear infinite;
        }

        @keyframes statGradient {
          0%   { background-position: 0% 50%; }
          50%  { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        .stat-value { font-size: 24px; font-weight: 700; color: #fff; }
        .stat-label { font-size: 11px; color: #888; text-transform: uppercase; }
        .control-card, .results-card, .student-list-card {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 12px;
        }
        .input-group { display: flex; gap: 8px; margin-bottom: 12px; }
        .group-input { flex-grow: 1; }
        .grouping-options { display: flex; gap: 16px; align-items: center; }
        .radio-container { display: flex; align-items: center; cursor: pointer; color: #ccc; font-size: 13px; }
        .radio-label { margin-left: 6px; }
        .results-hidden, .actions-hidden { display: none !important; opacity: 0; transform: translateY(10px); transition: all 0.3s ease; }
        #group-results-container, #floating-actions { transition: all 0.3s ease; }
        .groups-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
            gap: 12px;
        }
        .group-card {
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
            overflow: hidden;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .group-card-header { color: white; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; }
        .group-card-header h4 { margin: 0; font-size: 14px; }
        .group-card-header span { font-size: 12px; opacity: 0.8; }
        .group-card-body { padding: 4px; max-height: 200px; overflow-y: auto; }
        .group-card-body::-webkit-scrollbar { width: 4px; }
        .group-card-body::-webkit-scrollbar-thumb { background-color: rgba(255, 255, 255, 0.2); border-radius: 4px; }
        .group-member { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 4px; }
        .member-name { font-size: 13px; color: #ddd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .student-absen-small { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; font-size: 10px; font-weight: 600; border-radius: 50%; background: rgba(255, 255, 255, 0.1); color: #ccc; flex-shrink: 0; }
        .students-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 8px;
        }
        .student-card {
            background: rgba(0,0,0,0.2);
            border-radius: 6px;
            padding: 10px;
            display: flex;
            align-items: center;
            gap: 10px;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .student-absen {
            display: flex; align-items: center; justify-content: center;
            width: 28px; height: 28px; border-radius: 50%;
            background: linear-gradient(145deg, #FF7A00, #E05200);
            color: white; font-size: 12px; font-weight: 700; flex-shrink: 0;
        }
        .student-details { flex-grow: 1; }
        .student-name { margin: 0; font-size: 13px; font-weight: 500; color: #eee; }
        .student-nim { margin: 2px 0 0 0; font-size: 11px; color: #888; font-family: monospace; }
        #floating-actions {
            position: absolute;
            bottom: 20px;
            right: 20px;
            display: flex;
            flex-direction: column;
            gap: 12px;
            z-index: 10;
        }
        .fab-button {
            width: 50px; height: 50px;
            border-radius: 50%;
            border: none;
            background: linear-gradient(145deg, #FF7A00, #E05200);
            color: white;
            font-size: 18px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            transition: all 0.2s ease;
        }
        .fab-button:hover {
            transform: scale(1.1) rotate(5deg);
            box-shadow: 0 6px 16px rgba(0,0,0,0.4);
        }
        .fab-button.danger {
            background: #e74c3c;
        }
        #custom-confirm-modal { position: fixed; top: 0; left: 0; width: 100%; height: 100%; z-index: 10005; display: none; align-items: center; justify-content: center; }
        #custom-confirm-modal.visible { display: flex; }
        .custom-confirm-overlay { position: absolute; width: 100%; height: 100%; background-color: rgba(0, 0, 0, 0.7); backdrop-filter: blur(5px); animation: fadeIn 0.2s ease-out forwards; }
        .custom-confirm-box { background-color: #2a2a2a; color: #f0f0f0; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 1px solid #444; width: 90%; max-width: 400px; z-index: 1; transform: scale(0.95); opacity: 0; animation: zoomIn 0.2s ease-out forwards; }
        #custom-confirm-modal.visible .custom-confirm-box { opacity: 1; transform: scale(1); }
        .custom-confirm-header { padding: 16px 20px; border-bottom: 1px solid #444; }
        .custom-confirm-header h3 { margin: 0; font-size: 18px; color: #fff; }
        .custom-confirm-content { padding: 20px; font-size: 15px; line-height: 1.6; color: #ccc; }
        .custom-confirm-content p { margin: 0; }
        .custom-confirm-actions { padding: 16px 20px; background-color: #252525; display: flex; justify-content: flex-end; gap: 12px; border-bottom-left-radius: 12px; border-bottom-right-radius: 12px; }
        .custom-confirm-btn { border: none; border-radius: 6px; padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; }
        .custom-confirm-btn-cancel { background-color: #444; color: #f0f0f0; }
        .custom-confirm-btn-cancel:hover { background-color: #555; }
        .custom-confirm-btn-ok { background-color: #e74c3c; color: #fff; }
        .custom-confirm-btn-ok:hover { background-color: #c0392b; }
        @keyframes zoomIn { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }

        .forum-no-data {
            text-align: center; padding: 40px; color: #888; font-style: italic;
        }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        ${commonStyles}

        /* =====================================================
           LIQUID GLASS — ENHANCED GLASSMORPHISM
           ===================================================== */
        #token-runner-popup {
            background: rgba(14, 14, 20, 0.82) !important;
            backdrop-filter: blur(32px) saturate(200%) !important;
            -webkit-backdrop-filter: blur(32px) saturate(200%) !important;
            box-shadow: 0 24px 64px rgba(0,0,0,.6),
                        0 0 0 1px rgba(255,255,255,.07),
                        inset 0 1px 0 rgba(255,255,255,.10) !important;
            transition: background .4s ease, box-shadow .4s ease, width .4s cubic-bezier(.25,1,.5,1), height .4s cubic-bezier(.25,1,.5,1), border-radius .4s cubic-bezier(.25,1,.5,1) !important;
        }
        .popup-toggle {
            box-shadow: 0 4px 20px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.08) !important;
        }

        /* =====================================================
           THEME SELECTOR  (in Settings)
           ===================================================== */
        .theme-selector {
            display: flex; gap: 8px; margin-top: 4px;
        }
        .theme-btn {
            flex:1; display:flex; flex-direction:column; align-items:center; gap:5px;
            padding: 10px 6px; border-radius: 10px;
            border: 1px solid rgba(255,255,255,.10);
            background: rgba(255,255,255,.04);
            color: #888; font-size: 11px; font-weight:500;
            cursor: pointer; transition: all .2s ease;
        }
        .theme-btn i { font-size:16px; }
        .theme-btn:hover { background: rgba(255,255,255,.08); color:#ccc; }
        .theme-btn.theme-btn-active {
            background: rgba(52,152,219,.15);
            border-color: rgba(52,152,219,.4);
            color: #3b82f6;
        }

        /* =====================================================
           LIQUID GLASS — LIGHT MODE OVERRIDES
           ===================================================== */
        #token-runner-popup.mentari-light {
            background: rgba(235, 240, 255, 0.82) !important;
            border-color: rgba(100,120,220,.18) !important;
            box-shadow: 0 24px 64px rgba(60,80,180,.14),
                        0 0 0 1px rgba(255,255,255,.65),
                        inset 0 1px 0 rgba(255,255,255,.85) !important;
        }
        #token-runner-popup.mentari-light .popup-toggle {
            background: rgba(240,244,255,.97) !important;
            box-shadow: 0 4px 18px rgba(60,80,180,.18), inset 0 1px 0 rgba(255,255,255,.9) !important;
        }
        #token-runner-popup.mentari-light .popup-header {
            border-bottom-color: rgba(0,0,0,.07) !important;
        }
        #token-runner-popup.mentari-light .popup-title { color: #1a1a3e !important; }
        #token-runner-popup.mentari-light #token-reset-btn {
            background: rgba(0,0,0,.07) !important;
            border-color: rgba(0,0,0,.10) !important;
            color: #444 !important;
        }
        #token-runner-popup.mentari-light #token-reset-btn:hover { color:#000!important; background:rgba(0,0,0,.12)!important; }
        #token-runner-popup.mentari-light .token-tabs { border-bottom-color: rgba(0,0,0,.07)!important; }
        #token-runner-popup.mentari-light .token-tab { color: #666!important; }
        #token-runner-popup.mentari-light .token-tab:hover { background:rgba(0,0,0,.05)!important; color:#333!important; }
        #token-runner-popup.mentari-light .token-tab.active { background:rgba(0,0,0,.09)!important; color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .token-tab-content::-webkit-scrollbar-thumb { background-color:rgba(0,0,0,.12)!important; }
        #token-runner-popup.mentari-light .course-card,
        #token-runner-popup.mentari-light .notification-item,
        #token-runner-popup.mentari-light .stat-card,
        #token-runner-popup.mentari-light .control-card,
        #token-runner-popup.mentari-light .student-list-card,
        #token-runner-popup.mentari-light .setting-card {
            background: rgba(255,255,255,.62)!important;
            border-color: rgba(0,0,0,.09)!important;
        }
        #token-runner-popup.mentari-light .course-card:hover,
        #token-runner-popup.mentari-light .notification-item.clickable:hover {
            background: rgba(255,255,255,.80)!important;
            border-color: rgba(60,120,255,.2)!important;
        }
        #token-runner-popup.mentari-light .course-header h2 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .course-code { color:#6666aa!important; }
        #token-runner-popup.mentari-light .section-card { background:rgba(228,234,255,.55)!important; border-color:rgba(0,0,0,.08)!important; }
        #token-runner-popup.mentari-light .section-header { background:rgba(218,226,255,.75)!important; }
        #token-runner-popup.mentari-light .section-header h3 { color:#2a2a4e!important; }
        #token-runner-popup.mentari-light .item-card { background:rgba(245,248,255,.72)!important; border-color:rgba(0,0,0,.08)!important; }
        #token-runner-popup.mentari-light .item-details h4 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .item-content { border-left-color:rgba(0,0,0,.15)!important; color:#555!important; }
        #token-runner-popup.mentari-light .token-info-section { color:#555!important; }
        #token-runner-popup.mentari-light .centered-box { color:#888!important; }
        #token-runner-popup.mentari-light .big-icon { color:rgba(0,0,0,.10)!important; }
        #token-runner-popup.mentari-light .feedback-button { background:rgba(255,255,255,.55)!important; border-color:rgba(0,0,0,.08)!important; color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .feedback-button small { color:#666!important; }
        #token-runner-popup.mentari-light .feedback-container h3 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .feedback-container p { color:#666!important; }
        #token-runner-popup.mentari-light .user-card-header { background:linear-gradient(135deg,#dde4ff 0%,#f0f2ff 100%)!important; }
        #token-runner-popup.mentari-light .user-name { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .user-nim { color:#6666aa!important; }
        #token-runner-popup.mentari-light .card-header-title { background:rgba(0,0,0,.02)!important; border-bottom-color:rgba(0,0,0,.07)!important; }
        #token-runner-popup.mentari-light .card-header-title h3 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .settings-input { background:rgba(255,255,255,.80)!important; border-color:rgba(0,0,0,.12)!important; color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .settings-input::placeholder { color:#999!important; }
        #token-runner-popup.mentari-light .settings-input:focus { border-color:#3b82f6!important; box-shadow:0 0 0 3px rgba(59,130,246,.2)!important; }
        #token-runner-popup.mentari-light .input-field label { color:#555!important; }
        #token-runner-popup.mentari-light .toggle-item { border-bottom-color:rgba(0,0,0,.06)!important; }
        #token-runner-popup.mentari-light .toggle-info h4 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .toggle-info p { color:#666!important; }
        #token-runner-popup.mentari-light .toggle-icon { color:#6666aa!important; }
        #token-runner-popup.mentari-light .dev-info h4 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .dev-info span { color:#666!important; }
        #token-runner-popup.mentari-light .dev-links a { color:#777!important; }
        #token-runner-popup.mentari-light .dev-links a:hover { color:#3b82f6!important; }
        #token-runner-popup.mentari-light .love-footer { color:#666!important; border-top-color:rgba(0,0,0,.07)!important; }
        #token-runner-popup.mentari-light .stat-value { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .stat-label { color:#777!important; }
        #token-runner-popup.mentari-light .student-card { background:rgba(245,248,255,.65)!important; border-color:rgba(0,0,0,.08)!important; }
        #token-runner-popup.mentari-light .student-name { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .student-nim { color:#6666aa!important; }
        #token-runner-popup.mentari-light .radio-container { color:#444!important; }
        #token-runner-popup.mentari-light .group-card { background:rgba(245,248,255,.72)!important; border-color:rgba(0,0,0,.09)!important; }
        #token-runner-popup.mentari-light .member-name { color:#333!important; }
        #token-runner-popup.mentari-light .notification-lecturer { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .notification-time { color:rgba(0,0,0,.5)!important; }
        #token-runner-popup.mentari-light .notification-text { color:rgba(0,0,0,.7)!important; }
        #token-runner-popup.mentari-light .no-notifications { background:rgba(240,244,255,.5)!important; border-color:rgba(0,0,0,.06)!important; }
        #token-runner-popup.mentari-light .no-notifications p { color:rgba(0,0,0,.7)!important; }
        #token-runner-popup.mentari-light .no-notifications small { color:rgba(0,0,0,.5)!important; }
        #token-runner-popup.mentari-light .version-info-banner { background:rgba(255,255,255,.62)!important; border-color:rgba(0,0,0,.09)!important; }
        #token-runner-popup.mentari-light .version-text .label { color:#666!important; }
        #token-runner-popup.mentari-light .version-text .version-number { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .custom-confirm-box { background:rgba(240,244,255,.98)!important; border-color:rgba(0,0,0,.10)!important; }
        #token-runner-popup.mentari-light .custom-confirm-header h3 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .custom-confirm-content { color:#444!important; }
        #token-runner-popup.mentari-light .custom-confirm-actions { background:rgba(228,234,255,.75)!important; }
        #token-runner-popup.mentari-light .custom-confirm-btn-cancel { background:rgba(0,0,0,.10)!important; color:#444!important; }
        #token-runner-popup.mentari-light .slider { background-color:rgba(0,0,0,.15)!important; }
        #token-runner-popup.mentari-light .skeleton {
            background: linear-gradient(110deg, rgba(0,0,0,.04) 8%, rgba(0,0,0,.08) 18%, rgba(0,0,0,.04) 33%)!important;
        }
        #token-runner-popup.mentari-light .forum-no-data { color:#888!important; }
        #token-runner-popup.mentari-light .theme-btn { border-color:rgba(0,0,0,.10)!important; background:rgba(0,0,0,.04)!important; color:#666!important; }
        #token-runner-popup.mentari-light .theme-btn:hover { background:rgba(0,0,0,.08)!important; color:#333!important; }
        #token-runner-popup.mentari-light .theme-btn.theme-btn-active { background:rgba(59,130,246,.12)!important; border-color:rgba(59,130,246,.35)!important; color:#2563eb!important; }

        /* ── Forum / course card light mode fixes ── */
        #token-runner-popup.mentari-light .course-header { background:rgba(230,236,255,.75)!important; }
        #token-runner-popup.mentari-light .course-header-link:hover { background:rgba(210,222,255,.85)!important; }
        #token-runner-popup.mentari-light .section-toggle { color:#2a2a4e!important; }
        #token-runner-popup.mentari-light .materials-card { background:rgba(245,248,255,.72)!important; border-color:rgba(0,0,0,.08)!important; }
        #token-runner-popup.mentari-light .materials-card h4 { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .material-item { background:rgba(230,236,255,.65)!important; border-color:rgba(0,0,0,.08)!important; color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .material-item:hover { background:rgba(210,222,255,.85)!important; box-shadow:0 4px 8px rgba(0,0,0,.08)!important; }
        #token-runner-popup.mentari-light .forum-topics { border-top-color:rgba(0,0,0,.08)!important; }
        #token-runner-popup.mentari-light .topic-badge { background:rgba(0,100,30,.10)!important; color:#14451a!important; border-color:rgba(0,100,30,.25)!important; }
        #token-runner-popup.mentari-light .topic-badge:hover { background:rgba(0,100,30,.20)!important; color:#0a3a0a!important; box-shadow:0 2px 4px rgba(0,0,0,.10)!important; }
        #token-runner-popup.mentari-light .notification-title { color:#1a1a3e!important; }
        #token-runner-popup.mentari-light .warning-message { background:rgba(255,220,40,.12)!important; border-color:rgba(200,150,0,.30)!important; color:#5c4a00!important; }

        /* =====================================================
           TRANSITION — smooth theme switch
           ===================================================== */
        #token-runner-popup, #token-runner-popup * {
            transition-property: background, background-color, border-color, color, box-shadow !important;
            transition-duration: .3s !important;
            transition-timing-function: ease !important;
        }
        /* Re-enable animation for animated-card so it plays on first render */
        #token-runner-popup .animated-card {
            transition-property: opacity, transform !important;
            transition-duration: .5s !important;
        }

        /* macOS Redesign (Forum -> Setting) */
        #token-runner-popup.mentari-light {
            --mm-window-bg: #F7F7F8;
            --mm-surface: #FFFFFF;
            --mm-surface-secondary: #EFEFF1;
            --mm-titlebar-bg: #FFFFFF;
            --mm-border: rgba(0, 0, 0, 0.12);
            --mm-border-strong: rgba(0, 0, 0, 0.24);
            --mm-text: #111111;
            --mm-text-muted: #555558;
            --mm-input-bg: #FFFFFF;
            --mm-hover-bg: rgba(0, 0, 0, 0.04);
            --mm-active-bg: rgba(0, 0, 0, 0.08);
            background: rgba(247, 247, 248, 0.92);
            color: #111111;
        }
        #token-runner-popup.mentari-light .tab-content-wrapper,
        #token-runner-popup.mentari-light .token-tab-content {
            background: #F7F7F8 !important;
            color: #111111 !important;
        }
        #token-runner-popup.mentari-light .token-tabs {
            background: #EFEFF1 !important;
            border-right-color: rgba(0, 0, 0, 0.12) !important;
        }
        #token-runner-popup.mentari-light .mm-token-macos-header,
        #token-runner-popup.mentari-light .popup-header {
            background: #FFFFFF !important;
            color: #111111 !important;
            border-bottom-color: rgba(0, 0, 0, 0.12) !important;
        }
        #token-runner-popup.mentari-light .setting-card,
        #token-runner-popup.mentari-light .toggle-item,
        #token-runner-popup.mentari-light .user-card,
        #token-runner-popup.mentari-light .course-card,
        #token-runner-popup.mentari-light .stat-card,
        #token-runner-popup.mentari-light .control-card,
        #token-runner-popup.mentari-light .student-list-card,
        #token-runner-popup.mentari-light .notification-item,
        #token-runner-popup.mentari-light .feedback-button,
        #token-runner-popup.mentari-light .token-info-section {
            background: #FFFFFF !important;
            color: #111111 !important;
            border-color: rgba(0, 0, 0, 0.12) !important;
        }
        #token-runner-popup.mentari-light [data-theme-btn] {
            background: #EFEFF1 !important;
            color: #111111 !important;
            border: 1px solid rgba(0, 0, 0, 0.12) !important;
        }
        #token-runner-popup.mentari-light [data-theme-btn].theme-btn-active {
            background: #FF4F00 !important;
            color: #FFFFFF !important;
            border-color: #FF4F00 !important;
        }
        #token-runner-popup.mentari-light .user-role-badge {
            background: #EFEFF1 !important;
            color: #555558 !important;
        }
        #token-runner-popup.mentari-light .user-name,
        #token-runner-popup.mentari-light .toggle-info h4,
        #token-runner-popup.mentari-light .card-header-title h3,
        #token-runner-popup.mentari-light .input-field label {
            color: #111111 !important;
        }
        #token-runner-popup.mentari-light .toggle-info p,
        #token-runner-popup.mentari-light .user-nim {
            color: #555558 !important;
        }
        #token-runner-popup.mentari-light input,
        #token-runner-popup.mentari-light textarea,
        #token-runner-popup.mentari-light select {
            background: #FFFFFF !important;
            color: #111111 !important;
            border-color: rgba(0, 0, 0, 0.18) !important;
        }
        @keyframes mmTabFadeIn {
            0% { opacity: 0; transform: translateY(6px); }
            100% { opacity: 1; transform: translateY(0); }
        }
        #token-runner-popup:not(.collapsed) .popup-toggle {
            display: none;
        }
        /* Total Redesign: Top Segmented Pill Navigation + Full-Width Content */
        #token-runner-popup .mm-macos-split {
            display: flex !important;
            flex-direction: column !important;
        }
        #token-runner-popup .token-tabs {
            width: 100% !important;
            display: flex !important;
            flex-direction: row !important;
            overflow-x: auto !important;
            gap: 6px !important;
            padding: 10px 14px !important;
            border-right: none !important;
            border-bottom: 1px solid var(--mm-border, rgba(255,255,255,0.10)) !important;
            background: var(--mm-surface-secondary, #18181B) !important;
            scrollbar-width: none !important;
        }
        #token-runner-popup .token-tabs::-webkit-scrollbar {
            display: none !important;
        }
        #token-runner-popup .token-tab {
            width: auto !important;
            flex: 0 0 auto !important;
            padding: 7px 14px !important;
            border-radius: 999px !important;
            font-size: 12.5px !important;
            font-weight: 600 !important;
            background: transparent !important;
            color: var(--mm-text-muted, #9E9EA4) !important;
            border: 1px solid transparent !important;
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
        }
        #token-runner-popup .token-tab.active {
            background: #FF4F00 !important;
            color: #FFFFFF !important;
            box-shadow: 0 4px 12px rgba(255, 79, 0, 0.30) !important;
        }
        #token-runner-popup .token-tab.active i {
            color: #FFFFFF !important;
        }
        #token-runner-popup .tab-content-wrapper {
            padding: 0 !important;
        }
        #token-runner-popup .token-tab-content {
            padding: 16px !important;
        }
        #token-runner-popup .course-card,
        #token-runner-popup .forum-item,
        #token-runner-popup .topic-item,
        #token-runner-popup .stat-card,
        #token-runner-popup .control-card,
        #token-runner-popup .student-list-card,
        #token-runner-popup .student-card,
        #token-runner-popup .notification-item,
        #token-runner-popup .note-card,
        #token-runner-popup .feedback-button,
        #token-runner-popup .setting-card,
        #token-runner-popup .user-info-card,
        #token-runner-popup .toggle-item,
        #token-runner-popup .token-info-section {
            background: var(--mm-surface, #1C1C1F);
            border: 1px solid var(--mm-border, rgba(255,255,255,0.12));
            border-radius: 12px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
            transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.15s ease, box-shadow 0.15s ease;
        }
        #token-runner-popup .course-card:hover,
        #token-runner-popup .stat-card:hover,
        #token-runner-popup .feedback-button:hover,
        #token-runner-popup .notification-item:hover {
            transform: translateY(-2px);
            border-color: var(--mm-border-strong, rgba(255,255,255,0.24));
        }
        #token-runner-popup .token-button {
            background: #FF4F00;
            color: #FFFFFF;
            border: none;
            border-radius: 8px;
            font-weight: 600;
            transition: background 0.15s ease, transform 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }
        #token-runner-popup .token-button:active {
            transform: scale(0.96);
        }
        #token-runner-popup input[type="text"],
        #token-runner-popup input[type="number"],
        #token-runner-popup input[type="password"],
        #token-runner-popup textarea,
        #token-runner-popup select {
            background: var(--mm-input-bg, #141416);
            color: var(--mm-text, #F5F5F6);
            border: 1px solid var(--mm-border, rgba(255,255,255,0.12));
            border-radius: 8px;
        }
        #token-runner-popup input:focus,
        #token-runner-popup textarea:focus,
        #token-runner-popup select:focus {
            outline: none;
            border-color: #FF4F00;
            box-shadow: 0 0 0 3px rgba(255, 79, 0, 0.18);
        }

        /* macOS Section Headers & Empty States */
        #token-runner-popup .mm-macos-section-header {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px 16px;
        }
        #token-runner-popup .mm-macos-header-badge {
            width: 36px;
            height: 36px;
            border-radius: 10px;
            background: rgba(255, 79, 0, 0.14);
            color: #FF4F00;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            flex-shrink: 0;
        }
        #token-runner-popup .mm-macos-empty-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            gap: 12px;
            padding: 28px 20px;
        }
        #token-runner-popup .mm-macos-empty-icon {
            width: 48px;
            height: 48px;
            border-radius: 14px;
            background: rgba(255, 79, 0, 0.14);
            color: #FF4F00;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
        }

        /* macOS System Settings & SaaS Profile Banner (#user-info-tab) */
        #token-runner-popup #user-info-tab .settings-grid {
            display: flex !important;
            flex-direction: column !important;
            gap: 14px !important;
        }
        #token-runner-popup #user-info-tab .user-card {
            display: flex !important;
            flex-direction: column !important;
            padding: 18px !important;
            margin-bottom: 0 !important;
            border-radius: 16px !important;
            border: 1px solid var(--mm-border, rgba(255,255,255,0.12)) !important;
            background: var(--mm-surface, #1C1C1F) !important;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.14) !important;
        }
        #token-runner-popup #user-info-tab .setting-card {
            padding: 16px !important;
            margin-bottom: 0 !important;
            border-radius: 16px !important;
            border: 1px solid var(--mm-border, rgba(255,255,255,0.12)) !important;
            background: var(--mm-surface, #1C1C1F) !important;
            box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08) !important;
        }
        #token-runner-popup #user-info-tab .card-header-title {
            display: flex !important;
            align-items: center !important;
            gap: 10px !important;
            margin-bottom: 14px !important;
            padding-bottom: 10px !important;
            border-bottom: 1px solid var(--mm-border, rgba(255,255,255,0.08)) !important;
        }
        #token-runner-popup #user-info-tab .card-header-title .card-icon {
            width: 28px !important;
            height: 28px !important;
            border-radius: 8px !important;
            background: rgba(255, 79, 0, 0.14) !important;
            color: #FF4F00 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            font-size: 13px !important;
        }
        #token-runner-popup #user-info-tab .toggle-item {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 12px !important;
            padding: 12px 14px !important;
            margin-bottom: 8px !important;
            border-radius: 12px !important;
            background: var(--mm-surface-secondary, #222226) !important;
            border: 1px solid var(--mm-border, rgba(255,255,255,0.08)) !important;
            transition: transform 0.15s ease, border-color 0.15s ease !important;
        }
        #token-runner-popup #user-info-tab .toggle-item:last-child {
            margin-bottom: 0 !important;
        }
        #token-runner-popup #forum-list,
        #token-runner-popup #notifications-list {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
    `;

    document.head.appendChild(style);
    document.body.appendChild(popup);

    // Apply the saved/system theme immediately
    applyMentariTheme();

    (function enableTabGradients() {
      const tabs = document.querySelector(".token-tabs");
      if (!tabs) return;

      function updateGradient() {
        const maxScrollLeft = tabs.scrollWidth - tabs.clientWidth;
        tabs.classList.toggle("show-left", tabs.scrollLeft > 5);
        tabs.classList.toggle(
          "show-right",
          tabs.scrollLeft < maxScrollLeft - 5,
        );
      }

      updateGradient();
      tabs.addEventListener("scroll", updateGradient);
      window.addEventListener("resize", updateGradient);
    })();

    (function enableDragScroll() {
      const tabs = document.querySelector(".token-tabs");
      if (!tabs) return;

      let isDown = false;
      let startX;
      let scrollLeft;

      tabs.addEventListener("mousedown", (e) => {
        isDown = true;
        startX = e.pageX - tabs.offsetLeft;
        scrollLeft = tabs.scrollLeft;
        tabs.style.cursor = "grabbing";
      });
      tabs.addEventListener("mouseleave", () => {
        isDown = false;
        tabs.style.cursor = "grab";
      });
      tabs.addEventListener("mouseup", () => {
        isDown = false;
        tabs.style.cursor = "grab";
      });
      tabs.addEventListener("mousemove", (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - tabs.offsetLeft;
        const walk = (x - startX) * 1.5;
        tabs.scrollLeft = scrollLeft - walk;
      });
    })();

    document
      .getElementById("add-notes-section-btn")
      .addEventListener("click", injectNotesUI);

    function refreshAndTrackWithLoading() {
      const loadingBar = document.querySelector(".token-loading-bar");
      loadingBar.classList.add("active");

      if (typeof window.refreshAndTrack === "function") {
        const result = window.refreshAndTrack();
        if (result && typeof result.then === "function") {
          result.finally(() => {
            setTimeout(() => loadingBar.classList.remove("active"), 500);
          });
        } else {
          setTimeout(() => loadingBar.classList.remove("active"), 1500);
        }
      } else {
        setTimeout(() => loadingBar.classList.remove("active"), 1500);
      }
    }

    let isDragging = false,
      offsetX = 0,
      offsetY = 0;
    const header = popup.querySelector(".popup-header");
    const closeBtn = popup.querySelector("#mm-close-popup-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleCollapse();
      });
    }

    function startDrag(clientX, clientY) {
      if (popup.classList.contains("collapsed")) return;
      isDragging = true;
      offsetX = clientX - popup.getBoundingClientRect().left;
      offsetY = clientY - popup.getBoundingClientRect().top;
      popup.style.transition = "none";
    }

    function onDrag(clientX, clientY) {
      if (!isDragging) return;
      const x = clientX - offsetX;
      const y = clientY - offsetY;
      popup.style.left = `${Math.max(0, Math.min(x, window.innerWidth - popup.offsetWidth))}px`;
      popup.style.top = `${Math.max(0, Math.min(y, window.innerHeight - popup.offsetHeight))}px`;
    }

    function stopDrag() {
      if (!isDragging) return;
      isDragging = false;
      popup.style.transition = "";
    }

    header.addEventListener("mousedown", (e) => {
      if (!e.target.closest("button, a")) startDrag(e.clientX, e.clientY);
    });
    document.addEventListener("mousemove", (e) => onDrag(e.clientX, e.clientY));
    document.addEventListener("mouseup", stopDrag);

    header.addEventListener(
      "touchstart",
      (e) => {
        if (!e.target.closest("button, a"))
          startDrag(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true },
    );
    document.addEventListener(
      "touchmove",
      (e) => {
        if (isDragging) onDrag(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true },
    );
    document.addEventListener("touchend", stopDrag);

    const toggle = popup.querySelector(".popup-toggle");
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      popup.classList.toggle("collapsed");
      if (!popup.classList.contains("collapsed")) {
        const now = Date.now();
        if (!window.__mmLastAutoRefresh || now - window.__mmLastAutoRefresh > 30000) {
          window.__mmLastAutoRefresh = now;
          refreshAndTrackWithLoading();
        }
      }
    });

    document
      .getElementById("token-reset-btn")
      .addEventListener("click", refreshAndTrackWithLoading);

    document.querySelectorAll(".token-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document
          .querySelectorAll(".token-tab")
          .forEach((t) => t.classList.remove("active"));
        document
          .querySelectorAll(".token-tab-content")
          .forEach((c) => c.classList.remove("active"));

        tab.classList.add("active");
        const tabId = tab.dataset.tab + "-tab";
        document.getElementById(tabId).classList.add("active");
      });
    });

    addPositionToggleToPopup();
    applyDefaultPosition();
  }

  function addPositionToggleToPopup() {
    const popup = document.getElementById("token-runner-popup");
    if (!popup) return;

    const positions = [
      { bottom: "20px", right: "20px", top: "auto", left: "auto" },
      { bottom: "20px", right: "auto", top: "auto", left: "20px" },
      { bottom: "auto", right: "auto", top: "20px", left: "20px" },
      { bottom: "auto", right: "20px", top: "20px", left: "auto" },
    ];

    let currentPosition = parseInt(
      localStorage.getItem("tokenRunnerPosition") || "0",
    );

    function applyPosition(posIndex) {
      const pos = positions[posIndex];
      Object.assign(popup.style, pos);
    }

    window.applyDefaultPosition = function () {
      applyPosition(currentPosition);
    };
  }

  function toggleCollapse() {
    const popup = document.getElementById("token-runner-popup");
    if (popup) {
      popup.classList.toggle("collapsed");
    }
  }

  function decodeToken(token) {
    try {
      if (!token) return null;
      if (token.startsWith("Bearer ")) token = token.substring(7);

      const base64Url = token.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(base64));

      return {
        token,
        payload,
        userId: payload.id || payload.username || payload.sub || "unknown",
        username: payload.username || payload.name || payload.sub || "unknown",
        fullname:
          payload.fullname || payload.name || payload.username || "unknown",
        role: payload.role || payload.roles || "unknown",
        expires: payload.exp
          ? new Date(payload.exp * 1000).toLocaleString()
          : "unknown",
      };
    } catch (e) {
      console.error("Error decoding token:", e);
      return null;
    }
  }

  function extractCourseCodeFromUrl(url) {
    const courseCodeRegex =
      /\/api\/user-course\/([0-9]{5}-[0-9A-Z]+(?:-[0-9A-Z]+)?)/;
    const match = url.match(courseCodeRegex);
    if (match && match[1]) return match[1];

    const pageUrlRegex = /\/u-courses\/([0-9]{5}-[0-9A-Z]+(?:-[0-9A-Z]+)?)/;
    const pageMatch = url.match(pageUrlRegex);
    if (pageMatch && pageMatch[1]) return pageMatch[1];

    return null;
  }

  function createCustomUrl(courseCode) {
    return courseCode
      ? `https://mentari.unpam.ac.id/u-courses/${courseCode}`
      : null;
  }

  function updateTokenUI(token, tokenInfo) {
    const tokenTab = document.getElementById("token-data-tab");
    if (!tokenTab) return;

    let tokenDisplay = token;
    if (tokenDisplay && tokenDisplay.length > 40) {
      tokenDisplay =
        tokenDisplay.substring(0, 15) +
        "..." +
        tokenDisplay.substring(tokenDisplay.length - 15);
    }

    tokenTab.innerHTML = `
      <div class="token-info-section">
        <h4>Bearer Token</h4>
        <p><span class="token-value">${tokenDisplay || "Tidak ditemukan"}</span>
          <button class="token-copy-btn" data-copy="${token}">Copy</button>
        </p>
      </div>
      <div class="token-info-section">
        <h4>Payload</h4>
        <pre>${JSON.stringify(tokenInfo?.payload || {}, null, 2)}</pre>
      </div>
    `;

    tokenTab.querySelectorAll(".token-copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const textToCopy = btn.getAttribute("data-copy");
        navigator.clipboard.writeText(textToCopy).then(() => {
          const originalText = btn.innerText;
          btn.innerText = "Copied!";
          setTimeout(() => {
            btn.innerText = originalText;
          }, 1500);
        });
      });
    });
  }

  function updateUserInfoUI(tokenInfo) {
    const userInfoTab = document.getElementById("user-info-tab");
    if (!userInfoTab || !tokenInfo) return;

    const userInitial = tokenInfo.fullname.charAt(0).toUpperCase();
    const userImage = tokenInfo.foto_profil
      ? `<img src="${tokenInfo.foto_profil}" alt="Profile Picture">`
      : `<div class="user-initial">${userInitial}</div>`;

    userInfoTab.innerHTML = `
      <div class="settings-grid" style="display:flex;flex-direction:column;gap:14px;">
        <div class="setting-card user-card" style="padding:18px;">
          <div style="display:flex;align-items:center;gap:14px;">
            <div class="user-card-header" style="margin:0;flex-shrink:0;">
              ${userImage}
            </div>
            <div class="user-card-body" style="text-align:left;padding:0;min-width:0;flex:1;">
              <h3 class="user-name" style="margin:0 0 4px 0;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tokenInfo.fullname}</h3>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="user-nim" style="margin:0;font-size:11px;font-family:monospace;padding:2px 8px;border-radius:999px;background:rgba(249,115,22,0.18);color:#FB923C;font-weight:600;">${tokenInfo.username}</span>
                <span class="user-role-badge" style="font-size:11px;padding:2px 8px;border-radius:999px;">${tokenInfo.role}</span>
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;padding-top:12px;border-top:1px solid rgba(148,163,184,0.16);font-size:12px;">
            <span style="display:inline-flex;align-items:center;gap:6px;color:#34d399;font-weight:600;"><span style="width:7px;height:7px;border-radius:50%;background:#34d399;display:inline-block;"></span> Lisensi Aktif</span>
            <span style="opacity:0.75;font-family:monospace;font-weight:600;">Mentari Enhancer v${typeof window.mentariModVersion !== "undefined" ? window.mentariModVersion : (document.getElementById("mentari-mod-token-script")?.dataset?.version || "7.4")}</span>
          </div>
        </div>
        <div class="setting-card" style="padding:14px 16px;">
          <div class="card-header-title" style="margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid rgba(148,163,184,0.14);">
            <i class="fas fa-key card-icon"></i>
            <h3 style="font-size:13px;letter-spacing:0.02em;text-transform:uppercase;opacity:0.85;">Kunci & Integrasi</h3>
          </div>
          <div class="card-body" style="padding:0;gap:10px;">
            <div class="input-field">
              <label for="activation-key-input" style="font-size:12px;opacity:0.8;">
                <i class="fas fa-shield-alt"></i> Kunci Aktivasi
              </label>
              <input type="password" id="activation-key-input" class="settings-input" placeholder="Masukkan Kunci Aktivasi Anda">
            </div>
            <div class="input-field">
              <label for="gemini-api-key-input" style="font-size:12px;opacity:0.8;">
                <i class="fab fa-google"></i> Kunci API Gemini
              </label>
              <input type="password" id="gemini-api-key-input" class="settings-input" placeholder="Opsional: Masukkan Kunci API Gemini">
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
              <button id="save-keys-btn" class="token-button save-button" style="flex:1;min-width:130px;"><i class="fas fa-save"></i> Simpan Kunci</button>
              <button id="logout-activation-btn" type="button" class="token-button mm-btn-danger" style="flex:1;min-width:130px;"><i class="fas fa-sign-out-alt"></i> Logout</button>
            </div>
          </div>
        </div>
        <div class="setting-card" style="padding:14px 16px;">
          <div class="card-header-title" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(148,163,184,0.14);">
            <i class="fas fa-toggle-on card-icon"></i>
            <h3 style="font-size:13px;letter-spacing:0.02em;text-transform:uppercase;opacity:0.85;">Pengaturan Fitur</h3>
          </div>
          <div class="card-body" style="padding:0;">
            <div class="toggle-item">
              <div class="toggle-info">
                <i class="fas fa-tasks toggle-icon"></i>
                <div>
                  <h4>Auto Selesai Kuis</h4>
                  <p>Otomatis menyelesaikan kuis.</p>
                </div>
              </div>
              <label class="switch">
                <input type="checkbox" id="auto-finish-quiz-toggle" ${localStorage.getItem("auto_finish_quiz") === "true" ? "checked" : ""}>
                <span class="slider round"></span>
              </label>
            </div>
            <div class="toggle-item">
              <div class="toggle-info">
                <i class="fas fa-poll-h toggle-icon"></i>
                <div>
                  <h4>Auto Isi Kuesioner</h4>
                  <p>Otomatis mengisi kuesioner.</p>
                </div>
              </div>
              <label class="switch">
                <input type="checkbox" id="auto-fill-questionnaire-toggle" ${localStorage.getItem("auto_fill_questionnaire") === "true" ? "checked" : ""}>
                <span class="slider round"></span>
              </label>
            </div>
            <div class="toggle-item">
              <div class="toggle-info">
                <i class="fas fa-robot toggle-icon"></i>
                <div>
                  <h4>Asisten AI Gemini</h4>
                  <p>Aktifkan chatbot AI di halaman.</p>
                </div>
              </div>
              <label class="switch">
                <input type="checkbox" id="gemini-toggle" ${localStorage.getItem("gemini_enabled") === "true" ? "checked" : ""}>
                <span class="slider round"></span>
              </label>
            </div>
            <div class="toggle-item">
              <div class="toggle-info">
                <i class="fas fa-hand-pointer toggle-icon"></i>
                <div>
                  <h4>Haptic Feedback</h4>
                  <p>Getaran sentuh.</p>
                </div>
              </div>
              <label class="switch">
                <input type="checkbox" id="haptic-toggle" ${localStorage.getItem("mentari_haptic_enabled") !== "false" ? "checked" : ""}>
                <span class="slider round"></span>
              </label>
            </div>
          </div>
        </div>
        <div class="setting-card" style="padding:14px 16px;">
          <div class="card-header-title" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(148,163,184,0.14);">
            <i class="fas fa-palette card-icon"></i>
            <h3 style="font-size:13px;letter-spacing:0.02em;text-transform:uppercase;opacity:0.85;">Tema Tampilan</h3>
          </div>
          <div class="card-body" style="padding:0;">
            <div class="input-field">
              <label style="font-size:12px;opacity:0.8;"><i class="fas fa-adjust"></i> Pilih Mode Warna</label>
              <div class="theme-selector">
                <button class="theme-btn ${(localStorage.getItem("mentari_theme") || "dark") === "dark" ? "theme-btn-active" : ""}" data-theme-btn="dark">
                  <i class="fas fa-moon"></i> Gelap
                </button>
                <button class="theme-btn ${(localStorage.getItem("mentari_theme") || "dark") === "light" ? "theme-btn-active" : ""}" data-theme-btn="light">
                  <i class="fas fa-sun"></i> Terang
                </button>
                <button class="theme-btn ${(localStorage.getItem("mentari_theme") || "dark") === "auto" ? "theme-btn-active" : ""}" data-theme-btn="auto">
                  <i class="fas fa-circle-half-stroke"></i> Otomatis
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="setting-card" style="padding:14px 16px;">
          <div class="card-header-title" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(148,163,184,0.14);">
            <i class="fas fa-code card-icon"></i>
            <h3 style="font-size:13px;letter-spacing:0.02em;text-transform:uppercase;opacity:0.85;">Kredit & Pengembang</h3>
          </div>
          <div class="card-body credits-section">
              <div class="developer">
                  <div class="dev-info">
                      <h4>Lukman Muludin</h4>
                      <span>Lead Developer</span>
                  </div>
                  <div class="dev-links">
                      <a href="https://instagram.com/_.chopin" target="_blank" title="Instagram"><i class="fab fa-instagram"></i></a>
                      <a href="https://facebook.com/lukman.mauludin.754" target="_blank" title="Facebook"><i class="fab fa-facebook"></i></a>
                      <a href="https://github.com/Lukman754" target="_blank" title="GitHub"><i class="fab fa-github"></i></a>
                  </div>
              </div>
              <div class="developer">
                  <div class="dev-info">
                      <h4>Ananda Anugrah H</h4>
                      <span>Core Developer</span>
                  </div>
                  <div class="dev-links">
                      <a href="https://instagram.com/nando_fiingerstyle" target="_blank" title="Instagram"><i class="fab fa-instagram"></i></a>
                      <a href="https://t.me/Savarez77" target="_blank" title="Telegram"><i class="fab fa-telegram"></i></a>
                      <a href="https://github.com/AnandaAnugrahHandyanto" target="_blank" title="GitHub"><i class="fab fa-github"></i></a>
                  </div>
              </div>
              <div class="love-footer">
                  Dibuat dengan <i class="fas fa-heart"></i> untuk mahasiswa UNPAM
              </div>
          </div>
        </div>
      </div>
    `;

    const activationKeyInput = document.getElementById("activation-key-input");
    const geminiApiKeyInput = document.getElementById("gemini-api-key-input");
    const saveKeysBtn = document.getElementById("save-keys-btn");
    const autoFinishQuizToggle = document.getElementById(
      "auto-finish-quiz-toggle",
    );
    const autoFillQuestionnaireToggle = document.getElementById(
      "auto-fill-questionnaire-toggle",
    );
    const geminiToggle = document.getElementById("gemini-toggle");
    const hapticToggle = document.getElementById("haptic-toggle");

    function sendToExtensionBg(payload) {
      return new Promise((resolve) => {
        const requestId = "mm_" + Date.now() + "_" + Math.random().toString(36).slice(2);
        const handler = (event) => {
          if (
            event.source !== window ||
            !event.data ||
            event.data.source !== "MM_EXT_BRIDGE" ||
            event.data.requestId !== requestId
          ) {
            return;
          }
          window.removeEventListener("message", handler);
          resolve(event.data.response);
        };
        window.addEventListener("message", handler);
        window.postMessage(
          { source: "MM_PAGE_BRIDGE", requestId, payload },
          window.location.origin,
        );
      });
    }

    activationKeyInput.value = "";
    activationKeyInput.placeholder = "Masukkan kunci aktivasi baru (opsional)";
    geminiApiKeyInput.value = "";
    geminiApiKeyInput.placeholder = "Masukkan API key Gemini baru (opsional)";

    const logoutActivationBtn = document.getElementById("logout-activation-btn");
    if (logoutActivationBtn) {
      logoutActivationBtn.addEventListener("click", async () => {
        logoutActivationBtn.disabled = true;
        logoutActivationBtn.innerHTML =
          '<i class="fas fa-spinner fa-spin"></i> Keluar...';
        try {
          const res = await sendToExtensionBg({ type: "MM_LOGOUT" });
          if (res && res.ok) {
            showCustomAlert(
              "Berhasil logout dari kunci aktivasi. Perangkat ini sudah dilepas.",
              "success",
            );
            setTimeout(() => {
              const popup = document.getElementById("token-runner-popup");
              if (popup) popup.remove();
              if (typeof window.initializeApiKeyManager === "function") {
                window.initializeApiKeyManager();
              } else {
                window.location.reload();
              }
            }, 900);
          } else {
            showCustomAlert(
              res?.message || "Gagal logout dari kunci aktivasi.",
              "error",
            );
          }
        } catch (err) {
          showCustomAlert("Terjadi kesalahan saat logout.", "error");
        } finally {
          logoutActivationBtn.disabled = false;
          logoutActivationBtn.innerHTML =
            '<i class="fas fa-sign-out-alt"></i> Logout Aktivasi';
        }
      });
    }

    saveKeysBtn.addEventListener("click", async () => {
      saveKeysBtn.disabled = true;
      saveKeysBtn.innerHTML =
        '<i class="fas fa-spinner fa-spin"></i> Memvalidasi...';

      const activationKey = activationKeyInput.value.trim();
      const geminiApiKey = geminiApiKeyInput.value.trim();

      if (activationKey) {
        const res = await sendToExtensionBg({
          type: "MM_ACTIVATE",
          activationKey,
        });
        if (res && res.ok) {
          showCustomAlert(
            "Kunci Aktivasi berhasil divalidasi oleh server!",
            "success",
          );
          activationKeyInput.value = "";
        } else {
          showCustomAlert(
            res?.message || "Kunci Aktivasi tidak valid. Silakan periksa kembali.",
            "error",
          );
          saveKeysBtn.disabled = false;
          saveKeysBtn.innerHTML = '<i class="fas fa-save"></i> Simpan Kunci';
          return;
        }
      }

      if (geminiApiKey) {
        const res = await sendToExtensionBg({
          type: "MM_SAVE_GEMINI_KEY",
          apiKey: geminiApiKey,
        });
        if (!res || !res.ok) {
          showCustomAlert(
            res?.message || "Gagal memverifikasi Gemini API key.",
            "error",
          );
          saveKeysBtn.disabled = false;
          saveKeysBtn.innerHTML = '<i class="fas fa-save"></i> Simpan Kunci';
          return;
        }
        geminiApiKeyInput.value = "";
      }

      showCustomAlert("Pengaturan berhasil disimpan!", "success");
      saveKeysBtn.disabled = false;
      saveKeysBtn.innerHTML = '<i class="fas fa-save"></i> Simpan Kunci';
    });

    autoFinishQuizToggle.addEventListener("change", function () {
      localStorage.setItem("auto_finish_quiz", this.checked);
    });
    autoFillQuestionnaireToggle.addEventListener("change", function () {
      localStorage.setItem("auto_fill_questionnaire", this.checked);
    });
    geminiToggle.addEventListener("change", function () {
      const isEnabled = this.checked;
      localStorage.setItem("gemini_enabled", isEnabled);
      window.dispatchEvent(
        new CustomEvent("mm-gemini-toggle", { detail: { enabled: isEnabled } }),
      );
      const geminiPopup = document.getElementById("geminiChatbot");
      const geminiToggleBtn = document.getElementById("geminiChatbotToggle");
      if (geminiToggleBtn) {
        geminiToggleBtn.style.display = isEnabled ? "flex" : "none";
      }
      if (geminiPopup && !isEnabled) {
        geminiPopup.style.display = "none";
      }
    });
    hapticToggle.addEventListener("change", function () {
      const hapticValue = this.checked ? "true" : "false";
      localStorage.setItem("mentari_haptic_enabled", hapticValue);
      console.log(
        "[MentariHaptic] toggle changed, hapticEnabled:",
        hapticValue,
      );
    });

    // Theme selector buttons
    document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
      btn.addEventListener("click", () =>
        setMentariTheme(btn.dataset.themeBtn),
      );
    });
  }

  function updateNotificationsUI() {
    const notificationsTab = document.getElementById("notifications-tab");
    if (!notificationsTab) return;

    const notificationsList = document.getElementById("notifications-list");
    if (!notificationsList) return;

    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

    const recentNotifications = lecturerNotifications.filter((notification) => {
      const notificationDate = new Date(notification.createdAt);
      return notificationDate >= fiveDaysAgo;
    });

    if (recentNotifications.length === 0) {
      notificationsList.innerHTML = `
        <div class="notification-item no-notifications">
          <div class="notification-content">
            <p>Belum ada balasan</p>
            <small>Ketika dosen atau mahasiswa lain membalas postingan Anda, notifikasi akan muncul di sini</small>
          </div>
        </div>
      `;
      return;
    }

    let html = "";
    recentNotifications.forEach((notification) => {
      const createdDate = new Date(notification.createdAt).toLocaleString(
        "id-ID",
        {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        },
      );

      const courseCode = notification.kode_course || "unknown-course";
      const forumId =
        notification.forumId ||
        notification.id_trx_course_sub_section ||
        "unknown-forum";
      const topicId =
        notification.topicId || notification.id || "unknown-topic";
      const topicUrl = `https://mentari.unpam.ac.id/u-courses/${courseCode}/forum/${forumId}/topics/${topicId}#${notification.id}`;
      const notificationId = `notification-${notification.id}`;
      const isLecturer = notification.isLecturer;
      const replierIcon = isLecturer ? "fa-user-graduate" : "fa-user";
      const replierName = notification.lecturerName;

      html += `
      <div class="notification-item clickable" id="${notificationId}" style="cursor: pointer; position: relative;">
        <a href="${topicUrl}" class="notification-link" data-reply-id="${notification.id}" style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; z-index: 1; text-decoration: none;"></a>
        <div style="position: relative; z-index: 2; pointer-events: none;">
          <div class="notification-header">
            <div class="notification-icon">
              <i class="fas ${replierIcon}"></i>
            </div>
            <div class="notification-meta">
              <div class="notification-lecturer">${replierName}</div>
              <div class="notification-time">${createdDate}</div>
            </div>
          </div>
          <div class="notification-content">
            <div class="notification-text">${notification.content}</div>
          </div>
        </div>
      </div>`;
    });

    notificationsList.innerHTML = html;

    document
      .querySelectorAll(".notification-item.clickable")
      .forEach((item) => {
        item.addEventListener("click", function (e) {
          const link = e.target.closest("a.notification-link");
          if (link) {
            e.preventDefault();
            const href = link.getAttribute("href");
            const replyId = link.dataset.replyId;

            sessionStorage.setItem("mentariScrollToReplyId", replyId);

            window.location.href = href;
          }
        });
      });
  }

  function checkAndScrollOnLoad() {
    const targetReplyId = sessionStorage.getItem("mentariScrollToReplyId");
    if (!targetReplyId) return;

    sessionStorage.removeItem("mentariScrollToReplyId");

    const MAX_ATTEMPTS = 20;
    let attempts = 0;

    const checkInterval = setInterval(() => {
      attempts++;
      const replyElement = document.getElementById(targetReplyId);
      if (replyElement) {
        clearInterval(checkInterval);

        replyElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });

        replyElement.style.transition = "background-color 1.5s ease";
        replyElement.style.backgroundColor = "rgba(255, 221, 0, 0.4)";

        setTimeout(() => {
          replyElement.style.backgroundColor = "";
        }, 2000);
      } else if (attempts >= MAX_ATTEMPTS) {
        clearInterval(checkInterval);
        console.warn(
          `[MENTARI ENHANCER] Gagal menemukan balasan ID #${targetReplyId} setelah ${MAX_ATTEMPTS} kali coba.`,
        );
      }
    }, 500);
  }

  checkAndScrollOnLoad();

  function processAndSortCourses(courseList) {
    const dayOrderMap = {
      Minggu: 0,
      Senin: 1,
      Selasa: 2,
      Rabu: 3,
      Kamis: 4,
      Jumat: 5,
      Sabtu: 6,
    };
    return courseList
      .map((course) => {
        if (!course || !course.data) return null;
        const courseName = course.coursename || "";
        const dayMatch = courseName.match(/\(([^)]+)\)/);
        const dayOfWeek = dayMatch ? dayMatch[1] : "";
        return { ...course, dayOfWeek, dayOrder: dayOrderMap[dayOfWeek] ?? 7 };
      })
      .filter(Boolean)
      .sort((a, b) => a.dayOrder - b.dayOrder);
  }

  async function updateForumUI(courseDataList) {
    const processedCourses = processAndSortCourses(courseDataList);
    const forumTab = document.getElementById("forum-data-tab");
    if (!forumTab) return;

    const forumList = document.getElementById("forum-list");
    if (!forumList) return;

    const updateStatus = await checkForNotificationUpdate();
    const localVersion =
      typeof window.mentariModVersion !== "undefined"
        ? window.mentariModVersion
        : (document.getElementById("mentari-mod-token-script")?.dataset?.version || "7.4");
    const latestVersion = updateStatus ? updateStatus.updateAvailable : null;

    let html = "";

    const _mmMajorMinor = (v) => String(v || "").split(".").slice(0, 2).join(".");
    if (latestVersion && _mmMajorMinor(latestVersion) !== _mmMajorMinor(localVersion)) {
      // Update available — eye-catching banner
      html += `
      <div class="version-info-banner update-banner">
        <div class="version-details">
          <img src="https://raw.githubusercontent.com/AnandaAnugrahHandyanto/Mentari_Enhancer/main/assets/icons/icon.png" alt="Version Icon" class="version-icon">
          <div class="version-text">
            <div class="label">Versi Terinstall</div>
            <div class="version-number">v${localVersion}</div>
          </div>
        </div>
        <a href="https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer/releases/latest" target="_blank" class="status-badge update-available">
          🎉 Update v${latestVersion}
        </a>
      </div>
      <div class="update-detail-card" id="mm-update-detail">
        <div class="update-detail-header">
          <span class="update-detail-icon">🚀</span>
          <div>
            <div class="update-detail-title">Pembaruan Tersedia!</div>
            <div class="update-detail-sub">MENTARI ENHANCER v${latestVersion} sudah dirilis</div>
          </div>
        </div>
        <p class="update-detail-desc">Dapatkan fitur terbaru, perbaikan bug, dan peningkatan kinerja dengan memperbarui ekstensi sekarang.</p>
        <a href="https://github.com/AnandaAnugrahHandyanto/Mentari_Enhancer/releases/latest" target="_blank" class="update-now-btn">
          <i class="fas fa-download"></i> Perbarui ke v${latestVersion}
        </a>
      </div>`;
    } else {
      html += `
      <div class="version-info-banner">
        <div class="version-details">
          <img src="https://raw.githubusercontent.com/AnandaAnugrahHandyanto/Mentari_Enhancer/main/assets/icons/icon.png" alt="Version Icon" class="version-icon">
          <div class="version-text">
            <div class="label">Versi Terinstall</div>
            <div class="version-number">v${localVersion}</div>
          </div>
        </div>
        <div class="status-badge latest">✅ Terkini</div>
      </div>`;
    }
    html += `
    <div class="copy-links-container">
      <a href="https://my.unpam.ac.id/presensi/" target="_blank" id="presensi" class="presensi-button">
        <i class="fas fa-clipboard-list"></i> Lihat Presensi
      </a>
    </div>
    `;

    processedCourses.forEach((courseData) => {
      const { kode_course, coursename, data } = courseData;

      const validSections = data.filter((section) => {
        if (!section.sub_section) return false;
        const forum = section.sub_section.find(
          (sub) => sub.kode_template === "FORUM_DISKUSI" && sub.id,
        );
        if (!forum) return false;
        const postTest = section.sub_section.find(
          (sub) => sub.kode_template === "POST_TEST",
        );
        if (forum.completion && postTest?.completion) return false;
        if (forum.completion && postTest && !postTest.id) return false;
        if (forum.warningAlert?.includes("Soal forum diskusi belum tersedia"))
          return false;
        return true;
      });

      if (validSections.length === 0) return;

      const courseId = `course-${kode_course}`;
      const courseUrl = `https://mentari.unpam.ac.id/u-courses/${kode_course}`;

      html += `
        <div class="course-card" data-course-name="${coursename}" data-course-url="${courseUrl}">
          <div class="course-header">
            <a href="${courseUrl}" class="course-header-link">
              <h2>${coursename}</h2>
              <p class="course-code">${kode_course}</p>
            </a>
          </div>
          <div class="course-content" id="${courseId}">
      `;

      validSections.forEach((section, sectionIndex) => {
        const sectionId = `section-${kode_course}-${sectionIndex}`;
        const sectionUrl = `https://mentari.unpam.ac.id/u-courses/${kode_course}?accord_pertemuan=${section.kode_section}`;

        html += `
          <div class="section-card">
            <div class="section-header" onclick="toggleSection('${sectionId}', '${courseId}')">
              <h3>${section.nama_section}</h3>
              <span class="section-toggle collapsed" id="toggle-${sectionId}">
                <i class="fas fa-chevron-down"></i>
              </span>
            </div>
            <div class="section-content" id="${sectionId}">
              <div class="section-direct-link">
                <a href="${sectionUrl}" class="section-link-button">
                  <i class="fas fa-external-link-alt"></i> Buka Pertemuan
                </a>
              </div>
        `;

        const materialTypes = [
          "BUKU_ISBN",
          "VIDEO_AJAR",
          "POWER_POINT",
          "ARTIKEL_RISET",
          "MATERI_LAINNYA",
        ];
        const learningMaterials = section.sub_section.filter(
          (sub) => materialTypes.includes(sub.kode_template) && sub.link,
        );
        const otherItems = section.sub_section.filter(
          (sub) => !materialTypes.includes(sub.kode_template),
        );

        if (learningMaterials.length > 0) {
          html += `<div class="materials-card"><h4>Materi Pembelajaran</h4><div class="materials-list">`;
          learningMaterials.forEach((material) => {
            html += `
              <a href="${material.link}" class="material-item ${material.completion ? "completed" : "incomplete"}" data-item-name="${material.judul}" data-item-url="${material.link}">
                <div class="material-icon">${getMaterialIcon(material.kode_template)}</div>
                <div class="material-details">
                  <span>${material.judul}</span>
                  ${material.completion ? '<span class="completion-badge">Selesai</span>' : ""}
                </div>
              </a>`;
          });
          html += `</div></div>`;
        }

        otherItems.forEach((item) => {
          let url = "";
          const {
            kode_template,
            id,
            setting_quiz,
            completion,
            konten,
            warningAlert,
            file,
            judul,
            id_trx_course_sub_section,
          } = item;
          const durationText =
            (kode_template === "PRE_TEST" || kode_template === "POST_TEST") &&
            setting_quiz?.duration &&
            !completion
              ? `<span class="duration-badge">${setting_quiz.duration} menit</span>`
              : "";

          switch (kode_template) {
            case "PRE_TEST":
            case "POST_TEST":
              url = id
                ? `https://mentari.unpam.ac.id/u-courses/${kode_course}/exam/${id}`
                : "";
              break;
            case "FORUM_DISKUSI":
              url = id
                ? `https://mentari.unpam.ac.id/u-courses/${kode_course}/forum/${id}`
                : "";
              break;
            case "KUESIONER":
              url = `https://mentari.unpam.ac.id/u-courses/${kode_course}/kuesioner/${section.kode_section}`;
              break;
          }

          const validUrl = !!url;
          const dataAttrs = validUrl
            ? `data-item-name="${judul}" data-item-url="${url}" data-item-type="${getItemTypeText(kode_template)}"`
            : "";

          html += `
            <div class="item-card ${completion ? "completed" : ""} ${warningAlert ? "has-warning" : ""}" ${dataAttrs}>
              <div class="item-header">
                <div class="item-icon">${getItemIcon(kode_template)}</div>
                <div class="item-details"><h4>${judul} ${durationText}</h4>${completion ? '<span class="completion-badge">Selesai</span>' : ""}</div>
              </div>
              ${konten ? `<div class="item-content responsive-content">${konten}</div>` : ""}
              ${kode_template === "FORUM_DISKUSI" ? `<div class="forum-topics" id="forum-topics-${id_trx_course_sub_section || id}"><div class="loading-topics">Loading topics...</div></div>` : ""}
              ${warningAlert ? `<div class="warning-message">${warningAlert}</div>` : ""}
              ${file ? `<div class="item-file"><a href="https://mentari.unpam.ac.id/api/file/${file}"><i class="fas fa-file-download"></i> Lampiran</a></div>` : ""}
              <div class="item-action">
                ${
                  validUrl && !warningAlert
                    ? `<a href="${url}" class="action-button">${getActionText(kode_template)}</a>`
                    : `<span class="action-button disabled">${getActionText(kode_template)} (Tidak Tersedia)</span>`
                }
              </div>
            </div>`;
        });
        html += `</div></div>`;
      });
      html += `</div></div>`;
    });

    const hasCourseCards = html.includes("course-card");

    if (!hasCourseCards) {
      html += `<div class="forum-no-data">Tidak ada forum diskusi yang tersedia</div>`;
    }

    forumList.innerHTML = html;

    document.querySelectorAll(".forum-topics").forEach((container) => {
      const forumId = container.id.replace("forum-topics-", "");
      if (forumId) {
        fetchForumTopics(forumId)
          .then((topics) => {
            if (topics && topics.length > 0) {
              const currentCourseCode =
                extractCourseCodeFromUrl(window.location.href) ||
                "default-course";
              container.innerHTML = topics
                .map(
                  (topic) =>
                    `<a href="https://mentari.unpam.ac.id/u-courses/${topic.kode_course || currentCourseCode}/forum/${forumId}/topics/${topic.id}" class="topic-badge"><i class="fas fa-comments"></i> ${topic.judul}</a>`,
                )
                .join("");
            } else {
              container.innerHTML =
                '<div class="no-topics">No topics available</div>';
            }
          })
          .catch(() => {
            container.innerHTML =
              '<div class="error-topics">Failed to load topics</div>';
          });
      }
    });

    window.toggleSection = function (sectionId, courseId) {
      const sectionContent = document.getElementById(sectionId);
      const toggleIcon = document.getElementById(`toggle-${sectionId}`);

      const isActive = sectionContent.classList.contains("active");

      document
        .querySelectorAll(`#${courseId} .section-content`)
        .forEach((s) => s.classList.remove("active"));
      document
        .querySelectorAll(`#${courseId} .section-toggle`)
        .forEach((t) => t.classList.add("collapsed"));

      if (!isActive) {
        sectionContent.classList.add("active");
        toggleIcon.classList.remove("collapsed");
      }
    };

    if (typeof addStyles !== "function") {
      window.addStyles = function () {
        if (document.getElementById("forum-ui-styles")) return;
        const styleElement = document.createElement("style");
        styleElement.id = "forum-ui-styles";
        styleElement.textContent = `
                .course-card { background: #1e1e1e; border-radius: 8px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2); margin-bottom: 8px; overflow: hidden; width: 100%; max-width: 500px; margin-left: auto; margin-right: auto; border: 1px solid #333; box-sizing: border-box; }
                .course-header { padding: 8px; background: #252525; border-left: 4px solid #FF6B00; margin-bottom: 0; width: 100%; box-sizing: border-box; }
                .course-header-link { display: block; text-decoration: none; cursor: pointer; color: inherit; transition: all 0.2s; }
                .course-header-link:hover { background: #303030; }
                .course-header h2 { margin: 0; font-size: 14px; color: #eee; }
                .course-code { color: #aaa; font-size: 10px; margin: 0; }
                .course-content { padding: 0 8px 8px; }
                .section-card { background: #252525; border-radius: 8px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); overflow: hidden; width: 100%; margin-top: 8px; border: 1px solid #333; box-sizing: border-box; transition: opacity 0.5s ease-out; }
                .section-header { background: #333; color: white; padding: 6px 8px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; }
                .section-header h3 { margin: 0; font-size: 12px; }
                .section-toggle { color: white; transition: transform 0.3s; }
                .section-toggle.collapsed { transform: rotate(-90deg); }
                .section-content { padding: 8px; display: none; }
                .section-content.active { display: block; }
                .section-direct-link { margin-bottom: 10px; text-align: center; }
                .section-link-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: #FF6B00; color: white; text-decoration: none; border-radius: 4px; padding: 6px 12px; font-size: 12px; transition: all 0.2s; width: 100%; box-sizing: border-box; }
                .section-link-button:hover { background: #E05200; transform: translateY(-2px); }
                .responsive-content img { max-width: 100% !important; height: auto !important; width: 100% !important; margin: 10px 0; border-radius: 4px; }
                .materials-card { background: #1e1e1e; border-radius: 6px; padding: 12px; margin-bottom: 16px; border: 1px solid #333; width: 100%; box-sizing: border-box; }
                .materials-card h4 { margin-top: 0; margin-bottom: 12px; color: #eee; font-size: 15px; }
                .materials-list { display: grid; grid-template-columns: 1fr; gap: 8px; }
                .material-item { display: flex; align-items: center; padding: 10px; background: #252525; border-radius: 4px; text-decoration: none; color: #eee; transition: all 0.2s; border: 1px solid #333; width: 100%; box-sizing: border-box; }
                .material-item:hover { transform: translateY(-2px); box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3); background: #282828; }
                .material-icon { margin-right: 10px; color: #FF6B00; flex-shrink: 0; }
                .material-details { flex: 1; display: flex; justify-content: space-between; align-items: center; font-size: 14px; }
                .item-card { background: #1e1e1e; border: 1px solid #333; border-radius: 6px; padding: 12px; margin-bottom: 8px; width: 100%; box-sizing: border-box; }
                .item-header { display: flex; align-items: center; margin-bottom: 10px; }
                .item-details { flex: 1; display: flex; justify-content: space-between; align-items: center; }
                .item-details h4 { margin: 0; font-size: 14px; color: #eee; }
                .item-content { border-left: 3px solid #333; padding-left: 12px; margin: 12px 0; color: #aaa; font-size: 13px; }
                .item-file { margin: 12px 0; }
                .item-file a { color: #FF6B00; text-decoration: none; display: flex; align-items: center; gap: 6px; font-size: 13px; }
                .item-action { display: flex; justify-content: flex-end; margin-top: 8px; }
                .action-button { background: #FF6B00; color: white; padding: 4px 8px; border-radius: 4px; text-decoration: none; transition: all 0.2s; font-size: 12px; }
                .action-button:hover { background: #E05200; }
                .action-button.disabled { background: #333; color: #777; cursor: not-allowed; }
                .completion-badge { background: #00a550; color: white; padding: 3px 8px; border-radius: 12px; font-size: 11px; white-space: nowrap; }
                .duration-badge { background: #ff9800; color: white; padding: 3px 8px; border-radius: 12px; font-size: 11px; margin-left: 8px; white-space: nowrap; }
                .warning-message { background: #332b00; color: #ffd166; padding: 10px; border-radius: 4px; margin: 10px 0; font-size: 13px; border: 1px solid #554800; }
                .completed { border-left: 3px solid #00a550; }
                .has-warning { border-left: 3px solid #ffd166; }
                #forum-list { max-width: 500px; margin: 0 auto; box-sizing: border-box; width: 100%; margin-bottom: 125px; }
                .copy-links-container { text-align: center; display: flex; gap: 0.5em; }
                .presensi-button {
  background: linear-gradient(90deg, rgb(0,160,32), rgb(0,200,100), rgb(0,160,32));
  background-size: 300% 300%;
  color: #fff;
  border: none;
  width: 100%;
  border-radius: 4px;
  padding: 8px 16px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  text-decoration: none;
  transition: all 0.3s ease;
  animation: presensiGradient 6s ease infinite;
}

/* Hover → animasi lebih cepat + tombol naik */
.presensi-button:hover {
  animation-duration: 3s;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 160, 32, 0.4);
}

/* Active → stop animasi sejenak + tombol turun */
.presensi-button:active {
  animation-play-state: paused;
  transform: translateY(1px);
  box-shadow: 0 3px 8px rgba(0, 160, 32, 0.4);
}

@keyframes presensiGradient {
  0%   { background-position: 0% 50%; }
  50%  { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}

                .forum-topics { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255, 255, 255, 0.1); }
                .loading-topics, .no-topics, .error-topics { color: #666; font-size: 12px; font-style: italic; }
                .error-topics { color: #f43f5e; }
                .topic-badge { background:rgb(0, 51, 0); color:rgb(163, 255, 163); padding: 10px; border-radius: 4px; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; transition: all 0.2s ease; text-decoration: none; display: inline-block; cursor: pointer; margin: 10px 0; border: 1px solid rgb(0, 85, 4); }
                .topic-badge:hover { background: rgba(80, 129, 0, 0.48); transform: translateY(-1px); color:rgb(157, 255, 0); text-decoration: none; box-shadow: 0 2px 4px rgba(255, 255, 255, 0.2); }
                .notification-item.clickable:hover { background: rgba(255, 107, 0, 0.14); border-color: rgba(0, 112, 243, 0.3); transform: translateY(-1px); box-shadow: 0 4px 12px rgba(0, 112, 243, 0.2); }
                .notification-header { display: flex; align-items: center; margin-bottom: 8px; }
                .notification-icon { background: rgba(255, 107, 0, 0.14); color: #FF6B00; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-right: 10px; font-size: 14px; flex-shrink: 0; }
                .notification-meta { flex: 1; }
                .notification-lecturer { font-weight: 600; color: #fff; font-size: 14px; margin-bottom: 2px; }
                .notification-time { font-size: 11px; color: rgba(255, 255, 255, 0.6); }
                .notification-title { font-weight: 500; color: #eee; font-size: 13px; margin-bottom: 4px; line-height: 1.4; }
                .notification-text { font-size: 12px; color: rgba(255, 255, 255, 0.8); line-height: 1.4; }
                .no-notifications { text-align: left; padding: 20px; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.03); border-radius: 8px; }
                .no-notifications p { margin: 0; color: rgba(255, 255, 255, 0.7); font-size: 14px; }
                .no-notifications small { color: rgba(255, 255, 255, 0.5); font-size: 12px; }

                /* ── Update detail card ── */
                @keyframes mm-updateIn { from { opacity:0; transform:translateY(-6px) } to { opacity:1; transform:translateY(0) } }
                .update-banner { border-color: rgba(241,196,15,.3) !important; background: rgba(241,196,15,.07) !important; }
                .update-detail-card {
                    background: rgba(241,196,15,.06);
                    border: 1px solid rgba(241,196,15,.22);
                    border-radius: 14px;
                    padding: 16px;
                    margin-bottom: 14px;
                    animation: mm-updateIn .4s ease;
                }
                .update-detail-header {
                    display: flex; align-items: center; gap: 12px; margin-bottom: 10px;
                }
                .update-detail-icon { font-size: 24px; }
                .update-detail-title { font-size: 15px; font-weight: 700; color: #f1c40f; }
                .update-detail-sub { font-size: 12px; color: #aaa; margin-top: 2px; }
                .update-detail-desc { font-size: 13px; color: #bbb; line-height: 1.6; margin: 0 0 14px; }
                .update-now-btn {
                    display: inline-flex; align-items: center; gap: 8px;
                    background: linear-gradient(135deg, #f1c40f, #e67e22);
                    color: #1a1200; text-decoration: none;
                    padding: 10px 20px; border-radius: 10px;
                    font-weight: 700; font-size: 13px;
                    box-shadow: 0 4px 18px rgba(241,196,15,.35);
                    transition: transform .18s, box-shadow .18s;
                }
                .update-now-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(241,196,15,.45); }
                /* Light mode overrides for update card */
                #token-runner-popup.mentari-light .update-detail-card { background: rgba(250,200,20,.08) !important; border-color: rgba(200,150,0,.2) !important; }
                #token-runner-popup.mentari-light .update-detail-desc { color: #555 !important; }
                #token-runner-popup.mentari-light .update-detail-sub { color: #777 !important; }
            `;
        document.head.appendChild(styleElement);
      };
    }

    addStyles();

    function getMaterialIcon(template) {
      const icons = {
        BUKU_ISBN: "fa-book",
        VIDEO_AJAR: "fa-video",
        POWER_POINT: "fa-file-powerpoint",
        ARTIKEL_RISET: "fa-file-alt",
        MATERI_LAINNYA: "fa-folder-open",
      };
      return `<i class="fas ${icons[template] || "fa-file"}"></i>`;
    }
    function getItemIcon(template) {
      const icons = {
        PRE_TEST: "fa-tasks",
        POST_TEST: "fa-tasks",
        FORUM_DISKUSI: "fa-comments",
        PENUGASAN_TERSTRUKTUR: "fa-clipboard-list",
        KUESIONER: "fa-poll",
      };
      return `<i class="fas ${icons[template] || "fa-file"}"></i>`;
    }
    function getActionText(template) {
      const texts = {
        PRE_TEST: "Mulai Quiz",
        POST_TEST: "Mulai Quiz",
        FORUM_DISKUSI: "Buka Forum",
        PENUGASAN_TERSTRUKTUR: "Lihat Tugas",
        KUESIONER: "Isi Kuesioner",
      };
      return texts[template] || "Buka";
    }
    function getItemTypeText(template) {
      const texts = {
        PRE_TEST: "Pretest",
        POST_TEST: "Posttest",
        FORUM_DISKUSI: "Forum Diskusi",
        PENUGASAN_TERSTRUKTUR: "Penugasan Terstruktur",
        KUESIONER: "Kuesioner",
      };
      return texts[template] || "";
    }
  }

  function showToast(message) {
    const existingToast = document.querySelector(".toast");
    if (existingToast) existingToast.remove();

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<style>
        .toast { position: fixed; bottom: 20px; right: 20px; background:#1e1e1e; color:rgb(0, 221, 15); padding: 12px 20px; border-radius: 4px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); border: 1px solid #333; display: flex; align-items: center; gap: 8px; z-index: 100099; animation: fadeIn 0.3s, fadeOut 0.3s 2.7s; animation-fill-mode: forwards; }
        .toast i { color: #2ecc71; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeOut { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(20px); } }
    </style>
    <i class="fas fa-check-circle"></i><span>${message}</span>`;
    document.body.appendChild(toast);

    setTimeout(() => toast.remove(), 3000);
  }

  function copyToClipboard(text, message) {
    navigator.clipboard
      .writeText(text)
      .then(() => showToast(message))
      .catch((err) => showToast("Gagal menyalin: " + err));
  }

  function displayGroups(groups) {
    const groupResultsContainer = document.getElementById(
      "group-results-container",
    );
    const floatingActions = document.getElementById("floating-actions");
    if (!groupResultsContainer || !floatingActions) return;

    const groupCount = groups.length;
    const totalStudents = groups.reduce((acc, group) => acc + group.length, 0);
    const avgMembers =
      totalStudents > 0 ? (totalStudents / groupCount).toFixed(1) : 0;

    document.getElementById("total-groups-stat").textContent = groupCount;
    document.getElementById("avg-members-stat").textContent = avgMembers;

    const groupColors = [
      "#FF7A00",
      "#FFB347",
      "#e74c3c",
      "#2ecc71",
      "#f1c40f",
      "#1abc9c",
    ];
    let html = `
      <div class="results-card animated-card">
        <div class="card-header-title">
          <i class="fas fa-layer-group card-icon"></i>
          <h3>Hasil Pengelompokan</h3>
        </div>
        <div class="card-body">
          <div class="groups-grid">
            ${groups
              .map(
                (group, index) => `
              <div class="group-card">
                <div class="group-card-header" style="background-color: ${groupColors[index % groupColors.length]};">
                  <h4>Kelompok ${index + 1}</h4>
                  <span>${group.length} Anggota</span>
                </div>
                <div class="group-card-body">
                  ${group
                    .map(
                      (student) => `
                    <div class="group-member">
                      <span class="student-absen-small">${student.absen}</span>
                      <p class="member-name">${student.nama_mahasiswa}</p>
                    </div>
                  `,
                    )
                    .join("")}
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    groupResultsContainer.innerHTML = html;
    groupResultsContainer.classList.remove("results-hidden");
    floatingActions.classList.remove("actions-hidden");

    document
      .getElementById("copy-all-groups-btn")
      .addEventListener("click", () => {
        let groupsData = "";
        groups.forEach((group, index) => {
          groupsData += `KELOMPOK ${index + 1} (${group.length} mahasiswa)\n`;
          group.forEach((student) => {
            groupsData += `${student.absen}. ${student.nama_mahasiswa} (${student.nim})\n`;
          });
          groupsData += "\n";
        });
        copyToClipboard(groupsData, "Data kelompok berhasil disalin");
      });

    document
      .getElementById("delete-groups-btn")
      .addEventListener("click", () => {
        const confirmationMessage = `Anda akan menghapus <b>${groupCount} kelompok</b>. <br>Tindakan ini tidak dapat diurungkan.`;
        showConfirmationDialog(confirmationMessage, () => {
          localStorage.removeItem(STORAGE_KEYS.STUDENT_GROUPS);
          groupResultsContainer.classList.add("results-hidden");
          floatingActions.classList.add("actions-hidden");
          document.getElementById("total-groups-stat").textContent = "0";
          document.getElementById("avg-members-stat").textContent = "0";
          setTimeout(() => {
            groupResultsContainer.innerHTML = "";
          }, 300);
          showToast("Data kelompok berhasil dihapus");
        });
      });
  }

  function updateStudentUI(courseDataList) {
    const studentTab = document.getElementById("student-data-tab");
    if (!studentTab) return;

    const allUniqueStudents = [];
    const studentMap = new Map();

    courseDataList.forEach((course) => {
      if (course && course.peserta && course.peserta.length > 0) {
        course.peserta.forEach((student) => {
          if (!studentMap.has(student.nim)) {
            studentMap.set(student.nim, {
              ...student,
              absen: allUniqueStudents.length + 1,
            });
            allUniqueStudents.push(studentMap.get(student.nim));
          }
        });
      }
    });

    if (allUniqueStudents.length === 0) {
      studentTab.innerHTML = `<div class="student-no-data">Tidak ada data mahasiswa yang ditemukan.</div>`;
      return;
    }

    studentTab.innerHTML = `
      <div id="student-dashboard-container">
        <div class="stats-header">
          <div class="stat-card">
            <i class="fas fa-users stat-icon"></i>
            <div class="stat-value" id="total-students-stat">${allUniqueStudents.length}</div>
            <div class="stat-label">Total Mahasiswa</div>
          </div>
          <div class="stat-card">
            <i class="fas fa-layer-group stat-icon"></i>
            <div class="stat-value" id="total-groups-stat">0</div>
            <div class="stat-label">Jumlah Kelompok</div>
          </div>
          <div class="stat-card">
            <i class="fas fa-user-friends stat-icon"></i>
            <div class="stat-value" id="avg-members-stat">0</div>
            <div class="stat-label">Anggota/Kelompok</div>
          </div>
        </div>

        <div class="control-card animated-card">
          <div class="card-header-title">
            <i class="fas fa-cogs card-icon"></i>
            <h3>Buat Kelompok</h3>
          </div>
          <div class="card-body">
            <div class="input-group">
              <input type="number" id="group-count" min="1" max="${allUniqueStudents.length}" value="1" class="group-input" placeholder="Jumlah Kelompok">
              <button id="create-groups-btn" class="token-button"><i class="fas fa-play"></i> Buat</button>
            </div>
            <div class="grouping-options">
              <label class="radio-container">
                <input type="radio" name="grouping-method" value="sequential" checked> <span class="radio-label">Berurutan</span>
              </label>
              <label class="radio-container">
                <input type="radio" name="grouping-method" value="random"> <span class="radio-label">Acak</span>
              </label>
            </div>
          </div>
        </div>
        
        <div id="group-results-container" class="results-hidden"></div>

        <div class="student-list-card animated-card">
          <div class="card-header-title">
            <i class="fas fa-list-ul card-icon"></i>
            <h3>Daftar Semua Mahasiswa</h3>
          </div>
          <div class="card-body">
            <div class="students-grid">
              ${allUniqueStudents
                .map(
                  (student) => `
                <div class="student-card">
                  <span class="student-absen">${student.absen}</span>
                  <div class="student-details">
                    <p class="student-name">${student.nama_mahasiswa}</p>
                    <p class="student-nim">${student.nim}</p>
                  </div>
                </div>
              `,
                )
                .join("")}
            </div>
          </div>
        </div>
        
        <div id="floating-actions" class="actions-hidden">
          <button id="copy-all-groups-btn" class="fab-button" title="Salin Semua Data Kelompok">
            <i class="fas fa-copy"></i>
          </button>
          <button id="delete-groups-btn" class="fab-button danger" title="Hapus Kelompok">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </div>
    `;

    const savedGroups = getFromLocalStorage(STORAGE_KEYS.STUDENT_GROUPS);
    if (savedGroups && savedGroups.length > 0) {
      displayGroups(savedGroups);
    }

    document
      .getElementById("create-groups-btn")
      .addEventListener("click", () => {
        const groupCount = parseInt(
          document.getElementById("group-count").value,
          10,
        );
        const groupingMethod = document.querySelector(
          'input[name="grouping-method"]:checked',
        ).value;

        if (
          isNaN(groupCount) ||
          groupCount < 1 ||
          groupCount > allUniqueStudents.length
        ) {
          showCustomAlert(
            `Jumlah kelompok harus antara 1 dan ${allUniqueStudents.length}`,
            "error",
          );
          return;
        }
        createGroups(allUniqueStudents, groupCount, groupingMethod);
      });
  }

  function createGroups(students, groupCount, method) {
    let studentsToDivide = [...students];
    if (method === "random") {
      studentsToDivide.sort(() => Math.random() - 0.5);
    }

    const groups = Array.from({ length: groupCount }, () => []);
    let currentGroup = 0;
    studentsToDivide.forEach((student) => {
      groups[currentGroup].push(student);
      currentGroup = (currentGroup + 1) % groupCount;
    });

    saveToLocalStorage(STORAGE_KEYS.STUDENT_GROUPS, groups);
    displayGroups(groups);
  }

  function saveToken(token) {
    if (!token) return;
    if (token.startsWith("Bearer ")) token = token.substring(7);

    const tokenInfo = decodeToken(`Bearer ${token}`);
    if (!tokenInfo || authToken === token) return;

    authToken = token;
    userInfo = tokenInfo;

    saveToLocalStorage(STORAGE_KEYS.AUTH_TOKEN, token);
    saveToLocalStorage(STORAGE_KEYS.USER_INFO, tokenInfo);

    updateTokenUI(token, tokenInfo);
    updateUserInfoUI(tokenInfo);

    const cachedCourseData = getFromLocalStorage(STORAGE_KEYS.COURSE_DATA);
    if (!cachedCourseData || cachedCourseData.length === 0) {
      setTimeout(() => fetchCoursesListAndDetails(), 1000);
    }
  }

  async function fetchAndDisplayIndividualCourseData(courseCode) {
    if (!authToken) return null;
    try {
      const response = await fetch(
        `https://mentari.unpam.ac.id/api/user-course/${courseCode}`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        },
      );
      if (!response.ok) throw new Error(`API error: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error(`Gagal mengambil data course ${courseCode}:`, error);
      return null;
    }
  }

  async function fetchCoursesListAndDetails(forceRefresh = false) {
    const cachedData = getFromLocalStorage(STORAGE_KEYS.COURSE_DATA);
    if (!forceRefresh && cachedData?.length > 0) {
      courseDataList = cachedData;
      await updateForumUI(courseDataList);
      updateStudentUI(courseDataList);
      await fetchAllForumReplies(courseDataList);
      saveToLocalStorage(
        "mentari_lecturer_notifications",
        lecturerNotifications,
      );
      updateNotificationsUI();
      return;
    }

    if (isHandlingCourseApiRequest || !authToken) return;

    try {
      isHandlingCourseApiRequest = true;
      const response = await fetch(
        `https://mentari.unpam.ac.id/api/user-course?page=1&limit=50`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        },
      );
      if (!response.ok) throw new Error(`API error: ${response.status}`);
      const data = await response.json();

      courseDataList = await Promise.all(
        data.data.map((course) =>
          fetchAndDisplayIndividualCourseData(course.kode_course),
        ),
      );
      courseDataList = courseDataList.filter(Boolean);

      await fetchAllForumReplies(courseDataList);
      saveToLocalStorage(
        "mentari_lecturer_notifications",
        lecturerNotifications,
      );

      saveToLocalStorage(STORAGE_KEYS.COURSE_DATA, courseDataList);
      saveToLocalStorage(STORAGE_KEYS.LAST_UPDATE, new Date().toLocaleString());

      await updateForumUI(courseDataList);
      updateStudentUI(courseDataList);
      updateNotificationsUI();
    } catch (error) {
      console.error(`Gagal mengambil daftar course:`, error);
    } finally {
      isHandlingCourseApiRequest = false;
    }
  }

  async function checkStorages() {
    const savedToken = getFromLocalStorage(STORAGE_KEYS.AUTH_TOKEN);
    const savedUserInfo = getFromLocalStorage(STORAGE_KEYS.USER_INFO);

    if (savedToken && savedUserInfo) {
      authToken = savedToken;
      userInfo = savedUserInfo;
      updateTokenUI(savedToken, savedUserInfo);
      updateUserInfoUI(savedUserInfo);

      const cachedCourseData = getFromLocalStorage(STORAGE_KEYS.COURSE_DATA);
      if (cachedCourseData?.length > 0) {
        courseDataList = cachedCourseData;
        await fetchAllForumReplies(courseDataList);
        saveToLocalStorage(
          "mentari_lecturer_notifications",
          lecturerNotifications,
        );
        await updateForumUI(courseDataList);
        updateStudentUI(courseDataList);
        updateNotificationsUI();
      }
      return true;
    }
    return false;
  }

  function interceptRequests() {
    const originalFetch = window.fetch;
    window.fetch = function (resource, init = {}) {
      const authHeader =
        init?.headers?.Authorization || init?.headers?.authorization;
      if (authHeader) saveToken(authHeader);
      return originalFetch.apply(this, arguments);
    };

    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.open = function () {
      this._headers = {};
      return originalOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.setRequestHeader = function (header, value) {
      if (header.toLowerCase() === "authorization") saveToken(value);
      return originalSetRequestHeader.apply(this, arguments);
    };
  }

  function clickDashboardButton() {
    const cachedCourseData = getFromLocalStorage(STORAGE_KEYS.COURSE_DATA);
    if (cachedCourseData?.length > 0) return;

    const dashboardButton = Array.from(
      document.querySelectorAll("button span.MuiTypography-root"),
    )
      .find((span) => span.textContent === "Dashboard")
      ?.closest("button");

    if (dashboardButton) {
      dashboardButton.click();
    }
  }

  window.toggleTokenPopup = function () {
    const popup = document.getElementById("token-runner-popup");
    if (!popup) createPopupUI();
    else toggleCollapse();
  };
  window.getAuthToken = () => authToken || "Belum ada token terdeteksi";
  window.checkCourse = () => {
    const courseCode = extractCourseCodeFromUrl(window.location.href);
  };
  window.fetchCourse = (courseCode) => {
    if (!courseCode) return console.log("Masukkan kode course.");
    if (!authToken) return console.log("Tidak ada token terdeteksi.");
    return fetchAndDisplayIndividualCourseData(courseCode);
  };
  window.fetchCoursesList = () => fetchCoursesListAndDetails(true);
  window.fetchForumReplies = fetchForumReplies;

  window.clearCacheData = function () {
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_INFO);
    localStorage.removeItem(STORAGE_KEYS.COURSE_DATA);
    localStorage.removeItem(STORAGE_KEYS.LAST_UPDATE);
    localStorage.removeItem(STORAGE_KEYS.STUDENT_GROUPS);
  };

  async function init() {
    const canContinue = await performExtensionKillSwitchCheck();
    if (!canContinue) return;

    createPopupUI();
    createConfirmationModal();
    interceptRequests();

    const hasExistingData = await checkStorages();
    if (!hasExistingData) {
      setTimeout(() => {
        document.querySelector(".card.MuiBox-root")?.click();
        setTimeout(clickDashboardButton, 1000);
      }, 1000);
    }
  }

  init();

  async function fetchForumTopics(forumId) {
    if (!authToken) return [];
    try {
      const response = await fetch(
        `https://mentari.unpam.ac.id/api/forum/topic/${forumId}`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        },
      );
      if (!response.ok) throw new Error(`API error: ${response.status}`);
      const data = await response.json();
      return (
        data.topics?.filter(
          (topic) => topic.id_trx_course_sub_section === forumId,
        ) || []
      );
    } catch (error) {
      console.error("Gagal mengambil topik forum:", error);
      return [];
    }
  }

  async function fetchForumReplies(topicId) {
    try {
      const response = await fetch(
        `https://mentari.unpam.ac.id/api/forum/reply/${topicId}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to fetch replies");
      }

      const data = await response.json();
      const currentUserNIM = userInfo?.username;
      let allReplies = [];
      let mainTopic = null;

      if (Array.isArray(data)) {
        allReplies = data;
      } else if (data.data && Array.isArray(data.data)) {
        allReplies = data.data;
        if (data.id && data.post_type === "TOPIC") {
          mainTopic = data;
        }
      }

      if (allReplies.length > 0 && currentUserNIM) {
        const mainTopicId = mainTopic?.id || topicId;
        const studentPosts = allReplies.filter(
          (reply) =>
            reply.nim === currentUserNIM &&
            reply.post_type === "REPLY" &&
            reply.id_parent === mainTopicId,
        );

        const repliesToMyPosts = allReplies.filter(
          (reply) =>
            reply.post_type === "REPLY" &&
            reply.nim !== currentUserNIM &&
            studentPosts.some((post) => post.id === reply.id_parent),
        );

        repliesToMyPosts.forEach((reply) => {
          const isLecturer = !!reply.id_dosen;
          const replierName = isLecturer
            ? reply.dosen?.nama_gelar || reply.dosen?.nama_dosen || "Dosen"
            : reply.mahasiswa?.nama_mahasiswa || reply.nim || "Mahasiswa";

          const notificationType = isLecturer
            ? "lecturer_reply"
            : "student_reply";

          const notification = {
            id: reply.id,
            kode_course: reply.kode_course,
            id_trx_course_sub_section: reply.id_trx_course_sub_section,
            judul: reply.judul || `Balasan dari ${replierName}`,
            post_type: reply.post_type,
            createdAt: reply.createdAt,
            lecturerName: replierName,
            isLecturer: isLecturer,
            topicId: topicId,
            forumId: mainTopic?.id_trx_course_sub_section || topicId,
            content: reply.konten
              ? reply.konten.substring(0, 150) +
                (reply.konten.length > 150 ? "..." : "")
              : "Tidak ada konten",
          };

          const existingIndex = lecturerNotifications.findIndex(
            (n) => n.id === reply.id,
          );
          if (existingIndex === -1) {
            lecturerNotifications.unshift({
              ...notification,
              type: notificationType,
              title: notification.judul,
              parentId: reply.id_parent,
              courseCode: reply.kode_course,
            });
          }
        });
        if (lecturerNotifications.length > 50) {
          lecturerNotifications = lecturerNotifications.slice(0, 50);
        }
      }
    } catch (error) {
      console.error("Error in fetchForumReplies:", error);
    }
  }

  async function fetchAllForumReplies(courses) {
    const topicPromises = [];

    courses.forEach((course) => {
      if (!course || !course.data) return;
      course.data.forEach((section) => {
        if (!section.sub_section) return;
        section.sub_section.forEach((sub) => {
          if (sub.kode_template === "FORUM_DISKUSI" && sub.id) {
            const topicPromise = fetchForumTopics(sub.id).then((topics) => {
              if (topics && topics.length > 0) {
                const replyPromises = topics.map((topic) =>
                  fetchForumReplies(topic.id),
                );
                return Promise.all(replyPromises);
              }
              return Promise.resolve();
            });
            topicPromises.push(topicPromise);
          }
        });
      });
    });

    try {
      await Promise.all(topicPromises);
    } catch (error) {
      console.error(
        "Terjadi error saat mengambil balasan forum secara massal:",
        error,
      );
    }
  }
})();
