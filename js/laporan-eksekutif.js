/**
 * ============================================================================
 * MODUL LAPORAN ANALISIS & EVALUASI KEDISIPLINAN PEGAWAI (PDF EKSEKUTIF OTOMATIS)
 * UPTD Puskesmas Mensiku — Sumber Data Real-Time:
 *   Kedisiplinan + Unit Penempatan + Log Error + Verifikasi Kendala + Audit Log
 *   + Narasi Analisis & Rekomendasi Perbaikan Otomatis + Download File PDF
 * ============================================================================
 */
(function () {
  var lastExecData = null;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function fmtNum(n) {
    return (Number(n) || 0).toLocaleString("id-ID");
  }

  function fmtTanggalIndo(iso) {
    if (!iso || String(iso).length < 10) return String(iso || "-");
    var parts = String(iso).slice(0, 10).split("-");
    var months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    var mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return Number(parts[2]) + " " + months[mIdx] + " " + parts[0];
  }

  function fmtJamMenit(mnt) {
    var m = Number(mnt) || 0;
    if (m <= 0) return "0 mnt";
    if (m < 60) return m + " mnt";
    var j = Math.floor(m / 60);
    var s = m % 60;
    return j + "j " + s + "m";
  }

  function cleanNipLine(raw) {
    var s = String(raw || "19821115 200604 1 009").trim();
    s = s.replace(/^NIP\.?\s*/i, "").replace(/^NIP\.?\s*/i, "").trim();
    return "NIP. " + (s || "19821115 200604 1 009");
  }

  function initLapDates() {
    var now = new Date();
    var yyyy = now.getFullYear();
    var mm = String(now.getMonth() + 1).padStart(2, "0");
    var lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();

    var moEl = document.getElementById("lap-bulan");
    var yrEl = document.getElementById("lap-tahun");
    var dariEl = document.getElementById("lap-dari");
    var sampaiEl = document.getElementById("lap-sampai");

    if (moEl && !moEl.dataset.init) { moEl.value = mm; moEl.dataset.init = "1"; }
    if (yrEl && !yrEl.dataset.init) { yrEl.value = String(yyyy); yrEl.dataset.init = "1"; }
    if (dariEl && !dariEl.value) {
      var disDari = document.getElementById("dis-dari");
      dariEl.value = (disDari && disDari.value) || (yyyy + "-" + mm + "-01");
    }
    if (sampaiEl && !sampaiEl.value) {
      var disSampai = document.getElementById("dis-sampai");
      sampaiEl.value = (disSampai && disSampai.value) || (yyyy + "-" + mm + "-" + String(lastDay).padStart(2, "0"));
    }
  }

  window.onLapBulanTahunChange = function () {
    var mo = (document.getElementById("lap-bulan") && document.getElementById("lap-bulan").value) || "01";
    var yr = Number((document.getElementById("lap-tahun") && document.getElementById("lap-tahun").value) || new Date().getFullYear());
    var lastDay = new Date(yr, Number(mo), 0).getDate();
    document.getElementById("lap-dari").value = yr + "-" + mo + "-01";
    document.getElementById("lap-sampai").value = yr + "-" + mo + "-" + String(lastDay).padStart(2, "0");
    window.loadLaporanEksekutifPdf();
  };

  var cachedLogoDataUrls = { pemda: "", pkm: "" };

  function resolveDriveImgLocal(raw) {
    var s = String(raw || "").trim();
    if (!s || s === "-") return "";
    if (s.indexOf("data:image/") === 0) return s;
    if (s.indexOf("/api/") === 0) return window.ApiClient.getBaseUrl() + s;
    var m = s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w600";
    if (s.indexOf("/") === -1 && s.length >= 15) return "https://drive.google.com/thumbnail?id=" + s + "&sz=w600";
    return s;
  }

  async function ensureKopLogosBase64(peng) {
    var p = peng || {};
    var pemdaUrl = resolveDriveImgLocal(p.LOGO_PEMDA_URL) || "https://drive.google.com/thumbnail?id=1MMyYiqmaJeUzWpU3dzAIk_EqDmSlqDuJ&sz=w600";
    var pkmUrl = resolveDriveImgLocal(p.LOGO_PUSKESMAS_URL) || "https://drive.google.com/thumbnail?id=1yyqfPXkwpG8QMqOmwyYv7c7jRulJEzcr&sz=w600";
    var fetchOne = async function (u) {
      if (!u) return "";
      if (u.indexOf("data:image/") === 0) return u;
      try {
        var r = await window.ApiClient.get("/api/foto-proxy?url=" + encodeURIComponent(u));
        return (r && r.success && r.dataUrl) ? r.dataUrl : u;
      } catch (e) {
        return u;
      }
    };
    if (!cachedLogoDataUrls.pemda) cachedLogoDataUrls.pemda = await fetchOne(pemdaUrl);
    if (!cachedLogoDataUrls.pkm) cachedLogoDataUrls.pkm = await fetchOne(pkmUrl);
    return cachedLogoDataUrls;
  }

  window.loadLaporanEksekutifPdf = async function () {
    initLapDates();
    var dari = document.getElementById("lap-dari").value;
    var sampai = document.getElementById("lap-sampai").value;
    var preview = document.getElementById("lap-exec-preview");
    if (preview) {
      preview.innerHTML = '<div class="text-center text-muted py-5"><div class="spinner-border spinner-border-sm me-2"></div>Menyusun narasi &amp; data Laporan Analisis Kedisiplinan (' + esc(dari) + " s/d " + esc(sampai) + ")...</div>";
    }
    try {
      var res = await window.ApiClient.get(
        "/api/presensi/analisis?dari=" + encodeURIComponent(dari) + "&sampai=" + encodeURIComponent(sampai)
      );
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat data laporan analisis.");
      lastExecData = res;
      await ensureKopLogosBase64(res.pengaturan);
      window.renderLaporanEksekutifPreview();
    } catch (err) {
      if (preview) preview.innerHTML = '<div class="alert alert-danger small">' + esc(err.message) + "</div>";
    }
  };

  function buildExecutiveReportHtml(data, extraCatatan) {
    var r = data.ringkasan || {};
    var peng = data.pengaturan || {};
    var units = data.unitRekap || [];
    var top10 = data.top10Best || [];
    var bot10 = data.top10Bottom || [];
    var allPeg = data.perPegawai || [];
    var errs = data.errorLogs || [];
    var errSum = data.errorSummaryByCode || [];
    var knds = data.kendalaList || [];
    var auds = data.auditLogs || [];

    var totalStaf = Number(r.totalStaf || allPeg.length || 0);
    var hke = Number(data.hariKerjaEfektif || 0);
    var rataSkor = Number(r.rataRataSkor || 0);
    var rataHadirPct = Number(r.rataRataKehadiran || 0);
    var totHadir = Number(r.totalHadir || 0);
    var totTepat = Number(r.totalTepatWaktu || 0);
    var totTelat = Number(r.totalTerlambat || 0);
    var totMenitTelat = Number(r.totalMenitTelat || 0);
    var totTlDl = Number(r.totalTugasLuar || 0) + Number(r.totalDinasLuar || 0);
    var totIsc = Number(r.totalIzinSakitCuti || 0);
    var totAlpa = Number(r.totalAlpa || 0);

    var distTotal = totTepat + totTelat + totTlDl + totIsc + totAlpa || 1;
    var pct = function (v) { return Math.round((v / distTotal) * 100); };
    var alpaPct = pct(totAlpa);

    // 1. Narasi Ringkasan Eksekutif
    var evaluasiUmum =
      rataSkor >= 85
        ? "Capaian ini mencerminkan tingkat kedisiplinan institusi yang sangat baik dan konsisten, namun pemantauan berkelanjutan tetap diperlukan untuk menjaga standar mutu pelayanan."
        : rataSkor >= 65
        ? "Capaian ini tergolong cukup baik, namun masih menyisakan ruang perbaikan pada ketepatan jam masuk dan kelengkapan pencatatan absensi pulang."
        : "Kondisi ini menunjukkan perlunya evaluasi menyeluruh, baik dari sisi kepatuhan sumber daya manusia maupun dari sisi validitas serta keandalan pencatatan absensi elektronik.";

    var narasiDominasi =
      alpaPct >= 40
        ? "Dominasi status alpa/belum lengkap sebesar <strong>" + alpaPct + "%</strong> dari total catatan absensi menjadi temuan utama yang sangat memengaruhi rendahnya skor kedisiplinan institusi secara keseluruhan."
        : totTelat > 0
        ? "Kejadian keterlambatan sebanyak <strong>" + fmtNum(totTelat) + " kali (" + fmtNum(totMenitTelat) + " menit)</strong> serta catatan alpa/belum lengkap sebesar <strong>" + alpaPct + "%</strong> menjadi fokus utama peningkatan disiplin pada periode berikutnya."
        : "Tingkat kelengkapan pencatatan presensi pada periode ini sangat baik dengan angka keterlambatan dan alpa yang minimal.";

    // 2. Narasi Unit Penempatan
    var indukUnit = units[0] || null;
    var zeroUnits = units.filter(function (u) { return Number(u.rataRataSkor) === 0 && Number(u.totalHadir) === 0; });
    var narasiUnit = "";
    if (!units.length) {
      narasiUnit = "Belum terdapat data sebaran unit penempatan pada periode ini.";
    } else if (indukUnit && zeroUnits.length > 0) {
      narasiUnit =
        "Berdasarkan sebaran unit penempatan, aktivitas absensi elektronik terutama terpusat di <strong>" + esc(indukUnit.unit) + "</strong> yang menaungi <strong>" + indukUnit.jumlahStaf + " staf</strong> dengan skor kedisiplinan rata-rata <strong>" + indukUnit.rataRataSkor + "</strong> (" + indukUnit.totalHadir + " catatan hadir dan " + indukUnit.totalTerlambat + " kejadian terlambat). " +
        "Sebaliknya, sebanyak <strong>" + zeroUnits.length + " unit jaringan/jejaring</strong> (" + zeroUnits.slice(0, 4).map(function (u) { return esc(u.unit); }).join(", ") + (zeroUnits.length > 4 ? ", dll." : "") + ") masih menunjukkan skor <strong>0</strong>, hadir <strong>0</strong>, dan terlambat <strong>0x</strong>. " +
        "Kesenjangan ini mengindikasikan kemungkinan kendala infrastruktur sinyal, adaptasi perangkat, atau belum optimalnya pelaporan absensi terintegrasi dari fasilitas kesehatan tingkat desa.";
    } else {
      var bestU = units.slice().sort(function (a, b) { return b.rataRataSkor - a.rataRataSkor; })[0];
      var lowU = units.slice().sort(function (a, b) { return a.rataRataSkor - b.rataRataSkor; })[0];
      narasiUnit =
        "Seluruh <strong>" + units.length + " unit penempatan</strong> telah mencatatkan aktivitas presensi pada periode ini. " +
        "Unit dengan capaian tertinggi adalah <strong>" + esc(bestU.unit) + "</strong> (skor rata-rata <strong>" + bestU.rataRataSkor + "</strong>, " + bestU.totalHadir + " hadir), sedangkan unit yang memerlukan pendampingan lebih intensif adalah <strong>" + esc(lowU.unit) + "</strong> (skor rata-rata <strong>" + lowU.rataRataSkor + "</strong>).";
    }

    // 3.1 Narasi 10 Besar Terbaik & Deteksi Anomali PSM
    var top1 = top10[0] || null;
    var psmZeroHadirTop = top10.filter(function (x) { return String(x.idShift).toUpperCase() === "PSM" && Number(x.tepatWaktu) === 0 && Number(x.skorDisiplin) >= 95; });
    var narasiTop10 = "";
    if (!top1) {
      narasiTop10 = "Belum terdapat data peringkat 10 besar terbaik pada periode ini.";
    } else {
      narasiTop10 =
        "Peringkat tertinggi pada periode ini dicapai oleh <strong>" + esc(top1.nama) + "</strong> (Shift " + esc(top1.idShift) + ", " + esc(top1.unitPenempatan) + ") dengan <strong>" + top1.tepatWaktu + " kali hadir tepat waktu</strong>, " + top1.terlambat + "x terlambat, " + top1.alpa + " alpa, dan skor disiplin <strong>" + top1.skorDisiplin + "</strong>.";
      if (psmZeroHadirTop.length > 0) {
        narasiTop10 +=
          " Sementara itu, <strong>" + psmZeroHadirTop.length + " pegawai shift PSM</strong> dalam daftar 10 besar tercatat memiliki 0 hadir tepat waktu namun tetap memperoleh skor tinggi pada sistem. Hal ini perlu ditinjau ulang pada aturan pembobotan shift PSM agar sistem apresiasi benar-benar mencerminkan tingkat kehadiran aktual.";
      }
    }

    // 3.2 Narasi 10 Besar Terbawah
    var botWithTelat = bot10.filter(function (x) { return Number(x.terlambat) > 0; });
    var botShiftR = bot10.filter(function (x) { return String(x.idShift).toUpperCase() === "R"; }).length;
    var botJejaring = bot10.filter(function (x) { return String(x.unitPenempatan || "").toUpperCase().indexOf("PUSKESMAS MENSIKU") === -1; });
    var maxBotAlpa = bot10.length ? Math.max.apply(null, bot10.map(function (x) { return Number(x.alpa) || 0; })) : 0;
    var narasiBot10 =
      "Kelompok prioritas pembinaan didominasi oleh pegawai shift reguler (<strong>" + botShiftR + " dari " + bot10.length + " pegawai</strong>) dengan jumlah alpa tertinggi mencapai <strong>" + maxBotAlpa + " hari</strong> dalam " + hke + " hari kerja efektif." +
      (botWithTelat.length > 0 ? " Sebanyak <strong>" + botWithTelat.length + " pegawai</strong> pada kelompok ini juga disertai catatan keterlambatan signifikan." : "") +
      (botJejaring.length > 0 ? " Daftar ini turut mencakup <strong>" + botJejaring.length + " tenaga kesehatan di unit jejaring</strong> (" + Array.from(new Set(botJejaring.map(function (x) { return esc(x.unitPenempatan); }))).slice(0, 4).join(", ") + ")." : "");

    // 4. Analisis Keterlambatan Pegawai
    var telatPeg = allPeg
      .filter(function (x) { return Number(x.terlambat) > 0 || Number(x.totalMenitTelat) > 0; })
      .sort(function (a, b) { return b.totalMenitTelat - a.totalMenitTelat || b.terlambat - a.terlambat; });
    var zeroTelatCount = Math.max(0, allPeg.length - telatPeg.length);
    var mostMenit = telatPeg[0] || null;
    var mostFreq = telatPeg.slice().sort(function (a, b) { return b.terlambat - a.terlambat || b.totalMenitTelat - a.totalMenitTelat; })[0] || null;
    var over60Count = telatPeg.filter(function (x) { return Number(x.totalMenitTelat) >= 60; }).length;

    var narasiTelat = "";
    if (!telatPeg.length) {
      narasiTelat = "Dari keseluruhan <strong>" + totalStaf + " pegawai</strong>, tidak terdapat kejadian keterlambatan (0 menit) pada periode penilaian ini.";
    } else {
      narasiTelat =
        "Dari keseluruhan <strong>" + totalStaf + " pegawai</strong>, terdapat <strong>" + telatPeg.length + " pegawai</strong> yang mencatatkan kejadian keterlambatan dengan akumulasi total <strong>" + fmtNum(totMenitTelat) + " menit</strong> (" + fmtJamMenit(totMenitTelat) + "). " +
        "Akumulasi tertinggi dialami oleh <strong>" + esc(mostMenit.nama) + "</strong> (<strong>" + fmtNum(mostMenit.totalMenitTelat) + " menit</strong> / " + fmtJamMenit(mostMenit.totalMenitTelat) + " dalam " + mostMenit.terlambat + " kali keterlambatan, rata-rata " + mostMenit.rataRataTelat + " menit)" +
        (mostFreq && mostFreq.idPegawai !== mostMenit.idPegawai
          ? ", diikuti oleh <strong>" + esc(mostFreq.nama) + "</strong> yang memiliki frekuensi keterlambatan terbanyak (" + mostFreq.terlambat + " kali, total " + fmtNum(mostFreq.totalMenitTelat) + " menit)."
          : ".");
    }

    var adminExc = allPeg.filter(function (x) { return Number(x.terlambat) === 0 && (Number(x.cuti) + Number(x.sakit) + Number(x.izin)) > 0; }).slice(0, 5);
    var catatanSisaTelat =
      "Catatan: Untuk " + zeroTelatCount + " pegawai lainnya, seluruhnya tercatat 0 kali keterlambatan (0 mnt)." +
      (adminExc.length
        ? " Pengecualian administratif (Izin/Sakit/Cuti) tercatat antara lain pada " +
          adminExc.map(function (x) {
            var p = [];
            if (x.sakit > 0) p.push("Sakit: " + x.sakit);
            if (x.cuti > 0) p.push("Cuti: " + x.cuti);
            if (x.izin > 0) p.push("Izin: " + x.izin);
            return esc(x.nama) + " (" + p.join(", ") + ")";
          }).join("; ") + "."
        : "");

    // 5. Transparansi Sistem: Log Error, Verifikasi Kendala & Audit Log
    var errBaru = errs.filter(function (e) { return e.statusPenanganan !== "Selesai"; }).length;
    var errCodeText = errSum.length
      ? errSum.map(function (s) { return s.jumlah + " kejadian <code>" + esc(s.kode) + "</code>"; }).join(", ")
      : "0 kejadian";

    // Kelompokkan error per pegawai
    var errByPeg = {};
    errs.forEach(function (e) {
      var k = (e.idPegawai || "-") + " / " + (e.namaPegawai || "-");
      if (!errByPeg[k]) errByPeg[k] = { count: 0, codes: {} };
      errByPeg[k].count++;
      errByPeg[k].codes[e.kodeError] = (errByPeg[k].codes[e.kodeError] || 0) + 1;
    });
    var errDetailLines = Object.keys(errByPeg).slice(0, 6).map(function (k) {
      var o = errByPeg[k];
      var cd = Object.keys(o.codes).map(function (c) { return o.codes[c] + "x " + c; }).join(", ");
      return "<strong>" + esc(k) + "</strong> (" + o.count + " log: " + esc(cd) + ")";
    });

    // Kelompokkan kendala per pegawai
    var kndSetuju = knds.filter(function (k) { return k.statusProses === "Disetujui"; }).length;
    var kndTunggu = knds.filter(function (k) { return k.statusProses === "Menunggu"; }).length;
    var kndByPeg = {};
    knds.forEach(function (k) {
      var key = (k.idPegawai || "-") + " / " + (k.namaPegawai || "-");
      if (!kndByPeg[key]) kndByPeg[key] = { count: 0, jenis: {}, tgls: [] };
      kndByPeg[key].count++;
      kndByPeg[key].jenis[k.jenisKendala || "Lainnya"] = (kndByPeg[key].jenis[k.jenisKendala || "Lainnya"] || 0) + 1;
      if (k.tanggalKejadian) kndByPeg[key].tgls.push(k.tanggalKejadian);
    });
    var kndDetailLines = Object.keys(kndByPeg).slice(0, 6).map(function (k) {
      var o = kndByPeg[k];
      var jn = Object.keys(o.jenis).map(function (j) { return j + " " + o.jenis[j] + "x"; }).join(", ");
      return o.count + " laporan oleh <strong>" + esc(k) + "</strong> (" + esc(jn) + ")";
    });

    // Ringkasan Audit Log
    var audDetailLines = auds.slice(0, 6).map(function (a) {
      return esc(a.waktu) + " WIB &mdash; <strong>" + esc(a.actorNama) + "</strong> [" + esc(a.aksi) + "]: " + esc(a.detail);
    });

    // 6. Narasi Rekomendasi Perbaikan Otomatis
    var recs = [];
    if (totAlpa > 0 || zeroUnits.length > 0) {
      recs.push({
        judul: "Rekonsiliasi Data Kehadiran Manual &amp; SIMPEG",
        isi:
          "Lakukan verifikasi ulang terhadap <strong>" + fmtNum(totAlpa) + " catatan alpa/belum lengkap (" + alpaPct + "%)</strong>" +
          (zeroUnits.length > 0 ? ", khususnya pada <strong>" + zeroUnits.length + " unit jejaring</strong> (Pustu/Polindes/Poskesdes) yang masih mencatatkan skor 0" : "") +
          ", untuk memastikan apakah disebabkan ketidakhadiran fisik, lupa absen pulang, atau kendala jaringan/perangkat sebelum penetapan evaluasi resmi."
      });
    }
    if (psmZeroHadirTop.length > 0) {
      recs.push({
        judul: "Evaluasi Aturan Pembobotan Shift PSM (Rawat Inap 24 Jam)",
        isi:
          "Tinjau ulang logika pemberian skor kedisiplinan untuk shift PSM karena terdeteksi <strong>" + psmZeroHadirTop.length + " pegawai shift PSM</strong> dengan 0 hadir tepat waktu tetap memperoleh skor tinggi, sehingga penghargaan pegawai teladan benar-benar mencerminkan kehadiran aktual."
      });
    }
    if (errs.length > 0 || knds.length > 0 || auds.length > 0) {
      recs.push({
        judul: "Tindak Lanjut Log Error Teknis, Verifikasi Kendala &amp; Tata Kelola Audit",
        isi:
          "Segera tindak lanjuti <strong>" + errBaru + " log error absen berstatus Baru</strong> (dari total " + errs.length + " error tercatat)" +
          (kndTunggu > 0 ? " serta <strong>" + kndTunggu + " pengajuan kendala yang masih Menunggu verifikasi</strong>" : "") +
          ", lakukan peninjauan berkala terhadap <strong>" + auds.length + " aktivitas audit log admin</strong>, dan pastikan perangkat HP seluruh staf telah terdaftar &amp; tervalidasi."
      });
    }
    if (telatPeg.length > 0) {
      recs.push({
        judul: "Pembinaan Kedisiplinan Terukur &amp; Edukasi Kepatuhan Jam Kerja",
        isi:
          "Laksanakan pembinaan langsung serta evaluasi akar masalah terhadap <strong>" + (over60Count > 0 ? over60Count + " pegawai dengan akumulasi keterlambatan &ge; 60 menit" : telatPeg.length + " pegawai yang tercatat terlambat") + "</strong> (total " + fmtNum(totMenitTelat) + " menit), disertai sosialisasi pengaktifan GPS akurasi tinggi dan kepatuhan absen datang–pulang sesuai jam kerja."
      });
    }
    recs.push({
      judul: "Rencana Aksi Perbaikan Periode Berikutnya",
      isi:
        "Tetapkan target peningkatan tingkat kehadiran minimal menjadi <strong>&ge; 85%</strong> dan penurunan angka keterlambatan minimal <strong>30%</strong> pada bulan berikutnya melalui monitoring rutin Dashboard Realtime setiap pagi oleh Pimpinan/PJ Klaster serta pelaporan kendala sinyal/listrik maksimal H+1 melalui fitur Kendala Absen."
    });

    if (extraCatatan && extraCatatan.trim()) {
      recs.push({
        judul: "Arahan &amp; Catatan Khusus Kepala Puskesmas",
        isi: esc(extraCatatan.trim()).replace(/\r?\n/g, "<br>")
      });
    }

    var todayIndo = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

    var distRows = [
      { lbl: "Tepat Waktu", val: totTepat, ket: "Pencatatan kehadiran sesuai jadwal kerja tanpa keterlambatan." },
      { lbl: "Terlambat", val: totTelat, ket: "Akumulasi total keterlambatan mencapai " + fmtNum(totMenitTelat) + " menit." },
      { lbl: "TL / Dinas Luar", val: totTlDl, ket: "Penugasan luar yang tercatat dalam sistem absensi." },
      { lbl: "Izin / Sakit / Cuti", val: totIsc, ket: "Ketidakhadiran resmi yang teradministrasi dalam periode berjalan." },
      { lbl: "Alpa / Belum Lengkap", val: totAlpa, ket: "Mencakup ketidakhadiran tanpa keterangan, staf jejaring, atau log pulang belum lengkap." }
    ];

    var logoPemdaSrc = cachedLogoDataUrls.pemda || resolveDriveImgLocal(peng.LOGO_PEMDA_URL) || "https://drive.google.com/thumbnail?id=1MMyYiqmaJeUzWpU3dzAIk_EqDmSlqDuJ&sz=w600";
    var logoPkmSrc = cachedLogoDataUrls.pkm || resolveDriveImgLocal(peng.LOGO_PUSKESMAS_URL) || "https://drive.google.com/thumbnail?id=1yyqfPXkwpG8QMqOmwyYv7c7jRulJEzcr&sz=w600";

    var html =
      '<div class="lap-doc">' +
        // KOP SURAT RESMI DINAS (3 KOLOM: LOGO PEMDA KIRI | TEKS TENGAH | LOGO PUSKESMAS KANAN + GARIS GANDA HITAM)
        '<div class="lap-kop-resmi">' +
          '<div class="lap-kop-grid">' +
            '<div class="lap-kop-logo"><img src="' + esc(logoPemdaSrc) + '" alt="Logo Pemda Sintang"></div>' +
            '<div class="lap-kop-center">' +
              '<div class="lap-kop-l1">' + esc(peng.PEMDA_NAMA || "PEMERINTAH KABUPATEN SINTANG") + "</div>" +
              '<div class="lap-kop-l1">' + esc(peng.DINAS_NAMA || "DINAS KESEHATAN") + "</div>" +
              '<div class="lap-kop-l2">' + esc(peng.NAMA_INSTANSI || "UPTD PUSKESMAS MENSIKU") + "</div>" +
              '<div class="lap-kop-l3">Jalan Lintas Sintang - Ketungau &nbsp;Kecamatan Binjai Hulu</div>' +
              '<div class="lap-kop-l3">Kabupaten Sintang Kode Pos 78651</div>' +
              '<div class="lap-kop-l3">Email: <span class="lap-kop-email">pkm.mensiku@gmail.com</span> Hp. 081256861210</div>' +
            "</div>" +
            '<div class="lap-kop-logo"><img src="' + esc(logoPkmSrc) + '" alt="Logo Puskesmas Mensiku"></div>' +
          "</div>" +
          '<div class="lap-kop-divider"></div>' +
        "</div>" +
        '<div class="lap-title">LAPORAN ANALISIS &amp; EVALUASI KEDISIPLINAN<br>PEGAWAI</div>' +
        '<div class="lap-meta">' +
          "<strong>Sumber Data:</strong> Integrasi Absen SIMPEG UPTD Puskesmas Mensiku &nbsp;|&nbsp; " +
          "<strong>Periode:</strong> " + esc(data.dari) + " s/d " + esc(data.sampai) + " &nbsp;|&nbsp; " +
          "<strong>Hari Kerja Efektif:</strong> " + hke + " Hari &nbsp;|&nbsp; " +
          "<strong>Pembaruan Data:</strong> " + esc(data.updateWib || "-") + " WIB" +
        "</div>" +

        // BAB 1
        '<h3 class="lap-h1">1. Ringkasan Eksekutif</h3>' +
        '<p class="lap-p">Laporan ini menyajikan hasil analisis komprehensif terhadap tingkat kedisiplinan dan kepatuhan absensi pegawai di lingkungan ' + esc(peng.NAMA_INSTANSI || "UPTD Puskesmas Mensiku") + " berdasarkan data integrasi SIMPEG periode <strong>" + esc(fmtTanggalIndo(data.dari)) + " hingga " + esc(fmtTanggalIndo(data.sampai)) + "</strong> dengan total <strong>" + hke + " hari kerja efektif</strong>. Dari <strong>" + totalStaf + " pegawai</strong> yang tercatat dalam sistem, capaian rata-rata skor kedisiplinan berada pada angka <strong>" + rataSkor + " dari 100</strong> dengan tingkat kehadiran sebesar <strong>" + rataHadirPct + "%</strong>. " + evaluasiUmum + "</p>" +
        '<p class="lap-p">Secara agregat, sistem mencatat sebanyak <strong>' + fmtNum(totHadir) + " hari hadir</strong>, <strong>" + fmtNum(totTelat) + " kejadian terlambat</strong> dengan akumulasi waktu keterlambatan mencapai <strong>" + fmtNum(totMenitTelat) + " menit</strong>, <strong>" + fmtNum(totIsc) + " catatan izin/sakit/cuti</strong>, serta <strong>" + fmtNum(totAlpa) + " catatan alpa atau belum lengkap</strong>. " + narasiDominasi + "</p>" +
        '<table class="lap-tbl">' +
          '<thead><tr><th style="width:28%;">Indikator Distribusi Kehadiran</th><th class="tc" style="width:11%;">Jumlah</th><th class="tc" style="width:13%;">Persentase</th><th>Keterangan Analisis</th></tr></thead>' +
          "<tbody>" +
            distRows.map(function (dr) {
              return "<tr><td>" + esc(dr.lbl) + '</td><td class="tc">' + fmtNum(dr.val) + '</td><td class="tc">' + pct(dr.val) + "%</td><td>" + esc(dr.ket) + "</td></tr>";
            }).join("") +
          "</tbody>" +
        "</table>" +

        // BAB 2
        '<h3 class="lap-h1">2. Analisis Kinerja per Unit Penempatan</h3>' +
        '<p class="lap-p">' + narasiUnit + "</p>" +
        '<table class="lap-tbl">' +
          '<thead><tr><th class="tc" style="width:7%;">No.</th><th>Unit Penempatan</th><th class="tc" style="width:14%;">Jumlah Staf</th><th class="tc" style="width:14%;">Skor Disiplin</th><th class="tc" style="width:11%;">Hadir</th><th class="tc" style="width:13%;">Terlambat</th></tr></thead>' +
          "<tbody>" +
            (units.length
              ? units.map(function (u, i) {
                  return '<tr><td class="tc">' + (i + 1) + "</td><td>" + esc(u.unit) + '</td><td class="tc">' + u.jumlahStaf + '</td><td class="tc">' + u.rataRataSkor + '</td><td class="tc">' + u.totalHadir + '</td><td class="tc">' + u.totalTerlambat + "x</td></tr>";
                }).join("")
              : '<tr><td colspan="6" class="tc">Tidak ada data unit penempatan.</td></tr>') +
          "</tbody>" +
        "</table>" +

        // BAB 3
        '<h3 class="lap-h1">3. Evaluasi Kelompok Pegawai</h3>' +
        '<h4 class="lap-h2">3.1. Sepuluh Besar Terbaik (Apresiasi &amp; Teladan)</h4>' +
        '<p class="lap-p">' + narasiTop10 + "</p>" +
        '<table class="lap-tbl">' +
          '<thead><tr><th class="tc" style="width:6%;">No.</th><th>Nama Pegawai &amp; Jabatan</th><th class="tc" style="width:9%;">Shift</th><th class="tc" style="width:9%;">Tepat</th><th class="tc" style="width:9%;">Telat</th><th class="tc" style="width:9%;">I/S/C</th><th class="tc" style="width:8%;">Alpa</th><th class="tc" style="width:9%;">Skor</th></tr></thead>' +
          "<tbody>" +
            (top10.length
              ? top10.map(function (x, i) {
                  var isc = (x.izin || 0) + (x.sakit || 0) + (x.cuti || 0);
                  return '<tr><td class="tc">' + (i + 1) + "</td><td>" + esc(x.nama) + (x.jabatan ? " &mdash; " + esc(x.jabatan) : "") + '</td><td class="tc">' + esc(x.idShift) + '</td><td class="tc">' + x.tepatWaktu + '</td><td class="tc">' + x.terlambat + 'x</td><td class="tc">' + isc + '</td><td class="tc">' + x.alpa + '</td><td class="tc">' + x.skorDisiplin + "</td></tr>";
                }).join("")
              : '<tr><td colspan="8" class="tc">Belum ada data.</td></tr>') +
          "</tbody>" +
        "</table>" +

        '<h4 class="lap-h2">3.2. Sepuluh Besar Terbawah (Prioritas Evaluasi &amp; Pembinaan)</h4>' +
        '<p class="lap-p">' + narasiBot10 + "</p>" +
        '<table class="lap-tbl">' +
          '<thead><tr><th class="tc" style="width:6%;">No.</th><th>Nama Pegawai &amp; Unit Penempatan</th><th class="tc" style="width:8%;">Shift</th><th class="tc" style="width:13%;">Telat</th><th class="tc" style="width:8%;">Alpa</th><th style="width:24%;">Catatan Evaluasi</th></tr></thead>' +
          "<tbody>" +
            (bot10.length
              ? bot10.map(function (x, i) {
                  var cat = [];
                  if (x.alpa > 0) cat.push("Alpa " + x.alpa + " hr");
                  if (x.terlambat > 0) cat.push("Telat " + x.terlambat + "x (" + fmtJamMenit(x.totalMenitTelat) + ")");
                  if (!cat.length) cat.push("Perlu peningkatan kehadiran");
                  return '<tr><td class="tc">' + (i + 1) + "</td><td>" + esc(x.nama) + " (" + esc(x.unitPenempatan) + ')</td><td class="tc">' + esc(x.idShift) + '</td><td class="tc">' + x.terlambat + "x" + (x.totalMenitTelat > 0 ? " (" + x.totalMenitTelat + " mnt)" : "") + '</td><td class="tc">' + x.alpa + "</td><td>" + esc(cat.join(". ")) + "</td></tr>";
                }).join("")
              : '<tr><td colspan="6" class="tc">Belum ada data.</td></tr>') +
          "</tbody>" +
        "</table>" +

        // BAB 4
        '<h3 class="lap-h1">4. Analisis Keterlambatan Pegawai</h3>' +
        '<p class="lap-p">' + narasiTelat + "</p>" +
        (telatPeg.length
          ? '<table class="lap-tbl">' +
              '<thead><tr><th>Nama Pegawai</th><th class="tc" style="width:8%;">Tepat</th><th class="tc" style="width:8%;">Telat</th><th class="tc" style="width:13%;">Total Telat</th><th class="tc" style="width:12%;">Rata-rata</th><th class="tc" style="width:8%;">Alpa</th><th style="width:20%;">Izin / Sakit / TL-DL</th></tr></thead>' +
              "<tbody>" +
                telatPeg.map(function (x) {
                  var ket = [];
                  if (x.izin > 0) ket.push("Izin: " + x.izin);
                  if (x.sakit > 0) ket.push("Sakit: " + x.sakit);
                  if (x.cuti > 0) ket.push("Cuti: " + x.cuti);
                  if ((x.tlDlTotal || 0) > 0) ket.push("TL/DL: " + x.tlDlTotal);
                  return "<tr><td>" + esc(x.nama) + '</td><td class="tc">' + x.tepatWaktu + '</td><td class="tc">' + x.terlambat + 'x</td><td class="tc">' + x.totalMenitTelat + ' mnt</td><td class="tc">' + x.rataRataTelat + ' mnt</td><td class="tc">' + (x.alpa > 0 ? x.alpa : "-") + "</td><td>" + (ket.length ? esc(ket.join(", ")) : "-") + "</td></tr>";
                }).join("") +
              "</tbody>" +
            "</table>"
          : "") +
        '<p class="lap-note">' + catatanSisaTelat + "</p>" +

        // BAB 5
        '<h3 class="lap-h1">5. Transparansi Sistem: Log Error, Kendala &amp; Audit Log</h3>' +
        '<p class="lap-p">Laporan transparansi terpadu periode ini mencatat <strong>' + errs.length + " log error absen</strong> (" + errCodeText + "), <strong>" + knds.length + " laporan verifikasi kendala</strong> (" + kndSetuju + " Disetujui" + (kndTunggu > 0 ? ", " + kndTunggu + " Menunggu" : "") + "), serta <strong>" + auds.length + " aktivitas audit log sistem &amp; admin</strong>:</p>" +
        '<ul class="lap-ul">' +
          "<li><strong>Log Error Absen (" + errs.length + " Kejadian" + (errBaru > 0 ? ", " + errBaru + " berstatus Baru" : "") + "):</strong> " +
            (errDetailLines.length ? errDetailLines.join("; ") + "." : "Tidak ditemukan error absensi pada periode ini.") +
          "</li>" +
          "<li><strong>Verifikasi Kendala Absen (" + knds.length + " Laporan):</strong> " +
            (kndDetailLines.length ? "Meliputi " + kndDetailLines.join("; ") + "." : "Tidak terdapat pengajuan kendala absen pada periode ini.") +
          "</li>" +
          "<li><strong>Audit Log Sistem &amp; Admin (" + auds.length + " Aktivitas):</strong> " +
            (audDetailLines.length ? audDetailLines.join("; ") + "." : "Tidak tercatat perubahan administratif sistem pada periode ini.") +
          "</li>" +
        "</ul>" +

        // BAB 6
        '<h3 class="lap-h1">6. Rekomendasi Tindak Lanjut &amp; Narasi Perbaikan</h3>' +
        '<div class="lap-callout">Berdasarkan temuan data kuantitatif kedisiplinan serta log transparansi sistem pada periode <strong>' + esc(data.dari) + " s/d " + esc(data.sampai) + "</strong>, disarankan langkah-langkah prioritas perbaikan berikut sebelum penetapan evaluasi atau pembinaan kepegawaian resmi:</div>" +
        '<ol class="lap-ol">' +
          recs.map(function (rc) {
            return "<li><strong>" + rc.judul + ":</strong> " + rc.isi + "</li>";
          }).join("") +
        "</ol>" +

        // TANDA TANGAN RESMI KEPALA PUSKESMAS
        '<div class="lap-ttd-wrap">' +
          '<div class="lap-ttd-box">' +
            "<div>" + esc(peng.KOTA_TTD || "Binjai Hulu") + ", " + esc(todayIndo) + "</div>" +
            "<div>" + esc(peng.JABATAN_PIMPINAN || "Kepala UPTD Puskesmas Mensiku") + "</div>" +
            '<div style="height:60px;"></div>' +
            '<div style="font-weight:700;text-decoration:underline;">' + esc(peng.NAMA_PIMPINAN || "MARYONO, SKM") + "</div>" +
            "<div>" + esc(peng.PANGKAT_PIMPINAN || "Penata Tk I / IIId") + "</div>" +
            "<div>" + esc(cleanNipLine(peng.NIP_PIMPINAN)) + "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    return html;
  }

  window.renderLaporanEksekutifPreview = function () {
    var preview = document.getElementById("lap-exec-preview");
    if (!preview || !lastExecData) return;
    var extra = (document.getElementById("lap-extra-catatan") && document.getElementById("lap-extra-catatan").value) || "";
    preview.innerHTML = buildExecutiveReportHtml(lastExecData, extra);
  };

  // DOWNLOAD OTOMATIS FILE .PDF LANGSUNG KE PERANGKAT (html2pdf.js)
  window.downloadLaporanEksekutifPdf = async function () {
    if (!lastExecData) {
      await window.loadLaporanEksekutifPdf();
      if (!lastExecData) return;
    }
    var btn = document.getElementById("btn-lap-download-pdf");
    var origHtml = btn ? btn.innerHTML : "";
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Membuat File PDF...';
    }

    try {
      window.renderLaporanEksekutifPreview();
      var el = document.querySelector("#lap-exec-preview .lap-doc");
      if (!el) throw new Error("Konten laporan belum siap.");
      var fileName = "Laporan_Analisis_Kedisiplinan_Mensiku_" + (lastExecData.dari || "") + "_sd_" + (lastExecData.sampai || "") + ".pdf";

      if (typeof window.html2pdf === "function") {
        var opt = {
          margin: [14, 14, 16, 14],
          filename: fileName,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, letterRendering: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["avoid-all", "css", "legacy"] }
        };
        var worker = window.html2pdf().set(opt).from(el).toPdf();
        await worker.get("pdf").then(function (pdf) {
          var totalPages = pdf.internal.getNumberOfPages();
          var pageW = pdf.internal.pageSize.getWidth();
          var pageH = pdf.internal.pageSize.getHeight();
          for (var i = 1; i <= totalPages; i++) {
            pdf.setPage(i);
            pdf.setDrawColor(190, 200, 215);
            pdf.setLineWidth(0.2);
            pdf.line(14, pageH - 12, pageW - 14, pageH - 12);
            pdf.setFont("times", "normal");
            pdf.setFontSize(8);
            pdf.setTextColor(100, 116, 139);
            pdf.text("Laporan Analisis & Evaluasi Kedisiplinan Pegawai — UPTD Puskesmas Mensiku", 14, pageH - 8);
            pdf.text("Page " + i + " of " + totalPages, pageW - 14, pageH - 8, { align: "right" });
          }
        }).save();
      } else {
        window.printLaporanEksekutifWindow();
      }
    } catch (err) {
      alert("Gagal mengunduh PDF langsung: " + (err.message || err) + ". Membuka mode cetak PDF...");
      window.printLaporanEksekutifWindow();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    }
  };

  // ALTERNATIF: BUKA JENDELA CETAK / SAVE PDF RESMI VEKTOR TAJAM
  window.printLaporanEksekutifWindow = function () {
    if (!lastExecData) return;
    var extra = (document.getElementById("lap-extra-catatan") && document.getElementById("lap-extra-catatan").value) || "";
    var bodyHtml = buildExecutiveReportHtml(lastExecData, extra);
    var win = window.open("", "_blank", "width=980,height=800");
    if (!win) return alert("Pop-up diblokir browser. Izinkan pop-up untuk mencetak.");
    var css =
      "@page { size: A4 portrait; margin: 15mm 15mm 17mm 15mm; }\n" +
      "body { font-family: Georgia, Cambria, 'Times New Roman', serif; color: #1e293b; background: #fff; margin: 0; padding: 14px; font-size: 9.8pt; line-height: 1.5; }\n" +
      ".tb { display:flex; justify-content:space-between; align-items:center; background:#0e3a5c; color:#fff; padding:10px 14px; border-radius:8px; margin-bottom:14px; font-family:'Segoe UI',sans-serif; }\n" +
      ".tb button { background:#2563eb; color:#fff; border:none; padding:7px 14px; border-radius:6px; font-weight:700; cursor:pointer; }\n" +
      "@media print { .tb { display:none !important; } body { padding:0; } }\n" +
      ".lap-kop-resmi { margin-bottom: 14px; font-family: Arial, Helvetica, 'Segoe UI', sans-serif; color: #000; }\n" +
      ".lap-kop-grid { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 6px 8px; }\n" +
      ".lap-kop-logo { width: 78px; flex-shrink: 0; text-align: center; }\n" +
      ".lap-kop-logo img { width: 74px; height: 74px; object-fit: contain; display: block; margin: 0 auto; }\n" +
      ".lap-kop-center { flex: 1; text-align: center; line-height: 1.24; color: #000; }\n" +
      ".lap-kop-l1 { font-size: 13pt; font-weight: 400; letter-spacing: 0.02em; }\n" +
      ".lap-kop-l2 { font-size: 14.5pt; font-weight: 800; letter-spacing: 0.02em; margin: 1px 0 2px; }\n" +
      ".lap-kop-l3 { font-size: 9.5pt; font-weight: 400; }\n" +
      ".lap-kop-email { color: #0000ee; text-decoration: underline; }\n" +
      ".lap-kop-divider { border-top: 3.5px solid #000; border-bottom: 1px solid #000; height: 3px; }\n" +
      ".lap-title { text-align:center; font-size:13.5pt; font-weight:800; color:#0b2540; margin:12px 0 8px; line-height:1.3; }\n" +
      ".lap-meta { font-size:8.4pt; color:#334155; margin-bottom:14px; }\n" +
      ".lap-h1 { font-size:11pt; font-weight:800; color:#0e3a5c; border-bottom:1px solid #cbd5e1; padding-bottom:3px; margin:14px 0 7px; page-break-after:avoid; }\n" +
      ".lap-h2 { font-size:9.8pt; font-weight:800; color:#0f4c75; margin:10px 0 5px; page-break-after:avoid; }\n" +
      ".lap-p { text-align:justify; margin:0 0 8px; }\n" +
      ".lap-note { font-size:8.6pt; font-style:italic; color:#475569; margin:6px 0 10px; }\n" +
      ".lap-tbl { width:100%; border-collapse:collapse; margin:8px 0 12px; font-size:8.5pt; }\n" +
      ".lap-tbl th { background:#0e3a5c !important; color:#fff !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; padding:6px 7px; border:1px solid #0e3a5c; text-align:left; }\n" +
      ".lap-tbl td { border:1px solid #cbd5e1; padding:5px 7px; vertical-align:top; }\n" +
      ".lap-tbl tbody tr:nth-child(even) { background:#f8fafc !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; }\n" +
      ".lap-tbl .tc { text-align:center; }\n" +
      ".lap-ul, .lap-ol { padding-left:18px; margin:6px 0 10px; }\n" +
      ".lap-ul li, .lap-ol li { margin-bottom:6px; text-align:justify; }\n" +
      ".lap-callout { border-left:3.5px solid #0e3a5c; background:#f8fafc !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; padding:8px 12px; margin:8px 0 10px; font-size:9.2pt; }\n" +
      ".lap-ttd-wrap { display:flex; justify-content:flex-end; margin-top:26px; page-break-inside:avoid; }\n" +
      ".lap-ttd-box { width:260px; text-align:left; font-size:9.5pt; line-height:1.4; }\n";

    win.document.open();
    win.document.write(
      "<!DOCTYPE html><html lang='id'><head><meta charset='UTF-8'><title>Laporan Analisis Kedisiplinan Mensiku</title><style>" + css + "</style></head><body>" +
      "<div class='tb'><strong>Laporan Analisis &amp; Evaluasi Kedisiplinan Pegawai — UPTD Puskesmas Mensiku</strong><button onclick='window.print()'>Cetak / Simpan PDF</button></div>" +
      bodyHtml +
      "</body></html>"
    );
    win.document.close();
  };
})();
