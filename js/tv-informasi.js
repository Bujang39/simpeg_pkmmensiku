/**
 * ============================================================================
 * MODUL FRONTEND SIMPEG: TV INFORMASI PUSKESMAS (DIGITAL SIGNAGE 32 INCH)
 * - Menu Sidebar Tersendiri: "TV Informasi"
 * - Live Preview Layar TV 16:9 + Tombol Buka PWA TV Layar Penuh (tv.html)
 * - Panel Login PIN Khusus Admin TV (Super Admin otomatis terbuka tanpa PIN)
 * - Kelola 7 Tabel Penuh di Cloudflare D1:
 *   1. Layanan & Kuota Antrean (+ Tombol Cepat Loket +1 / -1 / Reset Harian)
 *   2. Jadwal Pusling & Luar Gedung
 *   3. Galeri Video YouTube & Poster Edukasi
 *   4. Running Text & Pengumuman Atas
 *   5. Pengingat Jam Apel / Istirahat (Overlay Otomatis)
 *   6. Visi, Misi, Moto & Tata Nilai
 *   7. Pengaturan TV & Ubah PIN Edit TV
 * ============================================================================
 */
(function () {
  var TV_PIN_SESSION_KEY = "simpeg_mensiku_tv_pin_v1";
  var TV_MY_ROOM_KEY = "simpeg_mensiku_my_room_v1";
  var TV_USE_PREFIX_KEY = "simpeg_mensiku_use_prefix_v1";
  var queueSyncTimer = null;

  var DEFAULT_ROOMS_FALLBACK = [
    { code: "LOKET", prefix: "A", name: "Loket Pendaftaran", currentNumber: 0, lastTicket: "-" },
    { code: "UMUM", prefix: "B", name: "Poli Umum & Lansia", currentNumber: 0, lastTicket: "-" },
    { code: "KIA", prefix: "C", name: "Poli KIA, KB & Imunisasi", currentNumber: 0, lastTicket: "-" },
    { code: "ANAK", prefix: "D", name: "Poli Anak & MTBS", currentNumber: 0, lastTicket: "-" },
    { code: "GIGI", prefix: "E", name: "Poli Gigi & Mulut", currentNumber: 0, lastTicket: "-" },
    { code: "P2P", prefix: "F", name: "Poli TBC, Paru & Sanitasi", currentNumber: 0, lastTicket: "-" },
    { code: "CKG", prefix: "G", name: "Cek Kesehatan Gratis (CKG)", currentNumber: 0, lastTicket: "-" },
    { code: "LAB", prefix: "H", name: "Laboratorium", currentNumber: 0, lastTicket: "-" },
    { code: "FARMASI", prefix: "J", name: "Ruang Farmasi / Apotek", currentNumber: 0, lastTicket: "-" },
    { code: "UGD", prefix: "U", name: "Ruang Tindakan & UGD", currentNumber: 0, lastTicket: "-" },
  ];

  var tvState = {
    loaded: false,
    unlocked: false,
    isSuperAdmin: false,
    isSimpegAdmin: false,
    queue: { rooms: DEFAULT_ROOMS_FALLBACK, lastCall: null, recentCalls: [] },
    profil: [],
    layanan: [],
    pusling: [],
    media: [],
    runningText: [],
    pengingat: [],
    pengaturanList: [],
    pegawaiOptions: [],
    modalTab: "",
    modalEditId: 0,
  };

  function getSavedTvPin() {
    try {
      return sessionStorage.getItem(TV_PIN_SESSION_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function setSavedTvPin(pin) {
    try {
      if (pin) sessionStorage.setItem(TV_PIN_SESSION_KEY, pin);
      else sessionStorage.removeItem(TV_PIN_SESSION_KEY);
    } catch (e) {}
  }

  function tvHeaders() {
    var pin = getSavedTvPin();
    return pin ? { "X-TV-Pin": pin } : {};
  }

  function tvEsc(s) {
    if (typeof escapeHtml === "function") return escapeHtml(s);
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showTvAlert(type, msg) {
    var el = document.getElementById("tv-admin-alert");
    if (!el) return;
    el.className = "alert alert-" + type + " py-2 small mb-3";
    el.textContent = msg;
    el.classList.remove("d-none");
    setTimeout(function () { el.classList.add("d-none"); }, 5000);
  }

  function getTvFullUrl() {
    var loc = window.location;
    var base = loc.origin + loc.pathname.replace(/\/index\.html$/i, "").replace(/\/+$/, "");
    return base + "/tv.html";
  }

  window.openTvFullscreenTab = function () {
    window.open("./tv.html", "_blank", "noopener");
  };

  window.copyTvPwaLink = function () {
    var url = getTvFullUrl();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        showTvAlert("success", "Link PWA TV Informasi berhasil disalin: " + url);
      });
    } else {
      prompt("Salin link PWA TV Informasi ini untuk dibuka di Browser Smart TV 32 Inch:", url);
    }
  };

  window.refreshTvLivePreview = function () {
    var frame = document.getElementById("tv-live-preview-iframe");
    if (frame) {
      frame.src = "./tv.html?preview=1&_t=" + Date.now();
    }
  };

  window.loadTvInformasiModule = async function (forceReload) {
    var urlDisp = document.getElementById("tv-pwa-url-display");
    if (urlDisp) urlDisp.textContent = getTvFullUrl();

    // Pada layar HP (< 768px), sembunyikan Live Preview TV secara default agar fokus ke tombol Panggil Antrean
    var prevDetails = document.getElementById("tv-live-preview-details");
    var isMobileScreen = window.innerWidth < 768;
    if (prevDetails && !tvState.loaded && isMobileScreen) {
      prevDetails.removeAttribute("open");
    }

    var frame = document.getElementById("tv-live-preview-iframe");
    var shouldLoadPreview = !prevDetails || prevDetails.hasAttribute("open");
    if (frame && shouldLoadPreview && (!frame.getAttribute("src") || forceReload)) {
      frame.setAttribute("src", "./tv.html?preview=1&_t=" + Date.now());
    }
    if (prevDetails && !prevDetails.dataset.boundToggle) {
      prevDetails.dataset.boundToggle = "1";
      prevDetails.addEventListener("toggle", function () {
        if (prevDetails.open && frame && !frame.getAttribute("src")) {
          frame.setAttribute("src", "./tv.html?preview=1&_t=" + Date.now());
        }
      });
    }

    initTvQueuePreferences();
    renderTvQueueCaller();
    startQueueCallerAutoSync();

    try {
      var res = await window.ApiClient.get("/api/tv/admin-data", { headers: tvHeaders() });
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat data TV Informasi");

      tvState.loaded = true;
      tvState.isSuperAdmin = Boolean(res.isSuperAdmin);
      tvState.isSimpegAdmin = Boolean(res.isSimpegAdmin);
      tvState.unlocked = Boolean(res.unlocked);
      if (res.queue) tvState.queue = res.queue;
      tvState.profil = res.profil || [];
      tvState.layanan = res.layanan || [];
      tvState.pusling = res.pusling || [];
      tvState.media = res.media || [];
      tvState.runningText = res.runningText || [];
      tvState.pengingat = res.pengingat || [];
      tvState.pengaturanList = res.pengaturanList || [];
      tvState.pegawaiOptions = res.pegawaiOptions || [];

      renderTvQueueCaller();
      renderTvSummaryBadges();
      renderTvAccessState();
      if (tvState.unlocked) {
        renderAllTvTables();
      }
    } catch (err) {
      showTvAlert("danger", err.message || "Gagal memuat modul TV Informasi");
    }
  };

  // ==========================================================================
  // REMOTE PEMANGGIL ANTREAN RUANGAN (BISA DARI HP DOKTER/PERAWAT TANPA PIN)
  // ==========================================================================

  function getSavedRoomCode() {
    try { return localStorage.getItem(TV_MY_ROOM_KEY) || "UMUM"; } catch (e) { return "UMUM"; }
  }

  function initTvQueuePreferences() {
    var prefChk = document.getElementById("tvq-use-prefix");
    if (prefChk) {
      try {
        var savedPref = localStorage.getItem(TV_USE_PREFIX_KEY);
        prefChk.checked = savedPref !== "0";
      } catch (e) {}
    }
  }

  window.onTvQueueRoomChange = function () {
    var sel = document.getElementById("tvq-room-select");
    if (sel && sel.value) {
      try { localStorage.setItem(TV_MY_ROOM_KEY, sel.value); } catch (e) {}
    }
    renderTvQueueCaller();
  };

  function formatClientTicket(prefix, num, usePrefix) {
    var n = Math.max(1, Number(num || 1));
    var pad = String(n).length < 3 ? ("000" + n).slice(-3) : String(n);
    var p = String(prefix || "").trim().toUpperCase();
    return usePrefix && p ? (p + "-" + pad) : pad;
  }

  window.onTvQueuePrefixToggle = function () {
    var prefChk = document.getElementById("tvq-use-prefix");
    if (prefChk) {
      try { localStorage.setItem(TV_USE_PREFIX_KEY, prefChk.checked ? "1" : "0"); } catch (e) {}
    }
    renderTvQueueCaller();
  };

  function showQueueFeedback(type, msg) {
    var el = document.getElementById("tvq-call-feedback");
    if (!el) return;
    el.className = "alert alert-" + type + " py-2 small fw-semibold mb-3";
    el.textContent = msg;
    el.classList.remove("d-none");
  }

  function renderTvQueueCaller() {
    var sel = document.getElementById("tvq-room-select");
    if (!sel) return;

    var rooms = (tvState.queue && tvState.queue.rooms && tvState.queue.rooms.length)
      ? tvState.queue.rooms
      : DEFAULT_ROOMS_FALLBACK;
    var savedCode = getSavedRoomCode();
    if (!rooms.some(function (r) { return r.code === savedCode; })) {
      savedCode = rooms[0].code;
    }

    sel.innerHTML = rooms.map(function (r) {
      var curInfo = r.lastTicket && r.lastTicket !== "-" ? " — Saat ini: " + r.lastTicket : "";
      return '<option value="' + tvEsc(r.code) + '"' + (r.code === savedCode ? " selected" : "") + ">" +
        tvEsc(r.name) + " (Kode " + tvEsc(r.prefix) + ")" + tvEsc(curInfo) +
      "</option>";
    }).join("");

    var currentRoom = rooms.find(function (r) { return r.code === savedCode; }) || rooms[0];
    var prefChk = document.getElementById("tvq-use-prefix");
    var usePrefix = prefChk ? prefChk.checked : true;
    var curNum = Math.max(0, Number(currentRoom.currentNumber || 0));
    var nextTicket = formatClientTicket(currentRoom.prefix, curNum + 1, usePrefix);

    var lblEl = document.getElementById("tvq-selected-room-label");
    var numEl = document.getElementById("tvq-current-ticket");
    var infoEl = document.getElementById("tvq-last-tv-info");
    var btnNext = document.getElementById("btn-tvq-next");
    var customInp = document.getElementById("tvq-custom-num");

    if (lblEl) {
      lblEl.textContent = curNum === 0
        ? (currentRoom.name + " • SIAP MULAI HARI INI")
        : (currentRoom.name + " • SEDANG BERJALAN");
    }
    if (numEl) {
      numEl.textContent = (curNum > 0 && currentRoom.lastTicket && currentRoom.lastTicket !== "-")
        ? currentRoom.lastTicket
        : ("Siap " + nextTicket);
    }
    if (btnNext) {
      btnNext.innerHTML = curNum === 0
        ? ('<i class="bi bi-megaphone-fill me-1"></i>PANGGIL NOMOR 1 (' + tvEsc(nextTicket) + ')')
        : ('<i class="bi bi-megaphone-fill me-1"></i>PANGGIL BERIKUTNYA: ' + tvEsc(nextTicket));
    }
    if (customInp && !customInp.value) {
      customInp.placeholder = "No. (mis: " + (curNum + 1) + ")";
    }

    var lastCall = tvState.queue && tvState.queue.lastCall;
    if (infoEl) {
      if (lastCall && lastCall.ticket) {
        infoEl.textContent = "Tampil di TV: " + lastCall.ticket + " ➔ " + lastCall.roomName + " (" + (lastCall.jamWib || "") + " WIB)";
      } else {
        infoEl.textContent = "Belum ada panggilan antrean hari ini";
      }
    }

    var badgesEl = document.getElementById("tvq-all-rooms-badges");
    if (badgesEl) {
      var active = rooms.filter(function (r) { return r.currentNumber > 0 || (r.lastTicket && r.lastTicket !== "-"); });
      if (!active.length) {
        badgesEl.innerHTML = '<span class="text-muted"><i class="bi bi-info-circle me-1"></i>Semua ruangan masih 0 hari ini</span>';
      } else {
        badgesEl.innerHTML = active.map(function (r) {
          return '<span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle">' +
            tvEsc(r.name.replace(/^Poli\s+/i, "")) + ": <strong>" + tvEsc(r.lastTicket) + "</strong></span>";
        }).join("");
      }
    }

    var btnResetAll = document.getElementById("btn-tvq-reset-all");
    if (btnResetAll) {
      btnResetAll.classList.toggle("d-none", !(tvState.isSuperAdmin || tvState.isSimpegAdmin || tvState.unlocked));
    }

    // Sinkronkan slider & badge Volume Video YouTube di TV
    var curVol = (tvState.queue && typeof tvState.queue.ytVolume === "number") ? tvState.queue.ytVolume : 35;
    var volSlider = document.getElementById("tvq-yt-vol-slider");
    var volBadge = document.getElementById("tvq-yt-vol-badge");
    if (volSlider && document.activeElement !== volSlider) {
      volSlider.value = String(curVol);
    }
    if (volBadge) {
      volBadge.textContent = curVol <= 0 ? "0% (Mute Video)" : (curVol + "%");
    }
  }

  window.onTvYtVolumeSliderPreview = function (val) {
    var volBadge = document.getElementById("tvq-yt-vol-badge");
    var v = Math.max(0, Math.min(100, Number(val || 0)));
    if (volBadge) {
      volBadge.textContent = v <= 0 ? "0% (Mute Video)" : (v + "%");
    }
  };

  window.setRemoteTvYoutubeVolume = async function (val) {
    var v = Math.max(0, Math.min(100, Math.round(Number(val || 0))));
    window.onTvYtVolumeSliderPreview(v);
    var volSlider = document.getElementById("tvq-yt-vol-slider");
    if (volSlider) volSlider.value = String(v);
    try {
      var res = await window.ApiClient.post("/api/tv/queue/volume", { ytVolume: v });
      if (res && res.success) {
        if (res.queue) tvState.queue = res.queue;
        renderTvQueueCaller();
        showQueueFeedback("info", "🎬 " + (res.message || ("Volume YouTube TV diatur ke " + v + "%")));
      }
    } catch (err) {
      showQueueFeedback("danger", err.message || "Gagal mengatur volume YouTube TV");
    }
  };

  window.refreshTvQueueCaller = async function () {
    try {
      var res = await window.ApiClient.get("/api/tv/queue");
      if (res && res.success && res.queue) {
        tvState.queue = res.queue;
        renderTvQueueCaller();
      }
    } catch (e) {}
  };

  function startQueueCallerAutoSync() {
    if (queueSyncTimer) clearInterval(queueSyncTimer);
    queueSyncTimer = setInterval(function () {
      var pageEl = document.getElementById("page-tv-informasi");
      if (pageEl && !pageEl.classList.contains("d-none") && document.visibilityState === "visible") {
        window.refreshTvQueueCaller();
      }
    }, 8000);
  }

  window.triggerTvQueueCall = async function (action) {
    var sel = document.getElementById("tvq-room-select");
    var roomCode = sel ? sel.value : getSavedRoomCode();
    var prefChk = document.getElementById("tvq-use-prefix");
    var usePrefix = prefChk ? prefChk.checked : true;
    var customInp = document.getElementById("tvq-custom-num");
    var patientInp = document.getElementById("tvq-patient-name");

    if (action === "reset_room" && !confirm("Reset nomor antrean ruangan ini kembali ke 0?")) return;
    if (action === "reset_all" && !confirm("Reset SELURUH nomor antrean semua poli hari ini kembali ke 0?")) return;

    var customNumber = customInp ? customInp.value.trim() : "";
    var namaPasien = patientInp ? patientInp.value.trim() : "";

    if (action === "custom" && !customNumber) {
      showQueueFeedback("warning", "Ketik nomor antrean terlebih dahulu (contoh: 14).");
      if (customInp) customInp.focus();
      return;
    }

    var btns = ["btn-tvq-next", "btn-tvq-recall", "btn-tvq-custom"];
    btns.forEach(function (id) { var b = document.getElementById(id); if (b) b.disabled = true; });

    try {
      var res = await window.ApiClient.post("/api/tv/queue/call", {
        action: action,
        roomCode: roomCode,
        usePrefix: usePrefix,
        customNumber: customNumber,
        namaPasien: namaPasien,
      });

      if (!res || !res.success) {
        throw new Error((res && res.message) || "Gagal mengirim panggilan ke TV");
      }

      if (res.queue) tvState.queue = res.queue;
      renderTvQueueCaller();

      if (action === "next" || action === "custom") {
        if (customInp) customInp.value = "";
        if (patientInp) patientInp.value = "";
      }

      showQueueFeedback("success", "✅ " + (res.message || "Panggilan antrean berhasil dikirim ke TV!"));
    } catch (err) {
      showQueueFeedback("danger", err.message || "Gagal memanggil antrean");
    } finally {
      btns.forEach(function (id) { var b = document.getElementById(id); if (b) b.disabled = false; });
    }
  };

  function renderTvSummaryBadges() {
    var setTxt = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = String(v); };
    setTxt("tv-cnt-layanan", tvState.layanan.length);
    setTxt("tv-cnt-pusling", tvState.pusling.length);
    setTxt("tv-cnt-media", tvState.media.length);
    setTxt("tv-cnt-rt", tvState.runningText.length);
    setTxt("tv-cnt-rem", tvState.pengingat.length);
    setTxt("tv-cnt-profil", tvState.profil.length);
  }

  function renderTvAccessState() {
    var lockCard = document.getElementById("tv-pin-login-card");
    var editorWrap = document.getElementById("tv-editor-panel-wrap");
    var accessBadge = document.getElementById("tv-access-badge");
    var btnLock = document.getElementById("btn-tv-lock-panel");
    var pinChangeBox = document.getElementById("tv-change-pin-box");

    if (tvState.unlocked) {
      if (lockCard) lockCard.classList.add("d-none");
      if (editorWrap) editorWrap.classList.remove("d-none");
      if (accessBadge) {
        accessBadge.className = "badge bg-success px-3 py-2 fw-bold";
        accessBadge.innerHTML = tvState.isSuperAdmin
          ? '<i class="bi bi-shield-fill-check me-1"></i>Akses Otomatis Super Admin'
          : '<i class="bi bi-unlock-fill me-1"></i>Panel Edit TV Terbuka (PIN Aktif)';
      }
      if (btnLock) btnLock.classList.toggle("d-none", tvState.isSuperAdmin);
      if (pinChangeBox) pinChangeBox.classList.toggle("d-none", !(tvState.isSuperAdmin || tvState.isSimpegAdmin));
    } else {
      if (lockCard) lockCard.classList.remove("d-none");
      if (editorWrap) editorWrap.classList.add("d-none");
      if (accessBadge) {
        accessBadge.className = "badge bg-warning text-dark px-3 py-2 fw-bold";
        accessBadge.innerHTML = '<i class="bi bi-lock-fill me-1"></i>Panel Edit Terkunci (Masukkan PIN TV)';
      }
      if (btnLock) btnLock.classList.add("d-none");
    }
  }

  window.submitTvPinLogin = async function (ev) {
    ev.preventDefault();
    var inp = document.getElementById("tv-pin-input");
    var errEl = document.getElementById("tv-pin-error");
    var btn = document.getElementById("btn-tv-pin-submit");
    var pin = inp ? inp.value.trim() : "";
    if (!pin) return;

    if (errEl) errEl.classList.add("d-none");
    if (btn) btn.disabled = true;
    try {
      var res = await window.ApiClient.post("/api/tv/verify-pin", { pin: pin });
      if (res && res.success && res.unlocked) {
        setSavedTvPin(pin);
        if (inp) inp.value = "";
        await window.loadTvInformasiModule(false);
        showTvAlert("success", "Login Panel Edit TV berhasil! Silakan kelola konten TV Puskesmas.");
      } else {
        if (errEl) {
          errEl.textContent = (res && res.message) || "PIN salah!";
          errEl.classList.remove("d-none");
        }
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Gagal memverifikasi PIN";
        errEl.classList.remove("d-none");
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.lockTvEditorPanel = function () {
    setSavedTvPin("");
    tvState.unlocked = false;
    renderTvAccessState();
  };

  window.submitChangeTvPin = async function (ev) {
    ev.preventDefault();
    var inp = document.getElementById("tv-new-pin-input");
    var newPin = inp ? inp.value.trim() : "";
    if (newPin.length < 4) {
      showTvAlert("danger", "PIN baru minimal 4 karakter.");
      return;
    }
    var res = await window.ApiClient.put("/api/tv/change-pin", { newPin: newPin }, { headers: tvHeaders() });
    if (res && res.success) {
      if (!tvState.isSuperAdmin) setSavedTvPin(newPin);
      if (inp) inp.value = "";
      showTvAlert("success", res.message || "PIN Panel Edit TV berhasil diubah!");
      window.loadTvInformasiModule(false);
    } else {
      showTvAlert("danger", (res && res.message) || "Gagal mengubah PIN.");
    }
  };

  // ==========================================================================
  // RENDER 7 TAB EDITOR
  // ==========================================================================

  function renderAllTvTables() {
    renderTvLayananTable();
    renderTvPuslingTable();
    renderTvMediaTable();
    renderTvRunningTextTable();
    renderTvPengingatTable();
    renderTvProfilTable();
    renderTvPengaturanForm();
  }

  function renderTvLayananTable() {
    var tbody = document.getElementById("tv-tbody-layanan");
    if (!tbody) return;
    if (!tvState.layanan.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Belum ada layanan poli.</td></tr>';
      return;
    }
    tbody.innerHTML = tvState.layanan.map(function (r) {
      var kuota = Number(r.kuota_harian || 0);
      var terpakai = Number(r.terpakai || 0);
      var sisa = kuota >= 900 ? "Tanpa Batas" : Math.max(0, kuota - terpakai) + " / " + kuota;
      var stCls = String(r.status_layanan || "").toLowerCase().indexOf("penuh") !== -1 ? "bg-danger" :
                  String(r.status_layanan || "").toLowerCase().indexOf("siaga") !== -1 ? "bg-warning text-dark" : "bg-success";
      return (
        "<tr>" +
          '<td class="fw-bold text-nowrap">' + tvEsc(r.kode_poli) + '<div class="text-muted" style="font-size:0.7rem;">' + tvEsc(r.hari_buka) + "</div></td>" +
          '<td><div class="fw-semibold">' + tvEsc(r.nama_layanan) + '</div><div class="text-muted" style="font-size:0.72rem;">' + tvEsc(r.klaster_ilp) + " &bull; " + tvEsc(r.jam_layanan) + "</div></td>" +
          "<td>" + tvEsc(r.petugas_jaga || "-") + "</td>" +
          '<td class="text-center">' +
            '<div class="d-inline-flex align-items-center gap-1">' +
              '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" onclick="tvQuickAdjustKuota(' + r.id + ', \'dec\')" title="Kurangi Terpakai (-1)">-</button>' +
              '<span class="fw-bold px-1">' + terpakai + "</span>" +
              '<button type="button" class="btn btn-success btn-sm py-0 px-2" onclick="tvQuickAdjustKuota(' + r.id + ', \'inc\')" title="Tambah Pasien Terdaftar (+1)">+1</button>' +
            "</div>" +
          "</td>" +
          '<td class="text-center fw-bold text-primary">' + tvEsc(String(sisa)) + "</td>" +
          '<td class="text-center"><span class="badge ' + stCls + '">' + tvEsc(r.status_layanan) + "</span></td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="openTvItemModal(\'layanan\', ' + r.id + ')"><i class="bi bi-pencil-square"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteTvItem(\'layanan\', ' + r.id + ')"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  window.tvQuickAdjustKuota = async function (id, action) {
    if (action === "reset_all" && !confirm("Reset seluruh kuota antrean terpakai hari ini kembali ke 0?")) return;
    var res = await window.ApiClient.post("/api/tv/kuota-adjust", { id: id, action: action }, { headers: tvHeaders() });
    if (res && res.success) {
      await window.loadTvInformasiModule(false);
      window.refreshTvLivePreview();
      if (action === "reset_all") showTvAlert("success", res.message);
    } else {
      showTvAlert("danger", (res && res.message) || "Gagal memperbarui kuota");
    }
  };

  function renderTvPuslingTable() {
    var tbody = document.getElementById("tv-tbody-pusling");
    if (!tbody) return;
    if (!tvState.pusling.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">Belum ada jadwal Pusling / luar gedung.</td></tr>';
      return;
    }
    tbody.innerHTML = tvState.pusling.map(function (r) {
      return (
        "<tr>" +
          '<td class="fw-semibold">' + tvEsc(r.hari_tanggal) + '<div class="text-primary small fw-bold">' + tvEsc(r.jam_mulai) + "</div></td>" +
          '<td><div class="fw-bold">' + tvEsc(r.desa_tujuan) + '</div><div class="text-muted small">' + tvEsc(r.lokasi_kegiatan) + "</div></td>" +
          "<td>" + tvEsc(r.jenis_pelayanan) + "</td>" +
          '<td class="small">' + tvEsc(r.tim_pelaksana || "-") + "</td>" +
          '<td class="text-center"><span class="badge ' + (String(r.status).toLowerCase() === "selesai" ? "bg-secondary" : "bg-success") + '">' + tvEsc(r.status) + "</span></td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="openTvItemModal(\'pusling\', ' + r.id + ')"><i class="bi bi-pencil-square"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteTvItem(\'pusling\', ' + r.id + ')"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderTvMediaTable() {
    var tbody = document.getElementById("tv-tbody-media");
    if (!tbody) return;
    if (!tvState.media.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">Belum ada video YouTube / poster.</td></tr>';
      return;
    }
    tbody.innerHTML = tvState.media.map(function (r) {
      var active = String(r.status_aktif || "").toLowerCase() === "aktif";
      return (
        "<tr>" +
          '<td class="text-center fw-bold">' + Number(r.no_urut || 1) + "</td>" +
          '<td><div class="fw-semibold">' + tvEsc(r.judul_konten) + '</div><div class="text-muted" style="font-size:0.72rem;">' + tvEsc(r.tipe_media) + "</div></td>" +
          '<td class="small"><a href="' + tvEsc(r.link_media) + '" target="_blank" rel="noopener" class="text-truncate d-inline-block" style="max-width:250px;">' + tvEsc(r.link_media) + "</a></td>" +
          '<td class="text-center">' + tvEsc(r.mute_audio || "Tidak") + "</td>" +
          '<td class="text-center"><span class="badge ' + (active ? "bg-success" : "bg-secondary") + '">' + tvEsc(r.status_aktif) + "</span></td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="openTvItemModal(\'media\', ' + r.id + ')"><i class="bi bi-pencil-square"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteTvItem(\'media\', ' + r.id + ')"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderTvRunningTextTable() {
    var tbody = document.getElementById("tv-tbody-rt");
    if (!tbody) return;
    if (!tvState.runningText.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Belum ada teks berjalan.</td></tr>';
      return;
    }
    tbody.innerHTML = tvState.runningText.map(function (r) {
      var active = String(r.status_aktif || "").toLowerCase() === "aktif";
      var isHigh = String(r.prioritas || "").toLowerCase() === "tinggi";
      return (
        "<tr>" +
          '<td class="fw-bold text-nowrap"><span class="badge bg-info text-dark">' + tvEsc(r.kategori_info) + "</span></td>" +
          "<td>" + tvEsc(r.isi_pengumuman) + "</td>" +
          '<td class="text-center"><span class="badge ' + (isHigh ? "bg-warning text-dark" : "bg-light text-dark border") + '">' + tvEsc(r.prioritas) + "</span></td>" +
          '<td class="text-center"><span class="badge ' + (active ? "bg-success" : "bg-secondary") + '">' + tvEsc(r.status_aktif) + "</span></td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="openTvItemModal(\'running-text\', ' + r.id + ')"><i class="bi bi-pencil-square"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteTvItem(\'running-text\', ' + r.id + ')"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderTvPengingatTable() {
    var tbody = document.getElementById("tv-tbody-pengingat");
    if (!tbody) return;
    if (!tvState.pengingat.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">Belum ada jadwal overlay pengingat otomatis.</td></tr>';
      return;
    }
    tbody.innerHTML = tvState.pengingat.map(function (r) {
      var active = String(r.status_aktif || "").toLowerCase() === "aktif";
      return (
        "<tr>" +
          '<td class="fw-bold">' + tvEsc(r.nama_agenda) + "</td>" +
          '<td class="text-center font-monospace fw-semibold text-nowrap">' + tvEsc(r.jam_mulai) + " - " + tvEsc(r.jam_selesai) + "</td>" +
          '<td class="small">' + tvEsc(r.pesan_banner_layar) + "</td>" +
          '<td class="text-center"><span class="badge bg-primary">' + tvEsc(r.warna_tema) + "</span></td>" +
          '<td class="text-center"><span class="badge ' + (active ? "bg-success" : "bg-secondary") + '">' + tvEsc(r.status_aktif) + "</span></td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="openTvItemModal(\'pengingat\', ' + r.id + ')"><i class="bi bi-pencil-square"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteTvItem(\'pengingat\', ' + r.id + ')"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderTvProfilTable() {
    var tbody = document.getElementById("tv-tbody-profil");
    if (!tbody) return;
    if (!tvState.profil.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Belum ada data Visi, Misi & Tata Nilai.</td></tr>';
      return;
    }
    tbody.innerHTML = tvState.profil.map(function (r) {
      var active = String(r.status_aktif || "").toLowerCase() === "aktif";
      return (
        "<tr>" +
          '<td class="text-center fw-bold">' + Number(r.urutan || 1) + "</td>" +
          '<td><span class="badge bg-teal text-bg-primary">' + tvEsc(r.kategori) + '</span><div class="fw-bold mt-1">' + tvEsc(r.judul) + "</div></td>" +
          '<td class="small">' + tvEsc(r.isi_teks) + "</td>" +
          '<td class="text-center"><span class="badge ' + (active ? "bg-success" : "bg-secondary") + '">' + tvEsc(r.status_aktif) + "</span></td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="openTvItemModal(\'profil\', ' + r.id + ')"><i class="bi bi-pencil-square"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteTvItem(\'profil\', ' + r.id + ')"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderTvPengaturanForm() {
    var wrap = document.getElementById("tv-settings-fields");
    if (!wrap) return;
    var editable = tvState.pengaturanList.filter(function (p) {
      return p.parameter !== "PIN_Edit_TV" && p.parameter !== "TV_QUEUE_STATE" && p.parameter !== "TV_KUOTA_LAST_DATE";
    });
    wrap.innerHTML = editable.map(function (p) {
      var inputHtml = "";
      if (p.parameter === "Kecepatan_Running_Text") {
        var cur = p.nilai || "Normal";
        inputHtml =
          '<select class="form-select form-select-sm tv-cfg-input" data-param="' + tvEsc(p.parameter) + '">' +
            ["Lambat", "Normal", "Cepat"].map(function (v) { return '<option value="' + v + '"' + (cur === v ? " selected" : "") + ">" + v + "</option>"; }).join("") +
          "</select>";
      } else if (p.parameter === "Filter_Hari_Otomatis") {
        var curF = p.nilai || "Ya";
        inputHtml =
          '<select class="form-select form-select-sm tv-cfg-input" data-param="' + tvEsc(p.parameter) + '">' +
            '<option value="Ya"' + (curF === "Ya" ? " selected" : "") + ">Ya (Otomatis tampilkan jadwal poli sesuai hari ini)</option>" +
            '<option value="Tidak"' + (curF === "Tidak" ? " selected" : "") + ">Tidak (Tampilkan semua baris poli sekaligus)</option>" +
          "</select>";
      } else {
        inputHtml = '<input type="text" class="form-control form-control-sm tv-cfg-input" data-param="' + tvEsc(p.parameter) + '" value="' + tvEsc(p.nilai || "") + '">';
      }
      return (
        '<div class="col-md-6">' +
          '<label class="form-label small fw-bold mb-1">' + tvEsc(p.parameter.replace(/_/g, " ")) + "</label>" +
          inputHtml +
          (p.keterangan ? '<div class="form-text" style="font-size:0.7rem;">' + tvEsc(p.keterangan) + "</div>" : "") +
        "</div>"
      );
    }).join("");
  }

  window.saveTvPengaturan = async function (ev) {
    ev.preventDefault();
    var inputs = document.querySelectorAll(".tv-cfg-input");
    var items = [];
    inputs.forEach(function (el) {
      items.push({ parameter: el.getAttribute("data-param"), nilai: el.value.trim() });
    });
    var res = await window.ApiClient.put("/api/tv/pengaturan", { items: items }, { headers: tvHeaders() });
    if (res && res.success) {
      showTvAlert("success", res.message);
      await window.loadTvInformasiModule(false);
      window.refreshTvLivePreview();
    } else {
      showTvAlert("danger", (res && res.message) || "Gagal menyimpan pengaturan TV.");
    }
  };

  // ==========================================================================
  // MODAL TAMBAH / EDIT BARIS UNTUK KE-6 TABEL TV
  // ==========================================================================

  window.openTvItemModal = function (tab, id) {
    tvState.modalTab = tab;
    tvState.modalEditId = Number(id || 0);

    var titleEl = document.getElementById("tvItemModalTitle");
    var bodyEl = document.getElementById("tvItemModalBody");
    if (!bodyEl) return;

    var pegDatalist =
      '<datalist id="tv-pegawai-datalist">' +
      tvState.pegawaiOptions.map(function (p) { return '<option value="' + tvEsc(p.nama) + '">' + tvEsc(p.jabatan) + "</option>"; }).join("") +
      "</datalist>";

    var item = null;
    if (tab === "layanan") {
      item = tvState.layanan.find(function (x) { return Number(x.id) === tvState.modalEditId; }) || {};
      titleEl.textContent = (tvState.modalEditId ? "Edit" : "Tambah") + " Layanan & Kuota Antrean Poli";
      bodyEl.innerHTML = pegDatalist +
        '<div class="row g-2">' +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Kode Poli</label><input type="text" id="tvm-kode" class="form-control form-control-sm" value="' + tvEsc(item.kode_poli || "K1-01") + '" required></div>' +
          '<div class="col-md-8"><label class="form-label small fw-semibold mb-1">Klaster ILP</label><input type="text" id="tvm-klaster" class="form-control form-control-sm" value="' + tvEsc(item.klaster_ilp || "Klaster 2 (Ibu & Anak)") + '" required></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Nama Layanan / Poli *</label><input type="text" id="tvm-nama" class="form-control form-control-sm" value="' + tvEsc(item.nama_layanan || "") + '" required></div>' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Hari Buka</label><select id="tvm-hari" class="form-select form-select-sm">' +
            ["Senin - Kamis", "Jumat", "Setiap Hari", "Senin - Sabtu"].map(function (h) { return '<option value="' + h + '"' + ((item.hari_buka || "Senin - Kamis") === h ? " selected" : "") + ">" + h + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Jam Layanan</label><input type="text" id="tvm-jam" class="form-control form-control-sm" value="' + tvEsc(item.jam_layanan || "08.00 - 12.00 WIB") + '"></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Petugas Jaga (bisa ketik tim / pilih nama pegawai SIMPEG)</label><input type="text" id="tvm-petugas" list="tv-pegawai-datalist" class="form-control form-control-sm" value="' + tvEsc(item.petugas_jaga || "") + '"></div>' +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Kuota Harian (999=∞)</label><input type="number" id="tvm-kuota" class="form-control form-control-sm" value="' + Number(item.kuota_harian ?? 30) + '"></div>' +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Terpakai</label><input type="number" id="tvm-terpakai" class="form-control form-control-sm" value="' + Number(item.terpakai ?? 0) + '"></div>' +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Status Layanan</label><select id="tvm-status" class="form-select form-select-sm">' +
            ["Buka", "Siaga 24 Jam", "Penuh", "Tutup"].map(function (s) { return '<option value="' + s + '"' + ((item.status_layanan || "Buka") === s ? " selected" : "") + ">" + s + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Urutan &amp; Tampil</label><select id="tvm-aktif" class="form-select form-select-sm">' +
            ["Aktif", "Nonaktif"].map(function (a) { return '<option value="' + a + '"' + ((item.status_aktif || "Aktif") === a ? " selected" : "") + ">" + a + "</option>"; }).join("") +
          '</select><input type="hidden" id="tvm-urutan" value="' + Number(item.urutan || (tvState.layanan.length + 1)) + '"></div>' +
        "</div>";
    } else if (tab === "pusling") {
      item = tvState.pusling.find(function (x) { return Number(x.id) === tvState.modalEditId; }) || {};
      titleEl.textContent = (tvState.modalEditId ? "Edit" : "Tambah") + " Jadwal Pusling & Luar Gedung";
      bodyEl.innerHTML = pegDatalist +
        '<div class="row g-2">' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Hari &amp; Tanggal *</label><input type="text" id="tvm-haritgl" class="form-control form-control-sm" placeholder="Contoh: Senin, 30 Des 2026" value="' + tvEsc(item.hari_tanggal || "") + '" required></div>' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Jam Mulai</label><input type="text" id="tvm-jammulai" class="form-control form-control-sm" value="' + tvEsc(item.jam_mulai || "08.30 WIB") + '"></div>' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Desa Tujuan *</label><input type="text" id="tvm-desa" class="form-control form-control-sm" value="' + tvEsc(item.desa_tujuan || "") + '" required></div>' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Lokasi Kegiatan</label><input type="text" id="tvm-lokasi" class="form-control form-control-sm" placeholder="Contoh: Balai Desa / Posyandu" value="' + tvEsc(item.lokasi_kegiatan || "") + '"></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Jenis Pelayanan *</label><input type="text" id="tvm-jenis" class="form-control form-control-sm" value="' + tvEsc(item.jenis_pelayanan || "") + '" required></div>' +
          '<div class="col-md-8"><label class="form-label small fw-semibold mb-1">Tim Pelaksana</label><input type="text" id="tvm-tim" list="tv-pegawai-datalist" class="form-control form-control-sm" value="' + tvEsc(item.tim_pelaksana || "") + '"></div>' +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Status</label><select id="tvm-status" class="form-select form-select-sm">' +
            ["Terjadwal", "Berlangsung", "Selesai"].map(function (s) { return '<option value="' + s + '"' + ((item.status || "Terjadwal") === s ? " selected" : "") + ">" + s + "</option>"; }).join("") +
          '</select><input type="hidden" id="tvm-urutan" value="' + Number(item.urutan || (tvState.pusling.length + 1)) + '"></div>' +
        "</div>";
    } else if (tab === "media") {
      item = tvState.media.find(function (x) { return Number(x.id) === tvState.modalEditId; }) || {};
      titleEl.textContent = (tvState.modalEditId ? "Edit" : "Tambah") + " Video YouTube / Poster Edukasi TV";
      bodyEl.innerHTML =
        '<div class="row g-2">' +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">No. Urut Putar</label><input type="number" id="tvm-nourut" class="form-control form-control-sm" value="' + Number(item.no_urut || (tvState.media.length + 1)) + '"></div>' +
          '<div class="col-md-5"><label class="form-label small fw-semibold mb-1">Tipe Media</label><select id="tvm-tipemedia" class="form-select form-select-sm">' +
            ["Video_YouTube", "Poster_Gambar"].map(function (t) { return '<option value="' + t + '"' + ((item.tipe_media || "Video_YouTube") === t ? " selected" : "") + ">" + t + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Status</label><select id="tvm-aktif" class="form-select form-select-sm">' +
            ["Aktif", "Nonaktif"].map(function (a) { return '<option value="' + a + '"' + ((item.status_aktif || "Aktif") === a ? " selected" : "") + ">" + a + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Judul Video / Konten Edukasi *</label><input type="text" id="tvm-judul" class="form-control form-control-sm" value="' + tvEsc(item.judul_konten || "") + '" required></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Link YouTube (Watch / Shorts / Playlist) atau Link Gambar Poster *</label><input type="url" id="tvm-link" class="form-control form-control-sm" placeholder="https://www.youtube.com/watch?v=..." value="' + tvEsc(item.link_media || "") + '" required></div>' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Bisukan Suara Video (Mute)?</label><select id="tvm-mute" class="form-select form-select-sm">' +
            ["Tidak", "Ya"].map(function (m) { return '<option value="' + m + '"' + ((item.mute_audio || "Tidak") === m ? " selected" : "") + ">" + (m === "Tidak" ? "Tidak (Suara Aktif di TV)" : "Ya (Tanpa Suara)") + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Durasi Tampil Poster (Detik)</label><input type="number" id="tvm-durasi" class="form-control form-control-sm" value="' + Number(item.durasi_detik || 25) + '"></div>' +
        "</div>";
    } else if (tab === "running-text") {
      item = tvState.runningText.find(function (x) { return Number(x.id) === tvState.modalEditId; }) || {};
      titleEl.textContent = (tvState.modalEditId ? "Edit" : "Tambah") + " Running Text & Banner Pengumuman";
      bodyEl.innerHTML =
        '<div class="row g-2">' +
          '<div class="col-md-5"><label class="form-label small fw-semibold mb-1">Kategori Info *</label><input type="text" id="tvm-kat" class="form-control form-control-sm" placeholder="Persyaratan / Layanan / Program" value="' + tvEsc(item.kategori_info || "Pengumuman") + '" required></div>' +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Prioritas (Tinggi = Tampil di Banner Atas)</label><select id="tvm-prio" class="form-select form-select-sm">' +
            ["Normal", "Tinggi"].map(function (p) { return '<option value="' + p + '"' + ((item.prioritas || "Normal") === p ? " selected" : "") + ">" + p + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Status</label><select id="tvm-aktif" class="form-select form-select-sm">' +
            ["Aktif", "Nonaktif"].map(function (a) { return '<option value="' + a + '"' + ((item.status_aktif || "Aktif") === a ? " selected" : "") + ">" + a + "</option>"; }).join("") +
          '</select><input type="hidden" id="tvm-urutan" value="' + Number(item.urutan || (tvState.runningText.length + 1)) + '"></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Isi Pengumuman *</label><textarea id="tvm-isi" rows="3" class="form-control form-control-sm" required>' + tvEsc(item.isi_pengumuman || "") + "</textarea></div>" +
        "</div>";
    } else if (tab === "pengingat") {
      item = tvState.pengingat.find(function (x) { return Number(x.id) === tvState.modalEditId; }) || {};
      titleEl.textContent = (tvState.modalEditId ? "Edit" : "Tambah") + " Pengingat Jadwal Otomatis (Overlay Layar Penuh)";
      bodyEl.innerHTML =
        '<div class="row g-2">' +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Nama Agenda *</label><input type="text" id="tvm-agenda" class="form-control form-control-sm" placeholder="Contoh: Apel Pagi Pegawai" value="' + tvEsc(item.nama_agenda || "") + '" required></div>' +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Jam Mulai</label><input type="time" id="tvm-mulai" class="form-control form-control-sm" value="' + tvEsc(padTimeValue(item.jam_mulai || "07:30")) + '" required></div>' +
          '<div class="col-md-3"><label class="form-label small fw-semibold mb-1">Jam Selesai</label><input type="time" id="tvm-selesai" class="form-control form-control-sm" value="' + tvEsc(padTimeValue(item.jam_selesai || "07:45")) + '" required></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Pesan Besar di Layar TV *</label><textarea id="tvm-pesan" rows="2" class="form-control form-control-sm" required>' + tvEsc(item.pesan_banner_layar || "") + "</textarea></div>" +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Warna Tema Overlay</label><select id="tvm-warna" class="form-select form-select-sm">' +
            ["Hijau", "Biru", "Merah"].map(function (w) { return '<option value="' + w + '"' + ((item.warna_tema || "Hijau") === w ? " selected" : "") + ">" + w + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-6"><label class="form-label small fw-semibold mb-1">Status</label><select id="tvm-aktif" class="form-select form-select-sm">' +
            ["Aktif", "Nonaktif"].map(function (a) { return '<option value="' + a + '"' + ((item.status_aktif || "Aktif") === a ? " selected" : "") + ">" + a + "</option>"; }).join("") +
          '</select><input type="hidden" id="tvm-urutan" value="' + Number(item.urutan || (tvState.pengingat.length + 1)) + '"></div>' +
        "</div>";
    } else if (tab === "profil") {
      item = tvState.profil.find(function (x) { return Number(x.id) === tvState.modalEditId; }) || {};
      titleEl.textContent = (tvState.modalEditId ? "Edit" : "Tambah") + " Visi, Misi, Moto & Tata Nilai";
      bodyEl.innerHTML =
        '<div class="row g-2">' +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Kategori</label><select id="tvm-kat" class="form-select form-select-sm">' +
            ["Visi", "Misi", "Moto", "Tata Nilai", "Komitmen"].map(function (k) { return '<option value="' + k + '"' + ((item.kategori || "Visi") === k ? " selected" : "") + ">" + k + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Urutan</label><input type="number" id="tvm-urutan" class="form-control form-control-sm" value="' + Number(item.urutan || (tvState.profil.length + 1)) + '"></div>' +
          '<div class="col-md-4"><label class="form-label small fw-semibold mb-1">Status</label><select id="tvm-aktif" class="form-select form-select-sm">' +
            ["Aktif", "Nonaktif"].map(function (a) { return '<option value="' + a + '"' + ((item.status_aktif || "Aktif") === a ? " selected" : "") + ">" + a + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Judul *</label><input type="text" id="tvm-judul" class="form-control form-control-sm" placeholder="Contoh: Visi Puskesmas / B - BERKESINAMBUNGAN" value="' + tvEsc(item.judul || "") + '" required></div>' +
          '<div class="col-md-12"><label class="form-label small fw-semibold mb-1">Isi Teks *</label><textarea id="tvm-isi" rows="3" class="form-control form-control-sm" required>' + tvEsc(item.isi_teks || "") + "</textarea></div>" +
        "</div>";
    }

    var modalEl = document.getElementById("tvItemModal");
    if (modalEl && window.bootstrap) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  };

  function padTimeValue(t) {
    var s = String(t || "").trim();
    var m = s.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return "07:30";
    return ("0" + m[1]).slice(-2) + ":" + m[2];
  }

  window.submitTvItemModal = async function (ev) {
    ev.preventDefault();
    var tab = tvState.modalTab;
    var id = tvState.modalEditId;
    var gv = function (elId) { var el = document.getElementById(elId); return el ? el.value.trim() : ""; };
    var payload = {};

    if (tab === "layanan") {
      payload = {
        kode_poli: gv("tvm-kode"),
        klaster_ilp: gv("tvm-klaster"),
        nama_layanan: gv("tvm-nama"),
        hari_buka: gv("tvm-hari"),
        jam_layanan: gv("tvm-jam"),
        petugas_jaga: gv("tvm-petugas"),
        kuota_harian: Number(gv("tvm-kuota") || 0),
        terpakai: Number(gv("tvm-terpakai") || 0),
        status_layanan: gv("tvm-status"),
        urutan: Number(gv("tvm-urutan") || 1),
        status_aktif: gv("tvm-aktif"),
      };
    } else if (tab === "pusling") {
      payload = {
        hari_tanggal: gv("tvm-haritgl"),
        jam_mulai: gv("tvm-jammulai"),
        desa_tujuan: gv("tvm-desa"),
        lokasi_kegiatan: gv("tvm-lokasi"),
        jenis_pelayanan: gv("tvm-jenis"),
        tim_pelaksana: gv("tvm-tim"),
        status: gv("tvm-status"),
        urutan: Number(gv("tvm-urutan") || 1),
      };
    } else if (tab === "media") {
      payload = {
        no_urut: Number(gv("tvm-nourut") || 1),
        tipe_media: gv("tvm-tipemedia"),
        judul_konten: gv("tvm-judul"),
        deskripsi_singkat: gv("tvm-judul"),
        link_media: gv("tvm-link"),
        mute_audio: gv("tvm-mute"),
        durasi_detik: Number(gv("tvm-durasi") || 25),
        status_aktif: gv("tvm-aktif"),
      };
    } else if (tab === "running-text") {
      payload = {
        kategori_info: gv("tvm-kat"),
        prioritas: gv("tvm-prio"),
        isi_pengumuman: gv("tvm-isi"),
        urutan: Number(gv("tvm-urutan") || 1),
        status_aktif: gv("tvm-aktif"),
      };
    } else if (tab === "pengingat") {
      payload = {
        nama_agenda: gv("tvm-agenda"),
        jam_mulai: gv("tvm-mulai"),
        jam_selesai: gv("tvm-selesai"),
        pesan_banner_layar: gv("tvm-pesan"),
        warna_tema: gv("tvm-warna"),
        urutan: Number(gv("tvm-urutan") || 1),
        status_aktif: gv("tvm-aktif"),
      };
    } else if (tab === "profil") {
      payload = {
        kategori: gv("tvm-kat"),
        judul: gv("tvm-judul"),
        isi_teks: gv("tvm-isi"),
        urutan: Number(gv("tvm-urutan") || 1),
        status_aktif: gv("tvm-aktif"),
      };
    }

    var path = "/api/tv/items/" + tab + (id ? "/" + id : "");
    var res = id
      ? await window.ApiClient.put(path, payload, { headers: tvHeaders() })
      : await window.ApiClient.post(path, payload, { headers: tvHeaders() });

    if (res && res.success) {
      var modalEl = document.getElementById("tvItemModal");
      if (modalEl && window.bootstrap) window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      showTvAlert("success", res.message || "Data tersimpan!");
      await window.loadTvInformasiModule(false);
      window.refreshTvLivePreview();
    } else {
      showTvAlert("danger", (res && res.message) || "Gagal menyimpan data.");
    }
  };

  window.deleteTvItem = async function (tab, id) {
    if (!confirm("Yakin ingin menghapus baris data TV ini?")) return;
    var res = await window.ApiClient.del("/api/tv/items/" + tab + "/" + id, { headers: tvHeaders() });
    if (res && res.success) {
      showTvAlert("success", "Data berhasil dihapus.");
      await window.loadTvInformasiModule(false);
      window.refreshTvLivePreview();
    } else {
      showTvAlert("danger", (res && res.message) || "Gagal menghapus data.");
    }
  };
})();
