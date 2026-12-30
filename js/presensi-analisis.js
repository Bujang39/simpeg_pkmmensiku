/**
 * Modul Rekapitulasi Matriks Bulanan (Shift R & PSM/LPSM), Ringkasan Periode + PDF Resmi
 * Ber-Kop Logo Pemda & Logo Puskesmas, Monitoring Realtime (+ Modal Foto Selfie),
 * & Analisis Kedisiplinan Pegawai (Terbuka untuk seluruh staf).
 */
(function () {
  var lastMatriksData = null;
  var lastRingkasanData = null;
  var lastRealtimeItems = [];
  var lastAnalisisData = null;
  var realtimeAutoTimer = null;

  function ensureRealtimeAutoRefresh() {
    if (realtimeAutoTimer) return;
    realtimeAutoTimer = setInterval(function () {
      var sec = document.getElementById("page-analisis");
      var pane = document.getElementById("tab-prs-realtime");
      if (!sec || sec.classList.contains("d-none")) return;
      if (pane && !pane.classList.contains("active") && !pane.classList.contains("show")) return;
      var rtTgl = document.getElementById("rt-tanggal");
      var now = new Date();
      var todayIso = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
      if (rtTgl && rtTgl.value && rtTgl.value !== todayIso) return;
      window.loadMonitoringRealtime(true);
    }, 30000);
  }

  function resolveDriveImg(raw) {
    var s = String(raw || "").trim();
    if (!s || s === "-") return "";
    if (s.indexOf("data:image/") === 0) return s;
    if (s.indexOf("/api/") === 0) return window.ApiClient.getBaseUrl() + s;
    var m = s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w600";
    if (s.indexOf("/") === -1 && s.length >= 15) return "https://drive.google.com/thumbnail?id=" + s + "&sz=w600";
    return s;
  }

  // Default clean vector SVG emblems (otomatis terganti jika URL Logo Pemda / Puskesmas diisi di Panel Admin)
  var DEFAULT_PEMDA_SVG =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110">' +
        '<path d="M50 5 L92 22 V60 C92 86 50 105 50 105 C50 105 8 86 8 60 V22 Z" fill="#0f766e" stroke="#ca8a04" stroke-width="5"/>' +
        '<circle cx="50" cy="48" r="18" fill="#fef08a"/>' +
        '<text x="50" y="54" text-anchor="middle" font-size="16" font-weight="bold" fill="#0f172a">STG</text>' +
        '<text x="50" y="84" text-anchor="middle" font-size="11" font-weight="bold" fill="#ffffff">SINTANG</text>' +
      "</svg>"
    );

  var DEFAULT_PKM_SVG =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
        '<polygon points="50,4 92,27 92,73 50,96 8,73 8,27" fill="#16a34a" stroke="#14532d" stroke-width="4"/>' +
        '<rect x="40" y="24" width="20" height="52" rx="4" fill="#ffffff"/>' +
        '<rect x="24" y="40" width="52" height="20" rx="4" fill="#ffffff"/>' +
      "</svg>"
    );

  function buildKopSuratHtml(pengaturan, judul, subJudul) {
    var p = pengaturan || {};
    var logoPemda = resolveDriveImg(p.LOGO_PEMDA_URL) || DEFAULT_PEMDA_SVG;
    var logoPkm = resolveDriveImg(p.LOGO_PUSKESMAS_URL) || DEFAULT_PKM_SVG;
    return (
      '<div class="kop-resmi-grid">' +
        '<div><img src="' + logoPemda + '" alt="Logo Pemda" class="kop-logo-img"></div>' +
        '<div style="text-align:center;">' +
          '<div style="font-size:12.5pt;font-weight:700;line-height:1.2;">' + escapeHtml(p.PEMDA_NAMA || "PEMERINTAH KABUPATEN SINTANG") + "</div>" +
          '<div style="font-size:12.5pt;font-weight:700;line-height:1.2;">' + escapeHtml(p.DINAS_NAMA || "DINAS KESEHATAN") + "</div>" +
          '<div style="font-size:14.5pt;font-weight:800;line-height:1.2;">' + escapeHtml(p.NAMA_INSTANSI || "UPTD PUSKESMAS MENSIKU") + "</div>" +
          '<div style="font-size:8.5pt;margin-top:2px;">' + escapeHtml(p.ALAMAT_INSTANSI || "") + "</div>" +
          '<div style="font-size:8pt;">' + escapeHtml(p.KONTAK_INSTANSI || "") + "</div>" +
        "</div>" +
        '<div><img src="' + logoPkm + '" alt="Logo Puskesmas" class="kop-logo-img"></div>' +
      "</div>" +
      '<div style="text-align:center;margin-bottom:12px;">' +
        '<div style="font-size:11.5pt;font-weight:800;text-decoration:underline;">' + escapeHtml(judul) + "</div>" +
        '<div style="font-size:9.5pt;">' + escapeHtml(subJudul) + "</div>" +
      "</div>"
    );
  }

  function buildTtdHtml(pengaturan) {
    var p = pengaturan || {};
    var todayStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    return (
      '<div style="display:flex;justify-content:flex-end;margin-top:26px;">' +
        '<div style="width:270px;text-align:center;font-size:10pt;">' +
          "<div>" + escapeHtml(p.KOTA_TTD || "Binjai Hulu") + ", " + escapeHtml(todayStr) + "</div>" +
          '<div style="font-weight:700;">' + escapeHtml(p.JABATAN_PIMPINAN || "Kepala UPTD Puskesmas Mensiku") + "</div>" +
          '<div style="height:64px;"></div>' +
          '<div style="font-weight:700;text-decoration:underline;">' + escapeHtml(p.NAMA_PIMPINAN || "MARYONO, A. Md. Kep") + "</div>" +
          "<div>" + escapeHtml(p.PANGKAT_PIMPINAN || "Penata Tk I / IIIc") + "</div>" +
          "<div>" + escapeHtml(p.NIP_PIMPINAN || "NIP. 19821115 200604 1 009") + "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderMiniAvatar(fotoUrl, nama) {
    var initials = (typeof getInitials === "function" ? getInitials(nama) : String(nama || "P").substring(0, 1).toUpperCase());
    if (fotoUrl) {
      return '<img src="' + sanitizeUrl(fotoUrl) + '" alt="" class="mini-avatar-sm" onerror="this.outerHTML=\'<span class=\\\'mini-avatar-sm\\\'>' + escapeHtml(initials) + '</span>\';">';
    }
    return '<span class="mini-avatar-sm">' + escapeHtml(initials) + "</span>";
  }

  function initDefaultDates() {
    var now = new Date();
    var yyyy = now.getFullYear();
    var mm = String(now.getMonth() + 1).padStart(2, "0");
    var dd = String(now.getDate()).padStart(2, "0");

    var mBulan = document.getElementById("mtx-bulan");
    var mTahun = document.getElementById("mtx-tahun");
    if (mBulan && !mBulan.dataset.init) { mBulan.value = mm; mBulan.dataset.init = "1"; }
    if (mTahun && !mTahun.dataset.init) { mTahun.value = String(yyyy); mTahun.dataset.init = "1"; }

    var rDari = document.getElementById("rng-dari");
    var rSampai = document.getElementById("rng-sampai");
    if (rDari && !rDari.value) rDari.value = yyyy + "-" + mm + "-01";
    if (rSampai && !rSampai.value) rSampai.value = yyyy + "-" + mm + "-" + dd;

    var rtTgl = document.getElementById("rt-tanggal");
    if (rtTgl && !rtTgl.value) rtTgl.value = yyyy + "-" + mm + "-" + dd;

    var anDari = document.getElementById("dis-dari");
    var anSampai = document.getElementById("dis-sampai");
    var anBulanCepat = document.getElementById("dis-bulan-cepat");
    if (anBulanCepat && !anBulanCepat.dataset.init) { anBulanCepat.value = mm; anBulanCepat.dataset.init = "1"; }
    if (anDari && !anDari.value) anDari.value = yyyy + "-" + mm + "-01";
    if (anSampai && !anSampai.value) {
      var lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
      anSampai.value = yyyy + "-" + mm + "-" + String(lastDay).padStart(2, "0");
    }
  }

  // Dipanggil saat sidebar "Analisis Presensi" dibuka (default tab: Dashboard Realtime)
  window.loadAnalisisAbsen = function () {
    initDefaultDates();
    window.loadMonitoringRealtime();
  };

  // ==========================================================================
  // TAB 1: MATRIKS BULANAN (DATANG & PULANG — SHIFT R & PSM / LPSM)
  // ==========================================================================

  window.loadMatriksBulanan = async function () {
    initDefaultDates();
    var bulan = (document.getElementById("mtx-bulan") && document.getElementById("mtx-bulan").value) || "12";
    var tahun = (document.getElementById("mtx-tahun") && document.getElementById("mtx-tahun").value) || "2026";
    var ym = tahun + "-" + bulan;
    var box = document.getElementById("matriks-table-container");
    if (box) box.innerHTML = '<div class="p-4 text-center text-muted small">Memuat matriks presensi ' + escapeHtml(ym) + "...</div>";

    try {
      var res = await window.ApiClient.get("/api/presensi/matriks?bulan=" + encodeURIComponent(ym));
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat matriks");
      lastMatriksData = res;
      renderMatriksTable(res);
    } catch (err) {
      if (box) box.innerHTML = '<div class="alert alert-danger m-3 small">' + escapeHtml(err.message) + "</div>";
    }
  };

  function renderMatriksTable(data) {
    var box = document.getElementById("matriks-table-container");
    if (!box) return;
    var days = data.days || [];
    var rows = data.rows || [];

    var hdrRow1 =
      '<th rowspan="2" class="sticky-col-1">No</th>' +
      '<th rowspan="2" class="sticky-col-2 text-start">Nama Pegawai</th>' +
      '<th rowspan="2" class="sticky-col-3">Shift</th>' +
      days.map(function (d) {
        var bg = (d.isWeekend || d.isHoliday) ? ' style="background:#e2e8f0;color:#475569;"' : "";
        return '<th colspan="2"' + bg + ">" + escapeHtml(d.dayName) + "<br>" + escapeHtml(d.shortDate) + "</th>";
      }).join("");

    var hdrRow2 = days.map(function (d) {
      var bg = (d.isWeekend || d.isHoliday) ? ' style="background:#e2e8f0;color:#475569;"' : "";
      return "<th" + bg + ">Datang</th><th" + bg + ">Pulang</th>";
    }).join("");

    var bodyHtml = rows.map(function (r) {
      var shiftBadge = r.idShift === "PSM"
        ? '<span class="shift-badge-psm">PSM</span>'
        : '<span class="shift-badge-r">R</span>';

      var cellsHtml = (r.cells || []).map(function (c) {
        var cls = "mtx-" + (c.color || "none");
        if (["TL", "DL", "IZIN", "SAKIT", "CUTI", "LPSM", "LIBUR"].indexOf(c.code) !== -1) {
          return '<td colspan="2" class="' + cls + '" title="' + escapeHtml(c.detail || c.label) + '">' + escapeHtml(c.label) + "</td>";
        }
        return (
          '<td class="' + cls + '" title="' + escapeHtml(c.detail || "") + '">' + escapeHtml(c.datang || "-") + "</td>" +
          '<td class="' + cls + '" title="' + escapeHtml(c.detail || "") + '">' + escapeHtml(c.pulang || "-") + "</td>"
        );
      }).join("");

      return (
        "<tr>" +
          '<td class="sticky-col-1 fw-bold">' + r.no + "</td>" +
          '<td class="sticky-col-2"><div class="d-flex align-items-center gap-2">' + renderMiniAvatar(r.fotoProfil, r.nama) + '<span class="fw-semibold text-truncate">' + escapeHtml(r.nama) + "</span></div></td>" +
          '<td class="sticky-col-3">' + shiftBadge + "</td>" +
          cellsHtml +
        "</tr>"
      );
    }).join("");

    box.innerHTML =
      '<table class="matriks-table">' +
        "<thead><tr>" + hdrRow1 + "</tr><tr>" + hdrRow2 + "</tr></thead>" +
        "<tbody>" + bodyHtml + "</tbody>" +
      "</table>";
  }

  window.exportMatriksExcel = function () {
    if (!lastMatriksData) return;
    var days = lastMatriksData.days || [];
    var rows = lastMatriksData.rows || [];
    var esc = function (v) { return '"' + String(v === undefined || v === null ? "" : v).replace(/"/g, '""') + '"'; };
    var hdr = ["No", "Nama Pegawai", "Shift"];
    days.forEach(function (d) {
      hdr.push(d.shortDate + " Datang");
      hdr.push(d.shortDate + " Pulang");
    });
    var lines = [hdr.map(esc).join(",")];
    rows.forEach(function (r) {
      var line = [r.no, r.nama, r.idShift];
      (r.cells || []).forEach(function (c) {
        if (["TL", "DL", "IZIN", "SAKIT", "CUTI", "LPSM", "LIBUR"].indexOf(c.code) !== -1) {
          line.push(c.label);
          line.push(c.label);
        } else {
          line.push(c.datang || "-");
          line.push(c.pulang || "-");
        }
      });
      lines.push(line.map(esc).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Matriks_Presensi_" + (lastMatriksData.bulan || "Mensiku") + ".csv";
    a.click();
  };

  // ==========================================================================
  // TAB 2: RINGKASAN PERIODE & CETAK PDF RESMI (KOP LOGO PEMDA + PUSKESMAS)
  // ==========================================================================

  window.loadRingkasanPeriode = async function () {
    initDefaultDates();
    var dari = document.getElementById("rng-dari").value;
    var sampai = document.getElementById("rng-sampai").value;
    var tbody = document.getElementById("ringkasan-tbody");
    if (tbody) tbody.innerHTML = '<tr><td colspan="11" class="text-center text-muted py-4">Memuat ringkasan periode...</td></tr>';

    try {
      var res = await window.ApiClient.get(
        "/api/presensi/ringkasan-periode?dari=" + encodeURIComponent(dari) + "&sampai=" + encodeURIComponent(sampai)
      );
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat ringkasan");
      lastRingkasanData = res;

      var kopEl = document.getElementById("ringkasan-kop-resmi");
      if (kopEl) {
        kopEl.innerHTML = buildKopSuratHtml(
          res.pengaturan,
          "REKAPITULASI PRESENSI PEGAWAI",
          "Periode: " + res.dari + " s/d " + res.sampai
        );
      }
      var ttdEl = document.getElementById("ringkasan-ttd-resmi");
      if (ttdEl) ttdEl.innerHTML = buildTtdHtml(res.pengaturan);

      tbody.innerHTML = (res.rows || []).map(function (r) {
        return (
          "<tr>" +
            '<td class="text-center">' + r.no + "</td>" +
            '<td class="fw-semibold">' + escapeHtml(r.nama) + "</td>" +
            "<td>" + escapeHtml(r.jabatan) + "</td>" +
            '<td class="text-center">' + escapeHtml(r.idShift) + "</td>" +
            '<td class="text-center fw-bold">' + r.hadir + "</td>" +
            '<td class="text-center">' + r.tl + "</td>" +
            '<td class="text-center">' + r.dl + "</td>" +
            '<td class="text-center">' + r.izin + "</td>" +
            '<td class="text-center">' + r.sakit + "</td>" +
            '<td class="text-center">' + r.cuti + "</td>" +
            '<td class="text-center fw-bold text-danger">' + r.alpa + "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="11" class="text-center text-danger py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.exportRingkasanExcel = function () {
    if (!lastRingkasanData) return;
    var esc = function (v) { return '"' + String(v === undefined || v === null ? "" : v).replace(/"/g, '""') + '"'; };
    var hdr = ["No", "Nama Pegawai", "Jabatan", "Shift", "Hadir", "TL", "DL", "Izin", "Sakit", "Cuti", "Alpa"];
    var lines = [hdr.map(esc).join(",")];
    (lastRingkasanData.rows || []).forEach(function (r) {
      lines.push([r.no, r.nama, r.jabatan, r.idShift, r.hadir, r.tl, r.dl, r.izin, r.sakit, r.cuti, r.alpa].map(esc).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Rekap_Presensi_" + lastRingkasanData.dari + "_sd_" + lastRingkasanData.sampai + ".csv";
    a.click();
  };

  window.printRingkasanPdfResmi = function () {
    document.body.classList.add("print-mode-ringkasan");
    window.print();
    setTimeout(function () { document.body.classList.remove("print-mode-ringkasan"); }, 500);
  };

  // ==========================================================================
  // TAB 3: MONITORING REALTIME (+ LIHAT FOTO SELFIE MODAL)
  // ==========================================================================

  window.loadMonitoringRealtime = async function (silent) {
    initDefaultDates();
    ensureRealtimeAutoRefresh();
    var tgl = (document.getElementById("rt-tanggal") && document.getElementById("rt-tanggal").value) || "";
    var tbody = document.getElementById("realtime-tbody");
    if (tbody && !silent) tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-4">Memuat dashboard realtime...</td></tr>';

    try {
      var res = await window.ApiClient.get("/api/presensi/monitoring-realtime?tanggal=" + encodeURIComponent(tgl));
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat monitoring realtime");
      lastRealtimeItems = res.items || [];

      var s = res.summary || {};
      var kpiEl = document.getElementById("realtime-kpi-row");
      if (kpiEl) {
        var cards = [
          { label: "PEGAWAI AKTIF", val: s.pegawaiAktif || 0, bg: "linear-gradient(135deg,#0284c7,#0369a1)" },
          { label: "SUDAH ABSEN MASUK", val: s.sudahAbsenMasuk || 0, bg: "linear-gradient(135deg,#0d9488,#0f766e)" },
          { label: "HADIR LENGKAP", val: s.hadirLengkap || 0, bg: "linear-gradient(135deg,#16a34a,#15803d)" },
          { label: "TL / DINAS LUAR", val: s.tlDl || 0, bg: "linear-gradient(135deg,#9333ea,#7e22ce)" },
          { label: "IZIN / SAKIT / CUTI", val: s.izinSakitCuti || 0, bg: "linear-gradient(135deg,#f59e0b,#d97706)" },
          { label: "ALPA / BELUM LENGKAP", val: s.alpaBelumLengkap || 0, bg: "linear-gradient(135deg,#dc2626,#b91c1c)" }
        ];
        kpiEl.innerHTML = cards.map(function (c) {
          return '<div class="col-6 col-md-4 col-xl-2"><div class="kpi-solid-card h-100" style="background:' + c.bg + ';">' +
            '<div class="kpi-solid-label">' + escapeHtml(c.label) + '</div><div class="kpi-solid-val">' + c.val + "</div></div></div>";
        }).join("");
      }
      var metaEl = document.getElementById("rt-update-meta");
      if (metaEl) metaEl.textContent = "Tanggal: " + res.tanggal + " • Diperbarui: " + (res.updateWib || "-") + " WIB";

      window.renderMonitoringRealtimeFiltered();
    } catch (err) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="9" class="text-center text-danger py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.renderMonitoringRealtimeFiltered = function () {
    var tbody = document.getElementById("realtime-tbody");
    if (!tbody) return;
    var q = ((document.getElementById("rt-search") && document.getElementById("rt-search").value) || "").toLowerCase().trim();
    var list = lastRealtimeItems.filter(function (it) {
      if (!q) return true;
      return (it.nama + " " + it.jabatan + " " + it.unitPenempatan + " " + it.status + " " + (it.detail || "")).toLowerCase().indexOf(q) !== -1;
    });

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-4">Tidak ada pegawai yang cocok.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (it) {
      var badgeCls =
        it.color === "green" ? "bg-success" :
        it.color === "orange" ? "bg-warning text-dark" :
        it.color === "blue" ? "bg-info text-dark" :
        it.color === "gray" ? "bg-secondary" : "bg-danger";

      var jarakHtml = '<span class="text-muted">-</span>';
      var showDist = Boolean(
        it.hasGpsDistance ||
        (it.datang && it.datang !== "-" && ["TL", "DL", "IZIN", "SAKIT", "CUTI"].indexOf(it.code) === -1)
      );
      if (showDist) {
        var dAwal = Number(it.jarakMasuk || 0);
        var dNow = (it.jarakTerkini !== undefined && it.jarakTerkini !== null) ? Number(it.jarakTerkini) : dAwal;
        var rBatas = Number(it.radiusBatas || 200);
        var isOut = (it.inRadius === false) || (dNow > rBatas);
        var tipText = (isOut ? "DI LUAR RADIUS" : "Di dalam radius") +
          " (batas " + rBatas + " m) • Jarak awal masuk: " + dAwal + " m" +
          (it.updatedJamGps ? " • Update GPS: " + it.updatedJamGps + " WIB" : "");

        if (isOut) {
          var durLabel = it.outDurationMin > 0 ? " (" + it.outDurationMin + " mnt)" : "";
          jarakHtml =
            '<span class="fw-bold text-danger" title="' + escapeHtml(tipText) + '">' +
              '<i class="bi bi-exclamation-circle-fill me-1"></i>' + escapeHtml(String(dNow)) + " m" +
            "</span>" +
            '<div class="text-danger fw-bold" style="font-size:0.65rem;line-height:1.15;">Luar Radius' + escapeHtml(durLabel) + "</div>";
        } else {
          var subAwal = (it.code === "BELUM_LENGKAP" && dNow !== dAwal)
            ? '<div class="text-muted" style="font-size:0.64rem;line-height:1.15;">Awal: ' + escapeHtml(String(dAwal)) + " m</div>"
            : "";
          jarakHtml =
            '<span class="fw-bold text-primary" title="' + escapeHtml(tipText) + '">' + escapeHtml(String(dNow)) + " m</span>" +
            subAwal;
        }
      }

      var rawKoord = String(it.koordinatGps || "").trim();
      var koordHtml = '<span class="text-muted">-</span>';
      if (rawKoord && rawKoord !== "-" && rawKoord.indexOf(",") !== -1) {
        var mapsUrl = "https://www.google.com/maps?q=" + encodeURIComponent(rawKoord.replace(/\s+/g, ""));
        koordHtml = '<a href="' + mapsUrl + '" target="_blank" rel="noopener" class="text-decoration-none small font-monospace" title="Buka titik lokasi di Google Maps">' +
          '<i class="bi bi-geo-alt-fill text-danger me-1"></i>' + escapeHtml(rawKoord) + "</a>";
      }

      var detText = String(it.detail || "-");
      var isGpsAlert = detText.toLowerCase().indexOf("keluar radius") !== -1 || detText.toLowerCase().indexOf("gps mati") !== -1;
      var detailHtml = isGpsAlert
        ? '<span class="text-danger fw-semibold"><i class="bi bi-exclamation-triangle-fill me-1"></i>' + escapeHtml(detText) + "</span>"
        : escapeHtml(detText);

      var selfieBtn = it.selfieUrl
        ? '<button type="button" class="btn btn-outline-info btn-sm py-0 px-2 fw-semibold" onclick="openSelfieModal(\'' +
          escapeHtml(it.selfieUrl).replace(/'/g, "\\'") + '\', \'' +
          escapeHtml(it.nama).replace(/'/g, "\\'") + '\', \'' +
          escapeHtml(detText).replace(/'/g, "\\'") + '\')"><i class="bi bi-image me-1"></i>Lihat</button>'
        : '<span class="text-muted">-</span>';

      return (
        "<tr>" +
          '<td class="text-center fw-semibold">' + it.no + "</td>" +
          '<td><div class="d-flex align-items-center gap-2">' +
            renderMiniAvatar(it.fotoProfil, it.nama) +
            '<div><div class="fw-bold">' + escapeHtml(it.nama) + ' <span class="badge bg-light text-dark border" style="font-size:0.65rem;">' + escapeHtml(it.idShift) + "</span></div>" +
            '<div class="text-muted" style="font-size:0.71rem;">' + escapeHtml(it.jabatan) + ' <span class="badge bg-dark ms-1" style="font-size:0.62rem;">' + escapeHtml(it.unitPenempatan) + "</span></div></div></div></td>" +
          '<td class="text-center text-nowrap fw-semibold">' + escapeHtml(it.datang || "-") + "</td>" +
          '<td class="text-center text-nowrap">' + jarakHtml + "</td>" +
          '<td class="text-center text-nowrap">' + koordHtml + "</td>" +
          '<td class="text-center text-nowrap fw-semibold">' + escapeHtml(it.pulang || "-") + "</td>" +
          '<td class="text-center"><span class="badge ' + badgeCls + ' px-2 py-1">' + escapeHtml(it.status) + "</span></td>" +
          '<td class="small">' + detailHtml + "</td>" +
          '<td class="text-center">' + selfieBtn + "</td>" +
        "</tr>"
      );
    }).join("");
  };

  window.openSelfieModal = function (url, nama, detail) {
    var img = document.getElementById("selfie-modal-img");
    var title = document.getElementById("selfie-modal-title");
    var det = document.getElementById("selfie-modal-detail");
    if (title) title.textContent = "Foto Selfie: " + nama;
    if (img) img.src = resolveDriveImg(url);
    if (det) det.textContent = detail || "";
    var modalEl = document.getElementById("selfiePreviewModal");
    if (modalEl && window.bootstrap) {
      new window.bootstrap.Modal(modalEl).show();
    }
  };

  // ==========================================================================
  // TAB 4: MONITORING KEDISIPLINAN & KETERLAMBATAN (+ RINCIAN PER PEGAWAI & PDF)
  // ==========================================================================

  var selectedRincianPegawai = null;

  function formatMenitJam(menit) {
    var m = Number(menit) || 0;
    if (m <= 0) return "0 mnt";
    if (m < 60) return m + " mnt";
    var j = Math.floor(m / 60);
    var sisa = m % 60;
    return m + " mnt (" + j + "j " + sisa + "m)";
  }

  window.onFilterCepatBulanDisiplin = function () {
    var mo = document.getElementById("dis-bulan-cepat").value;
    var yr = (document.getElementById("dis-dari").value || "2026").slice(0, 4) || "2026";
    var lastDay = new Date(Number(yr), Number(mo), 0).getDate();
    document.getElementById("dis-dari").value = yr + "-" + mo + "-01";
    document.getElementById("dis-sampai").value = yr + "-" + mo + "-" + String(lastDay).padStart(2, "0");
    window.loadAnalisisKedisiplinan();
  };

  window.setDisiplinHariIni = function () {
    var now = new Date();
    var iso = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    document.getElementById("dis-dari").value = iso;
    document.getElementById("dis-sampai").value = iso;
    window.loadAnalisisKedisiplinan();
  };

  window.loadAnalisisKedisiplinan = async function () {
    initDefaultDates();
    var dari = (document.getElementById("dis-dari") && document.getElementById("dis-dari").value) || "";
    var sampai = (document.getElementById("dis-sampai") && document.getElementById("dis-sampai").value) || "";
    var kpiEl = document.getElementById("analisis-kpi-row");
    var tbody = document.getElementById("analisis-table-tbody");
    if (kpiEl) kpiEl.innerHTML = '<div class="col-12 text-muted small">Menganalisis kedisiplinan pegawai...</div>';
    if (tbody) tbody.innerHTML = '<tr><td colspan="12" class="text-center text-muted py-4">Memuat data kedisiplinan...</td></tr>';

    try {
      var res = await window.ApiClient.get(
        "/api/presensi/analisis?dari=" + encodeURIComponent(dari) + "&sampai=" + encodeURIComponent(sampai)
      );
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat analisis");
      lastAnalisisData = res;
      renderAnalisisDashboard(res);
    } catch (err) {
      if (kpiEl) kpiEl.innerHTML = '<div class="col-12"><div class="alert alert-danger py-2 small">' + escapeHtml(err.message) + "</div></div>";
      if (tbody) tbody.innerHTML = "";
    }
  };

  function renderEvaluasiCharts(data) {
    var r = data.ringkasan || {};
    var distEl = document.getElementById("dis-chart-distribusi");
    var unitEl = document.getElementById("dis-chart-unit");

    if (distEl) {
      var segs = [
        { label: "Tepat Waktu", val: Number(r.totalTepatWaktu || 0), color: "#16a34a" },
        { label: "Terlambat", val: Number(r.totalTerlambat || 0), color: "#f59e0b" },
        { label: "TL / Dinas Luar", val: Number(r.totalTugasLuar || 0) + Number(r.totalDinasLuar || 0), color: "#0284c7" },
        { label: "Izin / Sakit / Cuti", val: Number(r.totalIzinSakitCuti || 0), color: "#7c3aed" },
        { label: "Alpa / Belum Lengkap", val: Number(r.totalAlpa || 0), color: "#dc2626" }
      ];
      var totalAll = segs.reduce(function (acc, s) { return acc + s.val; }, 0) || 1;
      var radius = 44, circ = 2 * Math.PI * radius;
      var offset = 0;
      var circles = segs.map(function (s) {
        var frac = s.val / totalAll;
        var dash = frac * circ;
        var html = '<circle cx="58" cy="58" r="' + radius + '" fill="none" stroke="' + s.color + '" stroke-width="18" stroke-dasharray="' + dash.toFixed(2) + " " + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '"/>';
        offset += dash;
        return html;
      }).join("");

      var legendHtml = segs.map(function (s) {
        var pct = Math.round((s.val / totalAll) * 100);
        return '<div class="d-flex justify-content-between align-items-center mb-1" style="font-size:0.78rem;">' +
          '<span class="d-flex align-items-center gap-2"><span style="width:10px;height:10px;border-radius:3px;background:' + s.color + ';display:inline-block;"></span>' + escapeHtml(s.label) + "</span>" +
          '<strong>' + s.val + ' <span class="text-muted fw-normal">(' + pct + "%)</span></strong></div>";
      }).join("");

      distEl.innerHTML =
        '<div class="d-flex align-items-center gap-3 flex-wrap">' +
          '<svg width="116" height="116" viewBox="0 0 116 116" style="transform:rotate(-90deg);flex-shrink:0;">' +
            '<circle cx="58" cy="58" r="' + radius + '" fill="none" stroke="#e2e8f0" stroke-width="18"/>' +
            circles +
          "</svg>" +
          '<div class="flex-grow-1" style="min-width:170px;">' +
            '<div class="mb-2 small"><strong>Rata-rata Skor Disiplin:</strong> <span class="badge bg-primary">' + (r.rataRataSkor || 0) + ' / 100</span> &bull; <strong>Kehadiran:</strong> ' + (r.rataRataKehadiran || 0) + "%</div>" +
            legendHtml +
          "</div>" +
        "</div>";
    }

    if (unitEl) {
      var units = (data.unitRekap || []).slice(0, 10);
      if (!units.length) {
        unitEl.innerHTML = '<div class="text-muted small py-2">Belum ada statistik unit penempatan.</div>';
      } else {
        unitEl.innerHTML = units.map(function (u) {
          var col = u.rataRataSkor >= 80 ? "#16a34a" : u.rataRataSkor >= 50 ? "#0284c7" : "#dc2626";
          return '<div class="mb-2">' +
            '<div class="d-flex justify-content-between align-items-center" style="font-size:0.76rem;">' +
              '<span class="fw-semibold text-truncate" style="max-width:65%;">' + escapeHtml(u.unit) + ' <span class="text-muted fw-normal">(' + u.jumlahStaf + " staf)</span></span>" +
              '<span class="fw-bold" style="color:' + col + ';">Skor ' + u.rataRataSkor + " &bull; Hadir " + u.totalHadir + " &bull; Telat " + u.totalTerlambat + "x</span>" +
            "</div>" +
            '<div class="eval-unit-bar-track mt-1"><div class="eval-unit-bar-fill" style="width:' + Math.max(4, u.rataRataSkor) + "%;background:" + col + ';"></div></div>' +
          "</div>";
        }).join("");
      }
    }
  }

  function renderTopAndBottom10(data) {
    var topBody = document.getElementById("dis-top10-tbody");
    var botBody = document.getElementById("dis-bottom10-tbody");
    var topList = data.top10Best || [];
    var botList = data.top10Bottom || [];

    if (topBody) {
      topBody.innerHTML = topList.length
        ? topList.map(function (x, i) {
            var isc = (x.izin || 0) + (x.sakit || 0) + (x.cuti || 0);
            var medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : String(i + 1);
            return "<tr>" +
              '<td class="text-center fw-bold">' + medal + "</td>" +
              '<td><div class="fw-bold">' + escapeHtml(x.nama) + '</div><div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(x.jabatan) + " &bull; " + escapeHtml(x.unitPenempatan) + "</div></td>" +
              '<td class="text-center">' + escapeHtml(x.idShift) + "</td>" +
              '<td class="text-center fw-bold text-success">' + x.tepatWaktu + "</td>" +
              '<td class="text-center">' + x.terlambat + "x</td>" +
              '<td class="text-center">' + (x.totalMenitTelat > 0 ? formatMenitJam(x.totalMenitTelat) : "0") + "</td>" +
              '<td class="text-center">' + (x.tlDlTotal || 0) + "</td>" +
              '<td class="text-center">' + isc + "</td>" +
              '<td class="text-center">' + x.alpa + "</td>" +
              '<td class="text-center"><span class="badge bg-success">' + x.skorDisiplin + "</span></td>" +
            "</tr>";
          }).join("")
        : '<tr><td colspan="10" class="text-center text-muted py-2">Belum ada data.</td></tr>';
    }

    if (botBody) {
      botBody.innerHTML = botList.length
        ? botList.map(function (x, i) {
            var isc = (x.izin || 0) + (x.sakit || 0) + (x.cuti || 0);
            var catatan = [];
            if (x.alpa > 0) catatan.push("Alpa " + x.alpa + " hr");
            if (x.terlambat > 0) catatan.push("Telat " + x.terlambat + "x (" + x.totalMenitTelat + " mnt)");
            if (isc > 0) catatan.push("I/S/C " + isc + " hr");
            if (!catatan.length) catatan.push("Perlu peningkatan kehadiran");
            return "<tr>" +
              '<td class="text-center fw-bold text-danger">' + (i + 1) + "</td>" +
              '<td><div class="fw-bold">' + escapeHtml(x.nama) + '</div><div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(x.jabatan) + " &bull; " + escapeHtml(x.unitPenempatan) + "</div></td>" +
              '<td class="text-center">' + escapeHtml(x.idShift) + "</td>" +
              '<td class="text-center">' + x.tepatWaktu + "</td>" +
              '<td class="text-center fw-semibold text-warning-emphasis">' + x.terlambat + "x</td>" +
              '<td class="text-center text-danger fw-semibold">' + (x.totalMenitTelat > 0 ? formatMenitJam(x.totalMenitTelat) : "0") + "</td>" +
              '<td class="text-center">' + (x.tlDlTotal || 0) + "</td>" +
              '<td class="text-center">' + isc + "</td>" +
              '<td class="text-center fw-bold text-danger">' + x.alpa + "</td>" +
              '<td class="text-center"><span class="badge bg-danger">' + x.skorDisiplin + "</span></td>" +
              '<td class="small text-danger fw-semibold">' + escapeHtml(catatan.join(" • ")) + "</td>" +
            "</tr>";
          }).join("")
        : '<tr><td colspan="11" class="text-center text-muted py-2">Belum ada data evaluasi.</td></tr>';
    }
  }

  function renderUnifiedTransparencyLogs(data) {
    var errs = data.errorLogs || [];
    var knds = data.kendalaList || [];
    var auds = data.auditLogs || [];
    var errSum = data.errorSummaryByCode || [];

    var badgesEl = document.getElementById("dis-logs-badges");
    if (badgesEl) {
      badgesEl.innerHTML =
        '<span class="badge bg-danger">Error Absen: ' + errs.length + "</span>" +
        '<span class="badge bg-warning text-dark">Kendala: ' + knds.length + "</span>" +
        '<span class="badge bg-primary">Audit Log: ' + auds.length + "</span>";
    }

    var errPillsEl = document.getElementById("dis-err-summary-pills");
    if (errPillsEl) {
      errPillsEl.innerHTML = errSum.length
        ? errSum.map(function (s) {
            return '<span class="badge bg-danger-subtle text-danger-emphasis border" style="font-size:0.7rem;">' + escapeHtml(s.kode) + ": " + s.jumlah + "</span>";
          }).join("")
        : '<span class="badge bg-success-subtle text-success-emphasis border" style="font-size:0.7rem;">0 Error</span>';
    }

    var errBody = document.getElementById("dis-error-logs-tbody");
    if (errBody) {
      errBody.innerHTML = errs.length
        ? errs.map(function (e) {
            return "<tr>" +
              '<td class="text-nowrap small">' + escapeHtml(e.waktu) + "</td>" +
              '<td class="fw-semibold">' + escapeHtml(e.namaPegawai) + ' <span class="text-muted small">(' + escapeHtml(e.idPegawai) + ")</span></td>" +
              '<td><span class="badge bg-danger">' + escapeHtml(e.kodeError) + "</span></td>" +
              '<td class="small">' + escapeHtml(e.pesanError) + "</td>" +
              '<td class="text-center"><span class="badge ' + (e.statusPenanganan === "Selesai" ? "bg-success" : "bg-warning text-dark") + '">' + escapeHtml(e.statusPenanganan) + "</span></td>" +
            "</tr>";
          }).join("")
        : '<tr><td colspan="5" class="text-center text-muted py-2">Tidak ada Log Error Absen pada periode ini.</td></tr>';
    }

    var kndBody = document.getElementById("dis-kendala-logs-tbody");
    if (kndBody) {
      kndBody.innerHTML = knds.length
        ? knds.map(function (k) {
            var cls = k.statusProses === "Disetujui" ? "bg-success" : k.statusProses === "Ditolak" ? "bg-danger" : "bg-warning text-dark";
            return "<tr>" +
              '<td class="text-nowrap fw-semibold">' + escapeHtml(k.tanggalKejadian) + "</td>" +
              '<td class="fw-semibold">' + escapeHtml(k.namaPegawai) + ' <span class="text-muted small">(' + escapeHtml(k.idPegawai) + ")</span></td>" +
              '<td><span class="badge bg-info text-dark">' + escapeHtml(k.jenisKendala) + "</span></td>" +
              '<td class="small">' + escapeHtml(k.keterangan) + "</td>" +
              '<td class="text-center"><span class="badge ' + cls + '">' + escapeHtml(k.statusProses) + "</span>" + (k.diprosesOleh && k.diprosesOleh !== "-" ? '<div class="text-muted" style="font-size:0.68rem;">' + escapeHtml(k.diprosesOleh) + "</div>" : "") + "</td>" +
            "</tr>";
          }).join("")
        : '<tr><td colspan="5" class="text-center text-muted py-2">Tidak ada laporan kendala absen pada periode ini.</td></tr>';
    }

    var audBody = document.getElementById("dis-audit-logs-tbody");
    if (audBody) {
      audBody.innerHTML = auds.length
        ? auds.map(function (a) {
            return "<tr>" +
              '<td class="text-nowrap small">' + escapeHtml(a.waktu) + "</td>" +
              '<td class="fw-semibold small">' + escapeHtml(a.actorNama) + " (" + escapeHtml(a.actorId) + ")</td>" +
              '<td><span class="badge bg-secondary">' + escapeHtml(a.aksi) + "</span></td>" +
              '<td class="small">' + escapeHtml(a.detail) + "</td>" +
            "</tr>";
          }).join("")
        : '<tr><td colspan="4" class="text-center text-muted py-2">Tidak ada catatan audit log pada periode ini.</td></tr>';
    }
  }

  function renderAnalisisDashboard(data) {
    var r = data.ringkasan || {};
    var kpiEl = document.getElementById("analisis-kpi-row");
    var kpis = [
      { label: "TOTAL PEGAWAI", val: String(r.totalStaf || 0), bg: "linear-gradient(135deg,#0f2b5b,#1d4ed8)" },
      { label: "TOTAL HARI HADIR", val: String(r.totalHadir || 0), bg: "linear-gradient(135deg,#15803d,#16a34a)" },
      { label: "KEJADIAN TERLAMBAT", val: String(r.totalTerlambat || 0), bg: "linear-gradient(135deg,#d97706,#f59e0b)" },
      { label: "TOTAL MENIT TELAT", val: (r.totalMenitTelat || 0) + " mnt", bg: "linear-gradient(135deg,#c2410c,#ea580c)" },
      { label: "TOTAL ALPA", val: String(r.totalAlpa || 0), bg: "linear-gradient(135deg,#b91c1c,#dc2626)" },
      { label: "IZIN / SAKIT / CUTI", val: String(r.totalIzinSakitCuti || 0), bg: "linear-gradient(135deg,#0369a1,#0284c7)" }
    ];

    if (kpiEl) {
      kpiEl.innerHTML = kpis.map(function (k) {
        return '<div class="eval-kpi-mini" style="background:' + k.bg + ';">' +
          '<div class="lbl">' + escapeHtml(k.label) + "</div>" +
          '<div class="val">' + escapeHtml(k.val) + "</div></div>";
      }).join("");
    }

    var metaEl = document.getElementById("dis-periode-meta");
    if (metaEl) metaEl.textContent = "Periode: " + data.dari + " s/d " + data.sampai + " • Hari Kerja Efektif: " + (data.hariKerjaEfektif || 0) + " hr • Update: " + (data.updateWib || "-") + " WIB";

    var kopEl = document.getElementById("print-kop-resmi");
    if (kopEl) kopEl.innerHTML = buildKopSuratHtml(data.pengaturan, "LAPORAN ANALISIS & EVALUASI KEDISIPLINAN PEGAWAI", "Periode: " + data.dari + " s/d " + data.sampai + " • Hari Kerja Efektif: " + (data.hariKerjaEfektif || 0) + " Hari");
    var ttdEl = document.getElementById("print-ttd-resmi");
    if (ttdEl) ttdEl.innerHTML = buildTtdHtml(data.pengaturan);

    renderEvaluasiCharts(data);
    renderTopAndBottom10(data);
    renderUnifiedTransparencyLogs(data);
    window.renderKedisiplinanTable();
  }

  window.renderKedisiplinanTable = function () {
    var tbody = document.getElementById("analisis-table-tbody");
    if (!tbody || !lastAnalisisData) return;

    var q = ((document.getElementById("dis-search") && document.getElementById("dis-search").value) || "").toLowerCase().trim();
    var sortKey = (document.getElementById("dis-sort") && document.getElementById("dis-sort").value) || "telat_desc";
    var myId = (typeof currentUser !== "undefined" && currentUser && currentUser.idPegawai) ? currentUser.idPegawai : "";

    var list = (lastAnalisisData.perPegawai || []).filter(function (row) {
      if (!q) return true;
      return (row.nama + " " + row.idPegawai + " " + row.unitPenempatan + " " + row.idShift).toLowerCase().indexOf(q) !== -1;
    }).slice();

    list.sort(function (a, b) {
      if (sortKey === "alpa_desc") return b.alpa - a.alpa || b.totalMenitTelat - a.totalMenitTelat;
      if (sortKey === "tepat_desc") return b.tepatWaktu - a.tepatWaktu || a.alpa - b.alpa;
      if (sortKey === "nama_asc") return a.nama.localeCompare(b.nama);
      return b.totalMenitTelat - a.totalMenitTelat || b.terlambat - a.terlambat || b.alpa - a.alpa;
    });

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="12" class="text-center text-muted py-4">Tidak ada pegawai yang cocok.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (row) {
      var isMe = row.idPegawai === myId;
      var shiftHtml = row.idShift === "PSM" ? '<span class="shift-badge-psm">PSM</span>' : '<span class="shift-badge-r">R</span>';
      var telatKaliHtml = row.terlambat > 0
        ? '<span class="badge bg-warning text-dark">' + row.terlambat + "x</span>"
        : '<span class="text-muted">0</span>';
      var telatMntHtml = row.totalMenitTelat > 0
        ? '<span class="pill-telat-mnt">' + formatMenitJam(row.totalMenitTelat) + "</span>"
        : '<span class="text-muted">0 mnt</span>';
      var alpaHtml = row.alpa > 0
        ? '<span class="badge rounded-pill bg-danger">' + row.alpa + "</span>"
        : '<span class="text-muted">0</span>';

      return "<tr>" +
        '<td><div class="d-flex align-items-center gap-2">' + renderMiniAvatar(row.fotoProfil, row.nama) +
          '<div><div class="fw-bold">' + escapeHtml(row.nama) + (isMe ? ' <span class="badge bg-primary ms-1" style="font-size:0.65rem;">Anda</span>' : "") + "</div>" +
          '<div class="text-muted" style="font-size:0.71rem;">' + escapeHtml(row.jabatan) + ' <span class="badge bg-dark ms-1" style="font-size:0.62rem;">' + escapeHtml(row.unitPenempatan) + "</span></div></div></div></td>" +
        '<td class="text-center">' + shiftHtml + "</td>" +
        '<td class="text-center fw-bold text-success">' + row.tepatWaktu + "</td>" +
        '<td class="text-center">' + telatKaliHtml + "</td>" +
        '<td class="text-center">' + telatMntHtml + "</td>" +
        '<td class="text-center text-danger fw-semibold">' + (row.rataRataTelat > 0 ? row.rataRataTelat + " mnt" : "-") + "</td>" +
        '<td class="text-center">' + alpaHtml + "</td>" +
        '<td class="text-center">' + row.izin + "</td>" +
        '<td class="text-center">' + row.sakit + "</td>" +
        '<td class="text-center">' + row.cuti + "</td>" +
        '<td class="text-center fw-semibold">' + (row.tlDlTotal || 0) + "</td>" +
        '<td class="text-center no-print"><button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 fw-semibold" onclick="openRincianPegawaiModal(\'' + escapeHtml(row.idPegawai) + '\')"><i class="bi bi-eye me-1"></i>Rincian</button></td>' +
        "</tr>";
    }).join("");
  };

  window.openRincianPegawaiModal = function (idPegawai) {
    if (!lastAnalisisData) return;
    var row = (lastAnalisisData.perPegawai || []).find(function (p) { return p.idPegawai === idPegawai; });
    if (!row) return;
    selectedRincianPegawai = row;

    document.getElementById("rincian-modal-nama").textContent = row.nama + " (" + row.idPegawai + ")";
    document.getElementById("rincian-modal-sub").textContent =
      row.jabatan + " | Lokasi: " + row.unitPenempatan + " | Shift: " + row.idShift + " | Periode: " + lastAnalisisData.dari + " s/d " + lastAnalisisData.sampai;

    var isc = (row.izin || 0) + (row.sakit || 0) + (row.cuti || 0);
    document.getElementById("rincian-modal-stats").innerHTML =
      '<div class="col-6 col-md-3"><div class="rincian-stat-box" style="border-color:#16a34a;background:#f0fdf4;"><div class="small text-success fw-semibold">Tepat Waktu</div><div class="fs-5 fw-bold text-success">' + row.tepatWaktu + "</div></div></div>" +
      '<div class="col-6 col-md-3"><div class="rincian-stat-box" style="border-color:#eab308;background:#fefce8;"><div class="small text-warning-emphasis fw-semibold">Terlambat</div><div class="fs-6 fw-bold text-warning-emphasis">' + row.terlambat + "x (" + row.totalMenitTelat + " mnt)</div></div></div>" +
      '<div class="col-6 col-md-3"><div class="rincian-stat-box" style="border-color:#ef4444;background:#fef2f2;"><div class="small text-danger fw-semibold">Alpa</div><div class="fs-5 fw-bold text-danger">' + row.alpa + "</div></div></div>" +
      '<div class="col-6 col-md-3"><div class="rincian-stat-box" style="border-color:#3b82f6;background:#eff6ff;"><div class="small text-primary fw-semibold">Izin/Sakit/Cuti</div><div class="fs-5 fw-bold text-primary">' + isc + "</div></div></div>";

    var details = row.dailyDetails || [];
    document.getElementById("rincian-modal-tbody").innerHTML = details.length
      ? details.map(function (d) {
          var badgeCls =
            d.statusColor === "green" ? "bg-success" :
            d.statusColor === "warning" ? "bg-warning text-dark" :
            d.statusColor === "blue" ? "bg-primary" :
            d.statusColor === "orange" ? "bg-info text-dark" : "bg-danger";
          return "<tr>" +
            '<td class="text-nowrap fw-semibold">' + escapeHtml(d.tanggal) + "</td>" +
            '<td class="text-center text-nowrap">' + escapeHtml(d.jamMasuk) + "</td>" +
            '<td class="text-center text-nowrap">' + escapeHtml(d.jamPulang) + "</td>" +
            '<td class="text-center text-danger fw-semibold">' + (d.telatMenit > 0 ? "+" + d.telatMenit + " menit" : "-") + "</td>" +
            '<td class="text-center"><span class="badge ' + badgeCls + '">' + escapeHtml(d.statusLabel) + "</span></td>" +
            '<td class="small">' + escapeHtml(d.keterangan || "-") + "</td>" +
            "</tr>";
        }).join("")
      : '<tr><td colspan="6" class="text-center text-muted py-3">Tidak ada hari kerja dalam rentang tanggal ini.</td></tr>';

    var modalEl = document.getElementById("rincianPegawaiModal");
    if (modalEl && window.bootstrap) {
      new window.bootstrap.Modal(modalEl).show();
    }
  };

  window.printRincianPegawaiPdf = function () {
    if (!selectedRincianPegawai || !lastAnalisisData) return;
    var row = selectedRincianPegawai;
    var isc = (row.izin || 0) + (row.sakit || 0) + (row.cuti || 0);
    var printBox = document.getElementById("rincian-pdf-print-area");
    if (!printBox) return;

    var rowsHtml = (row.dailyDetails || []).map(function (d, i) {
      return "<tr>" +
        '<td style="text-align:center;">' + (i + 1) + "</td>" +
        "<td>" + escapeHtml(d.tanggal) + "</td>" +
        '<td style="text-align:center;">' + escapeHtml(d.jamMasuk) + "</td>" +
        '<td style="text-align:center;">' + escapeHtml(d.jamPulang) + "</td>" +
        '<td style="text-align:center;">' + (d.telatMenit > 0 ? "+" + d.telatMenit + " mnt" : "-") + "</td>" +
        '<td style="text-align:center;font-weight:700;">' + escapeHtml(d.statusLabel) + "</td>" +
        "<td>" + escapeHtml(d.keterangan || "-") + "</td>" +
        "</tr>";
    }).join("");

    printBox.innerHTML =
      buildKopSuratHtml(
        lastAnalisisData.pengaturan,
        "RINCIAN KEHADIRAN & KEDISIPLINAN PEGAWAI",
        "Periode: " + lastAnalisisData.dari + " s/d " + lastAnalisisData.sampai
      ) +
      '<div style="margin-bottom:10px;font-size:9.5pt;">' +
        "<strong>Nama:</strong> " + escapeHtml(row.nama) + " (" + escapeHtml(row.idPegawai) + ") &nbsp;|&nbsp; " +
        "<strong>Jabatan:</strong> " + escapeHtml(row.jabatan) + "<br>" +
        "<strong>Unit Tugas:</strong> " + escapeHtml(row.unitPenempatan) + " &nbsp;|&nbsp; <strong>Shift:</strong> " + escapeHtml(row.idShift) + "<br>" +
        "<strong>Ringkasan:</strong> Tepat Waktu: " + row.tepatWaktu + " | Terlambat: " + row.terlambat + "x (" + row.totalMenitTelat + " mnt) | TL/DL: " + (row.tlDlTotal || 0) + " | Izin/Sakit/Cuti: " + isc + " | Alpa: " + row.alpa +
      "</div>" +
      '<table><thead><tr><th>No</th><th>Tanggal</th><th>Jam Masuk</th><th>Jam Pulang</th><th>Terlambat</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>' +
      rowsHtml + "</tbody></table>" +
      buildTtdHtml(lastAnalisisData.pengaturan);

    document.body.classList.add("print-mode-rincian");
    window.print();
    setTimeout(function () { document.body.classList.remove("print-mode-rincian"); }, 500);
  };

  window.printLaporanResmiDinas = function () {
    document.body.classList.add("print-mode-analisis");
    window.print();
    setTimeout(function () { document.body.classList.remove("print-mode-analisis"); }, 500);
  };

  window.exportAnalisisCsv = function () {
    if (!lastAnalisisData || !Array.isArray(lastAnalisisData.perPegawai)) return;
    var headers = ["No", "ID Pegawai", "Nama", "Shift", "Unit", "Tepat Waktu", "Terlambat (Kali)", "Total Telat (Menit)", "Rata-rata Telat (Menit)", "Alpa", "Izin", "Sakit", "Cuti", "TL/DL"];
    var esc = function (v) { return '"' + String(v === undefined || v === null ? "" : v).replace(/"/g, '""') + '"'; };
    var lines = [headers.map(esc).join(",")];
    lastAnalisisData.perPegawai.forEach(function (r, idx) {
      lines.push([idx + 1, r.idPegawai, r.nama, r.idShift, r.unitPenempatan, r.tepatWaktu, r.terlambat, r.totalMenitTelat, r.rataRataTelat, r.alpa, r.izin, r.sakit, r.cuti, r.tlDlTotal || 0].map(esc).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Kedisiplinan_Pegawai_" + lastAnalisisData.dari + "_sd_" + lastAnalisisData.sampai + ".csv";
    a.click();
  };

  // Auto-refresh Dashboard Realtime setiap 60 detik saat tab aktif
  setInterval(function () {
    var pageEl = document.getElementById("page-analisis");
    var rtTab = document.getElementById("tab-prs-realtime");
    if (
      document.visibilityState === "visible" &&
      pageEl && !pageEl.classList.contains("d-none") &&
      rtTab && rtTab.classList.contains("active")
    ) {
      window.loadMonitoringRealtime();
    }
  }, 60000);
})();
