const WORKER_BASE_URL = "https://mentari-mod-api.mentari-ananda.workers.dev";

const STORAGE_KEYS = {
  SESSION_TOKEN: "mm_session_token",
  SESSION_EXPIRES: "mm_session_expires",
  SESSION_OWNER: "mm_session_owner",
  GEMINI_API_KEY: "mm_gemini_api_key",
  DEVICE_ID: "mm_device_id",
};

function getExtensionVersion() {
  return chrome.runtime.getManifest().version || "0.0.0";
}

async function getOrCreateDeviceId() {
  const res = await chrome.storage.local.get(STORAGE_KEYS.DEVICE_ID);
  if (res[STORAGE_KEYS.DEVICE_ID]) return res[STORAGE_KEYS.DEVICE_ID];

  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await chrome.storage.local.set({ [STORAGE_KEYS.DEVICE_ID]: id });
  return id;
}

async function clearSession() {
  await chrome.storage.local.remove([
    STORAGE_KEYS.SESSION_TOKEN,
    STORAGE_KEYS.SESSION_EXPIRES,
    STORAGE_KEYS.SESSION_OWNER,
  ]);
}

async function handleActivate(activationKey) {
  const deviceId = await getOrCreateDeviceId();
  const res = await fetch(`${WORKER_BASE_URL}/api/auth/activate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Extension-Version": getExtensionVersion(),
    },
    body: JSON.stringify({ activationKey, deviceId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status !== "valid" || !data.token) {
    return {
      ok: false,
      code: data.code || "INVALID_KEY",
      message: data.message || "Kunci Aktivasi tidak valid atau sudah kedaluwarsa.",
    };
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.SESSION_TOKEN]: data.token,
    [STORAGE_KEYS.SESSION_EXPIRES]: data.expiresAt || 0,
    [STORAGE_KEYS.SESSION_OWNER]: data.owner || "user",
  });

  return { ok: true, owner: data.owner || "user", expiresAt: data.expiresAt };
}

async function handleCheckSession() {
  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.SESSION_TOKEN,
    STORAGE_KEYS.SESSION_EXPIRES,
  ]);
  const token = stored[STORAGE_KEYS.SESSION_TOKEN];
  if (!token) {
    return { ok: false, code: "NO_SESSION", message: "Belum diaktivasi." };
  }

  try {
    const res = await fetch(`${WORKER_BASE_URL}/api/auth/session`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Extension-Version": getExtensionVersion(),
      },
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.valid) {
      if (res.status === 401 || res.status === 403) {
        await clearSession();
      }
      return {
        ok: false,
        code: data.code || "UNAUTHORIZED",
        message: data.message || "Sesi tidak valid.",
      };
    }

    return { ok: true, owner: data.owner, expiresAt: data.expiresAt };
  } catch (err) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: `Gagal menghubungi server validasi: ${err.message}`,
    };
  }
}

async function handleVerifyAndSaveGeminiKey(apiKey) {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.SESSION_TOKEN);
  const token = stored[STORAGE_KEYS.SESSION_TOKEN];
  if (!token) {
    return { ok: false, code: "UNAUTHORIZED", message: "Aktivasi ekstensi terlebih dahulu." };
  }

  try {
    const res = await fetch(`${WORKER_BASE_URL}/api/ai/verify-key`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Gemini-Key": apiKey,
        "X-Extension-Version": getExtensionVersion(),
      },
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      await clearSession();
      return { ok: false, code: data.code || "UNAUTHORIZED", message: data.message || "Sesi tidak valid." };
    }

    if (!res.ok || !data.valid) {
      return { ok: false, message: data.message || "API key tidak valid." };
    }

    await chrome.storage.local.set({ [STORAGE_KEYS.GEMINI_API_KEY]: apiKey });
    return { ok: true, message: data.message || "API key valid dan disimpan." };
  } catch (err) {
    return { ok: false, message: `Gagal memverifikasi API key: ${err.message}` };
  }
}

async function handleAiGenerate(payload) {
  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.SESSION_TOKEN,
    STORAGE_KEYS.GEMINI_API_KEY,
  ]);
  const token = stored[STORAGE_KEYS.SESSION_TOKEN];
  const geminiKey = stored[STORAGE_KEYS.GEMINI_API_KEY];

  if (!token) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", error: "Ekstensi belum diaktivasi." };
  }
  if (!geminiKey) {
    return { ok: false, status: 400, code: "NO_GEMINI_KEY", error: "API Key Gemini belum diatur." };
  }

  try {
    const res = await fetch(`${WORKER_BASE_URL}/api/ai/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Gemini-Key": geminiKey,
        "X-Extension-Version": getExtensionVersion(),
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      await clearSession();
      return { ok: false, status: res.status, code: data.code || "UNAUTHORIZED", error: data.error || "Sesi tidak valid." };
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        code: data.code || "API_ERROR",
        error: data.error?.message || data.error || `HTTP ${res.status}`,
      };
    }

    return { ok: true, data };
  } catch (err) {
    return { ok: false, status: 502, code: "NETWORK_ERROR", error: err.message };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  (async () => {
    try {
      switch (message.type) {
        case "MM_ACTIVATE":
          sendResponse(await handleActivate(message.activationKey));
          break;
        case "MM_CHECK_SESSION":
          sendResponse(await handleCheckSession());
          break;
        case "MM_GET_GEMINI_KEY_STATUS": {
          const s = await chrome.storage.local.get(STORAGE_KEYS.GEMINI_API_KEY);
          sendResponse({ ok: true, hasKey: Boolean(s[STORAGE_KEYS.GEMINI_API_KEY]) });
          break;
        }
        case "MM_SAVE_GEMINI_KEY":
          sendResponse(await handleVerifyAndSaveGeminiKey(message.apiKey));
          break;
        case "MM_AI_GENERATE":
          sendResponse(await handleAiGenerate(message.payload));
          break;
        case "MM_LOGOUT":
          await clearSession();
          sendResponse({ ok: true });
          break;
        default:
          sendResponse({ ok: false, error: "Unknown message type" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
  })();

  return true;
});
