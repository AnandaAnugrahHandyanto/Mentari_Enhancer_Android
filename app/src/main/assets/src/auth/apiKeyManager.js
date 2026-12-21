function sendBgMessage(message) {
  return new Promise((resolve) => {
    if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
      resolve({ ok: false, error: "Extension runtime tidak tersedia." });
      return;
    }
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, error: "Tidak ada respons dari background." });
    });
  });
}

(function cleanupLegacyLocalStorage() {
  try {
    localStorage.removeItem("mentariModActivated");
    localStorage.removeItem("mentariUserKey");
    localStorage.removeItem("geminiApiKey");
  } catch {}
})();

async function initializeApiKeyManager() {
  const session = await sendBgMessage({ type: "MM_CHECK_SESSION" });

  if (!session.ok) {
    showActivationPopup(session.code === "UPDATE_REQUIRED" ? session.message : null);
    return false;
  }

  const keyStatus = await sendBgMessage({ type: "MM_GET_GEMINI_KEY_STATUS" });
  if (!keyStatus.ok || !keyStatus.hasKey) {
    setTimeout(() => {
      showApiKeyPopup();
    }, 800);
    return false;
  }

  if (typeof createChatbotInterface === "function") {
    createChatbotInterface();
  }
  return true;
}

function showActivationPopup(initialMessage = null) {
  if (document.getElementById("gemini_activationOverlay")) return;
  if (window.MMTheme) window.MMTheme.injectSharedStyles();

  const headerBar = window.MMTheme
    ? window.MMTheme.getTrafficLightsHTML("MENTARI ENHANCER", "ACTIVATION")
    : `<div class="gemini_popup-header"><div>🔑 Aktivasi MENTARI ENHANCER</div></div>`;
  const bgHolo = window.MMTheme ? window.MMTheme.getBackgroundHologramHTML() : "";

  const popupHtml = `
    <div id="gemini_activationOverlay" class="gemini_api-key-overlay">
      <div id="gemini_activationPopup" class="gemini_api-key-popup mm-liquid-glass">
        ${bgHolo}
        ${headerBar}
        <div class="gemini_popup-content" style="position:relative;z-index:1;">
          <div style="margin-bottom:14px;font-size:13px;line-height:1.55;">
            Untuk menggunakan ekstensi ini, Anda memerlukan <strong>Kunci Aktivasi</strong> yang valid dari developer.
          </div>
          <div class="gemini_input-section">
            <input type="text" id="gemini_activationKeyInput" placeholder="Masukkan Kunci Aktivasi…" autocomplete="off" style="width:100%;box-sizing:border-box;">
          </div>
          <div id="gemini_activationMessage" class="gemini_validation-message"></div>
          <div style="margin-top:16px;display:flex;justify-content:flex-end;">
            <button id="gemini_activateButton">Aktivasi</button>
          </div>
          <div style="margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08);text-align:center;">
            <div style="font-size:12px;color:rgba(255,255,255,.55);margin-bottom:10px;">
              Belum punya kunci aktivasi? Hubungi developer:
            </div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              <a href="https://instagram.com/nando_fiingerstyle" target="_blank" rel="noopener noreferrer" class="mm-social-btn mm-ig">Instagram</a>
              <a href="https://t.me/Savarez77" target="_blank" rel="noopener noreferrer" class="mm-social-btn mm-tg">Telegram</a>
              <a href="https://github.com/AnandaAnugrahHandyanto" target="_blank" rel="noopener noreferrer" class="mm-social-btn mm-gh">GitHub</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const popupElement = document.createElement("div");
  popupElement.innerHTML = popupHtml;
  document.body.appendChild(popupElement);
  addApiKeyPopupStyles();

  const messageElement = document.getElementById("gemini_activationMessage");
  if (initialMessage && messageElement) {
    messageElement.textContent = initialMessage;
    messageElement.style.color = "#f44336";
    messageElement.style.display = "block";
  }

  const activationInput = document.getElementById("gemini_activationKeyInput");
  const activateBtnEl = document.getElementById("gemini_activateButton");
  if (activationInput && activateBtnEl) {
    activationInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !activateBtnEl.disabled) {
        e.preventDefault();
        activateBtnEl.click();
      }
    });
  }

  document
    .getElementById("gemini_activateButton")
    .addEventListener("click", async () => {
      const activateButton = document.getElementById("gemini_activateButton");
      const activationKey = document
        .getElementById("gemini_activationKeyInput")
        .value.trim();

      if (!activationKey) {
        messageElement.textContent = "Kunci Aktivasi tidak boleh kosong.";
        messageElement.style.color = "#f44336";
        messageElement.style.display = "block";
        return;
      }

      activateButton.textContent = "Memvalidasi...";
      activateButton.disabled = true;

      const result = await sendBgMessage({
        type: "MM_ACTIVATE",
        activationKey,
      });

      if (result.ok) {
        const overlay = document.getElementById("gemini_activationOverlay");
        if (overlay) overlay.remove();
        initializeApiKeyManager();
      } else {
        messageElement.textContent =
          result.message || "Kunci Aktivasi tidak valid atau sudah kedaluwarsa.";
        messageElement.style.color = "#f44336";
        messageElement.style.display = "block";
        activateButton.textContent = "Aktivasi";
        activateButton.disabled = false;
      }
    });
}

function validateApiKey(apiKey) {
  if (!apiKey || apiKey.length < 20) {
    return {
      valid: false,
      message: "API key terlalu pendek (minimal 20 karakter).",
    };
  }

  if (/\s/.test(apiKey)) {
    return {
      valid: false,
      message: "API key tidak boleh mengandung spasi.",
    };
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(apiKey)) {
    return {
      valid: false,
      message: "Format API key mengandung karakter yang tidak valid.",
    };
  }

  return {
    valid: true,
    message: "Format API key valid",
  };
}

function showApiKeyPopup() {
  if (document.getElementById("gemini_apiKeyPopup")) return;
  if (window.MMTheme) window.MMTheme.injectSharedStyles();

  const headerBar = window.MMTheme
    ? window.MMTheme.getTrafficLightsHTML("GEMINI ASSISTANT", "BYOK")
    : `<div class="gemini_popup-header"><div>🤖 Gemini API Key (BYOK)</div></div>`;
  const bgHolo = window.MMTheme ? window.MMTheme.getBackgroundHologramHTML() : "";

  const popupHtml = `
    <div id="gemini_apiKeyOverlay" class="gemini_api-key-overlay">
      <div id="gemini_apiKeyPopup" class="gemini_api-key-popup mm-liquid-glass">
        ${bgHolo}
        ${headerBar}

        <div class="gemini_popup-content" style="position:relative;z-index:1;">
          <div style="margin-bottom:14px;font-size:13px;line-height:1.55;">
            Masukkan API key pribadi Anda dari Google AI Studio untuk menggunakan <strong>Gemini Assistant</strong>.
          </div>

          <div class="gemini_tutorial-section">
            <div style="color:#FF8A00;font-weight:600;margin-bottom:8px;font-size:13px;">Tutorial Mendapatkan API Key:</div>
            <ol style="margin:0;padding-left:20px;font-size:12px;line-height:1.7;">
              <li>Kunjungi <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" style="color:#FF9E2C;text-decoration:none;">Google AI Studio</a></li>
              <li>Login dengan akun Google Anda</li>
              <li>Klik <strong>"Create API Key"</strong></li>
              <li>Copy API key yang diberikan</li>
              <li>Paste API key tersebut di form di bawah ini</li>
            </ol>
          </div>

          <div class="gemini_input-section">
            <div style="position:relative;width:100%;">
              <input type="password" id="gemini_apiKeyInput" placeholder="Masukkan API key Anda…" autocomplete="off" style="width:100%;box-sizing:border-box;padding-right:38px;">
              <button id="gemini_toggleApiKeyVisibility" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:4px;transition:color .2s;">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
            </div>
          </div>

          <div id="gemini_validationMessage" class="gemini_validation-message"></div>

          <div style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div style="font-size:12px;opacity:.5;">Disimpan aman di storage ekstensi (terisolasi dari halaman web).</div>
            <button id="gemini_saveApiKeyButton">Simpan</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const popupElement = document.createElement("div");
  popupElement.innerHTML = popupHtml;

  if (document.body) {
    document.body.appendChild(popupElement);
    addApiKeyPopupStyles();
    setupApiKeyPopupEventListeners();
  }
}

function setupApiKeyPopupEventListeners() {
  const saveButton = document.getElementById("gemini_saveApiKeyButton");
  const apiKeyInput = document.getElementById("gemini_apiKeyInput");
  const toggleVisibilityButton = document.getElementById("gemini_toggleApiKeyVisibility");
  const validationMessageElement = document.getElementById("gemini_validationMessage");

  if (validationMessageElement) {
    validationMessageElement.style.padding = "10px 15px";
    validationMessageElement.style.borderRadius = "2px";
    validationMessageElement.style.margin = "10px 0";
    validationMessageElement.style.fontSize = "12px";
    validationMessageElement.style.fontWeight = "500";
    validationMessageElement.style.display = "none";
    validationMessageElement.style.transition = "all 0.3s ease";
  }

  if (apiKeyInput && saveButton) {
    apiKeyInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !saveButton.disabled) {
        e.preventDefault();
        saveButton.click();
      }
    });
  }

  if (toggleVisibilityButton && apiKeyInput) {
    toggleVisibilityButton.addEventListener("click", function () {
      apiKeyInput.type = apiKeyInput.type === "password" ? "text" : "password";
    });
  }

  function showValidationMessage(message, type) {
    if (!validationMessageElement) return;
    validationMessageElement.style.display = "block";
    validationMessageElement.style.opacity = "0";

    if (type === "success") {
      validationMessageElement.style.backgroundColor = "#e6f7e6";
      validationMessageElement.style.color = "#2e7d32";
      validationMessageElement.style.border = "1px solid #b4e6b4";
    } else if (type === "error") {
      validationMessageElement.style.backgroundColor = "#fdeded";
      validationMessageElement.style.color = "#d32f2f";
      validationMessageElement.style.border = "1px solid #f5c6cb";
    } else {
      validationMessageElement.style.backgroundColor = "#e6f0fd";
      validationMessageElement.style.color = "#1565c0";
      validationMessageElement.style.border = "1px solid #b3d7ff";
    }

    validationMessageElement.textContent = message;
    setTimeout(() => {
      validationMessageElement.style.opacity = "1";
    }, 10);
  }

  function hideValidationMessage() {
    if (!validationMessageElement) return;
    validationMessageElement.style.opacity = "0";
    setTimeout(() => {
      validationMessageElement.style.display = "none";
    }, 300);
  }

  function resetSaveButton() {
    if (!saveButton) return;
    saveButton.disabled = false;
    saveButton.textContent = "Simpan";
  }

  if (saveButton && apiKeyInput) {
    saveButton.addEventListener("click", async function () {
      saveButton.disabled = true;
      saveButton.textContent = "Verifikasi...";

      const apiKey = apiKeyInput.value.trim();
      showValidationMessage("Memverifikasi API key melalui server...", "info");

      const formatValidation = validateApiKey(apiKey);
      if (!formatValidation.valid) {
        showValidationMessage(formatValidation.message, "error");
        resetSaveButton();
        return;
      }

      const apiValidation = await sendBgMessage({
        type: "MM_SAVE_GEMINI_KEY",
        apiKey,
      });

      if (apiValidation.ok) {
        showValidationMessage(apiValidation.message || "API key valid dan disimpan.", "success");
        setTimeout(() => {
          const overlay = document.getElementById("gemini_apiKeyOverlay");
          if (overlay) overlay.remove();
          loadChatbotWithApiKey();
        }, 1200);
      } else {
        showValidationMessage(apiValidation.message || "Gagal memverifikasi API key.", "error");
        resetSaveButton();
        if (apiValidation.code === "UNAUTHORIZED" || apiValidation.code === "LICENSE_REVOKED") {
          const overlay = document.getElementById("gemini_apiKeyOverlay");
          if (overlay) overlay.remove();
          showActivationPopup(apiValidation.message);
        }
      }
    });

    apiKeyInput.addEventListener("input", function () {
      const apiKey = apiKeyInput.value.trim();
      if (apiKey.length === 0) {
        hideValidationMessage();
        return;
      }
      const formatValidation = validateApiKey(apiKey);
      if (formatValidation.valid) {
        showValidationMessage(
          formatValidation.message + " (akan diverifikasi saat tombol Simpan ditekan)",
          "info",
        );
      } else {
        showValidationMessage(formatValidation.message, "error");
      }
    });
  }
}

function addApiKeyPopupStyles() {
  if (document.getElementById("mm-apikey-styles")) return;
  const styleElement = document.createElement("style");
  styleElement.id = "mm-apikey-styles";
  styleElement.textContent = `
    @keyframes mm-ak-overlayIn { from { opacity:0 } to { opacity:1 } }
    @keyframes mm-ak-cardIn    { from { opacity:0; transform:translateY(10px) scale(.98) } to { opacity:1; transform:translateY(0) scale(1) } }

    .gemini_api-key-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.36);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000000;
      animation: mm-ak-overlayIn .2s ease;
      font-family: var(--mm-font, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif);
    }

    .gemini_api-key-popup {
      min-width: 320px;
      max-width: 440px;
      width: calc(100% - 48px);
      background: var(--mm-window-bg, rgba(246, 246, 248, 0.96));
      color: var(--mm-text, #1D1D1F);
      border-radius: 12px;
      box-shadow: var(--mm-shadow-window, 0 18px 48px rgba(0, 0, 0, 0.22));
      font-size: 13px;
      border: 1px solid var(--mm-border, rgba(0, 0, 0, 0.11));
      overflow: hidden;
      animation: mm-ak-cardIn .22s ease;
      position: relative;
    }

    .gemini_popup-header {
      padding: 12px 16px;
      background: var(--mm-titlebar-bg, #ECECEE);
      border-bottom: 1px solid var(--mm-border, rgba(0, 0, 0, 0.11));
      font-size: 13px;
      font-weight: 600;
      color: var(--mm-text, #1D1D1F);
    }

    .gemini_popup-content {
      padding: 16px 18px 18px;
      color: var(--mm-text, #1D1D1F);
    }

    .gemini_popup-content > div:first-child {
      color: var(--mm-text-muted, #515154) !important;
    }

    .gemini_tutorial-section {
      background: var(--mm-surface, #FFFFFF);
      border-radius: 8px;
      padding: 12px 14px;
      margin: 12px 0;
      border: 1px solid var(--mm-border, rgba(0, 0, 0, 0.11));
      color: var(--mm-text, #1D1D1F);
    }

    .gemini_input-section {
      margin: 12px 0;
    }

    .gemini_input-section input {
      width: 100% !important;
      padding: 9px 36px 9px 12px !important;
      background: var(--mm-input-bg, #FFFFFF) !important;
      border: 1px solid var(--mm-border-strong, rgba(0, 0, 0, 0.18)) !important;
      border-radius: 6px !important;
      color: var(--mm-text, #1D1D1F) !important;
      font-size: 13px !important;
      box-sizing: border-box;
      transition: border-color .15s ease, box-shadow .15s ease;
    }

    .gemini_input-section input:focus {
      outline: none !important;
      border-color: var(--mm-accent, #007AFF) !important;
      box-shadow: 0 0 0 3px var(--mm-accent-soft, rgba(0, 122, 255, 0.16)) !important;
    }

    .gemini_input-section button {
      color: var(--mm-text-muted, #515154) !important;
      cursor: pointer !important;
    }
    .gemini_input-section button:hover {
      color: var(--mm-text, #1D1D1F) !important;
    }

    .gemini_validation-message {
      margin: 10px 0;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 12px;
      display: none;
    }

    #gemini_saveApiKeyButton, #gemini_activateButton {
      background: var(--mm-accent, #007AFF) !important;
      color: var(--mm-accent-text, #FFFFFF) !important;
      border: none !important;
      border-radius: 6px !important;
      padding: 9px 18px !important;
      font-size: 13px !important;
      font-weight: 500 !important;
      cursor: pointer !important;
      transition: background .15s ease !important;
      box-shadow: none !important;
    }

    #gemini_saveApiKeyButton:hover, #gemini_activateButton:hover {
      background: var(--mm-accent-hover, #0062CC) !important;
    }

    #gemini_saveApiKeyButton:disabled, #gemini_activateButton:disabled {
      opacity: .6 !important;
      cursor: not-allowed !important;
    }

    .gemini_tutorial-section a {
      color: var(--mm-accent, #007AFF);
    }
    .gemini_tutorial-section a:hover {
      text-decoration: underline;
    }

    .mm-social-btn {
      display: inline-flex;
      align-items: center;
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      color: var(--mm-text, #1D1D1F) !important;
      background: var(--mm-surface, #FFFFFF);
      border: 1px solid var(--mm-border, rgba(0, 0, 0, 0.11));
      text-decoration: none !important;
      cursor: pointer;
      transition: background .15s ease;
    }
    .mm-social-btn:hover { background: var(--mm-hover-bg, rgba(0, 0, 0, 0.05)); }
    .mm-wa { border-color: rgba(36, 138, 61, 0.35); }
    .mm-ig { border-color: rgba(215, 0, 21, 0.30); }
    .mm-tg { border-color: rgba(0, 122, 255, 0.35); }
    .mm-gh { border-color: var(--mm-border-strong, rgba(0, 0, 0, 0.18)); }
  `;
  document.head.appendChild(styleElement);
}

function loadChatbotWithApiKey() {
  const existingChatbot = document.getElementById("geminiChatbot");
  if (existingChatbot && existingChatbot.parentElement) {
    existingChatbot.parentElement.remove();
  }
  if (typeof createChatbotInterface === "function") {
    createChatbotInterface();
  }
}

(function () {
  function onDOMReady() {
    setTimeout(() => {
      initializeApiKeyManager();
    }, 1000);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onDOMReady);
  } else {
    onDOMReady();
  }
})();
