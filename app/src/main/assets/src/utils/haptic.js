(function () {
  "use strict";

  const HAPTIC_KEY = "mentari_haptic_enabled";
  const HAPTIC_MIN_INTERVAL_MS = 100;
  let lastHapticAt = 0;

  function isHapticEnabled() {
    const stored = localStorage.getItem(HAPTIC_KEY);
    const enabled = stored === null ? true : stored === "true";
    console.log("[MentariHaptic] isHapticEnabled:", enabled, "(stored:", stored, ")");
    return enabled;
  }

  function triggerHaptic(duration = 30) {
    const enabled = isHapticEnabled();
    if (!enabled) {
      console.log("[MentariHaptic] triggerHaptic skipped: haptic disabled");
      return;
    }
    if (!("vibrate" in navigator)) {
      console.log("[MentariHaptic] triggerHaptic skipped: navigator.vibrate not supported");
      return;
    }
    const now = Date.now();
    if (now - lastHapticAt < HAPTIC_MIN_INTERVAL_MS) {
      console.log("[MentariHaptic] triggerHaptic throttled: too soon since last vibration");
      return;
    }
    lastHapticAt = now;
    try {
      navigator.vibrate(duration);
      console.log("[MentariHaptic] navigator.vibrate called with duration:", duration);
    } catch (e) {
      console.log("[MentariHaptic] navigator.vibrate error:", e);
    }
  }

  function vibrate(pattern) {
    if (!isHapticEnabled()) return;
    if (!("vibrate" in navigator)) return;
    const now = Date.now();
    if (now - lastHapticAt < HAPTIC_MIN_INTERVAL_MS) return;
    lastHapticAt = now;
    try {
      navigator.vibrate(pattern);
      console.log("[MentariHaptic] navigator.vibrate called with pattern:", pattern);
    } catch (e) {
      console.log("[MentariHaptic] navigator.vibrate error:", e);
    }
  }

  function resolveHapticType(el) {
    // Strong: destructive / critical actions
    if (
      el.matches(
        '#custom-confirm-ok, [id*="hapus"], [id*="delete"], .btn-danger, [data-action="delete"]',
      ) ||
      el.closest(
        '#custom-confirm-ok, [id*="hapus"], [id*="delete"], [data-action="delete"]',
      )
    )
      return "strong";

    // Medium: save / important primary actions
    if (
      el.matches(
        '#save-keys-btn, .MuiButton-containedPrimary, [id*="save"], [id*="submit"], [id*="confirm"]',
      ) ||
      el.closest("#save-keys-btn")
    )
      return "medium";

    // Light: all other interactive elements
    return "light";
  }

  function onDocumentClick(e) {
    if (!(e.target instanceof Element)) return;
    const clickable = e.target.closest(
      'button, [role="button"], [role="tab"], [role="menuitem"], ' +
        'input[type="checkbox"], input[type="radio"], ' +
        "label.switch, .popup-toggle, .token-tab, .theme-btn, .clickable, " +
        'a[href]:not([href="#"]):not([href=""])',
    );
    if (!clickable) return;

    switch (resolveHapticType(clickable)) {
      case "strong":
        vibrate([80, 50, 80]);
        break;
      case "medium":
        vibrate(60);
        break;
      default:
        triggerHaptic(30);
        break;
    }
  }

  document.addEventListener("click", onDocumentClick, true);

  window.MentariHaptic = {
    triggerHaptic: triggerHaptic,
    light: () => vibrate(30),
    medium: () => vibrate(60),
    strong: () => vibrate([80, 50, 80]),
    isEnabled: isHapticEnabled,
    setEnabled: function (v) {
      const val = Boolean(v) ? "true" : "false";
      localStorage.setItem(HAPTIC_KEY, val);
      console.log("[MentariHaptic] setEnabled:", val);
    },
  };
})();
