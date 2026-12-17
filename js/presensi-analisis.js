/**
 * Modul Presensi Online, Kendala Absen, Auto Log Error Absen,
 * & Laporan Analisis Absen Pegawai (+ Cetak Resmi Dinas)
 */
(function () {
  var presensiConfig = null;
  var gpsState = { lat: null, lng: null, acc: null, error: "" };
  var cameraStream = null;
  var capturedFotoBase64 = "";
  var lastAnalisisData = null;

  function calcHaversine(lat1, lon1, lat2, lon2) {
    var R = 6371000;
    var toRad = function (d) { return (d * Math.PI) / 180; };
    var dLat = toRad(lat2 - lat1);
    var dLon = toRad(lon2 - lon1);
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function logClientAbsenError(kodeError, pesanError, extra) {
    var ex = extra || {};
    window.ApiClient.post("/api/presensi/error-log", {
      jenisAbsen: ex.jenisAbsen || (document.getElementById("prs-jenis") ? document.getElementById("prs-jenis").value : ""),
      kodeError: kodeError,
      pesanError: pesanError,
      latitude: gpsState.lat !== null ? gpsState.lat : "-",
      longitude: gpsState.lng !== null ? gpsState.lng : "-",
      akurasiGps: gpsState.acc || 0,
      jarakMeter: ex.jarakMeter || 0,
      lokasiTarget: ex.lokasiTarget || (presensiConfig && presensiConfig.shiftSaya ? presensiConfig.shiftSaya.namaLokasi : "")
    }).catch(function () {});
  }

  window.switchPresensiTab = function (tabKey, btnEl) {
    var panes = ["absen", "riwayat", "kendala"];
    panes.forEach(function (k) {
      var pane = document.getElementById("prs-pane-" + k);
      if (pane) pane.classList.toggle("d-none", k !== tabKey);
    });
    document.querySelectorAll(".prs-tab-btn").forEach(function (b) {
      var isAct = btnEl ? b === btnEl : b.getAttribute("data-prs-tab") === tabKey;
      b.classList.toggle("btn-primary-custom", isAct);
      b.classList.toggle("btn-outline-secondary", !isAct);
      b.classList.toggle("active", isAct);
    });
    if (tabKey !== "absen" && typeof window.stopSelfieCamera === "function") {
      window.stopSelfieCamera();
    }
    if (tabKey === "riwayat" && typeof window.loadRiwayatPresensi === "function") {
      window.loadRiwayatPresensi();
    } else if (tabKey === "kendala" && typeof window.loadKendalaSaya === "function") {
      window.loadKendalaSaya();
    }
  };

  window.loadPresensiPage = async function (forceRefresh) {
    if (presensiConfig && !forceRefresh) {
      updateLokasiPreview();
      return;
    }
    var alertEl = document.getElementById("prs-alert");
    if (alertEl) alertEl.classList.add("d-none");

    try {
      var res = await window.ApiClient.get("/api/presensi/config");
      if (!res || !res.success) {
        showPresensiAlert("danger", (res && res.message) || "Gagal memuat konfigurasi presensi.");
        return;
      }
      presensiConfig = res;
      renderPresensiHeaderInfo(res);
      populateLokasiSelect(res.lokasiList || [], res.shiftSaya);
      renderTodayPresensiStatus(res.hariIni);
      initBulanInputs(res.hariIni.tanggalWib);
      window.refreshGpsLocation(false);
      window.loadRiwayatPresensi();
      window.loadKendalaSaya();
    } catch (err) {
      showPresensiAlert("danger", err.message || "Gagal memuat presensi.");
    }
  };

  function initBulanInputs(tanggalWib) {
    var ym = (tanggalWib || "").slice(0, 7) || new Date().toISOString().slice(0, 7);
    var riwBulan = document.getElementById("prs-riwayat-bulan");
    if (riwBulan && !riwBulan.value) riwBulan.value = ym;
    var kTgl = document.getElementById("kendala-tanggal");
    if (kTgl && !kTgl.value) kTgl.value = tanggalWib || new Date().toISOString().slice(0, 10);
    var anBulan = document.getElementById("analisis-bulan");
    if (anBulan && !anBulan.value) anBulan.value = ym;
  }

  function renderPresensiHeaderInfo(cfg) {
    var shift = cfg.shiftSaya || {};
    var h = cfg.hariIni || {};
    var elShift = document.getElementById("prs-shift-info");
    if (elShift) {
      elShift.innerHTML =
        '<div class="d-flex flex-wrap gap-2 align-items-center">' +
          '<span class="badge bg-primary-subtle text-primary-emphasis border"><i class="bi bi-geo-alt-fill me-1"></i>' + escapeHtml(shift.namaLokasi || "-") + "</span>" +
          '<span class="badge bg-success-subtle text-success-emphasis border"><i class="bi bi-clock me-1"></i>Shift ' + escapeHtml(shift.namaShift || "Reguler") + " (" + escapeHtml(shift.jamMasuk) + " - " + escapeHtml(shift.jamPulang) + ")</span>" +
          '<span class="badge bg-info-subtle text-info-emphasis border">Toleransi: ' + Number(shift.toleransiAbsen || 30) + " mnt</span>" +
          (h.isLibur ? '<span class="badge bg-danger"><i class="bi bi-calendar-x me-1"></i>Hari Libur: ' + escapeHtml(h.keteranganLibur) + "</span>" : "") +
        "</div>";
    }
  }

  function populateLokasiSelect(lokasiList, shiftSaya) {
    var sel = document.getElementById("prs-lokasi-select");
    if (!sel) return;
    var defaultName = String((shiftSaya && shiftSaya.namaLokasi) || "").trim().toUpperCase();
    sel.innerHTML = lokasiList.map(function (l) {
      var selected = l.nama_lokasi.toUpperCase() === defaultName ? " selected" : "";
      return '<option value="' + escapeHtml(l.lokasi_id) + '"' + selected + ">" +
        escapeHtml(l.nama_lokasi) + " (Radius " + Number(l.radius_meter || 100) + " m)</option>";
    }).join("");
  }

  function renderTodayPresensiStatus(hariIni) {
    var box = document.getElementById("prs-today-status");
    if (!box) return;
    var recs = (hariIni && hariIni.recordsHariIni) || [];
    if (recs.length === 0) {
      box.innerHTML = '<div class="text-muted small"><i class="bi bi-info-circle me-1"></i>Belum ada catatan presensi hari ini (' + escapeHtml((hariIni && hariIni.tanggalWib) || "") + ").</div>";
      return;
    }
    box.innerHTML = recs.map(function (r) {
      var badgeCls = r.jenis === "Absen Masuk" ? "bg-success" : r.jenis === "Absen Pulang" ? "bg-primary" : "bg-warning text-dark";
      return (
        '<div class="d-flex justify-content-between align-items-center py-2 border-bottom small">' +
          '<div><span class="badge ' + badgeCls + ' me-2">' + escapeHtml(r.jenis) + '</span><strong>' + escapeHtml(r.jam) + ' WIB</strong>' +
          '<div class="text-muted" style="font-size:0.75rem;">' + escapeHtml(r.status_lokasi) + (r.keterangan && r.keterangan !== "-" ? " &bull; " + escapeHtml(r.keterangan) : "") + "</div></div>" +
          '<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill"></i></span>' +
        "</div>"
      );
    }).join("");
  }

  window.onJenisPresensiChange = function () {
    var jenis = document.getElementById("prs-jenis").value;
    var isBebas = ["Dinas Luar", "Izin", "Sakit", "Cuti"].indexOf(jenis) !== -1;
    var ketLabel = document.getElementById("prs-ket-label");
    var ketInput = document.getElementById("prs-keterangan");
    if (ketLabel) {
      ketLabel.innerHTML = isBebas
        ? 'Keterangan / Alasan <span class="text-danger">* (Wajib untuk ' + escapeHtml(jenis) + ")</span>"
        : "Keterangan (Opsional)";
    }
    if (ketInput) {
      ketInput.required = isBebas;
    }
    updateLokasiPreview();
  };

  window.refreshGpsLocation = function (logOnError) {
    var gpsBox = document.getElementById("prs-gps-status");
    if (!gpsBox) return;
    if (!navigator.geolocation) {
      gpsState = { lat: null, lng: null, acc: null, error: "Browser tidak mendukung GPS." };
      gpsBox.innerHTML = '<span class="text-danger"><i class="bi bi-exclamation-triangle-fill me-1"></i>Browser tidak mendukung Geolocation GPS.</span>';
      if (logOnError) logClientAbsenError("GPS_UNSUPPORTED", "Browser perangkat tidak mendukung geolocation.");
      return;
    }

    gpsBox.innerHTML = '<span class="text-primary"><span class="spinner-border spinner-border-sm me-1"></span>Mengambil titik koordinat GPS...</span>';
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        gpsState = {
          lat: Number(pos.coords.latitude.toFixed(7)),
          lng: Number(pos.coords.longitude.toFixed(7)),
          acc: Math.round(pos.coords.accuracy || 0),
          error: ""
        };
        updateLokasiPreview();
      },
      function (err) {
        var codeMap = { 1: "GPS_DENIED", 2: "GPS_UNAVAILABLE", 3: "GPS_TIMEOUT" };
        var msgMap = {
          1: "Izin lokasi GPS ditolak pengguna. Aktifkan izin Lokasi pada browser/HP Anda.",
          2: "Sinyal GPS tidak tersedia saat ini.",
          3: "Waktu tunggu pencarian GPS habis (timeout)."
        };
        var kode = codeMap[err.code] || "GPS_ERROR";
        var msg = msgMap[err.code] || err.message || "Gagal mengambil GPS.";
        gpsState = { lat: null, lng: null, acc: null, error: msg };
        gpsBox.innerHTML = '<span class="text-danger"><i class="bi bi-geo-alt-fill me-1"></i>' + escapeHtml(msg) + "</span>";
        if (logOnError !== false) {
          logClientAbsenError(kode, msg);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  function updateLokasiPreview() {
    var gpsBox = document.getElementById("prs-gps-status");
    if (!gpsBox || gpsState.lat === null) return;

    var sel = document.getElementById("prs-lokasi-select");
    var lokasiList = (presensiConfig && presensiConfig.lokasiList) || [];
    var target = lokasiList.find(function (l) { return sel && l.lokasi_id === sel.value; }) || lokasiList[0];
    var batasAcc = Number((presensiConfig && presensiConfig.pengaturan && presensiConfig.pengaturan.BATAS_AKURASI_GPS_METER) || 100);
    var jenis = document.getElementById("prs-jenis") ? document.getElementById("prs-jenis").value : "Absen Masuk";
    var isBebas = ["Dinas Luar", "Izin", "Sakit", "Cuti"].indexOf(jenis) !== -1;

    var html =
      '<div class="small"><strong>Koordinat:</strong> ' + gpsState.lat + ", " + gpsState.lng +
      ' &bull; <strong>Akurasi:</strong> <span class="' + (gpsState.acc > batasAcc ? "text-danger fw-bold" : "text-success fw-bold") + '">' + gpsState.acc + " m</span></div>";

    if (target) {
      var dist = calcHaversine(gpsState.lat, gpsState.lng, Number(target.latitude), Number(target.longitude));
      var inRadius = dist <= Number(target.radius_meter || 100);
      html +=
        '<div class="small mt-1"><strong>Jarak ke ' + escapeHtml(target.nama_lokasi) + ":</strong> " +
        '<span class="badge ' + (isBebas ? "bg-info text-dark" : inRadius ? "bg-success" : "bg-danger") + '">' +
        dist + " m" + (isBebas ? " (Bebas Lokasi)" : inRadius ? " (Dalam Radius)" : " (Di Luar Radius " + target.radius_meter + " m)") +
        "</span></div>";
    }
    gpsBox.innerHTML = html;
  }

  window.startSelfieCamera = async function () {
    var video = document.getElementById("prs-video");
    var preview = document.getElementById("prs-photo-preview");
    var btnCapture = document.getElementById("btn-capture-foto");
    var btnStop = document.getElementById("btn-stop-kamera");
    if (!video) return;

    try {
      window.stopSelfieCamera();
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      video.srcObject = cameraStream;
      video.classList.remove("d-none");
      if (preview) preview.classList.add("d-none");
      if (btnCapture) btnCapture.classList.remove("d-none");
      if (btnStop) btnStop.classList.remove("d-none");
    } catch (err) {
      var msg = "Kamera gagal dibuka: " + (err.message || "Izin kamera ditolak.");
      showPresensiAlert("warning", msg);
      logClientAbsenError("CAMERA_ERROR", msg);
    }
  };

  window.captureSelfiePhoto = function () {
    var video = document.getElementById("prs-video");
    var preview = document.getElementById("prs-photo-preview");
    if (!video || !video.videoWidth) return;

    var canvas = document.createElement("canvas");
    var maxW = 480;
    var scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    var ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    capturedFotoBase64 = canvas.toDataURL("image/jpeg", 0.72);

    if (preview) {
      preview.src = capturedFotoBase64;
      preview.classList.remove("d-none");
    }
    window.stopSelfieCamera();
  };

  window.stopSelfieCamera = function () {
    if (cameraStream) {
      cameraStream.getTracks().forEach(function (t) { t.stop(); });
      cameraStream = null;
    }
    var video = document.getElementById("prs-video");
    var btnCapture = document.getElementById("btn-capture-foto");
    var btnStop = document.getElementById("btn-stop-kamera");
    if (video) { video.srcObject = null; video.classList.add("d-none"); }
    if (btnCapture) btnCapture.classList.add("d-none");
    if (btnStop) btnStop.classList.add("d-none");
  };

  window.handleFotoFileFallback = function (input) {
    var file = input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement("canvas");
        var maxW = 480;
        var scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        capturedFotoBase64 = canvas.toDataURL("image/jpeg", 0.72);
        var preview = document.getElementById("prs-photo-preview");
        if (preview) {
          preview.src = capturedFotoBase64;
          preview.classList.remove("d-none");
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  function showPresensiAlert(type, htmlMsg) {
    var el = document.getElementById("prs-alert");
    if (!el) return;
    el.className = "alert alert-" + type + " py-2 small";
    el.innerHTML = htmlMsg;
    el.classList.remove("d-none");
  }

  window.submitPresensiForm = async function (e) {
    e.preventDefault();
    var btn = document.getElementById("btn-submit-presensi");
    var jenis = document.getElementById("prs-jenis").value;
    var lokasiId = document.getElementById("prs-lokasi-select") ? document.getElementById("prs-lokasi-select").value : "";
    var keterangan = (document.getElementById("prs-keterangan").value || "").trim();
    var isBebas = ["Dinas Luar", "Izin", "Sakit", "Cuti"].indexOf(jenis) !== -1;

    if (!isBebas && gpsState.lat === null) {
      var msg = gpsState.error || "Titik GPS belum didapatkan. Klik Refresh GPS terlebih dahulu.";
      showPresensiAlert("danger", escapeHtml(msg));
      logClientAbsenError("GPS_NOT_READY", msg, { jenisAbsen: jenis });
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Mengirim Presensi...';

    try {
      var res = await window.ApiClient.post("/api/presensi/checkin", {
        jenis: jenis,
        lokasiId: lokasiId,
        latitude: gpsState.lat,
        longitude: gpsState.lng,
        akurasiGps: gpsState.acc || 0,
        keterangan: keterangan,
        fotoBase64: capturedFotoBase64
      });

      if (!res || !res.success) {
        showPresensiAlert("danger", '<i class="bi bi-x-circle-fill me-1"></i>' + escapeHtml((res && res.message) || "Presensi gagal dicatat."));
      } else {
        showPresensiAlert(
          "success",
          '<div class="fw-bold mb-1"><i class="bi bi-check-circle-fill me-1"></i>' + escapeHtml(res.message) + "</div>" +
          '<div class="fst-italic">' + escapeHtml(res.pesanSukses || "") + "</div>"
        );
        capturedFotoBase64 = "";
        var preview = document.getElementById("prs-photo-preview");
        if (preview) preview.classList.add("d-none");
        document.getElementById("prs-keterangan").value = "";
        if (typeof triggerConfetti === "function") triggerConfetti();
        window.loadPresensiPage(true);
      }
    } catch (err) {
      showPresensiAlert("danger", escapeHtml(err.message || "Gagal terhubung ke server."));
      logClientAbsenError("NETWORK_ERROR", err.message || "Gagal kirim presensi", { jenisAbsen: jenis });
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-fingerprint me-1"></i>Kirim Presensi Sekarang';
    }
  };

  window.loadRiwayatPresensi = async function () {
    var tbody = document.getElementById("prs-riwayat-tbody");
    if (!tbody) return;
    var bulan = (document.getElementById("prs-riwayat-bulan") && document.getElementById("prs-riwayat-bulan").value) || "";
    var scope = (document.getElementById("prs-riwayat-scope") && document.getElementById("prs-riwayat-scope").value) || "me";
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Memuat riwayat presensi...</td></tr>';

    try {
      var res = await window.ApiClient.get("/api/presensi/riwayat?bulan=" + encodeURIComponent(bulan) + "&scope=" + encodeURIComponent(scope));
      var items = (res && res.items) || [];
      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Belum ada data presensi pada periode ini.</td></tr>';
        return;
      }
      tbody.innerHTML = items.map(function (r) {
        var badge = r.jenis === "Absen Masuk" ? "bg-success" : r.jenis === "Absen Pulang" ? "bg-primary" : r.jenis === "Dinas Luar" ? "bg-info text-dark" : "bg-warning text-dark";
        var fotoLink = r.url_foto && r.url_foto !== "-"
          ? (r.url_foto.indexOf("data:image/") === 0
              ? '<img src="' + r.url_foto + '" alt="Selfie" style="width:36px;height:36px;object-fit:cover;border-radius:6px;">'
              : '<a href="' + sanitizeUrl(r.url_foto.indexOf("/api/") === 0 ? window.ApiClient.getBaseUrl() + r.url_foto : r.url_foto) + '" target="_blank" class="btn btn-outline-secondary btn-sm py-0 px-2">Foto</a>')
          : "-";
        return (
          "<tr>" +
            '<td class="text-nowrap">' + escapeHtml(r.tanggal) + "</td>" +
            '<td class="fw-semibold">' + escapeHtml(r.nama) + '<div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(r.id_pegawai) + "</div></td>" +
            '<td><span class="badge ' + badge + '">' + escapeHtml(r.jenis) + "</span></td>" +
            '<td class="fw-bold text-nowrap">' + escapeHtml(r.jam) + "</td>" +
            '<td class="small">' + escapeHtml(r.status_lokasi) + "</td>" +
            '<td class="small">' + escapeHtml(r.keterangan || "-") + "</td>" +
            '<td class="text-center">' + fotoLink + "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.submitKendalaForm = async function (e) {
    e.preventDefault();
    var alertEl = document.getElementById("kendala-alert");
    var tgl = document.getElementById("kendala-tanggal").value;
    var jenis = document.getElementById("kendala-jenis").value;
    var ket = document.getElementById("kendala-ket").value.trim();
    try {
      var res = await window.ApiClient.post("/api/presensi/kendala", {
        tanggalKejadian: tgl,
        jenisKendala: jenis,
        keterangan: ket
      });
      alertEl.className = "alert py-2 small " + (res.success ? "alert-success" : "alert-danger");
      alertEl.textContent = res.message || "Tersimpan";
      alertEl.classList.remove("d-none");
      if (res.success) {
        document.getElementById("kendala-ket").value = "";
        window.loadKendalaSaya();
      }
    } catch (err) {
      alertEl.className = "alert alert-danger py-2 small";
      alertEl.textContent = err.message;
      alertEl.classList.remove("d-none");
    }
  };

  window.loadKendalaSaya = async function () {
    var tbody = document.getElementById("kendala-list-tbody");
    if (!tbody) return;
    try {
      var res = await window.ApiClient.get("/api/presensi/kendala");
      var items = (res && res.items) || [];
      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Belum ada laporan kendala absen.</td></tr>';
        return;
      }
      tbody.innerHTML = items.map(function (k) {
        var stBadge = k.status_proses === "Disetujui" ? "bg-success" : k.status_proses === "Ditolak" ? "bg-danger" : "bg-warning text-dark";
        return (
          "<tr>" +
            '<td class="text-nowrap">' + escapeHtml(k.tanggal_kejadian) + "</td>" +
            '<td class="fw-semibold">' + escapeHtml(k.nama_tampil || k.id_pegawai) + "</td>" +
            "<td>" + escapeHtml(k.jenis_kendala) + "</td>" +
            '<td class="small">' + escapeHtml(k.keterangan || "-") + "</td>" +
            '<td><span class="badge ' + stBadge + '">' + escapeHtml(k.status_proses) + "</span></td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-danger py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  // ==========================================================================
  // LAPORAN ANALISIS ABSEN PEGAWAI + CETAK RESMI DINAS (BERSIH TANPA BYOH TM)
  // ==========================================================================

  window.loadAnalisisAbsen = async function () {
    var bulanEl = document.getElementById("analisis-bulan");
    if (bulanEl && !bulanEl.value) {
      var now = new Date();
      bulanEl.value = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    }
    var bulan = (bulanEl && bulanEl.value) || "";
    var unit = (document.getElementById("analisis-unit") && document.getElementById("analisis-unit").value) || "";

    var kpiEl = document.getElementById("analisis-kpi-row");
    var tbody = document.getElementById("analisis-table-tbody");
    if (kpiEl) kpiEl.innerHTML = '<div class="col-12 text-muted small">Menganalisis data presensi pegawai...</div>';
    if (tbody) tbody.innerHTML = '<tr><td colspan="14" class="text-center text-muted py-4">Memuat laporan analisis...</td></tr>';

    try {
      var res = await window.ApiClient.get(
        "/api/presensi/analisis?bulan=" + encodeURIComponent(bulan) + "&unit=" + encodeURIComponent(unit)
      );
      if (!res || !res.success) {
        if (kpiEl) kpiEl.innerHTML = '<div class="col-12"><div class="alert alert-danger py-2 small">' + escapeHtml((res && res.message) || "Gagal memuat analisis") + "</div></div>";
        return;
      }
      lastAnalisisData = res;
      renderAnalisisDashboard(res);
    } catch (err) {
      if (kpiEl) kpiEl.innerHTML = '<div class="col-12"><div class="alert alert-danger py-2 small">' + escapeHtml(err.message) + "</div></div>";
    }
  };

  function renderAnalisisDashboard(data) {
    var r = data.ringkasan || {};
    var kpiEl = document.getElementById("analisis-kpi-row");
    var kpis = [
      { label: "Hari Kerja Efektif", val: data.hariKerjaEfektif + " hr", color: "#0f766e" },
      { label: "Rata-rata Kehadiran", val: r.rataRataKehadiran + "%", color: "#0284c7" },
      { label: "Skor Disiplin Tim", val: r.rataRataSkor + "/100", color: "#15803d" },
      { label: "Total Terlambat", val: r.totalTerlambat + "x", color: "#d97706" },
      { label: "Dinas Luar / Izin-Sakit", val: r.totalDinasLuar + " / " + r.totalIzinSakitCuti, color: "#7c3aed" },
      { label: "Kendala / Error Absen", val: r.totalKendala + " / " + r.totalErrorAbsen, color: "#dc2626" }
    ];

    if (kpiEl) {
      kpiEl.innerHTML = kpis.map(function (k) {
        return (
          '<div class="col-6 col-md-4 col-xl-2">' +
            '<div class="stat-card h-100" style="border-left:4px solid ' + k.color + ';">' +
              '<div class="text-muted" style="font-size:0.72rem;font-weight:600;">' + escapeHtml(k.label) + "</div>" +
              '<div class="fs-5 fw-bold mt-1" style="color:' + k.color + ';">' + escapeHtml(k.val) + "</div>" +
            "</div>" +
          "</div>"
        );
      }).join("");
    }

    // Populate unit filter options once if empty
    var unitSel = document.getElementById("analisis-unit");
    if (unitSel && unitSel.options.length <= 1 && Array.isArray(data.analisisUnit)) {
      data.analisisUnit.forEach(function (u) {
        var opt = document.createElement("option");
        opt.value = u.unit;
        opt.textContent = u.unit + " (" + u.jumlahStaf + ")";
        unitSel.appendChild(opt);
      });
    }

    // Top Disiplin & Perlu Pembinaan
    var topEl = document.getElementById("analisis-top-disiplin");
    if (topEl) {
      topEl.innerHTML = (data.topDisiplin || []).length
        ? data.topDisiplin.map(function (p, i) {
            return (
              '<div class="d-flex justify-content-between align-items-center py-2 border-bottom small">' +
                '<div><span class="badge bg-success me-2">#' + (i + 1) + '</span><strong>' + escapeHtml(p.nama) + '</strong>' +
                '<div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(p.unitPenempatan) + " &bull; Rata masuk " + escapeHtml(p.rataRataMasuk) + "</div></div>" +
                '<span class="badge bg-success-subtle text-success-emphasis border fw-bold">Skor ' + p.skorDisiplin + "</span>" +
              "</div>"
            );
          }).join("")
        : '<div class="text-muted small">Belum ada data kehadiran di bulan ini.</div>';
    }

    var binEl = document.getElementById("analisis-perlu-pembinaan");
    if (binEl) {
      binEl.innerHTML = (data.perluPembinaan || []).length
        ? data.perluPembinaan.map(function (p) {
            return (
              '<div class="d-flex justify-content-between align-items-center py-2 border-bottom small">' +
                '<div><strong>' + escapeHtml(p.nama) + '</strong>' +
                '<div class="text-muted" style="font-size:0.72rem;">Telat: ' + p.terlambat + "x &bull; Tdk Pulang: " + p.tidakAbsenPulang + "x &bull; Alpa: " + p.alpa + " hr</div></div>" +
                '<span class="badge bg-danger">' + escapeHtml(p.kategori) + " (" + p.skorDisiplin + ")</span>" +
              "</div>"
            );
          }).join("")
        : '<div class="text-success small"><i class="bi bi-check-circle me-1"></i>Tidak ada pegawai dalam kategori perlu pembinaan pada periode ini.</div>';
    }

    // Analisis per Unit (Bar Chart)
    var unitBox = document.getElementById("analisis-unit-bars");
    if (unitBox) {
      unitBox.innerHTML = (data.analisisUnit || []).map(function (u) {
        var col = u.rataSkor >= 85 ? "#0f766e" : u.rataSkor >= 70 ? "#0284c7" : "#ea580c";
        return (
          '<div class="mb-2">' +
            '<div class="d-flex justify-content-between small mb-1">' +
              '<span class="fw-semibold text-truncate">' + escapeHtml(u.unit) + " (" + u.jumlahStaf + " staf)</span>" +
              '<span class="fw-bold" style="color:' + col + ';">Skor ' + u.rataSkor + "/100</span>" +
            "</div>" +
            '<div class="progress" style="height:8px;"><div class="progress-bar" style="width:' + u.rataSkor + "%;background:" + col + ';"></div></div>' +
          "</div>"
        );
      }).join("") || '<div class="text-muted small">Belum ada data unit.</div>';
    }

    // Kop Surat Resmi Dinas (Hanya tampil saat print!)
    var p = data.pengaturan || {};
    var kopEl = document.getElementById("print-kop-resmi");
    if (kopEl) {
      kopEl.innerHTML =
        '<div style="text-align:center;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:14px;">' +
          '<div style="font-size:13pt;font-weight:700;">' + escapeHtml(p.PEMDA_NAMA || "PEMERINTAH KABUPATEN SINTANG") + "</div>" +
          '<div style="font-size:13pt;font-weight:700;">' + escapeHtml(p.DINAS_NAMA || "DINAS KESEHATAN") + "</div>" +
          '<div style="font-size:15pt;font-weight:800;">' + escapeHtml(p.NAMA_INSTANSI || "UPTD PUSKESMAS MENSIKU") + "</div>" +
          '<div style="font-size:9pt;">' + escapeHtml(p.ALAMAT_INSTANSI || "") + "</div>" +
          '<div style="font-size:8.5pt;">' + escapeHtml(p.KONTAK_INSTANSI || "") + "</div>" +
        "</div>" +
        '<div style="text-align:center;margin-bottom:12px;">' +
          '<div style="font-size:11.5pt;font-weight:700;text-decoration:underline;">LAPORAN ANALISIS PRESENSI &amp; KEDISIPLINAN PEGAWAI</div>' +
          '<div style="font-size:9.5pt;">Periode Bulan: ' + escapeHtml(data.bulan) + " &bull; Hari Kerja Efektif: " + data.hariKerjaEfektif + " Hari</div>" +
        "</div>";
    }

    var ttdEl = document.getElementById("print-ttd-resmi");
    if (ttdEl) {
      var todayStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
      ttdEl.innerHTML =
        '<div style="display:flex;justify-content:flex-end;margin-top:26px;">' +
          '<div style="width:270px;text-align:center;font-size:10pt;">' +
            "<div>" + escapeHtml(p.KOTA_TTD || "Binjai Hulu") + ", " + escapeHtml(todayStr) + "</div>" +
            '<div style="font-weight:700;">' + escapeHtml(p.JABATAN_PIMPINAN || "Kepala UPTD Puskesmas Mensiku") + "</div>" +
            '<div style="height:64px;"></div>' +
            '<div style="font-weight:700;text-decoration:underline;">' + escapeHtml(p.NAMA_PIMPINAN || "") + "</div>" +
            "<div>" + escapeHtml(p.PANGKAT_PIMPINAN || "") + "</div>" +
            "<div>" + escapeHtml(p.NIP_PIMPINAN || "") + "</div>" +
          "</div>" +
        "</div>";
    }

    // Tabel Analisis Lengkap
    var tbody = document.getElementById("analisis-table-tbody");
    if (tbody) {
      var list = data.perPegawai || [];
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="14" class="text-center text-muted py-4">Tidak ada data pegawai untuk filter ini.</td></tr>';
        return;
      }
      tbody.innerHTML = list.map(function (row, idx) {
        var katBadge =
          row.kategori === "Sangat Baik" ? "bg-success" :
          row.kategori === "Baik" ? "bg-primary" :
          row.kategori === "Perlu Pembinaan" ? "bg-warning text-dark" : "bg-danger";
        return (
          "<tr>" +
            '<td class="text-center">' + (idx + 1) + "</td>" +
            '<td class="fw-semibold">' + escapeHtml(row.nama) + '<div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(row.idPegawai) + " &bull; " + escapeHtml(row.statusPegawai) + "</div></td>" +
            '<td class="small">' + escapeHtml(row.unitPenempatan) + "</td>" +
            '<td class="text-center fw-bold text-success">' + row.hadir + "</td>" +
            '<td class="text-center">' + row.tepatWaktu + "</td>" +
            '<td class="text-center ' + (row.terlambat > 0 ? "text-danger fw-bold" : "") + '">' + row.terlambat + (row.totalMenitTelat > 0 ? " (" + row.totalMenitTelat + "m)" : "") + "</td>" +
            '<td class="text-center text-nowrap">' + escapeHtml(row.rataRataMasuk) + "</td>" +
            '<td class="text-center">' + row.tidakAbsenPulang + "</td>" +
            '<td class="text-center">' + row.dinasLuar + "</td>" +
            '<td class="text-center">' + (row.izin + row.sakit + row.cuti) + "</td>" +
            '<td class="text-center ' + (row.alpa > 0 ? "text-danger fw-semibold" : "") + '">' + row.alpa + "</td>" +
            '<td class="text-center">' + row.kendalaCount + " / " + row.errorCount + "</td>" +
            '<td class="text-center fw-bold">' + row.skorDisiplin + "</td>" +
            '<td class="text-center"><span class="badge ' + katBadge + '">' + escapeHtml(row.kategori) + "</span></td>" +
          "</tr>"
        );
      }).join("");
    }
  }

  window.printLaporanResmiDinas = function () {
    document.body.classList.add("print-mode-analisis");
    window.print();
    setTimeout(function () {
      document.body.classList.remove("print-mode-analisis");
    }, 500);
  };

  window.exportAnalisisCsv = function () {
    if (!lastAnalisisData || !Array.isArray(lastAnalisisData.perPegawai)) return;
    var headers = [
      "No", "ID Pegawai", "Nama", "NIP", "Status", "Unit Penempatan", "Hadir", "Tepat Waktu",
      "Terlambat", "Total Menit Telat", "Rata-rata Masuk", "Tidak Absen Pulang", "Dinas Luar",
      "Izin", "Sakit", "Cuti", "Alpa", "Kendala", "Error Absen", "Kehadiran %", "Skor Disiplin", "Kategori"
    ];
    var esc = function (v) { return '"' + String(v === undefined || v === null ? "" : v).replace(/"/g, '""') + '"'; };
    var lines = [headers.map(esc).join(",")];
    lastAnalisisData.perPegawai.forEach(function (r, idx) {
      lines.push([
        idx + 1, r.idPegawai, r.nama, r.nip, r.statusPegawai, r.unitPenempatan,
        r.hadir, r.tepatWaktu, r.terlambat, r.totalMenitTelat, r.rataRataMasuk,
        r.tidakAbsenPulang, r.dinasLuar, r.izin, r.sakit, r.cuti, r.alpa,
        r.kendalaCount, r.errorCount, r.persenKehadiran, r.skorDisiplin, r.kategori
      ].map(esc).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Laporan_Analisis_Absen_" + (lastAnalisisData.bulan || "Mensiku") + ".csv";
    a.click();
  };
})();
