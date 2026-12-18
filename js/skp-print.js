/**
 * ============================================================================
 * ENGINE CETAK PDF RESMI BKN (SKP, EVALUASI KINERJA, DOKUMEN EVALUASI) & SK TIM
 * UPTD Puskesmas Mensiku — 100% Bersih Tanpa Watermark/Branding Non-Dinas
 * ============================================================================
 */
window.SkpPrintEngine = (function () {
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function nl2br(str) {
    return esc(str).replace(/\r?\n/g, "<br>");
  }

  // Emblem Garuda Pancasila SVG vektor tajam untuk Dokumen Evaluasi Kinerja Pegawai
  var GARUDA_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="76" height="76">' +
      '<defs>' +
        '<linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#f6d365"/><stop offset="50%" stop-color="#d49b1a"/><stop offset="100%" stop-color="#9e6d08"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<g fill="url(#gGold)" stroke="#6d4700" stroke-width="1.2">' +
        '<path d="M60 12 C54 12 49 17 50 24 C45 20 34 15 16 20 C21 28 24 34 14 38 C22 44 26 50 18 55 C27 59 32 64 26 70 C36 72 44 73 48 80 L43 96 L52 91 L56 104 L60 94 L64 104 L68 91 L77 96 L72 80 C76 73 84 72 94 70 C88 64 93 59 102 55 C94 50 98 44 106 38 C96 34 99 28 104 20 C86 15 75 20 70 24 C71 17 66 12 60 12 Z"/>' +
      '</g>' +
      '<path d="M43 38 H77 V58 C77 72 60 80 60 80 C60 80 43 72 43 58 Z" fill="#b91c1c" stroke="#5c3a00" stroke-width="1.6"/>' +
      '<path d="M60 38 H77 V56 H60 Z" fill="#ffffff"/>' +
      '<path d="M43 56 H60 V80 C50 75 43 66 43 56 Z" fill="#ffffff"/>' +
      '<rect x="43" y="55" width="34" height="3" fill="#111827"/>' +
      '<rect x="58.5" y="38" width="3" height="42" fill="#111827"/>' +
      '<path d="M60 46 L69 55 L60 66 L51 55 Z" fill="#111827" stroke="#facc15" stroke-width="1.2"/>' +
      '<polygon points="60,49 62,54 67,54 63,57 64.5,62 60,59 55.5,62 57,57 53,54 58,54" fill="#facc15"/>' +
      '<path d="M30 88 Q60 100 90 88 L88 96 Q60 108 32 96 Z" fill="#ffffff" stroke="#6d4700" stroke-width="1.2"/>' +
      '<text x="60" y="96.5" text-anchor="middle" font-size="5.3" font-weight="bold" font-family="serif" fill="#111827">BHINNEKA TUNGGAL IKA</text>' +
    '</svg>';

  function openPrintWindow(title, bodyHtml, pageOrientation) {
    var win = window.open("", "_blank", "width=1120,height=780");
    if (!win) {
      alert("Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF resmi.");
      return;
    }
    var orient = pageOrientation === "portrait" ? "A4 portrait" : "A4 landscape";
    var css =
      "@page { size: " + orient + "; margin: 12mm 12mm 12mm 12mm; }\n" +
      "body { font-family: 'Bookman Old Style', Georgia, 'Times New Roman', serif; color: #000; margin: 0; padding: 14px; font-size: 9.5pt; line-height: 1.32; background: #fff; }\n" +
      ".print-toolbar { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 14px; background:#0f2b5b; color:#fff; border-radius:8px; margin-bottom:14px; font-family:'Segoe UI',sans-serif; }\n" +
      ".print-toolbar button { background:#2563eb; color:#fff; border:none; padding:7px 14px; border-radius:6px; font-weight:700; cursor:pointer; font-size:12px; }\n" +
      ".print-toolbar button.btn-close-win { background:#475569; }\n" +
      "@media print { .print-toolbar { display: none !important; } body { padding: 0; } .page-break { page-break-before: always; } }\n" +
      "h1,h2,h3,p { margin: 0; }\n" +
      ".doc-title { text-align:center; font-size:10.5pt; font-weight:normal; line-height:1.4; margin-bottom:10px; }\n" +
      ".meta-bar { display:flex; justify-content:space-between; font-size:9pt; margin-bottom:4px; }\n" +
      "table.bkn { width:100%; border-collapse:collapse; margin-bottom:8px; font-size:8.6pt; }\n" +
      "table.bkn th, table.bkn td { border:1px solid #000; padding:4px 6px; vertical-align:top; }\n" +
      "table.bkn .hdr-blue { background:#dbeafe !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; font-weight:normal; text-align:center; }\n" +
      "table.bkn .sub-blue { background:#dbeafe !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; font-weight:bold; }\n" +
      "table.bkn .sec-row { background:#f8fafc !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; font-weight:normal; }\n" +
      "table.bkn .center { text-align:center; }\n" +
      ".ttd-wrap { display:flex; justify-content:space-between; margin-top:26px; padding:0 48px; page-break-inside:avoid; }\n" +
      ".ttd-box { width:42%; text-align:center; font-size:9.2pt; }\n" +
      ".ttd-space { height:58px; }\n" +
      ".dok-table { width:100%; border-collapse:collapse; font-size:9.5pt; }\n" +
      ".dok-table td { border:1px solid #000; padding:5px 7px; vertical-align:top; }\n" +
      ".dok-hdr { background:#dbeafe !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; }\n";

    var html =
      "<!DOCTYPE html><html lang='id'><head><meta charset='UTF-8'><title>" + esc(title) + "</title><style>" + css + "</style></head><body>" +
      "<div class='print-toolbar'>" +
        "<div><strong>" + esc(title) + "</strong> &mdash; Format Resmi e-Kinerja BKN (UPTD Puskesmas Mensiku)</div>" +
        "<div style='display:flex;gap:8px;'><button onclick='window.print()'>Cetak / Simpan PDF</button><button class='btn-close-win' onclick='window.close()'>Tutup</button></div>" +
      "</div>" +
      bodyHtml +
      "</body></html>";

    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  function buildIdentitasTable(peg, header) {
    return (
      "<table class='bkn'>" +
        "<tr class='hdr-blue'><th style='width:3%;'>NO</th><th colspan='2' style='width:47%;'>PEGAWAI YANG DINILAI</th><th style='width:3%;'>NO</th><th colspan='2' style='width:47%;'>PEJABAT PENILAI KINERJA</th></tr>" +
        "<tr><td class='center'>1</td><td style='width:15%;'>NAMA</td><td>" + esc(peg.nama) + "</td><td class='center'>1</td><td style='width:15%;'>NAMA</td><td>" + esc(header.pejabatNama) + "</td></tr>" +
        "<tr><td class='center'>2</td><td>NIP</td><td>" + esc(peg.nip) + "</td><td class='center'>2</td><td>NIP</td><td>" + esc(header.pejabatNip) + "</td></tr>" +
        "<tr><td class='center'>3</td><td>PANGKAT/ GOL. RUANG</td><td>" + esc(peg.pangkatGol) + "</td><td class='center'>3</td><td>PANGKAT/ GOL. RUANG</td><td>" + esc(header.pejabatPangkat) + "</td></tr>" +
        "<tr><td class='center'>4</td><td>JABATAN</td><td>" + esc(peg.jabatan) + "</td><td class='center'>4</td><td>JABATAN</td><td>" + esc(header.pejabatJabatan) + "</td></tr>" +
        "<tr><td class='center'>5</td><td>UNIT KERJA</td><td>" + esc(peg.unitKerja) + "</td><td class='center'>5</td><td>UNIT KERJA</td><td>" + esc(header.pejabatUnit) + "</td></tr>" +
      "</table>"
    );
  }

  /**
   * 1. CETAK SASARAN KINERJA PEGAWAI (RHK) + LAMPIRAN SKP (LANDSCAPE)
   * Persis format 1._RHK_2025.pdf
   */
  function printRhkSkp(data) {
    var peg = data.pegawai || {};
    var h = data.header || {};
    var rhkList = data.rhkList || [];
    var berakhlak = data.berakhlakItems || [];
    var utama = rhkList.filter(function (r) { return String(r.kategori || "UTAMA").toUpperCase() !== "TAMBAHAN"; });
    var tambahan = rhkList.filter(function (r) { return String(r.kategori || "").toUpperCase() === "TAMBAHAN"; });

    var seq = 0;
    function renderRhkRows(list) {
      if (!list.length) return "<tr><td colspan='6' class='center'>-</td></tr>";
      return list.map(function (r) {
        seq++;
        return (
          "<tr>" +
            "<td rowspan='3' class='center'>" + seq + "</td>" +
            "<td rowspan='3'>" + nl2br(r.rhkPimpinan) + "</td>" +
            "<td rowspan='3'>" + nl2br(r.rhkPegawai) + "</td>" +
            "<td>Kuantitas</td>" +
            "<td>" + nl2br(r.ikiKuantitas) + "</td>" +
            "<td class='center'>" + esc(r.targetKuantitas) + "</td>" +
          "</tr>" +
          "<tr>" +
            "<td>Kualitas</td>" +
            "<td>" + nl2br(r.ikiKualitas) + "</td>" +
            "<td class='center'>" + esc(r.targetKualitas) + "</td>" +
          "</tr>" +
          "<tr>" +
            "<td>Waktu</td>" +
            "<td>" + nl2br(r.ikiWaktu) + "</td>" +
            "<td class='center'>" + esc(r.targetWaktu) + "</td>" +
          "</tr>"
        );
      }).join("");
    }

    var eksMap = h.ekspektasiBerakhlak || {};
    var perilakuRows = berakhlak.map(function (b) {
      var eks = eksMap[String(b.no)] || "";
      return (
        "<tr><td class='center' style='width:3%;'>" + b.no + "</td><td colspan='2'>" + esc(b.nama) + "</td></tr>" +
        "<tr>" +
          "<td></td>" +
          "<td style='width:68%;'>" + b.poin.map(function (pt) { return "- " + esc(pt); }).join("<br>") + "</td>" +
          "<td style='width:29%;'>Ekspektasi Khusus Pimpinan:<br>" + nl2br(eks) + "</td>" +
        "</tr>"
      );
    }).join("");

    var dukunganRows = (h.dukunganSd || []).map(function (t, i) {
      return "<tr><td class='center' style='width:4%;'>" + (i + 1) + ".</td><td>" + esc(t) + "</td></tr>";
    }).join("");
    var skemaRows = (h.skema || []).map(function (t, i) {
      return "<tr><td class='center' style='width:4%;'>" + (i + 1) + ".</td><td>" + esc(t) + "</td></tr>";
    }).join("");
    var konsRows = (h.konsekuensi || []).map(function (t, i) {
      return "<tr><td class='center' style='width:4%;'>" + (i + 1) + ".</td><td>" + esc(t) + "</td></tr>";
    }).join("");

    var ttdBlock =
      "<div class='ttd-wrap'>" +
        "<div class='ttd-box'><div>&nbsp;</div><div>Pegawai yang Dinilai</div><div class='ttd-space'></div><div>" + esc(peg.nama) + "</div><div>" + esc(peg.nip) + "</div></div>" +
        "<div class='ttd-box'><div>Binjai Hulu, " + esc(h.tanggalPenetapan || ("5 Januari " + data.tahun)) + "</div><div>Pejabat Penilai Kinerja</div><div class='ttd-space'></div><div>" + esc(h.pejabatNama) + "</div><div>" + esc(h.pejabatNip) + "</div></div>" +
      "</div>";

    var body =
      "<div class='doc-title'>SASARAN KINERJA PEGAWAI<br>PENDEKATAN HASIL KERJA KUANTITATIF<br>BAGI PEJABAT ADMINISTRASI DAN PEJABAT FUNGSIONAL</div>" +
      "<div class='meta-bar'><div>PEMERINTAH KAB. SINTANG</div><div>PERIODE PENILAIAN: " + esc(h.periodeLabel) + "</div></div>" +
      buildIdentitasTable(peg, h) +
      "<table class='bkn'>" +
        "<thead>" +
          "<tr class='hdr-blue'><th colspan='6' style='text-align:left;'>HASIL KERJA</th></tr>" +
          "<tr class='hdr-blue'><th style='width:3%;'>NO</th><th style='width:27%;'>RENCANA HASIL KERJA PIMPINAN YANG DIINTERVENSI</th><th style='width:20%;'>RENCANA HASIL KERJA</th><th style='width:8%;'>ASPEK</th><th style='width:31%;'>INDIKATOR KINERJA INDIVIDU</th><th style='width:11%;'>TARGET</th></tr>" +
          "<tr class='hdr-blue'><th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th><th>(5)</th><th>(6)</th></tr>" +
        "</thead>" +
        "<tbody>" +
          "<tr class='sec-row'><td colspan='6'>UTAMA</td></tr>" +
          renderRhkRows(utama) +
          (tambahan.length ? "<tr class='sec-row'><td colspan='6'>TAMBAHAN</td></tr>" + renderRhkRows(tambahan) : "") +
        "</tbody>" +
      "</table>" +
      "<table class='bkn'>" +
        "<tr class='hdr-blue'><th colspan='3' style='text-align:left;'>PERILAKU KERJA</th></tr>" +
        perilakuRows +
      "</table>" +
      ttdBlock +
      "<div class='page-break'></div>" +
      "<div class='doc-title' style='margin-top:8px;'>LAMPIRAN SASARAN KINERJA PEGAWAI</div>" +
      "<div class='meta-bar'><div>PEMERINTAH KAB. SINTANG</div><div>PERIODE PENILAIAN: " + esc(h.periodeLabel) + "</div></div>" +
      "<table class='bkn'>" +
        "<tr class='hdr-blue'><td colspan='2' style='text-align:left;'>DUKUNGAN SUMBER DAYA</td></tr>" +
        (dukunganRows || "<tr><td colspan='2'>-</td></tr>") +
        "<tr class='hdr-blue'><td colspan='2' style='text-align:left;'>SKEMA PERTANGGUNGJAWABAN</td></tr>" +
        (skemaRows || "<tr><td colspan='2'>-</td></tr>") +
        "<tr class='hdr-blue'><td colspan='2' style='text-align:left;'>KONSEKUENSI</td></tr>" +
        (konsRows || "<tr><td colspan='2'>-</td></tr>") +
      "</table>" +
      ttdBlock;

    openPrintWindow("SKP_RHK_" + (peg.nama || "Pegawai") + "_" + (data.tahun || 2026), body, "landscape");
  }

  /**
   * 2. CETAK EVALUASI KINERJA PEGAWAI (TW I-IV / FINAL) (LANDSCAPE)
   * Persis format 2._EVALUASI_KINERJA_PEGAWAI_TW_1.pdf
   */
  function printEvaluasiKinerja(data) {
    var peg = data.pegawai || {};
    var h = data.header || {};
    var ev = data.evaluasi || {};
    var rhkList = data.rhkList || [];
    var berakhlak = data.berakhlakItems || [];
    var realMap = ev.realisasiRhk || {};
    var ubPerilaku = ev.umpanBalikPerilaku || {};

    var utama = rhkList.filter(function (r) { return String(r.kategori || "UTAMA").toUpperCase() !== "TAMBAHAN"; });
    var tambahan = rhkList.filter(function (r) { return String(r.kategori || "").toUpperCase() === "TAMBAHAN"; });

    var seq = 0;
    function renderEvalRows(list) {
      if (!list.length) return "<tr><td colspan='8' class='center'>-</td></tr>";
      return list.map(function (r) {
        seq++;
        var rm = realMap[String(r.id)] || {};
        var rKuan = rm.realisasiKuantitas || ("100 % berdasarkan " + (r.ikiKuantitas || "bukti dukung"));
        var rKual = rm.realisasiKualitas || ("100 % berdasarkan " + (r.ikiKualitas || "standar SOP"));
        var rWkt = rm.realisasiWaktu || "100 % berdasarkan Waktu penyelesaian";
        var ubKuan = rm.umpanBalikKuantitas || "Pimpinan: 👍";
        var ubKual = rm.umpanBalikKualitas || "Pimpinan: 👍";
        var ubWkt = rm.umpanBalikWaktu || "Pimpinan: 👍";
        return (
          "<tr>" +
            "<td rowspan='3' class='center'>" + seq + "</td>" +
            "<td rowspan='3'>" + nl2br(r.rhkPimpinan) + "</td>" +
            "<td rowspan='3'>" + nl2br(r.rhkPegawai) + "</td>" +
            "<td>Kuantitas</td>" +
            "<td>" + nl2br(r.ikiKuantitas) + "</td>" +
            "<td class='center'>" + esc(r.targetKuantitas) + "</td>" +
            "<td class='center'>" + nl2br(rKuan) + "</td>" +
            "<td><strong>" + esc(ubKuan) + "</strong></td>" +
          "</tr>" +
          "<tr>" +
            "<td>Kualitas</td>" +
            "<td>" + nl2br(r.ikiKualitas) + "</td>" +
            "<td class='center'>" + esc(r.targetKualitas) + "</td>" +
            "<td class='center'>" + nl2br(rKual) + "</td>" +
            "<td><strong>" + esc(ubKual) + "</strong></td>" +
          "</tr>" +
          "<tr>" +
            "<td>Waktu</td>" +
            "<td>" + nl2br(r.ikiWaktu) + "</td>" +
            "<td class='center'>" + esc(r.targetWaktu) + "</td>" +
            "<td class='center'>" + nl2br(rWkt) + "</td>" +
            "<td><strong>" + esc(ubWkt) + "</strong></td>" +
          "</tr>"
        );
      }).join("");
    }

    var eksMap = h.ekspektasiBerakhlak || {};
    var perilakuRows = berakhlak.map(function (b) {
      var eks = eksMap[String(b.no)] || "";
      var ub = ubPerilaku[String(b.no)] || "Pimpinan: 👍";
      return (
        "<tr><td class='center' style='width:3%;'>" + b.no + "</td><td colspan='3'>" + esc(b.nama) + "</td></tr>" +
        "<tr>" +
          "<td></td>" +
          "<td style='width:55%;'>" + b.poin.map(function (pt) { return "- " + esc(pt); }).join("<br>") + "</td>" +
          "<td style='width:20%;'>Ekspektasi Khusus Pimpinan:<br>" + nl2br(eks) + "</td>" +
          "<td style='width:22%;'><strong>" + esc(ub) + "</strong></td>" +
        "</tr>"
      );
    }).join("");

    var body =
      "<div class='doc-title'>EVALUASI KINERJA PEGAWAI<br>PENDEKATAN HASIL KERJA KUANTITATIF<br><br>PERIODE: " + esc(ev.periodeTw || "TRIWULAN I") + "</div>" +
      "<div class='meta-bar'><div>PEMERINTAH KAB. SINTANG</div><div>PERIODE PENILAIAN: " + esc(ev.periodeTanggal || h.periodeLabel) + "</div></div>" +
      buildIdentitasTable(peg, h) +
      "<table class='bkn'>" +
        "<tr class='hdr-blue'><td style='text-align:left;'><strong>CAPAIAN KINERJA ORGANISASI</strong><br>" + esc(ev.capaianOrganisasi || "BAIK") + "</td></tr>" +
        "<tr class='hdr-blue'><td style='text-align:left;height:36px;'><strong>POLA DISTRIBUSI:</strong><br>" + nl2br(ev.polaDistribusi || "") + "</td></tr>" +
      "</table>" +
      "<table class='bkn'>" +
        "<thead>" +
          "<tr class='hdr-blue'><th colspan='8' style='text-align:left;'>HASIL KERJA</th></tr>" +
          "<tr class='hdr-blue'>" +
            "<th style='width:3%;'>NO</th><th style='width:19%;'>RENCANA HASIL KERJA PIMPINAN YANG DIINTERVENSI</th>" +
            "<th style='width:15%;'>RENCANA HASIL KERJA</th><th style='width:7%;'>ASPEK</th>" +
            "<th style='width:18%;'>INDIKATOR KINERJA INDIVIDU</th><th style='width:8%;'>TARGET</th>" +
            "<th style='width:16%;'>REALISASI BERDASARKAN BUKTI DUKUNG</th><th style='width:14%;'>UMPAN BALIK BERKELANJUTAN BERDASARKAN BUKTI DUKUNG</th>" +
          "</tr>" +
          "<tr class='hdr-blue'><th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th><th>(5)</th><th>(6)</th><th>(7)</th><th>(8)</th></tr>" +
        "</thead>" +
        "<tbody>" +
          "<tr class='sec-row'><td colspan='8'>UTAMA</td></tr>" +
          renderEvalRows(utama) +
          (tambahan.length ? "<tr class='sec-row'><td colspan='8'>TAMBAHAN</td></tr>" + renderEvalRows(tambahan) : "") +
          "<tr class='hdr-blue'><td colspan='8' style='text-align:left;'><strong>RATING HASIL KERJA</strong><br>" + esc(ev.ratingHasilKerja || "SESUAI EKSPEKTASI") + "</td></tr>" +
        "</tbody>" +
      "</table>" +
      "<table class='bkn'>" +
        "<tr class='hdr-blue'><th colspan='3' style='text-align:left;'>PERILAKU KERJA</th><th>UMPAN BALIK BERKELANJUTAN BERDASARKAN BUKTI DUKUNG</th></tr>" +
        perilakuRows +
        "<tr class='hdr-blue'><td colspan='4' style='text-align:left;'><strong>RATING PERILAKU KERJA</strong><br>" + esc(ev.ratingPerilakuKerja || "SESUAI EKSPEKTASI") + "</td></tr>" +
        "<tr class='hdr-blue'><td colspan='4' style='text-align:left;'><strong>PREDIKAT KINERJA PEGAWAI</strong><br>" + esc(ev.predikatKinerja || "BAIK") + "</td></tr>" +
      "</table>" +
      "<div class='ttd-wrap'>" +
        "<div class='ttd-box'><div>&nbsp;</div><div>Pegawai yang Dinilai</div><div class='ttd-space'></div><div>" + esc(peg.nama) + "</div><div>" + esc(peg.nip) + "</div></div>" +
        "<div class='ttd-box'><div>Binjai Hulu, " + esc(ev.tanggalTtd || ("31 Desember " + data.tahun)) + "</div><div>Pejabat Penilai Kinerja</div><div class='ttd-space'></div><div>" + esc(h.pejabatNama) + "</div><div>" + esc(h.pejabatNip) + "</div></div>" +
      "</div>";

    openPrintWindow("EVALUASI_KINERJA_" + (ev.periodeTw || "TW1") + "_" + (peg.nama || "Pegawai"), body, "landscape");
  }

  /**
   * 3. CETAK DOKUMEN EVALUASI KINERJA PEGAWAI (PORTRAIT + GARUDA PANCASILA)
   * Persis format 3._DOKUMEN_EVALUASI_KINERJA_PEGAWAI_TW_1.pdf
   */
  function printDokumenEvaluasi(data) {
    var peg = data.pegawai || {};
    var h = data.header || {};
    var ev = data.evaluasi || {};

    var body =
      "<div style='text-align:center;margin-bottom:8px;'>" + GARUDA_SVG + "</div>" +
      "<div class='doc-title' style='font-size:10.5pt;margin-bottom:14px;'>DOKUMEN EVALUASI KINERJA PEGAWAI<br><br>PERIODE : " + esc(ev.periodeTw || "TRIWULAN I") + "</div>" +
      "<div class='meta-bar' style='margin-bottom:6px;align-items:flex-end;'>" +
        "<div>PEMERINTAH KAB. SINTANG</div>" +
        "<div style='text-align:left;'>PERIODE PENILAIAN:<br>" + esc(ev.periodeTanggal || h.periodeLabel) + "</div>" +
      "</div>" +
      "<table class='dok-table'>" +
        "<tr class='dok-hdr'><td style='width:5%;text-align:center;'>1.</td><td colspan='3'>PEGAWAI YANG DINILAI</td></tr>" +
        "<tr><td rowspan='5'></td><td style='width:34%;'>NAMA</td><td style='width:3%;text-align:center;'>:</td><td>" + esc(peg.nama) + "</td></tr>" +
        "<tr><td>NIP</td><td style='text-align:center;'>:</td><td>" + esc(peg.nip) + "</td></tr>" +
        "<tr><td>PANGKAT/GOL RUANG</td><td style='text-align:center;'>:</td><td>" + esc(peg.pangkatGol) + "</td></tr>" +
        "<tr><td>JABATAN</td><td style='text-align:center;'>:</td><td>" + esc(peg.jabatan) + "</td></tr>" +
        "<tr><td>UNIT KERJA</td><td style='text-align:center;'>:</td><td>" + esc(peg.unitKerja) + "</td></tr>" +

        "<tr class='dok-hdr'><td style='text-align:center;'>2.</td><td colspan='3'>PEJABAT PENILAI KINERJA</td></tr>" +
        "<tr><td rowspan='5'></td><td>NAMA</td><td style='text-align:center;'>:</td><td>" + esc(h.pejabatNama) + "</td></tr>" +
        "<tr><td>NIP</td><td style='text-align:center;'>:</td><td>" + esc(h.pejabatNip) + "</td></tr>" +
        "<tr><td>PANGKAT/GOL RUANG</td><td style='text-align:center;'>:</td><td>" + esc(h.pejabatPangkat) + "</td></tr>" +
        "<tr><td>JABATAN</td><td style='text-align:center;'>:</td><td>" + esc(h.pejabatJabatan) + "</td></tr>" +
        "<tr><td>UNIT KERJA</td><td style='text-align:center;'>:</td><td>" + esc(h.pejabatUnit) + "</td></tr>" +

        "<tr class='dok-hdr'><td style='text-align:center;'>3.</td><td colspan='3'>ATASAN PEJABAT PENILAI KINERJA</td></tr>" +
        "<tr><td rowspan='5'></td><td>NAMA</td><td style='text-align:center;'>:</td><td>" + esc(h.atasanNama) + "</td></tr>" +
        "<tr><td>NIP</td><td style='text-align:center;'>:</td><td>" + esc(h.atasanNip) + "</td></tr>" +
        "<tr><td>PANGKAT/GOL RUANG</td><td style='text-align:center;'>:</td><td>" + esc(h.atasanPangkat) + "</td></tr>" +
        "<tr><td>JABATAN</td><td style='text-align:center;'>:</td><td>" + esc(h.atasanJabatan) + "</td></tr>" +
        "<tr><td>UNIT KERJA</td><td style='text-align:center;'>:</td><td>" + esc(h.atasanUnit) + "</td></tr>" +

        "<tr class='dok-hdr'><td style='text-align:center;'>4.</td><td colspan='3'>EVALUASI KINERJA</td></tr>" +
        "<tr><td rowspan='2'></td><td>CAPAIAN KINERJA ORGANISASI</td><td style='text-align:center;'>:</td><td>" + esc(ev.capaianOrganisasi || "BAIK") + "</td></tr>" +
        "<tr><td>PREDIKAT KINERJA PEGAWAI</td><td style='text-align:center;'>:</td><td>" + esc(ev.predikatKinerja || "BAIK") + "</td></tr>" +

        "<tr class='dok-hdr'><td style='text-align:center;'>5.</td><td colspan='3'>CATATAN/REKOMENDASI</td></tr>" +
        "<tr><td></td><td colspan='3' style='height:34px;'>" + nl2br(ev.catatanRekomendasi || "") + "</td></tr>" +
      "</table>" +
      "<div class='ttd-wrap' style='margin-top:34px;padding:0 24px;'>" +
        "<div class='ttd-box'><div>Binjai Hulu, " + esc(ev.tanggalTtd || ("31 Desember " + data.tahun)) + "</div><div>7. Pegawai yang Dinilai</div><div class='ttd-space'></div><div>" + esc(peg.nama) + "</div><div>" + esc(peg.nip) + "</div></div>" +
        "<div class='ttd-box'><div>Binjai Hulu, " + esc(ev.tanggalTtd || ("31 Desember " + data.tahun)) + "</div><div>6. Pejabat Penilai Kinerja</div><div class='ttd-space'></div><div>" + esc(h.pejabatNama) + "</div><div>" + esc(h.pejabatNip) + "</div></div>" +
      "</div>";

    openPrintWindow("DOKUMEN_EVALUASI_KINERJA_" + (ev.periodeTw || "TW1") + "_" + (peg.nama || "Pegawai"), body, "portrait");
  }

  /**
   * 4. CETAK SK TIM & AKREDITASI (F4 / FOLIO BOOKMAN OLD STYLE BERSIH)
   */
  function printSkTimResmi(skHtml, title) {
    var win = window.open("", "_blank", "width=980,height=800");
    if (!win) {
      alert("Pop-up diblokir browser. Izinkan pop-up untuk mencetak SK Tim.");
      return;
    }
    var css =
      "@page { size: 215mm 330mm portrait; margin: 20mm 20mm 20mm 20mm; }\n" +
      "body { font-family: 'Bookman Old Style', Georgia, serif; font-size: 10.5pt; line-height: 1.48; color: #000; background: #fff; margin: 0; padding: 18px; }\n" +
      ".print-toolbar { display:flex; justify-content:space-between; align-items:center; padding:10px 14px; background:#0f2b5b; color:#fff; border-radius:8px; margin-bottom:14px; font-family:'Segoe UI',sans-serif; }\n" +
      ".print-toolbar button { background:#2563eb; color:#fff; border:none; padding:7px 14px; border-radius:6px; font-weight:700; cursor:pointer; font-size:12px; }\n" +
      "@media print { .print-toolbar { display:none !important; } body { padding:0; } .sk-page-break { page-break-before: always; } }\n" +
      "table.sk-tbl { width:100%; border-collapse:collapse; margin:10px 0; font-size:10pt; }\n" +
      "table.sk-tbl th, table.sk-tbl td { border:1px solid #000; padding:6px 8px; vertical-align:top; }\n" +
      "table.sk-tbl th { background:#f1f5f9; text-align:left; }\n" +
      ".sk-kop-bar { display:flex; align-items:center; justify-content:space-between; gap:12px; border-bottom:3px double #000; padding-bottom:8px; margin-bottom:14px; }\n" +
      ".sk-kop-bar img { height:72px; width:auto; object-fit:contain; }\n" +
      ".sk-kop-text { flex:1; text-align:center; line-height:1.25; }\n" +
      ".sk-ttd { width:52%; margin-left:auto; text-align:center; margin-top:24px; page-break-inside:avoid; }\n";
    win.document.open();
    win.document.write(
      "<!DOCTYPE html><html lang='id'><head><meta charset='UTF-8'><title>" + esc(title || "SK Tim Puskesmas Mensiku") + "</title><style>" + css + "</style></head><body>" +
      "<div class='print-toolbar'><div><strong>" + esc(title || "SK Tim & Akreditasi UPTD Puskesmas Mensiku") + "</strong> &mdash; Kertas F4 Bookman Old Style</div><div><button onclick='window.print()'>Cetak / Simpan PDF</button></div></div>" +
      skHtml +
      "</body></html>"
    );
    win.document.close();
  }

  /**
   * 5. CETAK REKAP EVIDEN HARIAN PEGAWAI (F4 LANDSCAPE/PORTRAIT BER-KOP)
   */
  function printRekapEvidenResmi(htmlContent, title) {
    openPrintWindow(title || "Rekapitulasi_Capaian_Kinerja_SKP", htmlContent, "landscape");
  }

  return {
    printRhkSkp: printRhkSkp,
    printEvaluasiKinerja: printEvaluasiKinerja,
    printDokumenEvaluasi: printDokumenEvaluasi,
    printSkTimResmi: printSkTimResmi,
    printRekapEvidenResmi: printRekapEvidenResmi,
  };
})();
