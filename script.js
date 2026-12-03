/* ==========================================================================
   Company Video Loop Player - Core Logic (Vanilla JS)
   Compatible with LG 55UR7500PSC (webOS 23) & Modern Desktop Browsers
   ========================================================================== */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // Constants & Default Company Configuration
  // --------------------------------------------------------------------------
  var STORAGE_KEY = "company_video_loop_player_config_v2";

  var DEFAULT_DIRECT_URL =
    "https://github.com/rikiteguhmaulana/company-video-loop-player/releases/download/V.1/Video-perusahaan.mp4";
  var DEFAULT_GDRIVE_URL =
    "https://drive.google.com/file/d/1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb/view?usp=sharing";
  var DEFAULT_GDRIVE_FILE_ID = "1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb";

  var DEFAULT_CONFIG = {
    sourceType: "direct", // "direct" | "gdrive"
    directUrl: DEFAULT_DIRECT_URL,
    gdriveUrl: DEFAULT_GDRIVE_URL,
    autoplay: true,
    muted: false
  };

  var LOAD_TIMEOUT_MS = 25000;
  var TOKEN_REFRESH_COOLDOWN_MS = 60000;

  // LG webOS TV Remote KeyCodes
  var TV_KEYS = {
    ENTER: 13,
    ESC: 27,
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    RED: 403,
    GREEN: 404,
    YELLOW: 405,
    BLUE: 406,
    PLAY: 415,
    PAUSE: 19,
    STOP: 413,
    INFO: 457,
    BACK: 461
  };

  // --------------------------------------------------------------------------
  // DOM References
  // --------------------------------------------------------------------------
  var body = document.body;
  var appEl = document.getElementById("app");
  var videoStage = document.getElementById("videoStage");
  var previewMount = document.getElementById("previewMount");
  var videoEl = document.getElementById("companyVideo");

  // Overlays
  var playOverlay = document.getElementById("playOverlay");
  var playOverlayTitle = document.getElementById("playOverlayTitle");
  var playOverlayMessage = document.getElementById("playOverlayMessage");
  var overlayPlayBtn = document.getElementById("overlayPlayBtn");
  var overlayAdminBtn = document.getElementById("overlayAdminBtn");

  var loadingOverlay = document.getElementById("loadingOverlay");
  var loadingTitle = document.getElementById("loadingTitle");
  var loadingDetail = document.getElementById("loadingDetail");
  var loadingAdminBtn = document.getElementById("loadingAdminBtn");

  var errorOverlay = document.getElementById("errorOverlay");
  var errorTitle = document.getElementById("errorTitle");
  var errorMessage = document.getElementById("errorMessage");
  var errorDetail = document.getElementById("errorDetail");
  var errorRetryBtn = document.getElementById("errorRetryBtn");
  var errorAdminBtn = document.getElementById("errorAdminBtn");

  var cornerAdminTrigger = document.getElementById("cornerAdminTrigger");
  var statusToast = document.getElementById("statusToast");

  // Admin Controls
  var sourceTypeGdrive = document.getElementById("sourceTypeGdrive");
  var sourceTypeDirect = document.getElementById("sourceTypeDirect");
  var gdriveUrlInput = document.getElementById("gdriveUrlInput");
  var directUrlInput = document.getElementById("directUrlInput");
  var autoplayCheckbox = document.getElementById("autoplayCheckbox");
  var muteCheckbox = document.getElementById("muteCheckbox");
  var muteStateHint = document.getElementById("muteStateHint");

  var saveBtn = document.getElementById("saveBtn");
  var testVideoBtn = document.getElementById("testVideoBtn");
  var startDisplayBtn = document.getElementById("startDisplayBtn");
  var headerStartBtn = document.getElementById("headerStartBtn");
  var quickMuteBtn = document.getElementById("quickMuteBtn");
  var formFeedback = document.getElementById("formFeedback");
  var networkBadge = document.getElementById("networkBadge");

  // Status Readouts
  var statusPlayback = document.getElementById("statusPlayback");
  var statusSourceType = document.getElementById("statusSourceType");
  var statusMediaInfo = document.getElementById("statusMediaInfo");
  var statusLoopCount = document.getElementById("statusLoopCount");
  var statusResolvedUrl = document.getElementById("statusResolvedUrl");
  var statusMessage = document.getElementById("statusMessage");

  // --------------------------------------------------------------------------
  // Application State
  // --------------------------------------------------------------------------
  var state = {
    mode: "display", // "display" | "admin"
    config: cloneDefaultConfig(),
    candidates: [],
    candidateIndex: 0,
    activeUrl: "",
    activeSourceLabel: "Direct MP4",
    isLoaded: false,
    hasError: false,
    loopCount: 0,
    lastTime: 0,
    lastTokenRefreshAt: 0,
    loadTimer: null,
    toastTimer: null,
    loadSessionId: 0
  };

  // --------------------------------------------------------------------------
  // Storage Utilities
  // --------------------------------------------------------------------------
  function cloneDefaultConfig() {
    return {
      sourceType: DEFAULT_CONFIG.sourceType,
      gdriveUrl: DEFAULT_CONFIG.gdriveUrl,
      directUrl: DEFAULT_CONFIG.directUrl,
      autoplay: DEFAULT_CONFIG.autoplay,
      muted: DEFAULT_CONFIG.muted
    };
  }

  function loadConfig() {
    var cfg = cloneDefaultConfig();
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (parsed.sourceType === "gdrive" || parsed.sourceType === "direct") {
            cfg.sourceType = parsed.sourceType;
          }
          if (typeof parsed.gdriveUrl === "string" && parsed.gdriveUrl.trim() !== "") {
            cfg.gdriveUrl = parsed.gdriveUrl.trim();
          }
          if (typeof parsed.directUrl === "string" && parsed.directUrl.trim() !== "") {
            cfg.directUrl = parsed.directUrl.trim();
          }
          if (typeof parsed.autoplay === "boolean") {
            cfg.autoplay = parsed.autoplay;
          }
          if (typeof parsed.muted === "boolean") {
            cfg.muted = parsed.muted;
          }
        }
      }
    } catch (err) {
      // LocalStorage unavailable; keep defaults
    }
    return cfg;
  }

  function saveConfig(cfg) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      return true;
    } catch (err) {
      return false;
    }
  }

  // --------------------------------------------------------------------------
  // URL Parsing & Validation
  // --------------------------------------------------------------------------
  function isValidHttpUrl(value) {
    if (!value || typeof value !== "string") {
      return false;
    }
    var trimmed = value.trim();
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      return false;
    }
    try {
      var parsed = new URL(trimmed);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (err) {
      return false;
    }
  }

  function extractGoogleDriveFileId(input) {
    if (!input || typeof input !== "string") {
      return null;
    }
    var trimmed = input.trim();
    if (!trimmed) {
      return null;
    }

    // Raw File ID fallback (20+ valid Google Drive ID characters)
    if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) {
      return trimmed;
    }

    // Pattern 1: /file/d/<ID> or /d/<ID>
    var filePathMatch = trimmed.match(/\/(?:file\/)?d\/([a-zA-Z0-9_-]{15,})/);
    if (filePathMatch && filePathMatch[1]) {
      return filePathMatch[1];
    }

    // Pattern 2: ?id=<ID> or &id=<ID>
    var queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    if (queryMatch && queryMatch[1]) {
      return queryMatch[1];
    }

    return null;
  }

  function buildSourceCandidates(cfg) {
    if (cfg.sourceType === "direct") {
      var directUrl = (cfg.directUrl || "").trim();
      if (!directUrl) {
        return {
          ok: false,
          code: "INVALID_URL",
          title: "URL Video Tidak Valid",
          message: "URL MP4 langsung masih kosong. Silakan isi URL MP4 yang valid pada halaman Pengaturan.",
          detail: "Contoh: https://domain-anda.com/video-perusahaan.mp4"
        };
      }
      if (!isValidHttpUrl(directUrl)) {
        return {
          ok: false,
          code: "INVALID_URL",
          title: "URL Video Tidak Valid",
          message: "Format URL MP4 langsung tidak valid. URL harus diawali http:// atau https://.",
          detail: "Input saat ini: " + directUrl
        };
      }
      return {
        ok: true,
        sourceLabel: "Direct MP4",
        candidates: [
          {
            url: directUrl,
            crossOrigin: null,
            label: "Direct MP4 URL"
          }
        ]
      };
    }

    // Google Drive mode
    var gdriveInput = (cfg.gdriveUrl || "").trim();
    if (!gdriveInput) {
      return {
        ok: false,
        code: "INVALID_URL",
        title: "URL Google Drive Kosong",
        message: "URL Google Drive belum diisi. Masukkan tautan Google Drive yang valid di Admin Mode.",
        detail: "Default File ID perusahaan: " + DEFAULT_GDRIVE_FILE_ID
      };
    }

    var fileId = extractGoogleDriveFileId(gdriveInput);
    if (!fileId) {
      return {
        ok: false,
        code: "INVALID_URL",
        title: "URL Google Drive Tidak Valid",
        message: "File ID Google Drive tidak dapat dikenali dari URL yang dimasukkan.",
        detail: "Gunakan tautan seperti https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
      };
    }

    // Build streaming candidates for HTML5 <video> (no iframe):
    // 1. Standard drive.google.com/uc?export=download&id=FILE_ID (primary URL per specification)
    // 2. drive.usercontent.google.com with confirm=t fallback for large files (>100 MB)
    var standardUcUrl =
      "https://drive.google.com/uc?export=download&id=" +
      encodeURIComponent(fileId);
    var usercontentConfirmUrl =
      "https://drive.usercontent.google.com/download?id=" +
      encodeURIComponent(fileId) +
      "&export=download&confirm=t";

    return {
      ok: true,
      sourceLabel: "Google Drive",
      fileId: fileId,
      candidates: [
        {
          url: standardUcUrl,
          crossOrigin: null,
          label: "Google Drive uc?export=download"
        },
        {
          url: usercontentConfirmUrl,
          crossOrigin: null,
          label: "Google Drive Direct Stream (confirm=t)"
        }
      ]
    };
  }

  // --------------------------------------------------------------------------
  // UI Helper Functions
  // --------------------------------------------------------------------------
  function hideAllOverlays() {
    playOverlay.classList.add("hidden");
    loadingOverlay.classList.add("hidden");
    errorOverlay.classList.add("hidden");
  }

  function showLoadingOverlay(titleText, detailText) {
    hideAllOverlays();
    loadingTitle.textContent = titleText || "Memuat Video Perusahaan...";
    loadingDetail.textContent = detailText || "Menghubungkan ke sumber video.";
    loadingOverlay.classList.remove("hidden");
  }

  function showPlayOverlay(titleText, messageText) {
    hideAllOverlays();
    playOverlayTitle.textContent = titleText || "Siap Memutar Video";
    playOverlayMessage.textContent =
      messageText ||
      "Browser memblokir autoplay dengan suara. Tekan tombol MULAI PUTAR (atau OK pada remote TV) satu kali untuk memulai.";
    playOverlay.classList.remove("hidden");
    if (state.mode === "display") {
      try {
        overlayPlayBtn.focus();
      } catch (err) {
        // Ignore focus error
      }
    }
  }

  function showErrorOverlay(titleText, messageText, detailText) {
    hideAllOverlays();
    state.hasError = true;
    errorTitle.textContent = titleText || "Video Gagal Dimuat";
    errorMessage.textContent =
      messageText || "Terjadi kesalahan saat memuat atau memutar video.";
    errorDetail.textContent = detailText || "";
    errorOverlay.classList.remove("hidden");

    setStatusText("Error", "is-error");
    setStatusMessage(titleText + " — " + messageText, "is-error");

    if (state.mode === "display") {
      try {
        errorAdminBtn.focus();
      } catch (err) {
        // Ignore focus error
      }
    }
  }

  function showToast(message) {
    if (!message) {
      return;
    }
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
    }
    statusToast.textContent = message;
    statusToast.classList.remove("hidden");
    state.toastTimer = window.setTimeout(function () {
      statusToast.classList.add("hidden");
    }, 2600);
  }

  function showFormFeedback(message, type) {
    formFeedback.textContent = message;
    formFeedback.className = "form-feedback";
    if (type === "success") {
      formFeedback.classList.add("feedback-success");
    } else if (type === "error") {
      formFeedback.classList.add("feedback-error");
    } else if (type === "warning") {
      formFeedback.classList.add("feedback-warning");
    }
    formFeedback.classList.remove("hidden");
  }

  function setStatusText(text, stateClass) {
    statusPlayback.textContent = text;
    statusPlayback.className = "status-value";
    if (stateClass) {
      statusPlayback.classList.add(stateClass);
    }
  }

  function setStatusMessage(text, stateClass) {
    statusMessage.textContent = text;
    statusMessage.className = "status-value";
    if (stateClass) {
      statusMessage.classList.add(stateClass);
    }
  }

  function formatDuration(seconds) {
    if (!isFinite(seconds) || seconds <= 0) {
      return "-";
    }
    var total = Math.floor(seconds);
    var hrs = Math.floor(total / 3600);
    var mins = Math.floor((total % 3600) / 60);
    var secs = total % 60;
    var mm = mins < 10 ? "0" + mins : "" + mins;
    var ss = secs < 10 ? "0" + secs : "" + secs;
    if (hrs > 0) {
      return hrs + ":" + mm + ":" + ss;
    }
    return mm + ":" + ss;
  }

  function updateMediaInfo() {
    var width = videoEl.videoWidth || 0;
    var height = videoEl.videoHeight || 0;
    var duration = formatDuration(videoEl.duration);
    if (width > 0 && height > 0) {
      statusMediaInfo.textContent = width + " × " + height + " (" + duration + ")";
    } else {
      statusMediaInfo.textContent = duration !== "-" ? "Durasi " + duration : "-";
    }
  }

  function updateNetworkUI() {
    var online = navigator.onLine !== false;
    if (online) {
      networkBadge.textContent = "ONLINE";
      networkBadge.className = "pill pill-online";
    } else {
      networkBadge.textContent = "OFFLINE";
      networkBadge.className = "pill pill-offline";
    }
  }

  function syncMuteUI() {
    var isMuted = !!state.config.muted;
    videoEl.muted = isMuted;
    muteCheckbox.checked = isMuted;
    muteStateHint.textContent = isMuted
      ? "Suara dibisukan (Mute)"
      : "Suara aktif (Unmute)";
    quickMuteBtn.textContent = isMuted ? "SUARA: BISU (MUTE)" : "SUARA: AKTIF";
  }

  function syncSourceOptionStyles() {
    var gdriveLabel = sourceTypeGdrive.parentNode;
    var directLabel = sourceTypeDirect.parentNode;
    if (sourceTypeGdrive.checked) {
      gdriveLabel.classList.add("is-active");
      directLabel.classList.remove("is-active");
    } else {
      gdriveLabel.classList.remove("is-active");
      directLabel.classList.add("is-active");
    }
  }

  function populateFormFromConfig() {
    sourceTypeGdrive.checked = state.config.sourceType === "gdrive";
    sourceTypeDirect.checked = state.config.sourceType === "direct";
    gdriveUrlInput.value = state.config.gdriveUrl || DEFAULT_GDRIVE_URL;
    directUrlInput.value = state.config.directUrl || DEFAULT_DIRECT_URL;
    autoplayCheckbox.checked = !!state.config.autoplay;
    muteCheckbox.checked = !!state.config.muted;
    syncSourceOptionStyles();
    syncMuteUI();
  }

  function readConfigFromForm() {
    return {
      sourceType: sourceTypeDirect.checked ? "direct" : "gdrive",
      gdriveUrl: gdriveUrlInput.value.trim(),
      directUrl: directUrlInput.value.trim(),
      autoplay: !!autoplayCheckbox.checked,
      muted: !!muteCheckbox.checked
    };
  }

  // --------------------------------------------------------------------------
  // Mode Switching (DISPLAY MODE vs ADMIN MODE)
  // --------------------------------------------------------------------------
  function setMode(targetMode) {
    if (targetMode === "admin") {
      state.mode = "admin";
      body.classList.remove("mode-display");
      body.classList.add("mode-admin");

      // Move video stage into preview container seamlessly without resetting playback
      if (videoStage.parentNode !== previewMount) {
        previewMount.appendChild(videoStage);
      }

      exitFullscreenSafe();
      populateFormFromConfig();

      try {
        startDisplayBtn.focus();
      } catch (err) {
        // Ignore
      }
      return;
    }

    // Switch to Display Mode
    state.mode = "display";
    body.classList.remove("mode-admin");
    body.classList.add("mode-display");

    if (videoStage.parentNode !== appEl) {
      appEl.insertBefore(videoStage, appEl.firstChild);
    }

    if (!errorOverlay.classList.contains("hidden")) {
      try {
        errorAdminBtn.focus();
      } catch (err) {
        // Ignore
      }
    } else if (!playOverlay.classList.contains("hidden")) {
      try {
        overlayPlayBtn.focus();
      } catch (err) {
        // Ignore
      }
    }
  }

  function toggleMode() {
    setMode(state.mode === "display" ? "admin" : "display");
  }

  // --------------------------------------------------------------------------
  // Fullscreen API with Graceful Fallback for LG webOS 23
  // --------------------------------------------------------------------------
  function isFullscreenActive() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function requestFullscreenSafe() {
    var elem = document.documentElement;
    try {
      var fn =
        elem.requestFullscreen ||
        elem.webkitRequestFullscreen ||
        elem.mozRequestFullScreen ||
        elem.msRequestFullscreen;
      if (typeof fn === "function") {
        var result = fn.call(elem);
        if (result && typeof result.catch === "function") {
          result.catch(function () {
            // Fallback: CSS fixed 100vw x 100vh already fills the TV screen
          });
        }
      }
    } catch (err) {
      // Fallback handled by CSS full-viewport layout
    }
  }

  function exitFullscreenSafe() {
    if (!isFullscreenActive()) {
      return;
    }
    try {
      var fn =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.mozCancelFullScreen ||
        document.msExitFullscreen;
      if (typeof fn === "function") {
        var result = fn.call(document);
        if (result && typeof result.catch === "function") {
          result.catch(function () {
            // Ignore
          });
        }
      }
    } catch (err) {
      // Ignore
    }
  }

  function toggleFullscreen() {
    if (isFullscreenActive()) {
      exitFullscreenSafe();
    } else {
      requestFullscreenSafe();
    }
  }

  // --------------------------------------------------------------------------
  // Video Loading, Playback, Loop & Error Diagnostics
  // --------------------------------------------------------------------------
  function clearLoadTimer() {
    if (state.loadTimer) {
      window.clearTimeout(state.loadTimer);
      state.loadTimer = null;
    }
  }

  function resetVideoElement() {
    clearLoadTimer();
    try {
      videoEl.pause();
    } catch (err) {
      // Ignore
    }
    videoEl.removeAttribute("src");
    videoEl.removeAttribute("crossorigin");
    try {
      videoEl.load();
    } catch (err) {
      // Ignore
    }
  }

  function loadAndPlay(cfg, options) {
    var opts = options || {};
    var shouldAutoplay =
      typeof opts.forcePlay === "boolean" ? opts.forcePlay : !!cfg.autoplay;

    state.config = cfg;
    state.isLoaded = false;
    state.hasError = false;
    state.loopCount = 0;
    state.lastTime = 0;
    state.loadSessionId += 1;

    statusLoopCount.textContent = "0";
    statusMediaInfo.textContent = "-";
    syncMuteUI();

    // Check internet connectivity first
    if (navigator.onLine === false) {
      resetVideoElement();
      statusSourceType.textContent =
        cfg.sourceType === "direct" ? "Direct MP4" : "Google Drive";
      statusResolvedUrl.textContent = "-";
      showErrorOverlay(
        "Koneksi Internet Terputus",
        "TV tidak terhubung ke jaringan internet. Periksa koneksi Wi-Fi atau kabel LAN lalu tekan COBA LAGI.",
        "Status browser: Offline"
      );
      if (state.mode === "admin") {
        showFormFeedback("Koneksi internet terputus. Tidak dapat menguji video.", "error");
      }
      return;
    }

    var built = buildSourceCandidates(cfg);
    if (!built.ok) {
      resetVideoElement();
      statusSourceType.textContent =
        cfg.sourceType === "direct" ? "Direct MP4" : "Google Drive";
      statusResolvedUrl.textContent = "-";
      showErrorOverlay(built.title, built.message, built.detail);
      if (state.mode === "admin") {
        showFormFeedback(built.title + ": " + built.message, "error");
      }
      return;
    }

    state.candidates = built.candidates;
    state.candidateIndex = 0;
    state.activeSourceLabel = built.sourceLabel;
    statusSourceType.textContent = built.sourceLabel;

    tryLoadCandidate(state.loadSessionId, shouldAutoplay);
  }

  function tryLoadCandidate(sessionId, shouldAutoplay) {
    if (sessionId !== state.loadSessionId) {
      return;
    }

    var candidate = state.candidates[state.candidateIndex];
    if (!candidate) {
      return;
    }

    state.activeUrl = candidate.url;
    statusResolvedUrl.textContent = candidate.url;
    setStatusText("Memuat video...", "is-warn");
    setStatusMessage("Menguji aliran: " + candidate.label, "is-warn");

    showLoadingOverlay(
      "Memuat Video Perusahaan...",
      "Sumber: " + state.activeSourceLabel + " (" + candidate.label + ")"
    );

    clearLoadTimer();

    // Configure <video> attributes required for reliable loop playback
    videoEl.loop = true;
    videoEl.playsInline = true;
    videoEl.preload = "auto";
    videoEl.muted = !!state.config.muted;
    videoEl.autoplay = !!shouldAutoplay;

    if (candidate.crossOrigin) {
      videoEl.setAttribute("crossorigin", candidate.crossOrigin);
    } else {
      videoEl.removeAttribute("crossorigin");
    }

    videoEl.src = candidate.url;

    try {
      videoEl.load();
    } catch (err) {
      // Browser will still attempt to load from src
    }

    // Timeout guard (does NOT reload infinitely — cleanly advances fallback or stops with error)
    state.loadTimer = window.setTimeout(function () {
      if (sessionId !== state.loadSessionId || state.isLoaded) {
        return;
      }
      handleCandidateFailure(sessionId, shouldAutoplay, {
        reason: "TIMEOUT",
        mediaErrorCode: 0
      });
    }, LOAD_TIMEOUT_MS);
  }

  function attemptPlayback(isUserInitiated) {
    if (state.hasError) {
      return;
    }

    videoEl.muted = !!state.config.muted;
    var playPromise;
    try {
      playPromise = videoEl.play();
    } catch (syncErr) {
      handlePlayRejection(syncErr, isUserInitiated);
      return;
    }

    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(function () {
          hideAllOverlays();
          setStatusText("Sedang Memutar (Loop Aktif)", "is-ok");
          setStatusMessage(
            "Video berjalan normal dengan infinite loop.",
            "is-ok"
          );
          if (state.mode === "admin") {
            showFormFeedback(
              "Video berhasil dimuat dan diputar (" +
                statusMediaInfo.textContent +
                ").",
              "success"
            );
          }
        })
        .catch(function (err) {
          handlePlayRejection(err, isUserInitiated);
        });
    } else {
      // Older browser without Promise return
      hideAllOverlays();
      setStatusText("Sedang Memutar (Loop Aktif)", "is-ok");
    }
  }

  function handlePlayRejection(err, isUserInitiated) {
    var errName = err && err.name ? err.name : "";
    var errMsg = err && err.message ? err.message : "";

    if (errName === "NotAllowedError" || /autoplay|gesture|interact|not allowed/i.test(errMsg)) {
      setStatusText("Autoplay Diblokir Browser", "is-warn");
      setStatusMessage(
        "Autoplay dengan suara diblokir kebijakan browser. Tekan MULAI PUTAR untuk memulai.",
        "is-warn"
      );
      showPlayOverlay(
        "Autoplay Diblokir Browser",
        "Kebijakan browser TV menahan pemutaran otomatis dengan suara. Tekan tombol MULAI PUTAR (atau OK pada remote TV) satu kali untuk memulai pemutaran."
      );
      if (state.mode === "admin") {
        showFormFeedback(
          "Video berhasil dimuat, namun autoplay dengan suara diblokir browser. Tekan MULAI PUTAR atau aktifkan Mode Bisu.",
          "warning"
        );
      }
      return;
    }

    if (errName === "NotSupportedError") {
      showErrorOverlay(
        "Format Video Tidak Didukung",
        "Browser tidak dapat memutar format atau sumber video ini.",
        "Pastikan video berformat MP4 (H.264 + AAC) dan tautan mengarah langsung ke file video."
      );
      return;
    }

    if (!isUserInitiated) {
      showPlayOverlay(
        "Siap Memutar Video",
        "Tekan tombol MULAI PUTAR untuk memulai pemutaran video."
      );
    } else {
      showErrorOverlay(
        "Video Gagal Diputar",
        "Browser menolak memulai pemutaran video.",
        errName ? errName + ": " + errMsg : errMsg
      );
    }
  }

  function handleCandidateFailure(sessionId, shouldAutoplay, failureInfo) {
    if (sessionId !== state.loadSessionId) {
      return;
    }
    clearLoadTimer();

    // Try next candidate if available (for example, secondary Google Drive URL)
    if (state.candidateIndex + 1 < state.candidates.length) {
      state.candidateIndex += 1;
      tryLoadCandidate(sessionId, shouldAutoplay);
      return;
    }

    // All candidates failed — stop cleanly, NEVER reload in a loop
    var diagnosis = diagnoseMediaError(failureInfo);
    showErrorOverlay(diagnosis.title, diagnosis.message, diagnosis.detail);
    if (state.mode === "admin") {
      showFormFeedback(diagnosis.title + ": " + diagnosis.message, "error");
    }
  }

  function diagnoseMediaError(info) {
    var code = info && info.mediaErrorCode ? info.mediaErrorCode : 0;
    var reason = info && info.reason ? info.reason : "";
    var isGdrive = state.config.sourceType === "gdrive";

    if (navigator.onLine === false) {
      return {
        title: "Koneksi Internet Terputus",
        message:
          "Jaringan internet tidak tersedia saat memuat video. Periksa koneksi TV lalu tekan COBA LAGI.",
        detail: "URL: " + state.activeUrl
      };
    }

    if (reason === "TIMEOUT") {
      return {
        title: "Waktu Pemuatan Video Habis",
        message: isGdrive
          ? "Google Drive tidak merespons aliran video tepat waktu. File mungkin terlalu besar, belum dibagikan publik, atau koneksi lambat."
          : "Server video tidak merespons tepat waktu. Periksa koneksi internet atau ketersediaan server MP4.",
        detail: "URL yang diuji: " + state.activeUrl
      };
    }

    // MediaError codes: 1=ABORTED, 2=NETWORK, 3=DECODE, 4=SRC_NOT_SUPPORTED
    if (code === 2) {
      return {
        title: "Video Tidak Dapat Diakses",
        message: isGdrive
          ? "Gagal mengakses video dari Google Drive. Pastikan koneksi stabil, file dibagikan ke 'Anyone with the link', dan kuota unduhan Google Drive tidak terlampaui."
          : "Terjadi gangguan jaringan atau server menolak akses video (HTTP 403/404/CORS).",
        detail: "Kode MediaError: 2 (MEDIA_ERR_NETWORK) | URL: " + state.activeUrl
      };
    }

    if (code === 3) {
      return {
        title: "Format / Codec Video Bermasalah",
        message:
          "Browser TV tidak dapat mendekode video ini. Pastikan file menggunakan container MP4 dengan codec video H.264 (AVC) dan audio AAC.",
        detail: "Kode MediaError: 3 (MEDIA_ERR_DECODE) | URL: " + state.activeUrl
      };
    }

    if (code === 4) {
      if (isGdrive) {
        return {
          title: "Google Drive Tidak Kompatibel / Tidak Dapat Diputar Langsung",
          message:
            "Browser tidak menerima aliran video MP4 yang valid dari Google Drive. Penyebab umum: (1) file belum dibagikan publik 'Anyone with the link', (2) file >100 MB terkena halaman peringatan virus scan / pembatasan CORS/CORP Google Drive, atau (3) format video tidak didukung webOS. Gunakan alternatif URL MP4 Langsung di Admin Mode.",
          detail:
            "Kode MediaError: 4 (MEDIA_ERR_SRC_NOT_SUPPORTED) | URL: " +
            state.activeUrl
        };
      }
      return {
        title: "Format Video Tidak Didukung atau Tidak Dapat Diakses",
        message:
          "URL tidak mengarah ke file video MP4 (H.264) yang valid, file tidak ditemukan (404), atau tidak dapat diakses publik.",
        detail:
          "Kode MediaError: 4 (MEDIA_ERR_SRC_NOT_SUPPORTED) | URL: " +
          state.activeUrl
      };
    }

    if (code === 1) {
      return {
        title: "Pemuatan Video Dibatalkan",
        message: "Proses pemuatan video dihentikan sebelum selesai.",
        detail: "Kode MediaError: 1 (MEDIA_ERR_ABORTED)"
      };
    }

    return {
      title: "Video Gagal Dimuat",
      message: isGdrive
        ? "File Google Drive gagal diputar melalui HTML5 Video. Pastikan akses publik aktif atau gunakan URL MP4 Langsung."
        : "Video gagal dimuat dari URL yang dikonfigurasi.",
      detail: "URL: " + state.activeUrl
    };
  }

  // --------------------------------------------------------------------------
  // HTML5 Video Event Listeners
  // --------------------------------------------------------------------------
  videoEl.addEventListener("loadedmetadata", function () {
    updateMediaInfo();
  });

  videoEl.addEventListener("canplay", function () {
    if (state.isLoaded) {
      return;
    }
    state.isLoaded = true;
    state.hasError = false;
    clearLoadTimer();
    updateMediaInfo();

    if (videoEl.autoplay) {
      attemptPlayback(false);
    } else {
      setStatusText("Video Siap (Menunggu Putar)", "is-ok");
      setStatusMessage(
        "Video berhasil dimuat. Autoplay nonaktif — tekan MULAI PUTAR untuk memulai.",
        "is-ok"
      );
      showPlayOverlay(
        "Video Siap Diputar",
        "Autoplay sedang dinonaktifkan. Tekan MULAI PUTAR untuk memulai pemutaran video."
      );
      if (state.mode === "admin") {
        showFormFeedback(
          "Test video berhasil! Resolusi/durasi: " + statusMediaInfo.textContent,
          "success"
        );
      }
    }
  });

  videoEl.addEventListener("playing", function () {
    clearLoadTimer();
    hideAllOverlays();
    state.hasError = false;
    setStatusText("Sedang Memutar (Loop Aktif)", "is-ok");
    setStatusMessage("Pemutaran berlangsung normal.", "is-ok");
  });

  videoEl.addEventListener("pause", function () {
    if (!state.hasError && state.isLoaded && !videoEl.ended) {
      setStatusText("Dijeda", "is-warn");
    }
  });

  videoEl.addEventListener("waiting", function () {
    if (state.isLoaded && !state.hasError) {
      setStatusText("Buffering...", "is-warn");
    }
  });

  // Track native HTML5 loop wrap-around (currentTime resets near 0 after playing)
  videoEl.addEventListener("timeupdate", function () {
    var current = videoEl.currentTime || 0;
    var duration = videoEl.duration || 0;
    if (
      duration > 1 &&
      state.lastTime > duration - 1.5 &&
      current < 1.0 &&
      !videoEl.paused
    ) {
      state.loopCount += 1;
      statusLoopCount.textContent = String(state.loopCount);
    }
    state.lastTime = current;
  });

  // Fallback infinite loop handler in case browser ignores native `loop` attribute
  videoEl.addEventListener("ended", function () {
    if (state.hasError) {
      return;
    }
    state.loopCount += 1;
    statusLoopCount.textContent = String(state.loopCount);
    try {
      videoEl.currentTime = 0;
      attemptPlayback(false);
    } catch (err) {
      // Ignore seek error
    }
  });

  videoEl.addEventListener("error", function () {
    // Ignore spurious error when src was intentionally cleared
    if (!videoEl.getAttribute("src")) {
      return;
    }

    // If video had already loaded & played cleanly (e.g. GitHub Release signed URL expired after ~1h),
    // perform a single guarded stream refresh (never an infinite reload loop)
    var now = Date.now();
    if (
      state.isLoaded &&
      state.config.sourceType === "direct" &&
      navigator.onLine !== false &&
      now - state.lastTokenRefreshAt > TOKEN_REFRESH_COOLDOWN_MS
    ) {
      state.lastTokenRefreshAt = now;
      loadAndPlay(state.config, { forcePlay: true });
      return;
    }

    var errObj = videoEl.error;
    var mediaCode = errObj && errObj.code ? errObj.code : 0;
    handleCandidateFailure(state.loadSessionId, videoEl.autoplay, {
      reason: "MEDIA_ERROR",
      mediaErrorCode: mediaCode
    });
  });

  // --------------------------------------------------------------------------
  // Network Event Listeners (No Infinite Reload)
  // --------------------------------------------------------------------------
  window.addEventListener("offline", function () {
    updateNetworkUI();
    setStatusText("Koneksi Terputus", "is-error");
    setStatusMessage(
      "Koneksi internet terputus. Video mungkin berhenti saat buffer habis.",
      "is-error"
    );
    showToast("Koneksi internet terputus");
  });

  window.addEventListener("online", function () {
    updateNetworkUI();
    showToast("Koneksi internet tersambung kembali");
    if (state.hasError) {
      setStatusMessage(
        "Koneksi tersambung kembali. Tekan COBA LAGI untuk memuat video.",
        "is-warn"
      );
    }
  });

  // --------------------------------------------------------------------------
  // Admin Form & Button Handlers
  // --------------------------------------------------------------------------
  sourceTypeGdrive.addEventListener("change", syncSourceOptionStyles);
  sourceTypeDirect.addEventListener("change", syncSourceOptionStyles);

  muteCheckbox.addEventListener("change", function () {
    state.config.muted = !!muteCheckbox.checked;
    syncMuteUI();
    saveConfig(state.config);
  });

  quickMuteBtn.addEventListener("click", function () {
    toggleMute();
  });

  function toggleMute() {
    state.config.muted = !state.config.muted;
    syncMuteUI();
    saveConfig(state.config);
    showToast(state.config.muted ? "Suara: Bisu (Mute)" : "Suara: Aktif");
  }

  saveBtn.addEventListener("click", function () {
    var nextCfg = readConfigFromForm();
    var validation = buildSourceCandidates(nextCfg);
    if (!validation.ok) {
      showFormFeedback(validation.title + ": " + validation.message, "error");
      return;
    }
    state.config = nextCfg;
    var saved = saveConfig(nextCfg);
    syncMuteUI();
    if (saved) {
      showFormFeedback(
        "Konfigurasi tersimpan di LocalStorage (" + validation.sourceLabel + ").",
        "success"
      );
    } else {
      showFormFeedback(
        "Konfigurasi diterapkan, namun browser membatasi penyimpanan LocalStorage.",
        "warning"
      );
    }
  });

  testVideoBtn.addEventListener("click", function () {
    var nextCfg = readConfigFromForm();
    var validation = buildSourceCandidates(nextCfg);
    if (!validation.ok) {
      showFormFeedback(validation.title + ": " + validation.message, "error");
      showErrorOverlay(validation.title, validation.message, validation.detail);
      return;
    }
    state.config = nextCfg;
    saveConfig(nextCfg);
    showFormFeedback("Menguji pemutaran video...", "warning");
    loadAndPlay(nextCfg, { forcePlay: true });
  });

  function startDisplayPlayback() {
    var nextCfg =
      state.mode === "admin" ? readConfigFromForm() : state.config;
    var validation = buildSourceCandidates(nextCfg);
    if (!validation.ok) {
      if (state.mode === "admin") {
        showFormFeedback(validation.title + ": " + validation.message, "error");
      }
      showErrorOverlay(validation.title, validation.message, validation.detail);
      return;
    }

    var sourceChanged =
      nextCfg.sourceType !== state.config.sourceType ||
      nextCfg.gdriveUrl !== state.config.gdriveUrl ||
      nextCfg.directUrl !== state.config.directUrl;

    state.config = nextCfg;
    saveConfig(nextCfg);
    setMode("display");
    requestFullscreenSafe();

    if (sourceChanged || !state.isLoaded || state.hasError) {
      loadAndPlay(nextCfg, { forcePlay: true });
    } else {
      attemptPlayback(true);
    }
  }

  startDisplayBtn.addEventListener("click", startDisplayPlayback);
  headerStartBtn.addEventListener("click", startDisplayPlayback);

  overlayPlayBtn.addEventListener("click", function () {
    requestFullscreenSafe();
    if (!state.isLoaded || state.hasError) {
      loadAndPlay(state.config, { forcePlay: true });
    } else {
      attemptPlayback(true);
    }
  });

  overlayAdminBtn.addEventListener("click", function () {
    setMode("admin");
  });

  loadingAdminBtn.addEventListener("click", function () {
    setMode("admin");
  });

  errorAdminBtn.addEventListener("click", function () {
    setMode("admin");
  });

  errorRetryBtn.addEventListener("click", function () {
    loadAndPlay(state.config, { forcePlay: true });
  });

  cornerAdminTrigger.addEventListener("click", function () {
    setMode("admin");
  });

  // --------------------------------------------------------------------------
  // Keyboard & LG TV Remote Control Navigation
  // --------------------------------------------------------------------------
  function isTypingElement(el) {
    if (!el || !el.tagName) {
      return false;
    }
    var tag = el.tagName.toLowerCase();
    if (tag === "textarea") {
      return true;
    }
    if (tag === "input") {
      var type = (el.type || "").toLowerCase();
      return type === "text" || type === "url" || type === "search" || type === "password";
    }
    return false;
  }

  function moveAdminFocus(delta) {
    var nodes = document.querySelectorAll('[data-focusable="admin"]');
    var list = [];
    for (var i = 0; i < nodes.length; i += 1) {
      if (!nodes[i].disabled && nodes[i].offsetParent !== null) {
        list.push(nodes[i]);
      }
    }
    if (!list.length) {
      return;
    }
    var currentIndex = -1;
    for (var j = 0; j < list.length; j += 1) {
      if (list[j] === document.activeElement) {
        currentIndex = j;
        break;
      }
    }
    var nextIndex =
      currentIndex === -1
        ? 0
        : (currentIndex + delta + list.length) % list.length;
    list[nextIndex].focus();
  }

  document.addEventListener("keydown", function (event) {
    var code = event.keyCode || event.which;
    var key = event.key ? event.key.toLowerCase() : "";
    var typing = isTypingElement(document.activeElement);

    // LG TV Remote Red / Info / Back or Keyboard ESC -> Toggle Admin Mode
    if (
      code === TV_KEYS.ESC ||
      code === TV_KEYS.RED ||
      code === TV_KEYS.INFO ||
      code === TV_KEYS.BACK
    ) {
      event.preventDefault();
      toggleMode();
      return;
    }

    // Do not hijack letter shortcuts while typing a URL
    if (typing) {
      if (code === TV_KEYS.DOWN) {
        event.preventDefault();
        moveAdminFocus(1);
      } else if (code === TV_KEYS.UP) {
        event.preventDefault();
        moveAdminFocus(-1);
      }
      return;
    }

    // S or A -> Toggle Admin Mode
    if (key === "s" || key === "a") {
      event.preventDefault();
      toggleMode();
      return;
    }

    // M -> Toggle Mute / Unmute
    if (key === "m" || code === TV_KEYS.YELLOW) {
      event.preventDefault();
      toggleMute();
      return;
    }

    // F -> Toggle Fullscreen
    if (key === "f" || code === TV_KEYS.BLUE) {
      event.preventDefault();
      toggleFullscreen();
      return;
    }

    // TV Remote Play / Pause buttons
    if (code === TV_KEYS.PLAY) {
      event.preventDefault();
      attemptPlayback(true);
      return;
    }

    if (code === TV_KEYS.PAUSE || code === TV_KEYS.STOP) {
      event.preventDefault();
      try {
        videoEl.pause();
      } catch (err) {
        // Ignore
      }
      return;
    }

    // Display Mode: OK/Enter triggers Play when overlay is shown
    if (state.mode === "display") {
      if (code === TV_KEYS.ENTER && !playOverlay.classList.contains("hidden")) {
        if (document.activeElement !== overlayAdminBtn) {
          event.preventDefault();
          overlayPlayBtn.click();
        }
      }
      return;
    }

    // Admin Mode: Arrow Up / Down navigation for LG TV Remote D-Pad
    if (state.mode === "admin") {
      if (code === TV_KEYS.DOWN) {
        event.preventDefault();
        moveAdminFocus(1);
      } else if (code === TV_KEYS.UP) {
        event.preventDefault();
        moveAdminFocus(-1);
      }
    }
  });

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------
  function getInitialModeFromUrl() {
    try {
      var search = window.location.search || "";
      if (/[?&]mode=admin(?:&|$)/i.test(search)) {
        return "admin";
      }
    } catch (err) {
      // Ignore
    }
    return "display";
  }

  function init() {
    state.config = loadConfig();
    updateNetworkUI();
    populateFormFromConfig();

    var initialMode = getInitialModeFromUrl();
    setMode(initialMode);

    // Load default company video immediately without asking user to re-enter URL
    loadAndPlay(state.config, { forcePlay: state.config.autoplay });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
