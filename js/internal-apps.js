/**
 * ============================================================================
 * MODUL FRONTEND: LAYANAN INTERNAL TERPADU DI SIDEBAR SIMPEG
 * 4 Aplikasi Internal (Database 100% tetap di Google Sheets & Google Drive):
 * 1. Surat Tugas Lapangan (SPT & SPD)
 * 2. Surat Tugas Khusus / Undangan & SPD
 * 3. E-Agenda Surat, Dokumen & SKD
 * 4. Upload Dokumentasi Kegiatan & Rekap BOK
 * ============================================================================
 */
(function () {
  var INTERNAL_APPS = {
    "spt-lapangan": {
      key: "spt-lapangan",
      title: "Surat Tugas Lapangan (SPT & SPD)",
      subtitle: "Input, monitoring, cetak F4 SPT/SPD Lapangan • Database real-time Google Sheets",
      file: "./apps/spt-lapangan.html",
      sheetName: "APLIKASI SURAT TUGAS LAPANGAN MENSIKU",
      settingKey: "GAS_URL_SPT_LAPANGAN",
      doPostCode: [
        "// TEMPELKAN DI BAGIAN PALING BAWAH Kode.gs: APLIKASI SURAT TUGAS LAPANGAN MENSIKU",
        "// Lalu: Terapkan -> Kelola deployment -> Edit (pensil) -> Versi baru -> Terapkan",
        "function doPost(e) {",
        "  try {",
        '    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";',
        "    var req = JSON.parse(raw);",
        '    var fn = String(req.fn || "").trim();',
        "    var args = Array.isArray(req.args) ? req.args : [];",
        "    var simpegUser = req.simpegUser || {};",
        '    var simpegAdminEmail = simpegUser.isAdmin ? "bujangyoha@gmail.com" : "";',
        "    var result;",
        "    switch (fn) {",
        '      case "getInitialData":',
        "        result = getInitialData();",
        "        if (result && simpegUser.nama) {",
        '          result.currentUserEmail = simpegUser.nama + (simpegUser.isAdmin ? " (Admin SIMPEG)" : " (SIMPEG)");',
        "          if (simpegUser.isAdmin) result.isAdmin = true;",
        "        }",
        "        break;",
        '      case "simpanSuratTugas": {',
        "        var payload = args[0] || {};",
        "        if (simpegUser.isAdmin && !payload.selectedAdmin) payload.selectedAdmin = simpegAdminEmail;",
        "        result = simpanSuratTugas(payload);",
        "        break;",
        "      }",
        '      case "hapusSuratTugas":',
        "        result = hapusSuratTugas(args[0], args[1] || simpegAdminEmail);",
        "        break;",
        '      case "updateDataSPT":',
        "        result = updateDataSPT(args[0], args[1] || simpegAdminEmail);",
        "        break;",
        "      default:",
        '        return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: "Fungsi tidak dikenali: " + fn })).setMimeType(ContentService.MimeType.JSON);',
        "    }",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: true, result: result })).setMimeType(ContentService.MimeType.JSON);",
        "  } catch (err) {",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);",
        "  }",
        "}",
      ].join("\n"),
    },
    "spt-undangan": {
      key: "spt-undangan",
      title: "Surat Tugas Khusus / Undangan & SPD",
      subtitle: "Input & cetak F4 SPT/SPD Pertemuan & Undangan • Database real-time Google Sheets",
      file: "./apps/spt-undangan.html",
      sheetName: "APLIKASI SURAT TUGAS (KHUSUS UNDANGAN)",
      settingKey: "GAS_URL_SPT_UNDANGAN",
      doPostCode: [
        "// TEMPELKAN DI BAGIAN PALING BAWAH Kode.gs: APLIKASI SURAT TUGAS (KHUSUS UNDANGAN)",
        "// Lalu: Terapkan -> Kelola deployment -> Edit (pensil) -> Versi baru -> Terapkan",
        "function doPost(e) {",
        "  try {",
        '    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";',
        "    var req = JSON.parse(raw);",
        '    var fn = String(req.fn || "").trim();',
        "    var args = Array.isArray(req.args) ? req.args : [];",
        "    var simpegUser = req.simpegUser || {};",
        "    var result;",
        "    switch (fn) {",
        '      case "getInitialData":',
        "        result = getInitialData();",
        "        if (result && simpegUser.nama) {",
        '          result.user = { email: simpegUser.nama + (simpegUser.isAdmin ? " (Admin SIMPEG)" : " (SIMPEG)"), isAdmin: Boolean(simpegUser.isAdmin) };',
        "        }",
        "        break;",
        '      case "getDashboardData":',
        "        result = getDashboardData();",
        "        break;",
        '      case "simpanSuratKhusus":',
        "        result = simpanSuratKhusus(args[0]);",
        "        break;",
        '      case "hapusSuratKhusus":',
        "        if (simpegUser.isAdmin) {",
        "          var sheet = getOrCreateRekapSheet();",
        "          var data = sheet.getDataRange().getValues();",
        "          var deleted = false;",
        "          for (var i = 1; i < data.length; i++) {",
        "            if (String(data[i][0]) === String(args[0])) { sheet.deleteRow(i + 1); deleted = true; break; }",
        "          }",
        '          result = deleted ? { success: true, message: "Surat dan SPD terkait berhasil dihapus." } : { success: false, message: "Data tidak ditemukan." };',
        "        } else {",
        '          result = { success: false, message: "Akses Ditolak: Hanya Admin SIMPEG yang dapat menghapus data surat." };',
        "        }",
        "        break;",
        "      default:",
        '        return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: "Fungsi tidak dikenali: " + fn })).setMimeType(ContentService.MimeType.JSON);',
        "    }",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: true, result: result })).setMimeType(ContentService.MimeType.JSON);",
        "  } catch (err) {",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);",
        "  }",
        "}",
      ].join("\n"),
    },
    "e-agenda": {
      key: "e-agenda",
      title: "E-Agenda Surat, Dokumen & SKD",
      subtitle: "Surat Keluar/Masuk, SK, SOP, Pedoman, Panduan, KAK, Rekam Bukti & SKD Dokter • Google Sheets & Drive",
      file: "./apps/e-agenda-surat.html",
      sheetName: "SURAT DAN DOKUMEN PUSKESMAS MENSIKU",
      settingKey: "GAS_URL_E_AGENDA",
      doPostCode: [
        "// TEMPELKAN DI BAGIAN PALING BAWAH Kode.gs: E-AGENDA SURAT, DOKUMEN & SKD",
        "// Lalu: Terapkan -> Kelola deployment -> Edit (pensil) -> Versi baru -> Terapkan",
        "function doPost(e) {",
        "  try {",
        '    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";',
        "    var req = JSON.parse(raw);",
        '    var fn = String(req.fn || "").trim();',
        "    var args = Array.isArray(req.args) ? req.args : [];",
        "    var result;",
        "    switch (fn) {",
        '      case "getKopAssets": result = getKopAssets(); break;',
        '      case "getDataArsipByKategori": result = getDataArsipByKategori(args[0]); break;',
        '      case "getNextAutoNumber": result = getNextAutoNumber(args[0], args[1]); break;',
        '      case "simpanDokumen": result = simpanDokumen(args[0]); break;',
        '      case "updateDokumen": result = updateDokumen(args[0]); break;',
        '      case "uploadFileToRow": result = uploadFileToRow(args[0], args[1], args[2], args[3]); break;',
        "      default:",
        '        return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: "Fungsi tidak dikenali: " + fn })).setMimeType(ContentService.MimeType.JSON);',
        "    }",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: true, result: result })).setMimeType(ContentService.MimeType.JSON);",
        "  } catch (err) {",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);",
        "  }",
        "}",
      ].join("\n"),
    },
    "upload-kegiatan": {
      key: "upload-kegiatan",
      title: "Upload Dokumentasi Kegiatan & Rekap BOK",
      subtitle: "Upload berkas PDF kegiatan, verifikasi, perbaikan berkas & rekap disbursement BOK • Google Sheets & Drive",
      file: "./apps/upload-kegiatan.html",
      sheetName: "DOKUMENTASI KEGIATAN UPTD PUSKESMAS MENSIKU",
      settingKey: "GAS_URL_UPLOAD_KEGIATAN",
      doPostCode: [
        "// TEMPELKAN DI BAGIAN PALING BAWAH Kode.gs: UPLOAD DOKUMENTASI KEGIATAN & BOK",
        "// Lalu: Terapkan -> Kelola deployment -> Edit (pensil) -> Versi baru -> Terapkan",
        "function doPost(e) {",
        "  try {",
        '    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";',
        "    var req = JSON.parse(raw);",
        '    var fn = String(req.fn || "").trim();',
        "    var args = Array.isArray(req.args) ? req.args : [];",
        "    var simpegUser = req.simpegUser || {};",
        '    var fallbackAdminEmail = simpegUser.isAdmin ? "bujangyoha@gmail.com" : "";',
        "    var result;",
        "    switch (fn) {",
        '      case "verifikasiEmailAdmin":',
        "        result = verifikasiEmailAdmin(args[0] || fallbackAdminEmail);",
        "        if ((!result || !result.isAdmin) && simpegUser.isAdmin) {",
        '          result = { isAdmin: true, email: fallbackAdminEmail, nama: simpegUser.nama + " (Admin SIMPEG)", role: "verifikator" };',
        "        }",
        "        break;",
        '      case "getMasterData": result = getMasterData(); break;',
        '      case "buatFolderUtama": result = buatFolderUtama(args[0]); break;',
        '      case "uploadSatuFile": result = uploadSatuFile(args[0], args[1], args[2]); break;',
        '      case "simpanKeSpreadsheet": result = simpanKeSpreadsheet(args[0], args[1], args[2]); break;',
        '      case "getMonitoringBerkas": result = getMonitoringBerkas(args[0]); break;',
        '      case "perbaikiBerkasDitolak": result = perbaikiBerkasDitolak(args[0]); break;',
        '      case "getAdminTransactions": result = getAdminTransactions(args[0], args[1]); break;',
        '      case "updateStatusTransaksi": result = updateStatusTransaksi(args[0], args[1], args[2], isValidAdminEmail(args[3]) ? args[3] : fallbackAdminEmail); break;',
        '      case "updateStatusBayarRekap": result = updateStatusBayarRekap(args[0], args[1], args[2], isValidAdminEmail(args[3]) ? args[3] : fallbackAdminEmail); break;',
        '      case "getRekapKeuanganRentang": result = getRekapKeuanganRentang(args[0], args[1]); break;',
        '      case "getPublikRekapByNama": result = getPublikRekapByNama(args[0], args[1]); break;',
        "      default:",
        '        return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: "Fungsi tidak dikenali: " + fn })).setMimeType(ContentService.MimeType.JSON);',
        "    }",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: true, result: result })).setMimeType(ContentService.MimeType.JSON);",
        "  } catch (err) {",
        "    return ContentService.createTextOutput(JSON.stringify({ __gasRpcResponse: true, ok: false, error: err.toString() })).setMimeType(ContentService.MimeType.JSON);",
        "  }",
        "}",
      ].join("\n"),
    },
  };

  var activeAppKey = "";

  function setStatusBadge(kind, text) {
    var el = document.getElementById("gas-bridge-status-badge");
    if (!el) return;
    if (kind === "ok") {
      el.className = "badge bg-success-subtle text-success-emphasis border px-2 py-1";
      el.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i>' + text;
    } else if (kind === "warn") {
      el.className = "badge bg-warning-subtle text-warning-emphasis border px-2 py-1";
      el.innerHTML = '<i class="bi bi-exclamation-triangle-fill me-1"></i>' + text;
    } else {
      el.className = "badge bg-primary-subtle text-primary-emphasis border px-2 py-1";
      el.innerHTML = '<span class="spinner-border spinner-border-sm me-1" style="width:10px;height:10px;"></span>' + text;
    }
  }

  window.openInternalGasApp = function (appKey, btnEl) {
    var cfg = INTERNAL_APPS[appKey];
    if (!cfg) return;
    activeAppKey = appKey;

    // Nonaktifkan semua menu sidebar lain lalu aktifkan menu yang dipilih
    document.querySelectorAll(".side-link[data-page]").forEach(function (el) {
      el.classList.remove("active");
    });
    if (btnEl) {
      btnEl.classList.add("active");
    } else {
      var targetBtn = document.querySelector('.side-link[data-page="gas-' + appKey + '"]');
      if (targetBtn) targetBtn.classList.add("active");
    }

    // Sembunyikan halaman lain, tampilkan halaman internal app
    document.querySelectorAll(".page-view").forEach(function (sec) {
      sec.classList.add("d-none");
    });
    var secEl = document.getElementById("page-internal-app");
    if (secEl) secEl.classList.remove("d-none");

    // Update topbar judul & subjudul
    var tEl = document.getElementById("page-title");
    var sEl = document.getElementById("page-subtitle");
    if (tEl) tEl.textContent = cfg.title;
    if (sEl) sEl.textContent = cfg.subtitle;

    // Update tombol switcher tab atas
    document.querySelectorAll("[data-gas-tab]").forEach(function (b) {
      var isAct = b.getAttribute("data-gas-tab") === appKey;
      b.classList.toggle("btn-primary", isAct);
      b.classList.toggle("btn-outline-primary", !isAct);
    });

    // Sembunyikan banner peringatan lama & set status loading
    var warnBanner = document.getElementById("gas-needs-update-banner");
    if (warnBanner) warnBanner.classList.add("d-none");
    setStatusBadge("loading", "Menghubungkan ke Google Sheets...");

    // Tampilkan tombol kode doPost untuk Admin / Super Admin
    var isAdm = typeof currentUser !== "undefined" && currentUser && currentUser.isAdmin;
    var btnCode = document.getElementById("btn-gas-show-dopost");
    if (btnCode) btnCode.classList.toggle("d-none", !isAdm);

    // Muat halaman aplikasi HTML same-origin (100% bebas blokir cookie & tanpa banner Google)
    var frame = document.getElementById("internal-app-frame");
    if (frame) {
      var targetSrc = cfg.file + "?v=20261228fix";
      if (frame.getAttribute("data-loaded-app") !== appKey) {
        frame.setAttribute("data-loaded-app", appKey);
        frame.src = targetSrc;
      } else {
        setStatusBadge("ok", "Terhubung Real-Time ke Google Sheets");
      }
    }

    if (window.innerWidth < 992 && typeof toggleSidebar === "function") {
      toggleSidebar(false);
    }
  };

  window.reloadInternalGasApp = function () {
    var cfg = INTERNAL_APPS[activeAppKey];
    var frame = document.getElementById("internal-app-frame");
    if (!cfg || !frame) return;
    var warnBanner = document.getElementById("gas-needs-update-banner");
    if (warnBanner) warnBanner.classList.add("d-none");
    setStatusBadge("loading", "Memuat ulang dari Google Sheets...");
    frame.src = cfg.file + "?t=" + Date.now();
  };

  window.toggleInternalAppFullscreen = function () {
    var wrap = document.getElementById("internal-app-frame-wrap");
    if (!wrap) return;
    if (!document.fullscreenElement) {
      if (wrap.requestFullscreen) wrap.requestFullscreen().catch(function () {});
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
    }
  };

  window.openGasDoPostModal = function (optKey) {
    var k = optKey || activeAppKey || "spt-lapangan";
    var cfg = INTERNAL_APPS[k] || INTERNAL_APPS["spt-lapangan"];
    var titleEl = document.getElementById("gas-dopost-modal-title");
    var sheetEl = document.getElementById("gas-dopost-sheet-name");
    var codeEl = document.getElementById("gas-dopost-code-area");
    var copyBtn = document.getElementById("btn-copy-gas-dopost");
    if (titleEl) titleEl.textContent = "Kode doPost(e) Bridge — " + cfg.title;
    if (sheetEl) sheetEl.textContent = cfg.sheetName;
    if (codeEl) codeEl.value = cfg.doPostCode;
    if (copyBtn) {
      copyBtn.innerHTML = '<i class="bi bi-clipboard-check me-1"></i>Salin Kode doPost(e)';
      copyBtn.onclick = function () {
        if (navigator.clipboard) navigator.clipboard.writeText(cfg.doPostCode);
        copyBtn.innerHTML = '<i class="bi bi-check2-all me-1"></i>Tersalin! Tempel di Kode.gs';
        setTimeout(function () {
          copyBtn.innerHTML = '<i class="bi bi-clipboard-check me-1"></i>Salin Kode doPost(e)';
        }, 3000);
      };
    }
    var modalEl = document.getElementById("gasDoPostModal");
    if (modalEl && window.bootstrap) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  };

  // Terima status koneksi real-time dari gas-bridge.js di dalam frame
  window.addEventListener("message", function (ev) {
    var d = ev && ev.data;
    if (!d || typeof d !== "object") return;
    if (d.type === "GAS_BRIDGE_OK" && d.appKey === activeAppKey) {
      setStatusBadge("ok", "Terhubung Real-Time ke Google Sheets");
      var wb = document.getElementById("gas-needs-update-banner");
      if (wb) wb.classList.add("d-none");
    } else if (d.type === "GAS_NEEDS_UPDATE" && d.appKey === activeAppKey) {
      setStatusBadge("warn", "Perlu Pasang doPost(e) di Apps Script");
      var wb2 = document.getElementById("gas-needs-update-banner");
      var msgEl = document.getElementById("gas-needs-update-msg");
      if (msgEl) msgEl.textContent = d.message || "Pasang fungsi doPost(e) di bagian paling bawah Kode.gs lalu Deploy Versi Baru.";
      if (wb2) wb2.classList.remove("d-none");
    }
  });
})();
