/**
 * Modul Laporan Analisis Presensi Pegawai & Log Riwayat Presensi
 * (Data bersumber real-time dari APK Presensi Android -> Cloudflare Workers + D1)
 * Mendukung Export CSV & Cetak Resmi Dinas (bersih tanpa label BYOH TM).
 */
(function () {
  var lastAnalisisData = null;

  window.loadRiwayatPresensi = async function () {
    var tbody = document.getElementById("prs-riwayat-tbody");
    if (!tbody) return;
    var bulanEl = document.getElementById("analisis-bulan");
    var bulan = (bulanEl && bulanEl.value) || "";
    var scope = (document.getElementById("prs-riwayat-scope") && document.getElementById("prs-riwayat-scope").value) || "me";
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Memuat log riwayat presensi...</td></tr>';

    try {
      var res = await window.ApiClient.get(
        "/api/presensi/riwayat?bulan=" + encodeURIComponent(bulan) + "&scope=" + encodeURIComponent(scope)
      );
      var items = (res && res.items) || [];
      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Belum ada catatan presensi pada periode ini.</td></tr>';
        return;
      }
      tbody.innerHTML = items.map(function (r) {
        var badge =
          r.jenis === "Absen Masuk" ? "bg-success" :
          r.jenis === "Absen Pulang" ? "bg-primary" :
          r.jenis === "Dinas Luar" ? "bg-info text-dark" : "bg-warning text-dark";
        var fotoLink = r.url_foto && r.url_foto !== "-"
          ? (r.url_foto.indexOf("data:image/") === 0
              ? '<img src="' + r.url_foto + '" alt="Selfie" style="width:36px;height:36px;object-fit:cover;border-radius:6px;">'
              : '<a href="' + sanitizeUrl(r.url_foto.indexOf("/api/") === 0 ? window.ApiClient.getBaseUrl() + r.url_foto : r.url_foto) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline-secondary btn-sm py-0 px-2">Foto</a>')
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

    window.loadRiwayatPresensi();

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
      topEl.innerHTML = (data.topDisiplin || []).length
        ? data.topDisiplin.map(function (p, i) {
            return (
              '<div class="d-flex justify-content-between align-items-center py-2 border-bottom small">' +
                '<div><span class="badge bg-success me-2">#' + (i + 1) + '</span><strong>' + escapeHtml(p.nama) + "</strong>" +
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
                '<div><strong>' + escapeHtml(p.nama) + "</strong>" +
                '<div class="text-muted" style="font-size:0.72rem;">Telat: ' + p.terlambat + "x &bull; Tdk Pulang: " + p.tidakAbsenPulang + "x &bull; Alpa: " + p.alpa + " hr</div></div>" +
                '<span class="badge bg-danger">' + escapeHtml(p.kategori) + " (" + p.skorDisiplin + ")</span>" +
              "</div>"
            );
          }).join("")
        : '<div class="text-success small"><i class="bi bi-check-circle me-1"></i>Tidak ada pegawai dalam kategori perlu pembinaan pada periode ini.</div>';
    }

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
