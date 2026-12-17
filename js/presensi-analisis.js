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

    var anBulan = document.getElementById("analisis-bulan");
    if (anBulan && !anBulan.value) anBulan.value = yyyy + "-" + mm;
  }

  // Dipanggil saat sidebar "Analisis Presensi" dibuka
  window.loadAnalisisAbsen = function () {
    initDefaultDates();
    window.loadMatriksBulanan();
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

  window.loadMonitoringRealtime = async function () {
    initDefaultDates();
    var tgl = (document.getElementById("rt-tanggal") && document.getElementById("rt-tanggal").value) || "";
    var tbody = document.getElementById("realtime-tbody");
    if (tbody) tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">Memuat monitoring realtime...</td></tr>';

    try {
      var res = await window.ApiClient.get("/api/presensi/monitoring-realtime?tanggal=" + encodeURIComponent(tgl));
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat monitoring realtime");
      lastRealtimeItems = res.items || [];
      window.renderMonitoringRealtimeFiltered();
    } catch (err) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="4" class="text-center text-danger py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.renderMonitoringRealtimeFiltered = function () {
    var tbody = document.getElementById("realtime-tbody");
    if (!tbody) return;
    var q = ((document.getElementById("rt-search") && document.getElementById("rt-search").value) || "").toLowerCase().trim();
    var list = lastRealtimeItems.filter(function (it) {
      if (!q) return true;
      return (it.nama + " " + it.jabatan + " " + it.unitPenempatan + " " + it.status).toLowerCase().indexOf(q) !== -1;
    });

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">Tidak ada pegawai yang cocok.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (it) {
      var badgeCls =
        it.color === "green" ? "bg-success" :
        it.color === "orange" ? "bg-warning text-dark" :
        it.color === "blue" ? "bg-info text-dark" :
        it.color === "gray" ? "bg-secondary" : "bg-danger";

      var selfieBtn = it.selfieUrl
        ? '<button type="button" class="btn btn-outline-info btn-sm py-0 px-2 fw-semibold" onclick="openSelfieModal(\'' +
          escapeHtml(it.selfieUrl).replace(/'/g, "\\'") + '\', \'' +
          escapeHtml(it.nama).replace(/'/g, "\\'") + '\', \'' +
          escapeHtml(it.detail || "").replace(/'/g, "\\'") + '\')"><i class="bi bi-image me-1"></i>Lihat</button>'
        : '<span class="text-muted">-</span>';

      return (
        "<tr>" +
          '<td><div class="d-flex align-items-center gap-2">' +
            renderMiniAvatar(it.fotoProfil, it.nama) +
            '<div><div class="fw-bold">' + escapeHtml(it.nama) + ' <span class="badge bg-light text-dark border" style="font-size:0.65rem;">' + escapeHtml(it.idShift) + "</span></div>" +
            '<div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(it.jabatan) + "</div>" +
            '<span class="badge bg-dark" style="font-size:0.65rem;">' + escapeHtml(it.unitPenempatan) + "</span></div></div></td>" +
          '<td class="text-center"><span class="badge ' + badgeCls + ' px-2 py-1">' + escapeHtml(it.status) + "</span></td>" +
          '<td class="small">' + escapeHtml(it.detail || "-") + "</td>" +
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
  // TAB 4: ANALISIS KEDISIPLINAN
  // ==========================================================================

  window.loadAnalisisKedisiplinan = async function () {
    initDefaultDates();
    var bulan = (document.getElementById("analisis-bulan") && document.getElementById("analisis-bulan").value) || "";
    var unit = (document.getElementById("analisis-unit") && document.getElementById("analisis-unit").value) || "";
    var kpiEl = document.getElementById("analisis-kpi-row");
    var tbody = document.getElementById("analisis-table-tbody");
    if (kpiEl) kpiEl.innerHTML = '<div class="col-12 text-muted small">Menganalisis kedisiplinan pegawai...</div>';

    try {
      var res = await window.ApiClient.get(
        "/api/presensi/analisis?bulan=" + encodeURIComponent(bulan) + "&unit=" + encodeURIComponent(unit)
      );
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat analisis");
      lastAnalisisData = res;
      renderAnalisisDashboard(res);
    } catch (err) {
      if (kpiEl) kpiEl.innerHTML = '<div class="col-12"><div class="alert alert-danger py-2 small">' + escapeHtml(err.message) + "</div></div>";
      if (tbody) tbody.innerHTML = "";
    }
  };

  function renderAnalisisDashboard(data) {
    var r = data.ringkasan || {};
    var kpiEl = document.getElementById("analisis-kpi-row");
    var kpis = [
      { label: "Hari Kerja Reguler", val: data.hariKerjaEfektif + " hr", color: "#0f766e" },
      { label: "Rata-rata Kehadiran", val: r.rataRataKehadiran + "%", color: "#0284c7" },
      { label: "Skor Disiplin Tim", val: r.rataRataSkor + "/100", color: "#15803d" },
      { label: "Total Terlambat", val: r.totalTerlambat + "x", color: "#d97706" },
      { label: "TL / DL / Izin-Sakit", val: (r.totalTugasLuar || 0) + " / " + (r.totalDinasLuar || 0) + " / " + (r.totalIzinSakitCuti || 0), color: "#7c3aed" },
      { label: "Kendala / Error Absen", val: r.totalKendala + " / " + r.totalErrorAbsen, color: "#dc2626" }
    ];

    if (kpiEl) {
      kpiEl.innerHTML = kpis.map(function (k) {
        return '<div class="col-6 col-md-4 col-xl-2"><div class="stat-card h-100" style="border-left:4px solid ' + k.color + ';">' +
          '<div class="text-muted" style="font-size:0.72rem;font-weight:600;">' + escapeHtml(k.label) + "</div>" +
          '<div class="fs-5 fw-bold mt-1" style="color:' + k.color + ';">' + escapeHtml(k.val) + "</div></div></div>";
      }).join("");
    }

    var unitSel = document.getElementById("analisis-unit");
    if (unitSel && unitSel.options.length <= 1 && Array.isArray(data.analisisUnit)) {
      data.analisisUnit.forEach(function (u) {
        var opt = document.createElement("option");
        opt.value = u.unit;
        opt.textContent = u.unit + " (" + u.jumlahStaf + ")";
        unitSel.appendChild(opt);
      });
    }

    var topEl = document.getElementById("analisis-top-disiplin");
    if (topEl) {
      topEl.innerHTML = (data.topDisiplin || []).map(function (p, i) {
        return '<div class="d-flex justify-content-between align-items-center py-2 border-bottom small">' +
          '<div><span class="badge bg-success me-2">#' + (i + 1) + "</span><strong>" + escapeHtml(p.nama) + "</strong>" +
          '<div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(p.unitPenempatan) + " &bull; Shift " + escapeHtml(p.idShift) + "</div></div>" +
          '<span class="badge bg-success-subtle text-success-emphasis border fw-bold">Skor ' + p.skorDisiplin + "</span></div>";
      }).join("") || '<div class="text-muted small">Belum ada data.</div>';
    }

    var binEl = document.getElementById("analisis-perlu-pembinaan");
    if (binEl) {
      binEl.innerHTML = (data.perluPembinaan || []).map(function (p) {
        return '<div class="d-flex justify-content-between align-items-center py-2 border-bottom small">' +
          '<div><strong>' + escapeHtml(p.nama) + '</strong><div class="text-muted" style="font-size:0.72rem;">Telat: ' + p.terlambat + "x &bull; Alpa: " + p.alpa + " hr</div></div>" +
          '<span class="badge bg-danger">' + escapeHtml(p.kategori) + " (" + p.skorDisiplin + ")</span></div>";
      }).join("") || '<div class="text-success small">Semua pegawai dalam kategori baik.</div>';
    }

    var unitBox = document.getElementById("analisis-unit-bars");
    if (unitBox) {
      unitBox.innerHTML = (data.analisisUnit || []).map(function (u) {
        var col = u.rataSkor >= 85 ? "#0f766e" : u.rataSkor >= 70 ? "#0284c7" : "#ea580c";
        return '<div class="mb-2"><div class="d-flex justify-content-between small mb-1"><span class="fw-semibold text-truncate">' + escapeHtml(u.unit) + " (" + u.jumlahStaf + ')</span><span class="fw-bold" style="color:' + col + ';">' + u.rataSkor + '/100</span></div>' +
          '<div class="progress" style="height:8px;"><div class="progress-bar" style="width:' + u.rataSkor + "%;background:" + col + ';"></div></div></div>';
      }).join("");
    }

    var kopEl = document.getElementById("print-kop-resmi");
    if (kopEl) kopEl.innerHTML = buildKopSuratHtml(data.pengaturan, "LAPORAN ANALISIS KEDISIPLINAN PEGAWAI", "Periode Bulan: " + data.bulan);
    var ttdEl = document.getElementById("print-ttd-resmi");
    if (ttdEl) ttdEl.innerHTML = buildTtdHtml(data.pengaturan);

    var tbody = document.getElementById("analisis-table-tbody");
    if (tbody) {
      tbody.innerHTML = (data.perPegawai || []).map(function (row, idx) {
        var katBadge = row.kategori === "Sangat Baik" ? "bg-success" : row.kategori === "Baik" ? "bg-primary" : row.kategori === "Perlu Pembinaan" ? "bg-warning text-dark" : "bg-danger";
        return "<tr>" +
          '<td class="text-center">' + (idx + 1) + "</td>" +
          '<td class="fw-semibold">' + escapeHtml(row.nama) + '<div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(row.idPegawai) + " &bull; Shift " + escapeHtml(row.idShift) + "</div></td>" +
          '<td class="small">' + escapeHtml(row.unitPenempatan) + "</td>" +
          '<td class="text-center fw-bold text-success">' + row.hadir + "</td>" +
          '<td class="text-center">' + row.tepatWaktu + "</td>" +
          '<td class="text-center ' + (row.terlambat > 0 ? "text-danger fw-bold" : "") + '">' + row.terlambat + "</td>" +
          '<td class="text-center text-nowrap">' + escapeHtml(row.rataRataMasuk) + "</td>" +
          '<td class="text-center">' + row.tidakAbsenPulang + "</td>" +
          '<td class="text-center">' + (row.tugasLuar || 0) + "</td>" +
          '<td class="text-center">' + row.dinasLuar + "</td>" +
          '<td class="text-center">' + (row.izin + row.sakit + row.cuti) + "</td>" +
          '<td class="text-center text-danger fw-semibold">' + row.alpa + "</td>" +
          '<td class="text-center fw-bold">' + row.skorDisiplin + "</td>" +
          '<td class="text-center"><span class="badge ' + katBadge + '">' + escapeHtml(row.kategori) + "</span></td>" +
          "</tr>";
      }).join("");
    }
  }

  window.printLaporanResmiDinas = function () {
    document.body.classList.add("print-mode-analisis");
    window.print();
    setTimeout(function () { document.body.classList.remove("print-mode-analisis"); }, 500);
  };

  window.exportAnalisisCsv = function () {
    if (!lastAnalisisData || !Array.isArray(lastAnalisisData.perPegawai)) return;
    var headers = ["No", "ID Pegawai", "Nama", "Shift", "Unit", "Hadir", "Tepat", "Telat", "Rata Masuk", "TL", "DL", "Izin", "Sakit", "Cuti", "Alpa", "Skor", "Kategori"];
    var esc = function (v) { return '"' + String(v === undefined || v === null ? "" : v).replace(/"/g, '""') + '"'; };
    var lines = [headers.map(esc).join(",")];
    lastAnalisisData.perPegawai.forEach(function (r, idx) {
      lines.push([idx + 1, r.idPegawai, r.nama, r.idShift, r.unitPenempatan, r.hadir, r.tepatWaktu, r.terlambat, r.rataRataMasuk, r.tugasLuar || 0, r.dinasLuar, r.izin, r.sakit, r.cuti, r.alpa, r.skorDisiplin, r.kategori].map(esc).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Analisis_Kedisiplinan_" + (lastAnalisisData.bulan || "Mensiku") + ".csv";
    a.click();
  };
})();
