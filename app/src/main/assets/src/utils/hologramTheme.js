(function () {
  if (window.__mmHologramThemeLoaded) return;
  window.__mmHologramThemeLoaded = true;

  const THEME_STORAGE_KEY = "mm-macos-theme";

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_) {}
    return window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(mode) {
    const resolved = mode === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-mm-theme", resolved);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, resolved);
    } catch (_) {}
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [THEME_STORAGE_KEY]: resolved });
      }
    } catch (_) {}

    document.querySelectorAll(".mm-theme-toggle").forEach((btn) => {
      btn.setAttribute("aria-pressed", resolved === "dark" ? "true" : "false");
      btn.setAttribute(
        "title",
        resolved === "dark" ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"
      );
      btn.setAttribute(
        "aria-label",
        resolved === "dark" ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"
      );
      btn.innerHTML =
        resolved === "dark"
          ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`
          : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
    });
  }

  function bindThemeToggleDelegation() {
    if (window.__mmThemeToggleBound) return;
    window.__mmThemeToggleBound = true;
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".mm-theme-toggle");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const current =
        document.documentElement.getAttribute("data-mm-theme") || getPreferredTheme();
      applyTheme(current === "dark" ? "light" : "dark");
    });
  }

  window.MMTheme = {
    getTheme: getPreferredTheme,
    setTheme: applyTheme,
    toggleTheme: function () {
      const current =
        document.documentElement.getAttribute("data-mm-theme") || getPreferredTheme();
      applyTheme(current === "dark" ? "light" : "dark");
    },

    getTrafficLightsHTML: function (titleText, subtitleText = "") {
      const mode =
        document.documentElement.getAttribute("data-mm-theme") || getPreferredTheme();
      const isDark = mode === "dark";
      const iconSvg = isDark
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

      return `
        <div class="mm-macos-bar">
          <div class="mm-traffic-lights" aria-hidden="true">
            <span class="mm-tl mm-tl-close" title="Tutup"></span>
            <span class="mm-tl mm-tl-min" title="Perkecil"></span>
            <span class="mm-tl mm-tl-max" title="Perbesar"></span>
          </div>
          <div class="mm-macos-title">
            <span class="mm-macos-title-main">${titleText}</span>
            ${subtitleText ? `<span class="mm-macos-title-sub">${subtitleText}</span>` : ""}
          </div>
          <div class="mm-macos-actions">
            <button
              type="button"
              class="mm-theme-toggle"
              aria-pressed="${isDark ? "true" : "false"}"
              aria-label="${isDark ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}"
              title="${isDark ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}"
            >${iconSvg}</button>
          </div>
        </div>
      `;
    },

    // Kept for backwards compatibility with callers; returns empty string to avoid decorative clutter
    getBackgroundHologramHTML: function () {
      return "";
    },

    injectSharedStyles: function () {
      if (document.getElementById("mm-shared-holo-styles")) return;
      const style = document.createElement("style");
      style.id = "mm-shared-holo-styles";
      style.textContent = `
        :root,
        [data-mm-theme="light"] {
          --mm-font: "Helvetica Neue", Helvetica, -apple-system, BlinkMacSystemFont, Arial, sans-serif;
          --mm-window-bg: #F7F7F8;
          --mm-surface: #FFFFFF;
          --mm-surface-secondary: #EFEFF1;
          --mm-titlebar-bg: #FFFFFF;
          --mm-border: rgba(0, 0, 0, 0.12);
          --mm-border-strong: rgba(0, 0, 0, 0.24);
          --mm-shadow-window: 0 12px 36px rgba(0, 0, 0, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.10);
          --mm-shadow-dock: 0 6px 18px rgba(0, 0, 0, 0.16);
          --mm-accent: #FF4F00;
          --mm-accent-hover: #E04600;
          --mm-accent-soft: rgba(255, 79, 0, 0.10);
          --mm-accent-text: #FFFFFF;
          --mm-text: #111111;
          --mm-text-muted: #555558;
          --mm-input-bg: #FFFFFF;
          --mm-hover-bg: rgba(0, 0, 0, 0.04);
          --mm-active-bg: rgba(0, 0, 0, 0.08);
          --mm-success: #1B7F37;
          --mm-danger: #D92D20;
          --mm-warning: #B54708;
          --mm-scrollbar: rgba(0, 0, 0, 0.22);
        }

        [data-mm-theme="dark"] {
          --mm-font: "Helvetica Neue", Helvetica, -apple-system, BlinkMacSystemFont, Arial, sans-serif;
          --mm-window-bg: #141416;
          --mm-surface: #1C1C1F;
          --mm-surface-secondary: #222226;
          --mm-titlebar-bg: #1C1C1F;
          --mm-border: rgba(255, 255, 255, 0.12);
          --mm-border-strong: rgba(255, 255, 255, 0.24);
          --mm-shadow-window: 0 18px 44px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.12);
          --mm-shadow-dock: 0 8px 24px rgba(0, 0, 0, 0.45);
          --mm-accent: #FF4F00;
          --mm-accent-hover: #FF6A26;
          --mm-accent-soft: rgba(255, 79, 0, 0.16);
          --mm-accent-text: #FFFFFF;
          --mm-text: #F5F5F6;
          --mm-text-muted: #9E9EA4;
          --mm-input-bg: #141416;
          --mm-hover-bg: rgba(255, 255, 255, 0.06);
          --mm-active-bg: rgba(255, 255, 255, 0.10);
          --mm-success: #32D583;
          --mm-danger: #F04438;
          --mm-warning: #F79009;
          --mm-scrollbar: rgba(255, 255, 255, 0.24);
        }

        /* macOS Window Chrome */
        .mm-liquid-glass {
          font-family: var(--mm-font) !important;
          background: var(--mm-window-bg) !important;
          color: var(--mm-text) !important;
          backdrop-filter: blur(20px) saturate(160%) !important;
          -webkit-backdrop-filter: blur(20px) saturate(160%) !important;
          border: 1px solid var(--mm-border) !important;
          box-shadow: var(--mm-shadow-window) !important;
          border-radius: 12px !important;
          position: relative;
          overflow: hidden;
        }

        .mm-macos-bar {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 38px;
          padding: 0 14px;
          background: var(--mm-titlebar-bg);
          border-bottom: 1px solid var(--mm-border);
          user-select: none;
          gap: 10px;
          font-family: var(--mm-font);
        }

        .mm-traffic-lights {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        .mm-tl {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          display: inline-block;
          cursor: pointer;
          transition: filter 0.15s ease, transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .mm-tl:hover { filter: brightness(0.92); transform: scale(1.08); }
        .mm-tl:active { transform: scale(0.86); }
        .mm-tl-close { background: #FF5F57; border: 0.5px solid rgba(0, 0, 0, 0.16); }
        .mm-tl-min   { background: #FEBC2E; border: 0.5px solid rgba(0, 0, 0, 0.16); }
        .mm-tl-max   { background: #28C840; border: 0.5px solid rgba(0, 0, 0, 0.16); }

        .mm-macos-title {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: -0.01em;
          color: var(--mm-text);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .mm-macos-title-sub {
          font-size: 11px;
          font-weight: 500;
          color: var(--mm-text-muted);
          background: var(--mm-hover-bg);
          border: 1px solid var(--mm-border);
          padding: 1px 6px;
          border-radius: 5px;
        }

        .mm-macos-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          min-width: 52px;
          flex-shrink: 0;
        }

        .mm-theme-toggle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 26px;
          height: 26px;
          padding: 0;
          border-radius: 6px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--mm-text-muted);
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .mm-theme-toggle:hover {
          background: var(--mm-hover-bg);
          color: var(--mm-text);
        }
        .mm-theme-toggle:active {
          background: var(--mm-active-bg);
        }
        .mm-theme-toggle:focus-visible {
          outline: 2px solid var(--mm-accent);
          outline-offset: 1px;
        }

        /* Scrollbars */
        #token-runner-popup::-webkit-scrollbar,
        #token-runner-popup *::-webkit-scrollbar,
        #geminiChatbot::-webkit-scrollbar,
        #geminiChatbot *::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        #token-runner-popup *::-webkit-scrollbar-thumb,
        #geminiChatbot *::-webkit-scrollbar-thumb {
          background: var(--mm-scrollbar);
          border-radius: 999px;
        }
        #token-runner-popup *::-webkit-scrollbar-track,
        #geminiChatbot *::-webkit-scrollbar-track {
          background: transparent;
        }

        /* macOS Window & Tab Animations */
        @keyframes mmWindowIn {
          0% {
            opacity: 0;
            transform: scale(0.95) translateY(8px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        @keyframes mmTabFadeIn {
          0% {
            opacity: 0;
            transform: translateY(4px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        #token-runner-popup:not([style*="display: none"]):not(.collapsed):not(.minimized),
        #geminiChatbot:not([style*="display: none"]):not(.collapsed):not(.minimized) {
          animation: mmWindowIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        #token-runner-popup .tab-content.active {
          animation: mmTabFadeIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* Token Runner Popup (macOS Split-View Desktop Panel: Sidebar + Content) */
        #token-runner-popup {
          font-family: var(--mm-font) !important;
          color: var(--mm-text) !important;
          flex-direction: column !important;
        }
        #token-runner-popup:not([style*="display: none"]):not(.collapsed):not(.minimized) {
          display: flex;
          width: min(920px, 92vw) !important;
          max-width: 920px !important;
          height: min(640px, 86vh) !important;
          max-height: 86vh !important;
        }
        #token-runner-popup .mm-token-macos-header {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          height: 44px !important;
          padding: 0 14px !important;
          background: var(--mm-titlebar-bg) !important;
          border-bottom: 1px solid var(--mm-border) !important;
          flex-shrink: 0 !important;
        }
        #token-runner-popup .mm-macos-split {
          display: flex !important;
          flex: 1 1 auto !important;
          min-height: 0 !important;
          height: calc(100% - 44px) !important;
          overflow: hidden !important;
        }
        #token-runner-popup .token-tabs {
          width: 190px !important;
          flex-shrink: 0 !important;
          background: var(--mm-surface-secondary) !important;
          border-right: 1px solid var(--mm-border) !important;
          border-bottom: none !important;
          padding: 12px 10px !important;
          gap: 4px !important;
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          overflow-y: auto !important;
        }
        #token-runner-popup .token-tab {
          background: transparent !important;
          border: 1px solid transparent !important;
          border-radius: 8px !important;
          color: var(--mm-text-muted) !important;
          padding: 8px 10px !important;
          font-size: 13px !important;
          font-weight: 500 !important;
          cursor: pointer !important;
          display: flex !important;
          align-items: center !important;
          justify-content: flex-start !important;
          gap: 9px !important;
          text-align: left !important;
          width: 100% !important;
          transition: background 0.15s ease, color 0.15s ease !important;
        }
        #token-runner-popup .token-tab:hover {
          background: var(--mm-hover-bg) !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .token-tab.active {
          background: var(--mm-accent-soft) !important;
          border-color: transparent !important;
          color: var(--mm-accent) !important;
          font-weight: 600 !important;
          box-shadow: none !important;
        }
        #token-runner-popup .token-tab.active i {
          color: var(--mm-accent) !important;
        }
        #token-runner-popup .tab-content-wrapper {
          flex: 1 1 auto !important;
          min-width: 0 !important;
          background: var(--mm-window-bg) !important;
          color: var(--mm-text) !important;
          overflow-y: auto !important;
        }
        #token-runner-popup .token-tab-content {
          background: transparent !important;
          color: var(--mm-text) !important;
          padding: 18px 20px !important;
        }
        #token-runner-popup .token-tab-content.active {
          animation: mmTabFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* macOS Shared Cards, Inputs & Buttons across Forum -> Setting tabs */
        #token-runner-popup .token-info-section,
        #token-runner-popup .control-card,
        #token-runner-popup .student-list-card,
        #token-runner-popup .stat-card,
        #token-runner-popup .feedback-button,
        #token-runner-popup .forum-course-card,
        #token-runner-popup .forum-topic-card,
        #token-runner-popup .notification-item,
        #token-runner-popup .note-card,
        #token-runner-popup .setting-card {
          background: var(--mm-surface) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 12px !important;
          padding: 14px 16px !important;
          margin-bottom: 12px !important;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04) !important;
          transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.15s ease, box-shadow 0.15s ease !important;
        }
        #token-runner-popup .stat-card:hover,
        #token-runner-popup .feedback-button:hover,
        #token-runner-popup .forum-course-card:hover,
        #token-runner-popup .notification-item:hover {
          transform: translateY(-2px) !important;
          border-color: var(--mm-border-strong) !important;
        }

        /* Student Stats Grid */
        #token-runner-popup .stats-header {
          display: grid !important;
          grid-template-columns: repeat(3, 1fr) !important;
          gap: 10px !important;
          margin-bottom: 14px !important;
        }
        #token-runner-popup .stat-card {
          text-align: center !important;
          margin-bottom: 0 !important;
          padding: 12px 10px !important;
        }
        #token-runner-popup .stat-icon {
          color: var(--mm-accent) !important;
          font-size: 16px !important;
          margin-bottom: 6px !important;
        }
        #token-runner-popup .stat-value {
          font-size: 20px !important;
          font-weight: 700 !important;
          color: var(--mm-text) !important;
          line-height: 1.2 !important;
        }
        #token-runner-popup .stat-label {
          font-size: 11px !important;
          color: var(--mm-text-muted) !important;
          margin-top: 2px !important;
        }

        /* macOS Inputs & Buttons inside Popup */
        #token-runner-popup input[type="text"],
        #token-runner-popup input[type="number"],
        #token-runner-popup input[type="password"],
        #token-runner-popup textarea,
        #token-runner-popup select,
        #token-runner-popup .group-input {
          background: var(--mm-input-bg) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 8px !important;
          padding: 8px 12px !important;
          font-size: 13px !important;
          font-family: var(--mm-font) !important;
          transition: border-color 0.15s ease, box-shadow 0.15s ease !important;
        }
        #token-runner-popup input:focus,
        #token-runner-popup textarea:focus,
        #token-runner-popup select:focus {
          outline: none !important;
          border-color: var(--mm-accent) !important;
          box-shadow: 0 0 0 3px var(--mm-accent-soft) !important;
        }

        #token-runner-popup .token-button {
          background: var(--mm-accent) !important;
          color: var(--mm-accent-text) !important;
          border: none !important;
          border-radius: 8px !important;
          padding: 8px 14px !important;
          font-size: 13px !important;
          font-weight: 600 !important;
          cursor: pointer !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 6px !important;
          transition: background 0.15s ease, transform 0.15s cubic-bezier(0.16, 1, 0.3, 1) !important;
        }
        #token-runner-popup .token-button:hover {
          background: var(--mm-accent-hover) !important;
        }
        #token-runner-popup .token-button:active {
          transform: scale(0.96) !important;
        }

        #token-runner-popup .card-header-title {
          display: flex !important;
          align-items: center !important;
          gap: 8px !important;
          margin-bottom: 10px !important;
        }
        #token-runner-popup .card-header-title h3 {
          margin: 0 !important;
          font-size: 14px !important;
          font-weight: 600 !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .card-icon {
          color: var(--mm-accent) !important;
        }
        @media (max-width: 640px) {
          #token-runner-popup .mm-macos-split {
            flex-direction: column !important;
          }
          #token-runner-popup .token-tabs {
            width: 100% !important;
            flex-direction: row !important;
            overflow-x: auto !important;
            border-right: none !important;
            border-bottom: 1px solid var(--mm-border) !important;
            padding: 8px 10px !important;
          }
          #token-runner-popup .token-tab {
            width: auto !important;
            white-space: nowrap !important;
          }
        }
        #token-runner-popup .feedback-container {
          display: flex !important;
          flex-direction: column !important;
          gap: 12px !important;
        }
        #token-runner-popup .feedback-actions {
          display: grid !important;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) !important;
          gap: 12px !important;
        }
        #token-runner-popup .feedback-button {
          display: flex !important;
          align-items: center !important;
          gap: 12px !important;
          padding: 14px 16px !important;
          text-decoration: none !important;
        }
        #token-runner-popup .feedback-button i {
          font-size: 18px !important;
          color: var(--mm-accent) !important;
        }
        #token-runner-popup .feedback-button span {
          display: block !important;
          font-weight: 600 !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .feedback-button small {
          color: var(--mm-text-muted) !important;
        }
        /* macOS Inner Tab Content: Forum, Mahasiswa, Notifikasi, Catatan, Setting */
        #token-runner-popup #forum-list,
        #token-runner-popup #notifications-list,
        #token-runner-popup #student-data-tab,
        #token-runner-popup .settings-container {
          display: flex !important;
          flex-direction: column !important;
          gap: 10px !important;
          max-width: 100% !important;
          width: 100% !important;
          margin: 0 !important;
        }
        #token-runner-popup #forum-list .course-card {
          max-width: 100% !important;
          width: 100% !important;
          margin: 0 !important;
          background: var(--mm-surface) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 10px !important;
          overflow: hidden !important;
        }
        #token-runner-popup #forum-list .course-header {
          padding: 12px 14px !important;
          background: var(--mm-surface-secondary) !important;
          border-bottom: 1px solid var(--mm-border) !important;
          color: var(--mm-text) !important;
          font-weight: 600 !important;
        }
        #token-runner-popup #forum-list .course-topics,
        #token-runner-popup #forum-list .forum-topics {
          padding: 8px 12px !important;
          background: transparent !important;
        }
        #token-runner-popup .version-info-banner {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 12px !important;
          padding: 10px 14px !important;
          margin-bottom: 14px !important;
          background: var(--mm-surface) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 10px !important;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05) !important;
        }
        #token-runner-popup .version-info-banner .version-details {
          display: flex !important;
          align-items: center !important;
          gap: 10px !important;
        }
        #token-runner-popup .version-info-banner .version-icon {
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          width: 28px !important;
          height: 28px !important;
          border-radius: 7px !important;
          background: var(--mm-accent) !important;
          color: #FFFFFF !important;
          font-size: 13px !important;
        }
        #token-runner-popup .version-info-banner .version-text {
          display: flex !important;
          flex-direction: column !important;
          gap: 1px !important;
        }
        #token-runner-popup .version-info-banner .version-text .label {
          font-size: 11px !important;
          color: var(--mm-text-muted) !important;
          font-weight: 500 !important;
        }
        #token-runner-popup .version-info-banner .version-text .version-number {
          font-size: 13px !important;
          font-weight: 600 !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .version-info-banner .status-badge {
          display: inline-flex !important;
          align-items: center !important;
          gap: 6px !important;
          font-size: 11.5px !important;
          font-weight: 600 !important;
          padding: 4px 10px !important;
          border-radius: 999px !important;
          background: rgba(36, 138, 61, 0.12) !important;
          color: var(--mm-success) !important;
          border: 1px solid rgba(36, 138, 61, 0.22) !important;
        }
        #token-runner-popup .token-info-section {
          background: var(--mm-surface) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 10px !important;
          padding: 14px 16px !important;
          margin-bottom: 12px !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .token-info-section.centered-box {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          text-align: center !important;
          padding: 36px 24px !important;
          gap: 12px !important;
        }
        #token-runner-popup .token-info-section.centered-box .big-icon {
          font-size: 28px !important;
          color: var(--mm-accent) !important;
        }
        #token-runner-popup .course-card h3,
        #token-runner-popup .course-card h4,
        #token-runner-popup .forum-item h4,
        #token-runner-popup .notification-item h4 {
          margin: 0 0 4px 0 !important;
          font-size: 14px !important;
          font-weight: 600 !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .course-card p,
        #token-runner-popup .forum-item p,
        #token-runner-popup .notification-item p,
        #token-runner-popup .student-card p {
          margin: 0 !important;
          font-size: 12.5px !important;
          color: var(--mm-text-muted) !important;
          line-height: 1.45 !important;
        }
        #token-runner-popup .student-card {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 12px !important;
          padding: 12px 14px !important;
        }
        #token-runner-popup #student-data-tab .control-card,
        #token-runner-popup #student-data-tab .results-card,
        #token-runner-popup #student-data-tab .student-list-card {
          background: var(--mm-surface) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 8px !important;
          padding: 14px 16px !important;
          margin-bottom: 10px !important;
          display: block !important;
          box-shadow: none !important;
        }
        #token-runner-popup #student-data-tab .student-item-card {
          background: var(--mm-surface-secondary) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 6px !important;
          padding: 10px 12px !important;
          margin-bottom: 8px !important;
          display: block !important;
          box-shadow: none !important;
          transition: background 0.15s ease, border-color 0.15s ease !important;
        }
        #token-runner-popup #student-data-tab .student-item-card:hover {
          background: var(--mm-hover-bg) !important;
          border-color: var(--mm-border-strong) !important;
        }
        #token-runner-popup table {
          width: 100% !important;
          border-collapse: collapse !important;
          background: var(--mm-surface) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 10px !important;
          overflow: hidden !important;
          font-size: 12.5px !important;
        }
        #token-runner-popup th {
          background: var(--mm-surface-secondary) !important;
          color: var(--mm-text-muted) !important;
          font-weight: 600 !important;
          text-align: left !important;
          padding: 9px 12px !important;
          border-bottom: 1px solid var(--mm-border) !important;
        }
        #token-runner-popup td {
          padding: 9px 12px !important;
          color: var(--mm-text) !important;
          border-bottom: 1px solid var(--mm-border) !important;
        }
        #token-runner-popup tr:last-child td {
          border-bottom: none !important;
        }
        #token-runner-popup .version-info-banner,
        #token-runner-popup .token-info-section,
        #token-runner-popup .feedback-button,
        #token-runner-popup .course-card,
        #token-runner-popup .forum-item,
        #token-runner-popup .notification-item,
        #token-runner-popup .student-card,
        #token-runner-popup .note-card,
        #token-runner-popup .setting-item,
        #token-runner-popup .settings-section {
          background: var(--mm-surface) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 10px !important;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
          transition: border-color 0.15s ease, background 0.15s ease, transform 0.15s ease !important;
        }
        #token-runner-popup .course-card:hover,
        #token-runner-popup .forum-item:hover,
        #token-runner-popup .notification-item:hover,
        #token-runner-popup .student-card:hover,
        #token-runner-popup .note-card:hover {
          border-color: var(--mm-border-strong) !important;
        }
        #token-runner-popup .course-card,
        #token-runner-popup .forum-item,
        #token-runner-popup .notification-item,
        #token-runner-popup .note-card {
          padding: 12px 14px !important;
          margin-bottom: 10px !important;
        }
        #token-runner-popup .setting-item {
          padding: 12px 14px !important;
          margin-bottom: 8px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 12px !important;
        }
        #token-runner-popup input[type="text"],
        #token-runner-popup input[type="search"],
        #token-runner-popup input[type="password"],
        #token-runner-popup textarea,
        #token-runner-popup select {
          background: var(--mm-input-bg) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border-strong) !important;
          border-radius: 7px !important;
          padding: 8px 11px !important;
          font-family: var(--mm-font) !important;
          font-size: 13px !important;
        }
        #token-runner-popup input[type="text"]:focus,
        #token-runner-popup input[type="search"]:focus,
        #token-runner-popup input[type="password"]:focus,
        #token-runner-popup textarea:focus,
        #token-runner-popup select:focus {
          outline: none !important;
          border-color: var(--mm-accent) !important;
          box-shadow: 0 0 0 3px var(--mm-accent-soft) !important;
        }
        #token-runner-popup .token-button,
        #token-runner-popup button.token-button {
          background: var(--mm-accent) !important;
          border: none !important;
          border-radius: 7px !important;
          color: var(--mm-accent-text) !important;
          font-weight: 500 !important;
          padding: 8px 14px !important;
          cursor: pointer !important;
          box-shadow: none !important;
          transition: background 0.15s ease !important;
        }
        #token-runner-popup .token-button:hover,
        #token-runner-popup button.token-button:hover {
          background: var(--mm-accent-hover) !important;
        }
        #token-runner-popup .mm-btn-danger,
        #token-runner-popup button.mm-btn-danger {
          background: var(--mm-danger) !important;
          color: #FFFFFF !important;
        }
        #token-runner-popup .mm-btn-danger:hover,
        #token-runner-popup button.mm-btn-danger:hover {
          filter: brightness(0.92) !important;
        }
        #token-runner-popup .setting-card {
          background: var(--mm-surface) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 10px !important;
          padding: 14px 16px !important;
          margin-bottom: 12px !important;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
        }
        #token-runner-popup .card-header-title {
          display: flex !important;
          align-items: center !important;
          gap: 8px !important;
          padding-bottom: 10px !important;
          margin-bottom: 12px !important;
          border-bottom: 1px solid var(--mm-border) !important;
          color: var(--mm-text) !important;
          font-size: 13px !important;
          font-weight: 600 !important;
        }
        #token-runner-popup .card-header-title h3 {
          margin: 0 !important;
          font-size: 13.5px !important;
          font-weight: 600 !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .card-header-title .card-icon {
          color: var(--mm-accent) !important;
        }
        #token-runner-popup .toggle-item {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 12px !important;
          padding: 10px 0 !important;
          border-bottom: 1px solid var(--mm-border) !important;
        }
        #token-runner-popup .toggle-item:last-child {
          border-bottom: none !important;
          padding-bottom: 0 !important;
        }
        #token-runner-popup .toggle-info {
          display: flex !important;
          align-items: center !important;
          gap: 10px !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .toggle-info h4,
        #token-runner-popup .toggle-info p {
          margin: 0 !important;
          color: var(--mm-text) !important;
        }
        #token-runner-popup .toggle-info p {
          color: var(--mm-text-muted) !important;
          font-size: 12px !important;
        }
        #token-runner-popup .input-field {
          margin-bottom: 10px !important;
        }
        #token-runner-popup .input-field label {
          display: block !important;
          margin-bottom: 5px !important;
          font-size: 12px !important;
          font-weight: 500 !important;
          color: var(--mm-text-muted) !important;
        }

        /* Gemini Chatbot Window (macOS Native Utility) */
        #geminiChatbot {
          font-family: var(--mm-font) !important;
          background: var(--mm-window-bg) !important;
          color: var(--mm-text) !important;
          backdrop-filter: blur(20px) saturate(160%) !important;
          -webkit-backdrop-filter: blur(20px) saturate(160%) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 12px !important;
          box-shadow: var(--mm-shadow-window) !important;
        }
        #geminiChatbot .chatbot-header {
          padding: 10px 14px !important;
          background: var(--mm-titlebar-bg) !important;
          border-bottom: 1px solid var(--mm-border) !important;
          color: var(--mm-text) !important;
        }
        #geminiChatbot .chatbot-header h3 {
          font-size: 13px !important;
          font-weight: 600 !important;
          letter-spacing: -0.01em !important;
          color: var(--mm-text) !important;
        }
        #geminiChatbot .template-prompts,
        #geminiChatbot .chatbot-input-area {
          position: relative;
          z-index: 1;
          background: var(--mm-surface-secondary) !important;
          border-top: 1px solid var(--mm-border) !important;
        }
        #geminiChatbot .chat-history {
          position: relative;
          z-index: 1;
          padding: 14px !important;
          background: transparent !important;
        }
        #geminiChatbot .template-buttons button {
          background: var(--mm-surface) !important;
          border: 1px solid var(--mm-border) !important;
          color: var(--mm-text) !important;
          border-radius: 6px !important;
          padding: 5px 10px !important;
          font-size: 12px !important;
          font-weight: 500 !important;
          cursor: pointer !important;
          transition: background 0.15s ease, border-color 0.15s ease !important;
        }
        #geminiChatbot .template-buttons button:hover {
          background: var(--mm-accent-soft) !important;
          border-color: var(--mm-accent) !important;
          color: var(--mm-accent) !important;
        }
        #geminiChatbot .bot-message {
          background: var(--mm-surface) !important;
          color: var(--mm-text) !important;
          border: 1px solid var(--mm-border) !important;
          border-radius: 12px 12px 12px 4px !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        #geminiChatbot .user-message {
          background: var(--mm-accent) !important;
          color: var(--mm-accent-text) !important;
          border-radius: 12px 12px 4px 12px !important;
          box-shadow: none !important;
        }
        #geminiChatbot .chatbot-input-area textarea {
          background: var(--mm-input-bg) !important;
          border: 1px solid var(--mm-border-strong) !important;
          border-radius: 8px !important;
          color: var(--mm-text) !important;
          padding: 9px 12px !important;
          font-family: var(--mm-font) !important;
        }
        #geminiChatbot .chatbot-input-area textarea:focus {
          outline: none !important;
          border-color: var(--mm-accent) !important;
          box-shadow: 0 0 0 3px var(--mm-accent-soft) !important;
        }

        /* macOS Dock Launcher Button */
        .mm-dock-orb {
          position: fixed !important;
          bottom: 20px !important;
          width: 48px !important;
          height: 48px !important;
          border-radius: 14px !important;
          background: var(--mm-surface) !important;
          color: var(--mm-accent) !important;
          border: 1px solid var(--mm-border-strong) !important;
          box-shadow: var(--mm-shadow-dock) !important;
          display: flex;
          align-items: center !important;
          justify-content: center !important;
          cursor: pointer !important;
          z-index: 100000 !important;
          transition: transform 0.18s ease, box-shadow 0.18s ease !important;
        }
        .mm-dock-orb:hover {
          transform: translateY(-2px) !important;
        }
        .mm-dock-orb:active {
          transform: translateY(0) scale(0.97) !important;
        }
        .mm-dock-orb:focus-visible {
          outline: 2px solid var(--mm-accent) !important;
          outline-offset: 2px !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .mm-tl,
          .mm-theme-toggle,
          .mm-dock-orb,
          #token-runner-popup .token-tab,
          #geminiChatbot .template-buttons button {
            transition: none !important;
          }
        }
      `;
      document.head.appendChild(style);
    },
  };

  applyTheme(getPreferredTheme());
  bindThemeToggleDelegation();
  window.MMTheme.injectSharedStyles();
})();
