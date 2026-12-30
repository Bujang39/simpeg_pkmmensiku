/**
 * SIMPEG UPTD Puskesmas Mensiku — Core Frontend Module (Migrated to Cloudflare Workers + D1)
 * Mempertahankan 100% fitur SIMPEG + terintegrasi dengan Login Tunggal Presensi,
 * Presensi Online, Laporan Analisis Absen, dan Panel Admin Khusus.
 */
var BG_GEDUNG_RAW = "1H0aFoKONpYdJAvbqtJb3R-BFU89MhWPh";
var SESSION_STORAGE_KEY = (window.APP_CONFIG && window.APP_CONFIG.SESSION_KEY) || "simpeg_mensiku_session_v1";
var DARK_MODE_STORAGE_KEY = "simpeg_mensiku_dark_mode_v1";
var FEED_LIKES_STORAGE_KEY = "simpeg_mensiku_feed_likes_v1";

var currentUser = null;
var monitoringLoaded = false;
var sheetDashboardLoaded = false;
var pelayananLoaded = false;
var allPegawaiData = [];
var galeriMediaList = [];
var currentVideoIdx = 0;
var activeYoutubeId = "";
var selectedLokasiFilter = "";

var defaultInfoPosts = [
  {
    id: "info-default-1",
    tag: "Pelayanan & ILP",
    badgeColor: "#0f766e",
    judul: "Semangat Pelayanan & Integrasi Layanan Primer",
    isi: "Pastikan kelengkapan data profil & dukungan layanan klaster berjalan tertib demi mutu pelayanan masyarakat Binjai Hulu.",
    waktu: "Info Unit"
  },
  {
    id: "info-default-2",
    tag: "Pengumuman",
    badgeColor: "#0284c7",
    judul: "Soliditas & Kebugaran Bersama",
    isi: "Selaraskan jadwal kunjungan lapangan, pencatatan capaian, dan tindak lanjut pasien rutin bersama tim jejaring unit.",
    waktu: "Kegiatan Tim"
  },
  {
    id: "info-default-3",
    tag: "Info Unit",
    badgeColor: "#7c3aed",
    judul: "Koordinasi Posyandu & PROLANIS",
    isi: "Tetap jaga kekompakan, semangat kerja, dan kebugaran tim baik saat bertugas di unit maupun agenda olahraga bersama.",
    waktu: "Budaya Kerja"
  }
];

var currentInfoPosts = defaultInfoPosts.slice();
var currentJadwalTl = [];
var currentJadwalPoli = [];

var solidMenuPalettes = [
  { bg: "#0f766e", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#0284c7", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#4f46e5", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#7c3aed", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#db2777", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#e11d48", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#ea580c", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#d97706", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#15803d", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#0369a1", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#6d28d9", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" },
  { bg: "#be123c", text: "#ffffff", badgeBg: "rgba(255,255,255,0.20)", iconColor: "#ffffff" }
];

var luxuryRowThemes = [
  { rowBg: "#f0fdfa", pillBg: "#0f766e", pillText: "#ffffff", borderAccent: "#0f766e" },
  { rowBg: "#eff6ff", pillBg: "#1d4ed8", pillText: "#ffffff", borderAccent: "#1d4ed8" },
  { rowBg: "#faf5ff", pillBg: "#7e22ce", pillText: "#ffffff", borderAccent: "#7e22ce" },
  { rowBg: "#fffbeb", pillBg: "#b45309", pillText: "#fef3c7", borderAccent: "#d97706" },
  { rowBg: "#fff1f2", pillBg: "#be123c", pillText: "#ffffff", borderAccent: "#be123c" },
  { rowBg: "#ecfeff", pillBg: "#0e7490", pillText: "#ffffff", borderAccent: "#0e7490" },
  { rowBg: "#fdf2f8", pillBg: "#a21caf", pillText: "#ffffff", borderAccent: "#a21caf" },
  { rowBg: "#f0fdf4", pillBg: "#15803d", pillText: "#ffffff", borderAccent: "#15803d" },
  { rowBg: "#fff7ed", pillBg: "#c2410c", pillText: "#ffffff", borderAccent: "#c2410c" },
  { rowBg: "#eef2ff", pillBg: "#3730a3", pillText: "#ffffff", borderAccent: "#3730a3" }
];

function getLuxuryTheme(indexOrNo) {
  var idx = Math.max(0, (Number(indexOrNo) || 1) - 1);
  return luxuryRowThemes[idx % luxuryRowThemes.length];
}

var IDCARD_PEMDA_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110">' +
      '<path d="M50 5 L92 22 V60 C92 86 50 105 50 105 C50 105 8 86 8 60 V22 Z" fill="#0f766e" stroke="#ca8a04" stroke-width="5"/>' +
      '<circle cx="50" cy="48" r="18" fill="#fef08a"/>' +
      '<text x="50" y="54" text-anchor="middle" font-size="16" font-weight="bold" fill="#0f172a">STG</text>' +
      '<text x="50" y="84" text-anchor="middle" font-size="11" font-weight="bold" fill="#ffffff">SINTANG</text>' +
    "</svg>"
  );

var IDCARD_PKM_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      '<polygon points="50,4 92,27 92,73 50,96 8,73 8,27" fill="#ffffff" stroke="#16a34a" stroke-width="6"/>' +
      '<rect x="40" y="22" width="20" height="56" rx="4" fill="#16a34a"/>' +
      '<rect x="22" y="40" width="56" height="20" rx="4" fill="#16a34a"/>' +
    "</svg>"
  );

function getIdCardQrUrl(idPegawai) {
  var publicUrl = "https://simpegmensiku.pages.dev/id.html?id=" + encodeURIComponent(idPegawai || "");
  return {
    publicUrl: publicUrl,
    qrImgUrl: "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=4&data=" + encodeURIComponent(publicUrl)
  };
}

function getStatusCardTheme(statusText) {
  var s = String(statusText || "").trim().toUpperCase();
  if (s.indexOf("PNS") !== -1) return { primary: "#047857", secondary: "#064e3b", accent1: "#047857", accent2: "#065f46", gold: "#e6b843" };
  if (s.indexOf("PARUH WAKTU") !== -1 || s.indexOf("PW") !== -1) return { primary: "#0e7490", secondary: "#164e63", accent1: "#0891b2", accent2: "#0e7490", gold: "#fbbf24" };
  if (s.indexOf("PPPK") !== -1) return { primary: "#1d4ed8", secondary: "#1e3a8a", accent1: "#2563eb", accent2: "#1e40af", gold: "#f59e0b" };
  if (s.indexOf("BLUD") !== -1) return { primary: "#6d28d9", secondary: "#4c1d95", accent1: "#7c3aed", accent2: "#5b21b6", gold: "#facc15" };
  if (s.indexOf("KONTRAK") !== -1 || s.indexOf("DAERAH") !== -1 || s.indexOf("PTT") !== -1 || s.indexOf("NUSANTARA") !== -1) {
    return { primary: "#c2410c", secondary: "#7c2d12", accent1: "#ea580c", accent2: "#9a3412", gold: "#fde047" };
  }
  return { primary: "#0f766e", secondary: "#115e59", accent1: "#0f766e", accent2: "#134e4a", gold: "#e6b843" };
}

function buildKalbarMotifSvg(theme) {
  var cRed = escapeHtml(theme.accent2 || "#b91c1c");
  var cGold = escapeHtml(theme.gold || "#eab308");
  var cTeal = escapeHtml(theme.primary || "#0f766e");
  return (
    '<svg class="idcard-motif-svg" viewBox="0 0 240 374" preserveAspectRatio="none" aria-hidden="true">' +
      "<defs>" +
        '<pattern id="kalbar-border-pat-' + cTeal.replace("#", "") + '" width="24" height="24" patternUnits="userSpaceOnUse">' +
          '<polygon points="12,2 22,12 12,22 2,12" fill="none" stroke="' + cGold + '" stroke-width="1.3" opacity="0.85"/>' +
          '<circle cx="12" cy="12" r="2.2" fill="' + cRed + '"/>' +
          '<path d="M0,12 Q6,6 12,12 T24,12" fill="none" stroke="#ffffff" stroke-width="0.9" opacity="0.55"/>' +
          '<path d="M2,2 H7 V7 M22,2 H17 V7 M2,22 H7 V17 M22,22 H17 V17" fill="none" stroke="' + cGold + '" stroke-width="1.1" opacity="0.8"/>' +
        "</pattern>" +
      "</defs>" +
      '<rect x="0" y="0" width="240" height="374" rx="18" fill="url(#kalbar-border-pat-' + cTeal.replace("#", "") + ')"/>' +
      '<rect x="6" y="6" width="228" height="362" rx="14" fill="none" stroke="' + cGold + '" stroke-width="1.4" opacity="0.9"/>' +
    "</svg>"
  );
}

function drawRoundRectCanvas(ctx, x, y, w, h, r) {
  var radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  var words = String(text || "").split(/\s+/).filter(Boolean);
  if (!words.length) return y;
  var lines = [];
  var cur = "";
  for (var i = 0; i < words.length; i++) {
    var test = cur ? cur + " " + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = words[i];
      if (maxLines && lines.length >= maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && (!maxLines || lines.length < maxLines)) lines.push(cur);
  for (var j = 0; j < lines.length; j++) ctx.fillText(lines[j], x, y + j * lineHeight);
  return y + lines.length * lineHeight;
}

function loadImageForCanvas(srcUrl, isDataUrl) {
  return new Promise(function (resolve) {
    if (!srcUrl) return resolve(null);
    var img = new Image();
    if (!isDataUrl) img.crossOrigin = "anonymous";
    img.onload = function () { resolve(img); };
    img.onerror = function () { resolve(null); };
    img.src = srcUrl;
  });
}

async function getFotoDataUrlPromise(fotoUrl) {
  if (!fotoUrl) return "";
  if (fotoUrl.indexOf("data:image/") === 0) return fotoUrl;
  try {
    var res = await window.ApiClient.get("/api/foto-proxy?url=" + encodeURIComponent(fotoUrl));
    return (res && res.success && res.dataUrl) ? res.dataUrl : "";
  } catch (e) {
    return "";
  }
}

function sanitizeFilenamePart(str) {
  return String(str || "Pegawai").trim().replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "Pegawai";
}

function triggerCanvasDownload(dataUrl, fileName) {
  var link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  setTimeout(function () { if (link.parentNode) link.parentNode.removeChild(link); }, 400);
}

function drawFrontCardOnCanvas(ctx, offsetX, offsetY, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, loadedImg, initials, gedungImg, qrImg) {
  ctx.save();
  ctx.translate(offsetX, offsetY);
  var frameGrad = ctx.createLinearGradient(0, 0, cardW, cardH);
  frameGrad.addColorStop(0, "#fef08a");
  frameGrad.addColorStop(0.35, stTheme.gold || "#e6b843");
  frameGrad.addColorStop(0.68, stTheme.primary || "#047857");
  frameGrad.addColorStop(1, stTheme.gold || "#e6b843");
  ctx.fillStyle = frameGrad;
  drawRoundRectCanvas(ctx, 0, 0, cardW, cardH, 34);
  ctx.fill();

  var pad = 14;
  var innerW = cardW - pad * 2;
  var innerH = cardH - pad * 2;
  ctx.fillStyle = "#ffffff";
  drawRoundRectCanvas(ctx, pad, pad, innerW, innerH, 24);
  ctx.fill();

  // Header Top Label
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.font = "800 16px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText("PEMERINTAH KABUPATEN SINTANG  |  UPTD PUSKESMAS MENSIKU", cardW / 2, pad + 38);

  // Banner Instansi
  var bannerX = pad + 26, bannerY = pad + 56, bannerW = innerW - 52, bannerH = 82;
  var bannerGrad = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY + bannerH);
  bannerGrad.addColorStop(0, stTheme.primary);
  bannerGrad.addColorStop(1, stTheme.secondary);
  ctx.fillStyle = bannerGrad;
  drawRoundRectCanvas(ctx, bannerX, bannerY, bannerW, bannerH, 16);
  ctx.fill();
  ctx.strokeStyle = stTheme.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 25px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText("UPTD PUSKESMAS MENSIKU", cardW / 2, bannerY + 36);
  ctx.font = "600 15px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillStyle = "#f1f5f9";
  ctx.fillText("Kabupaten Sintang \u2022 Kalimantan Barat", cardW / 2, bannerY + 62);

  // Gedung Puskesmas Backdrop
  var bgY = bannerY + bannerH + 14, bgH = 260;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, bgY, innerW, bgH);
  ctx.clip();
  if (gedungImg) {
    var gScale = Math.max(innerW / gedungImg.width, bgH / gedungImg.height);
    var gw = gedungImg.width * gScale, gh = gedungImg.height * gScale;
    ctx.drawImage(gedungImg, pad + (innerW - gw) / 2, bgY + (bgH - gh) / 2, gw, gh);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(pad, bgY, innerW, bgH);
  } else {
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(pad, bgY, innerW, bgH);
  }
  ctx.restore();
  ctx.fillStyle = stTheme.gold;
  ctx.fillRect(pad, bgY, innerW, 5);
  ctx.fillRect(pad, bgY + bgH - 5, innerW, 5);

  // Foto Lingkaran Besar Berbingkai Emas
  var cx = cardW / 2, cy = bgY + bgH / 2, rad = 116;
  var ringGrad = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
  ringGrad.addColorStop(0, "#fef08a");
  ringGrad.addColorStop(0.5, stTheme.gold);
  ringGrad.addColorStop(1, stTheme.primary);
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rad + 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.clip();
  if (loadedImg) {
    var scale = Math.max((rad * 2) / loadedImg.width, (rad * 2) / loadedImg.height);
    var drawW = loadedImg.width * scale, drawH = loadedImg.height * scale;
    ctx.drawImage(loadedImg, cx - drawW / 2, cy - rad, drawW, drawH);
  } else {
    ctx.fillStyle = stTheme.primary;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 62px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(initials, cx, cy + 20);
  }
  ctx.restore();

  // Nama Pegawai
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 28px 'Segoe UI', Tahoma, sans-serif";
  var nextY = wrapCanvasText(ctx, String(p.nama || "-").toUpperCase(), cardW / 2, bgY + bgH + 44, innerW - 44, 34, 2);

  // Pita Pangkat / Golongan (atau Jabatan utk Non-ASN)
  var pangkatText = String(p.pangkatGol || "").trim();
  if (!pangkatText || pangkatText === "-") pangkatText = String(p.jabatan || unitLabel || "Staf Puskesmas").trim();
  var pkW = Math.min(innerW - 70, 470), pkX = (cardW - pkW) / 2, pkY = nextY + 6;
  var pkGrad = ctx.createLinearGradient(pkX, pkY, pkX + pkW, pkY + 42);
  pkGrad.addColorStop(0, stTheme.primary);
  pkGrad.addColorStop(1, stTheme.secondary);
  ctx.fillStyle = pkGrad;
  drawRoundRectCanvas(ctx, pkX, pkY, pkW, 42, 21);
  ctx.fill();
  ctx.strokeStyle = stTheme.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText(pangkatText.slice(0, 38), cardW / 2, pkY + 27);

  // Pill NIP / ID Presensi
  var nipBoxW = innerW - 96, nipBoxX = (cardW - nipBoxW) / 2, nipBoxY = pkY + 54;
  ctx.fillStyle = "#f8fafc";
  drawRoundRectCanvas(ctx, nipBoxX, nipBoxY, nipBoxW, 40, 20);
  ctx.fill();
  ctx.strokeStyle = stTheme.primary;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 19px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText(asnFlag ? "NIP. " + (nipClean || "-") : "ID. " + (p.idPegawai || "-"), cardW / 2, nipBoxY + 26);

  // QR Code + Label Scan
  var qrY = nipBoxY + 56, qrSize = 148;
  var qrX = pad + 72;
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } else {
    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(qrX, qrY, qrSize, qrSize);
  }
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(qrX + qrSize + 24, qrY + 14, 3, qrSize - 28);

  var infoCx = qrX + qrSize + 150;
  ctx.fillStyle = stTheme.primary;
  drawRoundRectCanvas(ctx, infoCx - 102, qrY + 24, 204, 36, 9);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 17px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText("SCAN QR CODE", infoCx, qrY + 48);
  ctx.fillStyle = "#1e293b";
  ctx.font = "700 18px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText("Lihat Identitas", infoCx, qrY + 90);
  ctx.fillText("Pegawai Digital", infoCx, qrY + 114);

  // Pill Status Kepegawaian di Bawah
  var pillW = innerW - 110, pillX = (cardW - pillW) / 2, pillY = pad + innerH - 72, pillH = 52;
  var pillGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY + pillH);
  pillGrad.addColorStop(0, stTheme.primary);
  pillGrad.addColorStop(1, stTheme.secondary);
  ctx.fillStyle = pillGrad;
  drawRoundRectCanvas(ctx, pillX, pillY, pillW, pillH, 26);
  ctx.fill();
  ctx.strokeStyle = stTheme.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 22px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText(String(p.statusPegawai || "PEGAWAI").toUpperCase(), cardW / 2, pillY + 34);
  ctx.restore();
}

function drawBackCardOnCanvas(ctx, offsetX, offsetY, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, gedungImg) {
  ctx.save();
  ctx.translate(offsetX, offsetY);
  var frameGrad = ctx.createLinearGradient(0, 0, cardW, cardH);
  frameGrad.addColorStop(0, "#fef08a");
  frameGrad.addColorStop(0.35, stTheme.gold);
  frameGrad.addColorStop(0.68, stTheme.primary);
  frameGrad.addColorStop(1, stTheme.gold);
  ctx.fillStyle = frameGrad;
  drawRoundRectCanvas(ctx, 0, 0, cardW, cardH, 34);
  ctx.fill();

  var pad = 14, innerW = cardW - pad * 2, innerH = cardH - pad * 2;
  ctx.fillStyle = "#06213d";
  drawRoundRectCanvas(ctx, pad, pad, innerW, innerH, 24);
  ctx.fill();

  // Header Atas
  var hGrad = ctx.createLinearGradient(pad, pad, pad + innerW, pad + 104);
  hGrad.addColorStop(0, stTheme.secondary);
  hGrad.addColorStop(1, stTheme.primary);
  ctx.fillStyle = hGrad;
  drawRoundRectCanvas(ctx, pad, pad, innerW, 102, 22);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 25px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText("UPTD PUSKESMAS MENSIKU", cardW / 2, pad + 48);
  ctx.font = "600 15px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText("Kabupaten Sintang \u2022 Kalimantan Barat", cardW / 2, pad + 78);

  // Ribbon Emas IDENTITAS PEGAWAI
  var rbW = 310, rbX = (cardW - rbW) / 2, rbY = pad + 102;
  var rbGrad = ctx.createLinearGradient(rbX, rbY, rbX, rbY + 42);
  rbGrad.addColorStop(0, "#fef08a");
  rbGrad.addColorStop(1, "#ca8a04");
  ctx.fillStyle = rbGrad;
  drawRoundRectCanvas(ctx, rbX, rbY, rbW, 42, 16);
  ctx.fill();
  ctx.fillStyle = "#0b192c";
  ctx.font = "900 19px 'Segoe UI', Tahoma, sans-serif";
  ctx.fillText("IDENTITAS PEGAWAI", cardW / 2, rbY + 28);

  // 9 Baris Identitas (Persis Gambar 2)
  var rows = [
    ["Nama", p.nama || "-"],
    ["Pangkat/Gol.", String(p.pangkatGol || "").trim() || "-"],
    ["NIP", asnFlag ? (nipClean || "-") : "-"],
    ["ID Presensi", p.idPegawai || "-"],
    ["No. HP", String(p.noHp || "").trim() || "-"],
    ["Unit Tugas", unitLabel],
    ["Jabatan", String(p.jabatan || "").trim() || "-"],
    ["Profesi", String(p.profesi || "").trim() || "-"],
    ["Status", p.statusPegawai || "-"]
  ];

  var curY = rbY + 76;
  for (var i = 0; i < rows.length; i++) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 16px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(rows[i][0], pad + 32, curY);
    ctx.fillText(":", pad + 168, curY);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 16px 'Segoe UI', Tahoma, sans-serif";
    var endY = wrapCanvasText(ctx, rows[i][1], pad + 186, curY, innerW - 216, 20, 2);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
    ctx.beginPath();
    ctx.moveTo(pad + 28, endY + 7);
    ctx.lineTo(pad + innerW - 28, endY + 7);
    ctx.stroke();
    curY = endY + 23;
  }

  // Foto Gedung Baru di Bawah
  var gY = pad + innerH - 270, gH = 196;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, gY, innerW, gH);
  ctx.clip();
  if (gedungImg) {
    var s2 = Math.max(innerW / gedungImg.width, gH / gedungImg.height);
    var gw2 = gedungImg.width * s2, gh2 = gedungImg.height * s2;
    ctx.drawImage(gedungImg, pad + (innerW - gw2) / 2, gY + (gH - gh2) / 2, gw2, gh2);
  }
  ctx.restore();
  ctx.fillStyle = stTheme.gold;
  ctx.fillRect(pad, gY, innerW, 6);
  ctx.fillRect(pad, gY + gH - 6, innerW, 6);

  // Footer Motto
  var mY = gY + gH;
  ctx.fillStyle = hGrad;
  ctx.fillRect(pad, mY, innerW, pad + innerH - mY);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "italic 700 28px Georgia, serif";
  ctx.fillText("Anda Sehat, Kami Bahagia.", cardW / 2, pad + innerH - 26);
  ctx.restore();
}

async function downloadIdCardPng(index) {
  var list = getFilteredPegawaiList();
  var p = list[index];
  if (!p) return;
  var stTheme = getStatusCardTheme(p.statusPegawai);
  var asnFlag = isAsnStatus(p.statusPegawai, p.isAsn);
  var unitLabel = getUnitPenempatanLabel(p);
  var nipClean = String(p.nip || "").trim();
  var initials = getInitials(p.nama);
  var qrInfo = getIdCardQrUrl(p.idPegawai);

  var loadedImg = null;
  if (p.fotoProfil) {
    var fotoDataUrl = await getFotoDataUrlPromise(p.fotoProfil);
    if (fotoDataUrl && fotoDataUrl.indexOf("data:image/") === 0) {
      loadedImg = await loadImageForCanvas(fotoDataUrl, true);
    }
  }
  var gedungImg = await loadImageForCanvas("assets/gedung-mensiku.jpg", false);
  var qrDataUrl = await getFotoDataUrlPromise(qrInfo.qrImgUrl);
  var qrImg = qrDataUrl ? await loadImageForCanvas(qrDataUrl, true) : await loadImageForCanvas(qrInfo.qrImgUrl, false);

  var cardW = 640, cardH = 1000, gap = 28;
  var canvas = document.createElement("canvas");
  canvas.width = cardW * 2 + gap;
  canvas.height = cardH;
  var ctx = canvas.getContext("2d");
  drawFrontCardOnCanvas(ctx, 0, 0, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, loadedImg, initials, gedungImg, qrImg);
  drawBackCardOnCanvas(ctx, cardW + gap, 0, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, gedungImg);

  var fileName = "ID_Card_Depan_Belakang_" + sanitizeFilenamePart(p.nama) + "_" + sanitizeFilenamePart(p.statusPegawai) + ".png";
  triggerCanvasDownload(canvas.toDataURL("image/png"), fileName);
}

function startLiveClock() {
  function updateClock() {
    var el = document.getElementById("live-clock-text");
    var splitMainEl = document.getElementById("split-clock-main");
    var splitSubEl = document.getElementById("split-clock-sub");
    var prsClockEl = document.getElementById("prs-live-clock");

    var now = new Date();
    var hariList = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    var bulanList = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    var dateStr = hariList[now.getDay()] + ", " + now.getDate() + " " + bulanList[now.getMonth()] + " " + now.getFullYear();
    var timeStr = ("0" + now.getHours()).slice(-2) + ":" + ("0" + now.getMinutes()).slice(-2) + ":" + ("0" + now.getSeconds()).slice(-2) + " WIB";

    if (el) el.textContent = dateStr + " \u2022 " + timeStr;
    if (splitMainEl) splitMainEl.textContent = dateStr;
    if (splitSubEl) splitSubEl.textContent = timeStr + " \u2022 Waktu Real-Time";
    if (prsClockEl) prsClockEl.textContent = timeStr;
  }
  updateClock();
  setInterval(updateClock, 1000);
}

function applyDarkModeState(isDark) {
  document.body.classList.toggle("dark-mode", Boolean(isDark));
  var iconEl = document.getElementById("dark-toggle-icon");
  var labelEl = document.getElementById("dark-toggle-label");
  if (iconEl) iconEl.className = isDark ? "bi bi-sun-fill me-1 text-warning" : "bi bi-moon-stars-fill me-1";
  if (labelEl) labelEl.textContent = isDark ? "Light Mode" : "Dark Mode";
}

function restoreDarkModePreference() {
  try { applyDarkModeState(localStorage.getItem(DARK_MODE_STORAGE_KEY) === "1"); } catch (e) {}
}

function toggleDarkMode() {
  var nextState = !document.body.classList.contains("dark-mode");
  applyDarkModeState(nextState);
  try { localStorage.setItem(DARK_MODE_STORAGE_KEY, nextState ? "1" : "0"); } catch (e) {}
}

function getLikedFeedMap() {
  try { return JSON.parse(localStorage.getItem(FEED_LIKES_STORAGE_KEY) || "{}"); } catch (e) { return {}; }
}

function toggleFeedLike(postId) {
  var map = getLikedFeedMap();
  map[postId] = !map[postId];
  try { localStorage.setItem(FEED_LIKES_STORAGE_KEY, JSON.stringify(map)); } catch (e) {}
  renderTeamFeed(currentInfoPosts);
}

function renderTeamFeed(posts) {
  var gridEl = document.getElementById("team-feed-grid");
  if (!gridEl) return;
  var list = (Array.isArray(posts) && posts.length > 0 ? posts : defaultInfoPosts).slice(0, 6);
  var likedMap = getLikedFeedMap();
  gridEl.innerHTML = list.map(function (post) {
    var isLiked = Boolean(likedMap[post.id]);
    var badgeBg = /^#[0-9a-fA-F]{6}$/.test(post.badgeColor || "") ? post.badgeColor : "#0f766e";
    return (
      '<div class="feed-post-card">' +
        "<div>" +
          '<div class="d-flex justify-content-between align-items-center gap-2 mb-2">' +
            '<span class="badge" style="background-color:' + badgeBg + ';color:#fff;font-size:0.7rem;">' + escapeHtml(post.tag || "Info Unit") + "</span>" +
            '<span class="text-muted" style="font-size:0.72rem;">' + escapeHtml(post.waktu || "") + "</span>" +
          "</div>" +
          '<div class="fw-bold small mb-1">' + escapeHtml(post.judul || "") + "</div>" +
          '<div class="text-muted" style="font-size:0.78rem;line-height:1.4;">' + escapeHtml(post.isi || "") + "</div>" +
        "</div>" +
        '<div class="d-flex justify-content-end pt-1">' +
          '<button type="button" class="feed-like-btn ' + (isLiked ? "liked" : "") + '" onclick="toggleFeedLike(\'' + escapeHtml(post.id) + "')\">" +
            '<i class="bi ' + (isLiked ? "bi-heart-fill" : "bi-heart") + '"></i><span>Semangat (' + (isLiked ? 1 : 0) + ")</span>" +
          "</button>" +
        "</div>" +
      "</div>"
    );
  }).join("");
}

function renderJadwalLists(tlItems, poliItems) {
  var tlScrollEl = document.getElementById("jadwal-tl-scroll");
  var tlCountEl = document.getElementById("jadwal-tl-count");
  var poliScrollEl = document.getElementById("jadwal-poli-scroll");
  var poliCountEl = document.getElementById("jadwal-poli-count");
  var tlList = Array.isArray(tlItems) ? tlItems : [];
  var poliList = Array.isArray(poliItems) ? poliItems : [];
  if (tlCountEl) tlCountEl.textContent = tlList.length + " agenda";
  if (poliCountEl) poliCountEl.textContent = poliList.length + " jadwal";

  if (tlScrollEl) {
    tlScrollEl.innerHTML = !tlList.length
      ? '<div class="text-muted small py-2">Belum ada jadwal kegiatan TL aktif.</div>'
      : tlList.map(function (item) {
          return '<div class="jadwal-row-item"><div class="d-flex justify-content-between align-items-center gap-2 mb-1">' +
            '<span class="fw-bold text-success"><i class="bi bi-calendar-check me-1"></i>' + escapeHtml(item.tanggal) + "</span>" +
            '<span class="badge bg-light text-dark border" style="font-size:0.68rem;">' + escapeHtml(item.lokasi) + "</span></div>" +
            '<div class="fw-semibold mb-1">' + escapeHtml(item.kegiatan) + "</div>" +
            '<div class="text-muted" style="font-size:0.73rem;"><i class="bi bi-people me-1"></i>Petugas: ' + escapeHtml(item.petugas) + "</div></div>";
        }).join("");
  }

  if (poliScrollEl) {
    poliScrollEl.innerHTML = !poliList.length
      ? '<div class="text-muted small py-2">Belum ada jadwal jaga poli aktif.</div>'
      : poliList.map(function (item) {
          var shiftText = item.shift && item.shift !== "-" ? " &bull; " + escapeHtml(item.shift) : "";
          return '<div class="jadwal-row-item"><div class="d-flex justify-content-between align-items-center gap-2 mb-1">' +
            '<span class="fw-bold text-primary"><i class="bi bi-clock-history me-1"></i>' + escapeHtml(item.hariTanggal) + "</span>" +
            '<span class="badge bg-info text-dark" style="font-size:0.68rem;">' + escapeHtml(item.poli) + "</span></div>" +
            '<div class="fw-semibold">' + escapeHtml(item.petugas) + '<span class="text-muted fw-normal">' + shiftText + "</span></div></div>";
        }).join("");
  }
}

async function loadPapanDanJadwal() {
  try {
    var res = await window.ApiClient.get("/api/papan-jadwal");
    if (res && res.success) {
      currentInfoPosts = Array.isArray(res.infoList) && res.infoList.length ? res.infoList.slice(0, 6) : defaultInfoPosts.slice();
      currentJadwalTl = Array.isArray(res.jadwalTl) ? res.jadwalTl : [];
      currentJadwalPoli = Array.isArray(res.jadwalPoli) ? res.jadwalPoli : [];
    }
  } catch (e) {}
  renderTeamFeed(currentInfoPosts);
  renderJadwalLists(currentJadwalTl, currentJadwalPoli);
}

function getInitials(nama) {
  var parts = String(nama || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "PG";
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

var IDCARD_WA_GREETING = "Salam Sehat !!! Simpeg UPTD Puskesmas Mensiku, Silahkan Lengkapi data Profil demi kelengkapan administrasi data Identitas Pegawai masing-masing, Terimakasih...";

function buildWhatsAppUrl(noHp) {
  var firstPart = String(noHp || "").split(/[\/,;|]+/)[0] || "";
  var digits = firstPart.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.indexOf("0062") === 0) digits = digits.substring(2);
  else if (digits.indexOf("0") === 0) digits = "62" + digits.substring(1);
  else if (digits.indexOf("8") === 0) digits = "62" + digits;
  if (digits.length < 10) return "";
  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(IDCARD_WA_GREETING);
}
window.buildWhatsAppUrl = buildWhatsAppUrl;

function getUnitPenempatanLabel(p) {
  var unit = String(p.unitPenempatan || "").trim();
  return (!unit || unit === "-" || unit === "0") ? "Belum Diisi" : unit;
}

function renderSebaranTugas(list) {
  var gridEl = document.getElementById("sebaran-tugas-grid");
  var resetBtn = document.getElementById("btn-reset-lokasi");
  if (!gridEl) return;
  var groups = {};
  (list || []).forEach(function (p) {
    var loc = getUnitPenempatanLabel(p);
    if (!groups[loc]) groups[loc] = [];
    groups[loc].push(p.nama);
  });
  var keys = Object.keys(groups).sort(function (a, b) {
    if (a === "UPTD PUSKESMAS MENSIKU") return -1;
    if (b === "UPTD PUSKESMAS MENSIKU") return 1;
    if (a === "Belum Diisi") return 1;
    if (b === "Belum Diisi") return -1;
    return groups[b].length - groups[a].length;
  });
  if (resetBtn) resetBtn.classList.toggle("d-none", !selectedLokasiFilter);
  if (!keys.length) {
    gridEl.innerHTML = '<div class="text-muted small py-2">Belum ada data unit penempatan tugas.</div>';
    return;
  }
  gridEl.innerHTML = keys.map(function (loc) {
    var isActive = selectedLokasiFilter === loc;
    var names = groups[loc];
    var preview = names.slice(0, 3).join(", ") + (names.length > 3 ? " +" + (names.length - 3) + " lainnya" : "");
    return '<div class="sebaran-card ' + (isActive ? "active-loc" : "") + '" onclick="selectLokasiFilter(\'' + escapeHtml(loc).replace(/'/g, "\\'") + "')\">" +
      '<div class="d-flex justify-content-between align-items-start gap-2 mb-1">' +
        '<div class="fw-bold small"><i class="bi bi-pin-map-fill text-primary me-1"></i>' + escapeHtml(loc) + "</div>" +
        '<span class="badge rounded-pill text-white" style="background-color:#0f766e;">' + names.length + " staf</span>" +
      "</div>" +
      '<div class="text-muted" style="font-size:0.74rem;line-height:1.35;">' + escapeHtml(preview) + "</div></div>";
  }).join("");
}

function selectLokasiFilter(loc) {
  selectedLokasiFilter = selectedLokasiFilter === loc ? "" : loc;
  renderSebaranTugas(allPegawaiData);
  renderFilteredPegawaiViews();
}

function parseFlexibleDate(val) {
  if (!val) return null;
  var s = String(val).trim().replace(/^'+/, "");
  if (!s || s === "-" || s === "0") return null;
  var mIso = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);
  if (mIso) return new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]));
  var mId = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
  if (mId) return new Date(Number(mId[3]), Number(mId[2]) - 1, Number(mId[1]));
  var dt = new Date(s);
  return isNaN(dt.getTime()) ? null : new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

function addYearsLocal(dt, years) {
  var res = new Date(dt.getFullYear() + years, dt.getMonth(), dt.getDate());
  if (res.getMonth() !== dt.getMonth()) res = new Date(dt.getFullYear() + years, dt.getMonth() + 1, 0);
  return res;
}

function formatShortDateId(dt) {
  if (!dt) return "-";
  return ("0" + dt.getDate()).slice(-2) + "-" + ("0" + (dt.getMonth() + 1)).slice(-2) + "-" + dt.getFullYear();
}

function isAsnStatus(statusText, isAsnFlag) {
  if (typeof isAsnFlag === "boolean") return isAsnFlag;
  var s = String(statusText || "").toUpperCase();
  return s.indexOf("ASN") !== -1 || s.indexOf("PNS") !== -1 || s.indexOf("PPPK") !== -1;
}

function renderKgbAndPangkatProgress(list) {
  var container = document.getElementById("kgb-progress-container");
  if (!container) return;
  var today = new Date();
  var refDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  var msPerDay = 86400000;
  var asnList = (list || []).filter(function (p) { return isAsnStatus(p.statusPegawai, p.isAsn); });
  if (!asnList.length) {
    container.innerHTML = '<div class="col-12 text-muted small">Belum ada data pegawai berstatus ASN.</div>';
    return;
  }
  var cardsData = asnList.map(function (p) {
    var dtBerkala = parseFlexibleDate(p.tmtBerkalaTerakhir);
    var dtPangkat = parseFlexibleDate(p.tmtPangkatTerakhir);
    var kgb = { hasDate: Boolean(dtBerkala), pct: 0, nextStr: "Belum diisi", sisaHari: 999999, urgent: false };
    if (dtBerkala) {
      var nextKgb = addYearsLocal(dtBerkala, 2);
      while (nextKgb.getTime() < refDate.getTime()) { dtBerkala = nextKgb; nextKgb = addYearsLocal(dtBerkala, 2); }
      kgb.pct = Math.min(100, Math.max(0, Math.round(((refDate - dtBerkala) / Math.max(1, nextKgb - dtBerkala)) * 100)));
      kgb.nextStr = formatShortDateId(nextKgb);
      kgb.sisaHari = Math.round((nextKgb - refDate) / msPerDay);
      kgb.urgent = kgb.sisaHari <= 90;
    }
    var kp = { hasDate: Boolean(dtPangkat), pct: 0, nextStr: "Belum diisi", sisaHari: 999999 };
    if (dtPangkat) {
      var nextKp = addYearsLocal(dtPangkat, 4);
      while (nextKp.getTime() < refDate.getTime()) { dtPangkat = nextKp; nextKp = addYearsLocal(dtPangkat, 4); }
      kp.pct = Math.min(100, Math.max(0, Math.round(((refDate - dtPangkat) / Math.max(1, nextKp - dtPangkat)) * 100)));
      kp.nextStr = formatShortDateId(nextKp);
      kp.sisaHari = Math.round((nextKp - refDate) / msPerDay);
    }
    return { nama: p.nama, statusPegawai: p.statusPegawai, pangkatGol: p.pangkatGol || "-", kgb: kgb, kp: kp, hasAnyDate: kgb.hasDate || kp.hasDate, minDays: Math.min(kgb.sisaHari, kp.sisaHari) };
  }).sort(function (a, b) {
    if (a.hasAnyDate !== b.hasAnyDate) return a.hasAnyDate ? -1 : 1;
    return a.minDays - b.minDays;
  });

  var displayItems = cardsData.slice(0, 9);
  var incompleteCount = cardsData.filter(function (x) { return !x.hasAnyDate; }).length;
  var headerNote = '<div class="col-12"><div class="small text-muted">Menampilkan ' + displayItems.length + " dari " + cardsData.length + " ASN (" + incompleteCount + " belum mengisi TMT di profil).</div></div>";

  container.innerHTML = headerNote + displayItems.map(function (item) {
    var col = !item.kgb.hasDate ? "#94a3b8" : item.kgb.urgent ? "#ea580c" : item.kgb.pct >= 75 ? "#d97706" : "#0f766e";
    var badge = !item.hasAnyDate ? '<span class="badge bg-secondary" style="font-size:0.68rem;">Belum Isi TMT</span>' : item.kgb.urgent ? '<span class="badge bg-warning text-dark" style="font-size:0.68rem;">H-' + item.kgb.sisaHari + " hr KGB</span>" : '<span class="badge bg-success" style="font-size:0.68rem;">Terjadwal</span>';
    return '<div class="col-md-6 col-xl-4"><div class="kgb-card h-100 ' + (!item.hasAnyDate ? "incomplete-tmt" : "") + '">' +
      '<div class="d-flex justify-content-between align-items-start gap-2 mb-1"><div class="fw-bold small text-truncate">' + escapeHtml(item.nama) + "</div>" + badge + "</div>" +
      '<div class="text-muted mb-2" style="font-size:0.73rem;">' + escapeHtml(item.statusPegawai) + " &bull; " + escapeHtml(item.pangkatGol) + "</div>" +
      '<div class="mb-2"><div class="d-flex justify-content-between" style="font-size:0.74rem;"><span class="fw-semibold">Berkala / KGB (' + escapeHtml(item.kgb.nextStr) + ')</span><span class="fw-bold" style="color:' + col + ';">' + (item.kgb.hasDate ? item.kgb.pct + "%" : "-") + '</span></div>' +
      '<div class="progress mt-1" style="height:7px;"><div class="progress-bar" style="width:' + (item.kgb.hasDate ? item.kgb.pct : 0) + "%;background-color:" + col + ';"></div></div></div>' +
      '<div><div class="d-flex justify-content-between" style="font-size:0.74rem;"><span class="text-secondary">Kenaikan Pangkat (' + escapeHtml(item.kp.nextStr) + ')</span><span class="fw-semibold text-primary">' + (item.kp.hasDate ? item.kp.pct + "%" : "-") + '</span></div>' +
      '<div class="progress mt-1" style="height:6px;"><div class="progress-bar bg-primary" style="width:' + (item.kp.hasDate ? item.kp.pct : 0) + '%;"></div></div></div></div></div>';
  }).join("");
}

function applyBuildingBackground() {
  var imgEl = document.getElementById("bg-gedung-img");
  if (!imgEl) return;
  imgEl.src = "assets/gedung-mensiku.jpg";
  imgEl.classList.remove("d-none");
}

var pageMeta = {
  menu: { title: "Menu Aplikasi", subtitle: "Papan info tim, jadwal TL/poli & akses cepat aplikasi unit" },
  analisis: { title: "Analisis Presensi", subtitle: "Analisis kedisiplinan pegawai, log absen APK & cetak resmi dinas" },
  profil: { title: "Profil Saya", subtitle: "Perbarui biodata, unit tugas, TMT kepegawaian & ganti password" },
  monitoring: { title: "Monitoring Data", subtitle: "Sebaran unit penempatan, siklus KGB/pangkat ASN, ID Card & data pegawai" },
  sotk: { title: "SOTK & SK Tim Akreditasi", subtitle: "Bagan SOTK ILP, Daftar PJ Program & SK Tim UPTD Puskesmas Mensiku" },
  ekinerja: { title: "Eviden Kinerja & SKP Resmi", subtitle: "Log Kinerja Harian, Live Rekan Kerja, Verifikasi Atasan & Cetak SKP Format BKN" },
  "rekap-sheet": { title: "Dashboard Rekap", subtitle: "Rekapitulasi real-time status pegawai, jabatan, profesi & unit tugas" },
  "tv-informasi": { title: "TV Informasi Puskesmas", subtitle: "Digital Signage PWA TV LED 32 Inch & Panel Login Edit Konten Real-Time" },
  admin: { title: "Panel Admin Khusus", subtitle: "Kelola Admin/Pegawai, Aplikasi SIMPEG, Log Error Absen & Verifikasi Kendala" }
};

window.handleUnauthorizedSession = function (msg) {
  logoutUser();
  var alertEl = document.getElementById("login-alert");
  if (alertEl && msg) {
    alertEl.textContent = msg;
    alertEl.classList.remove("d-none");
  }
};

document.addEventListener("DOMContentLoaded", function () {
  startLiveClock();
  restoreDarkModePreference();
  restoreSidebarState();
  applyBuildingBackground();
  renderTeamFeed(currentInfoPosts);
  renderJadwalLists(currentJadwalTl, currentJadwalPoli);

  document.getElementById("login-form").addEventListener("submit", handleLogin);
  document.getElementById("profil-form").addEventListener("submit", handleUpdateProfil);
  var passForm = document.getElementById("password-form");
  if (passForm) passForm.addEventListener("submit", handleChangePasswordForm);

  restoreSessionIfExists();
});

function saveSession(pegawai) {
  try { localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(pegawai)); } catch (e) {}
}

function clearSession() {
  try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  window.ApiClient.setToken("");
}

async function restoreSessionIfExists() {
  var token = window.ApiClient.getToken();
  if (!token) return;
  try {
    var raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && saved.idPegawai) {
        enterAppWithUser(saved);
        // Sinkronisasi profil terbaru di background
        var me = await window.ApiClient.get("/api/auth/me");
        if (me && me.success && me.pegawai) {
          currentUser = me.pegawai;
          saveSession(me.pegawai);
          fillProfilForm(me.pegawai);
          applyRoleVisibility(me.pegawai);
        }
      }
    }
  } catch (e) {
    clearSession();
  }
}

function applyRoleVisibility(pegawai) {
  var isAdm = Boolean(pegawai && (pegawai.isAdmin || pegawai.roleAkses === "Admin" || pegawai.roleAkses === "Super Admin"));
  var adminBtn = document.getElementById("side-btn-admin");
  if (adminBtn) adminBtn.classList.toggle("d-none", !isAdm);

  var riwayatScopeEl = document.getElementById("prs-riwayat-scope");
  if (riwayatScopeEl) {
    var allOpt = riwayatScopeEl.querySelector('option[value="all"]');
    if (allOpt) allOpt.disabled = !isAdm;
  }
}

function enterAppWithUser(pegawai) {
  currentUser = pegawai;
  monitoringLoaded = false;
  sheetDashboardLoaded = false;
  pelayananLoaded = false;
  selectedLokasiFilter = "";

  document.getElementById("login-section").classList.add("d-none");
  document.getElementById("app-section").classList.remove("d-none");

  applyRoleVisibility(currentUser);
  fillProfilForm(currentUser);
  initGreetingAndBadges(currentUser);
  checkBirthdayToday();
  loadPapanDanJadwal();
  loadGaleriMedia();
  loadMenuAplikasi();
  loadAplikasiPelayanan(false);

  // Jika akun Admin Khusus (non-pegawai), langsung buka Panel Admin; selain itu buka Menu Aplikasi SIMPEG!
  if (currentUser.isSystemAccount) {
    switchPage("admin");
  } else {
    switchPage("menu");
  }
}

async function handleLogin(e) {
  e.preventDefault();
  var identifier = document.getElementById("username").value.trim();
  var password = document.getElementById("password").value.trim();
  var alertEl = document.getElementById("login-alert");
  var btn = document.getElementById("btn-login");
  var spinner = document.getElementById("login-spinner");

  alertEl.classList.add("d-none");
  btn.disabled = true;
  spinner.classList.remove("d-none");

  try {
    var res = await window.ApiClient.post("/api/auth/login", { identifier: identifier, password: password }, { noAuth: true });
    if (!res || !res.success) {
      alertEl.textContent = (res && res.message) || "Login gagal!";
      alertEl.classList.remove("d-none");
      return;
    }
    window.ApiClient.setToken(res.token);
    saveSession(res.pegawai);
    enterAppWithUser(res.pegawai);
  } catch (err) {
    alertEl.textContent = err.message || "Gagal terhubung ke server.";
    alertEl.classList.remove("d-none");
  } finally {
    btn.disabled = false;
    spinner.classList.add("d-none");
  }
}

function logoutUser() {
  currentUser = null;
  monitoringLoaded = false;
  sheetDashboardLoaded = false;
  pelayananLoaded = false;
  allPegawaiData = [];
  activeYoutubeId = "";
  selectedLokasiFilter = "";
  var tvIframeEl = document.getElementById("tv-mini-iframe");
  if (tvIframeEl) tvIframeEl.setAttribute("src", "");
  clearSession();
  toggleSidebar(false);
  document.getElementById("login-form").reset();
  document.getElementById("app-section").classList.add("d-none");
  document.getElementById("login-section").classList.remove("d-none");
}

var SIDEBAR_COLLAPSE_KEY = "simpeg_mensiku_sidebar_collapsed_v1";

function restoreSidebarState() {
  var shell = document.getElementById("app-section");
  if (!shell) return;
  // Di desktop sidebar tetap ditampilkan secara default agar lebih keren; di HP otomatis drawer
  shell.classList.remove("sidebar-collapsed");
}

function toggleSidebar(forceState) {
  var isDesktop = window.innerWidth >= 992;
  var shell = document.getElementById("app-section");
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebar-backdrop");

  if (isDesktop && shell) {
    var shouldCollapse = typeof forceState === "boolean" ? !forceState : !shell.classList.contains("sidebar-collapsed");
    shell.classList.toggle("sidebar-collapsed", shouldCollapse);
    try { localStorage.setItem(SIDEBAR_COLLAPSE_KEY, shouldCollapse ? "1" : "0"); } catch (e) {}
    return;
  }

  var shouldOpen = typeof forceState === "boolean" ? forceState : !sidebar.classList.contains("open");
  sidebar.classList.toggle("open", shouldOpen);
  backdrop.classList.toggle("show", shouldOpen);
}

window.handleUploadFotoProfilWeb = async function (ev) {
  var file = ev.target && ev.target.files && ev.target.files[0];
  if (!file) return;
  var statusEl = document.getElementById("profil-upload-status");
  if (statusEl) {
    statusEl.className = "text-primary fw-semibold";
    statusEl.textContent = "Mengompres & mengunggah foto...";
  }
  try {
    var dataUrl = await new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("Gagal membaca file foto.")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("Format gambar tidak valid.")); };
        img.onload = function () {
          var maxW = 480;
          var w = img.width, h = img.height;
          if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
          var canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    var res = await window.ApiClient.put("/api/profil/foto", { fotoBase64: dataUrl });
    if (!res || !res.success) throw new Error((res && res.message) || "Gagal upload foto profil");
    if (res.pegawai) {
      currentUser = res.pegawai;
      saveSession(res.pegawai);
      fillProfilForm(res.pegawai);
      monitoringLoaded = false;
    }
    if (statusEl) {
      statusEl.className = "text-success fw-semibold";
      statusEl.textContent = "Foto profil berhasil diperbarui!";
      setTimeout(function () { statusEl.textContent = ""; }, 4000);
    }
  } catch (err) {
    if (statusEl) {
      statusEl.className = "text-danger fw-semibold";
      statusEl.textContent = err.message || "Gagal mengunggah foto";
    }
  } finally {
    ev.target.value = "";
  }
};

function toggleAplikasiPelayanan() {
  var btn = document.getElementById("btn-aplikasi-pelayanan");
  var submenu = document.getElementById("pelayanan-submenu");
  var isOpen = !submenu.classList.contains("d-none");
  submenu.classList.toggle("d-none", isOpen);
  btn.setAttribute("aria-expanded", String(!isOpen));
  if (!isOpen) loadAplikasiPelayanan(true);
}

function switchPage(pageKey, btnEl) {
  document.querySelectorAll(".side-link[data-page]").forEach(function (el) { el.classList.remove("active"); });
  if (btnEl) {
    btnEl.classList.add("active");
  } else {
    var targetBtn = document.querySelector('.side-link[data-page="' + pageKey + '"]');
    if (targetBtn) targetBtn.classList.add("active");
  }
  document.querySelectorAll(".page-view").forEach(function (sec) { sec.classList.add("d-none"); });
  var activeSec = document.getElementById("page-" + pageKey);
  if (activeSec) activeSec.classList.remove("d-none");

  var meta = pageMeta[pageKey] || { title: "SIMPEG", subtitle: "" };
  document.getElementById("page-title").textContent = meta.title;
  document.getElementById("page-subtitle").textContent = meta.subtitle;

  if (pageKey === "analisis" && typeof window.loadAnalisisAbsen === "function") window.loadAnalisisAbsen();
  else if (pageKey === "sotk" && typeof window.loadSotkModule === "function") window.loadSotkModule(false);
  else if (pageKey === "ekinerja" && typeof window.loadEkinerjaModule === "function") window.loadEkinerjaModule(false);
  else if (pageKey === "tv-informasi" && typeof window.loadTvInformasiModule === "function") window.loadTvInformasiModule(false);
  else if (pageKey === "admin" && typeof window.loadAdminPanel === "function") window.loadAdminPanel();
  else if (pageKey === "monitoring" && !monitoringLoaded) loadMonitoring(false);
  else if (pageKey === "rekap-sheet" && !sheetDashboardLoaded) loadSheetDashboard(false);

  // Di mode HP otomatis sembunyikan drawer setelah pindah halaman; di desktop biarkan sidebar tetap tampil
  if (window.innerWidth < 992) {
    toggleSidebar(false);
  }
}

var cachedMenuAplikasi = [];

function renderMenuAplikasiList(list) {
  var container = document.getElementById("daftar-menu");
  if (!container) return;
  if (!list || !list.length) {
    container.innerHTML = '<div class="text-muted small py-3">Tidak ada menu aplikasi yang cocok.</div>';
    return;
  }
  container.innerHTML = list.map(function (item, idx) {
    var palette = solidMenuPalettes[idx % solidMenuPalettes.length];
    return '<a href="' + sanitizeUrl(item.url) + '" target="_blank" rel="noopener noreferrer" class="menu-card" style="background-color:' + palette.bg + ';color:' + palette.text + ';">' +
      '<span class="menu-icon-badge" style="background-color:' + palette.badgeBg + ';color:' + palette.iconColor + ';"><i class="bi ' + sanitizeIconClass(item.ikon) + '"></i></span>' +
      "<span>" + escapeHtml(item.nama) + "</span></a>";
  }).join("");
}

window.filterMenuAplikasi = function (q) {
  var kw = String(q || "").toLowerCase().trim();
  if (!kw) return renderMenuAplikasiList(cachedMenuAplikasi);
  var filtered = cachedMenuAplikasi.filter(function (m) {
    return String(m.nama || "").toLowerCase().indexOf(kw) !== -1;
  });
  renderMenuAplikasiList(filtered);
};

async function loadMenuAplikasi() {
  var container = document.getElementById("daftar-menu");
  container.innerHTML = '<div class="text-muted small py-3">Memuat daftar menu...</div>';
  try {
    var res = await window.ApiClient.get("/api/menu");
    if (!res || !res.success || !res.menus || !res.menus.length) {
      cachedMenuAplikasi = [];
      container.innerHTML = '<div class="text-muted small py-3">Belum ada menu aplikasi. Tambahkan dari Panel Admin.</div>';
      return;
    }
    cachedMenuAplikasi = res.menus;
    var qEl = document.getElementById("menu-quick-search");
    if (qEl && qEl.value.trim()) {
      window.filterMenuAplikasi(qEl.value);
    } else {
      renderMenuAplikasiList(cachedMenuAplikasi);
    }
  } catch (err) {
    container.innerHTML = '<div class="alert alert-danger py-2 small mb-0">' + escapeHtml(err.message) + "</div>";
  }
}

async function loadAplikasiPelayanan(forceRefresh) {
  if (pelayananLoaded && !forceRefresh) return;
  var submenu = document.getElementById("pelayanan-submenu");
  try {
    var res = await window.ApiClient.get("/api/pelayanan");
    pelayananLoaded = true;
    var items = (res && res.items) || [];
    submenu.innerHTML = !items.length
      ? '<div class="small text-secondary py-1">Belum ada aplikasi pelayanan.</div>'
      : items.map(function (app) {
          return '<a href="' + sanitizeUrl(app.url) + '" target="_blank" rel="noopener noreferrer" class="pelayanan-sublink" title="' + escapeHtml(app.nama) + '">' +
            '<i class="bi ' + sanitizeIconClass(app.ikon) + '"></i><span class="text-truncate">' + escapeHtml(app.nama) + "</span></a>";
        }).join("");
  } catch (err) {
    submenu.innerHTML = '<div class="small text-danger py-1">' + escapeHtml(err.message) + "</div>";
  }
}

function initGreetingAndBadges(p) {
  var jam = new Date().getHours();
  var sapaan = jam >= 4 && jam < 11 ? "Selamat Pagi" : jam < 15 ? "Selamat Siang" : jam < 18 ? "Selamat Sore" : "Selamat Malam";
  var ikon = jam >= 4 && jam < 11 ? "\u2600\uFE0F" : jam < 15 ? "\uD83C\uDF24\uFE0F" : jam < 18 ? "\uD83C\uDF05" : "\uD83C\uDF19";
  var namaDepan = (p.nama || "Rekan").split(",")[0];
  var splitGreetEl = document.getElementById("split-greeting-text");
  if (splitGreetEl) splitGreetEl.textContent = ikon + " " + sapaan + ", " + namaDepan + "!";

  var badgeContainer = document.getElementById("split-badges-container");
  var badgesHtml = '<span class="badge-gamification badge-teal"><i class="bi bi-person-vcard"></i> ' + escapeHtml(p.idPegawai) + "</span>";
  if (p.isAdmin) badgesHtml += '<span class="badge-gamification badge-gold"><i class="bi bi-shield-check"></i> ' + escapeHtml(p.roleAkses) + "</span>";
  if (badgeContainer) badgeContainer.innerHTML = badgesHtml;
}

async function checkBirthdayToday() {
  try {
    var res = await window.ApiClient.get("/api/celebration");
    var sideBoxEl = document.getElementById("tv-side-birthday");
    var sideContentEl = document.getElementById("tv-side-birthday-content");
    var rayakanBtn = document.getElementById("btn-side-rayakan");
    if (!res || !res.success || !res.ulangTahun || !res.ulangTahun.length) {
      sideBoxEl.classList.add("idle-mode");
      if (rayakanBtn) rayakanBtn.classList.add("d-none");
      sideContentEl.innerHTML = '<div class="small" style="font-size:0.74rem;">Tidak ada ulang tahun hari ini &bull; Sehat selalu Tim Mensiku!</div>';
      return;
    }
    sideBoxEl.classList.remove("idle-mode");
    if (rayakanBtn) rayakanBtn.classList.remove("d-none");
    sideContentEl.innerHTML = res.ulangTahun.map(function (b) {
      return '<div class="min-w-0"><span class="badge bg-danger me-1" style="font-size:0.65rem;">\uD83C\uDF82 ULANG TAHUN</span>' +
        '<span class="fw-bold small text-dark">' + escapeHtml(b.nama) + "</span>" +
        '<div class="text-dark opacity-75 text-truncate" style="font-size:0.72rem;">' + escapeHtml(b.jabatan) + " &bull; Sehat &amp; sukses selalu!</div></div>";
    }).join("");
    triggerConfetti();
  } catch (e) {}
}

function triggerConfetti() {
  if (typeof confetti === "function") confetti({ particleCount: 65, spread: 60, origin: { y: 0.65 } });
}

var tvSoundMuted = true;
var tvSoundVolume = 80;
try {
  var savedVol = Number(localStorage.getItem("simpeg_tv_volume_v1"));
  if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 100) tvSoundVolume = savedVol;
} catch (e) {}

function sendYtPlayerCmd(funcName, args) {
  var iframeEl = document.getElementById("tv-mini-iframe");
  if (!iframeEl || !iframeEl.contentWindow) return;
  try {
    iframeEl.contentWindow.postMessage(
      JSON.stringify({ event: "command", func: funcName, args: args || [] }),
      "*"
    );
  } catch (e) {}
}

function updateTvSoundUi() {
  var btn = document.getElementById("btn-tv-mute");
  var ico = document.getElementById("tv-mute-icon");
  var lbl = document.getElementById("tv-mute-label");
  var slider = document.getElementById("tv-volume-slider");
  var volLbl = document.getElementById("tv-volume-label");
  if (slider && String(slider.value) !== String(tvSoundVolume)) slider.value = tvSoundVolume;
  if (volLbl) volLbl.textContent = (tvSoundMuted ? 0 : tvSoundVolume) + "%";
  if (btn) {
    btn.className = tvSoundMuted
      ? "btn btn-warning btn-sm py-0 px-2 fw-semibold text-dark"
      : "btn btn-success btn-sm py-0 px-2 fw-semibold text-white";
  }
  if (ico) {
    ico.className = tvSoundMuted ? "bi bi-volume-mute-fill me-1" : "bi bi-volume-up-fill me-1";
  }
  if (lbl) {
    lbl.textContent = tvSoundMuted ? "Aktifkan Suara" : "Suara Aktif";
  }
}

window.toggleTvSound = function () {
  tvSoundMuted = !tvSoundMuted;
  if (!tvSoundMuted && tvSoundVolume === 0) tvSoundVolume = 80;
  updateTvSoundUi();
  if (tvSoundMuted) {
    sendYtPlayerCmd("mute", []);
  } else {
    sendYtPlayerCmd("unMute", []);
    sendYtPlayerCmd("setVolume", [tvSoundVolume]);
    sendYtPlayerCmd("playVideo", []);
  }
};

window.setTvVolume = function (val) {
  var v = Math.max(0, Math.min(100, Number(val) || 0));
  tvSoundVolume = v;
  try { localStorage.setItem("simpeg_tv_volume_v1", String(v)); } catch (e) {}
  tvSoundMuted = v === 0;
  updateTvSoundUi();
  if (tvSoundMuted) {
    sendYtPlayerCmd("mute", []);
  } else {
    sendYtPlayerCmd("unMute", []);
    sendYtPlayerCmd("setVolume", [tvSoundVolume]);
    sendYtPlayerCmd("playVideo", []);
  }
};

function buildAutoplayEmbedUrl(item) {
  var ytId = String((item && item.youtubeId) || "").trim();
  if (!ytId) return (item && item.embedUrl) || "";
  var muteFlag = tvSoundMuted ? "1" : "0";
  var originParam = "";
  try {
    if (window.location && /^https?:/.test(window.location.origin)) {
      originParam = "&origin=" + encodeURIComponent(window.location.origin);
    }
  } catch (e) {}
  return "https://www.youtube.com/embed/" + ytId + "?autoplay=1&mute=" + muteFlag + "&loop=1&playlist=" + ytId + "&rel=0&modestbranding=1&playsinline=1&enablejsapi=1" + originParam;
}

async function loadGaleriMedia() {
  var boxEl = document.getElementById("youtube-mini-box");
  if (!boxEl) return;
  try {
    var res = await window.ApiClient.get("/api/galeri");
    var ytItems = (res && res.success && Array.isArray(res.media)) ? res.media.filter(function (m) { return Boolean(m.embedUrl || m.youtubeId); }) : [];
    if (!ytItems.length) { boxEl.classList.add("d-none"); return; }
    galeriMediaList = ytItems;
    currentVideoIdx = 0;
    updateTvSoundUi();
    renderCurrentMiniVideo(true);
    boxEl.classList.remove("d-none");
  } catch (e) { boxEl.classList.add("d-none"); }
}

function renderCurrentMiniVideo(forceSrcUpdate) {
  if (!galeriMediaList.length) return;
  var item = galeriMediaList[currentVideoIdx] || galeriMediaList[0];
  var iframeEl = document.getElementById("tv-mini-iframe");
  var targetUrl = buildAutoplayEmbedUrl(item);
  if (iframeEl && targetUrl && (forceSrcUpdate || activeYoutubeId !== item.youtubeId)) {
    activeYoutubeId = item.youtubeId;
    iframeEl.onload = function () {
      if (!tvSoundMuted) {
        setTimeout(function () {
          sendYtPlayerCmd("unMute", []);
          sendYtPlayerCmd("setVolume", [tvSoundVolume]);
          sendYtPlayerCmd("playVideo", []);
        }, 450);
      }
    };
    iframeEl.src = targetUrl;
  }
  document.getElementById("tv-mini-tipe").textContent = item.tipeMedia || "VIDEO YOUTUBE";
  document.getElementById("tv-mini-judul").textContent = item.judul;
  document.getElementById("tv-mini-deskripsi").textContent = item.deskripsi;
  document.getElementById("tv-mini-external-link").href = sanitizeUrl(item.linkAsli);
  var controlsEl = document.getElementById("tv-mini-controls");
  if (galeriMediaList.length > 1) {
    controlsEl.classList.remove("d-none");
    document.getElementById("tv-mini-counter").textContent = (currentVideoIdx + 1) + " / " + galeriMediaList.length;
  } else {
    controlsEl.classList.add("d-none");
  }
}

function changeVideoIndex(delta) {
  if (!galeriMediaList.length) return;
  currentVideoIdx = (currentVideoIdx + delta + galeriMediaList.length) % galeriMediaList.length;
  renderCurrentMiniVideo(true);
}

function fillProfilForm(p) {
  document.getElementById("side-nama").textContent = p.nama || "-";
  document.getElementById("side-jabatan").textContent = (p.idPegawai || "") + " \u2022 " + (p.jabatan || p.roleAkses || "-");
  var prsMobileUser = document.getElementById("prs-mobile-user");
  if (prsMobileUser) prsMobileUser.textContent = (p.nama || "-") + " \u2022 " + (p.idPegawai || "");
  document.getElementById("top-status-badge").textContent = (p.statusKepegawaian || "Pegawai") + " (" + (p.roleAkses || "Anggota") + ")";
  document.getElementById("profil-header-nama").textContent = p.nama || "-";
  document.getElementById("profil-header-jabatan").textContent = (p.idPegawai || "") + " \u2022 " + (p.jabatan || "-");
  document.getElementById("profil-header-status").textContent = p.statusKepegawaian || "-";

  if (p.fotoProfil) {
    document.getElementById("side-avatar").src = p.fotoProfil;
    document.getElementById("profil-foto-preview").src = p.fotoProfil;
  }
  document.getElementById("p-nama").value = p.nama || "";
  document.getElementById("p-nik").value = p.nik || "";
  document.getElementById("p-nip").value = p.nip || "";
  document.getElementById("p-status").value = p.statusKepegawaian || "";
  document.getElementById("p-tempat-lahir").value = p.tempatLahir || "";
  document.getElementById("p-tgl-lahir").value = p.tglLahir || "";
  document.getElementById("p-no-hp").value = p.noHp || "";
  document.getElementById("p-no-rek").value = p.noRek || "";
  document.getElementById("p-npwp").value = p.npwp || "";
  document.getElementById("p-pangkat-gol").value = p.pangkatGol || "";
  document.getElementById("p-jabatan").value = p.jabatan || "";
  document.getElementById("p-unit-penempatan").value = p.unitPenempatan || "";
  document.getElementById("p-tmt-pangkat").value = p.tmtPangkatTerakhir || "";
  document.getElementById("p-tmt-berkala").value = p.tmtBerkalaTerakhir || "";
  document.getElementById("p-email").value = p.email || "";
  document.getElementById("p-profesi").value = p.profesi || "";
  document.getElementById("p-pendidikan").value = p.pendidikan || "";
  document.getElementById("p-alamat").value = p.alamat || "";
  document.getElementById("p-link-foto").value = p.linkFotoInput || "";
  if (typeof window.refreshApprovalTugasBadge === "function") {
    window.refreshApprovalTugasBadge();
  }
}

async function handleUpdateProfil(e) {
  e.preventDefault();
  var alertEl = document.getElementById("profil-alert");
  var btn = document.getElementById("btn-simpan-profil");
  var spinner = document.getElementById("profil-spinner");
  var payload = {
    nama: document.getElementById("p-nama").value.trim(),
    nik: document.getElementById("p-nik").value.trim(),
    nip: document.getElementById("p-nip").value.trim(),
    statusKepegawaian: document.getElementById("p-status").value.trim(),
    tempatLahir: document.getElementById("p-tempat-lahir").value.trim(),
    tglLahir: document.getElementById("p-tgl-lahir").value.trim(),
    noHp: document.getElementById("p-no-hp").value.trim(),
    noRek: document.getElementById("p-no-rek").value.trim(),
    npwp: document.getElementById("p-npwp").value.trim(),
    pangkatGol: document.getElementById("p-pangkat-gol").value.trim(),
    jabatan: document.getElementById("p-jabatan").value.trim(),
    unitPenempatan: document.getElementById("p-unit-penempatan").value.trim(),
    tmtPangkatTerakhir: document.getElementById("p-tmt-pangkat").value.trim(),
    tmtBerkalaTerakhir: document.getElementById("p-tmt-berkala").value.trim(),
    email: document.getElementById("p-email").value.trim(),
    profesi: document.getElementById("p-profesi").value.trim(),
    pendidikan: document.getElementById("p-pendidikan").value.trim(),
    alamat: document.getElementById("p-alamat").value.trim(),
    linkFotoInput: document.getElementById("p-link-foto").value.trim()
  };

  btn.disabled = true;
  spinner.classList.remove("d-none");
  alertEl.classList.add("d-none");

  try {
    var res = await window.ApiClient.put("/api/profil", payload);
    alertEl.className = "alert py-2 small " + (res.success ? "alert-success" : "alert-danger");
    alertEl.textContent = res.message || "Selesai";
    alertEl.classList.remove("d-none");
    if (res.success && res.pegawai) {
      currentUser = res.pegawai;
      saveSession(res.pegawai);
      fillProfilForm(res.pegawai);
      initGreetingAndBadges(res.pegawai);
      monitoringLoaded = false;
      sheetDashboardLoaded = false;
    }
  } catch (err) {
    alertEl.className = "alert alert-danger py-2 small";
    alertEl.textContent = err.message;
    alertEl.classList.remove("d-none");
  } finally {
    btn.disabled = false;
    spinner.classList.add("d-none");
  }
}

async function handleChangePasswordForm(e) {
  e.preventDefault();
  var alertEl = document.getElementById("password-alert");
  var oldPassword = document.getElementById("pw-old").value.trim();
  var newPassword = document.getElementById("pw-new").value.trim();
  try {
    var res = await window.ApiClient.post("/api/auth/change-password", { oldPassword: oldPassword, newPassword: newPassword });
    alertEl.className = "alert py-2 small " + (res.success ? "alert-success" : "alert-danger");
    alertEl.textContent = res.message || "Selesai";
    alertEl.classList.remove("d-none");
    if (res.success) e.target.reset();
  } catch (err) {
    alertEl.className = "alert alert-danger py-2 small";
    alertEl.textContent = err.message;
    alertEl.classList.remove("d-none");
  }
}

async function loadMonitoring(forceRefresh) {
  if (monitoringLoaded && !forceRefresh) return;
  var summaryEl = document.getElementById("monitoring-summary");
  var tbodyEl = document.getElementById("monitoring-tbody");
  var cardGridEl = document.getElementById("pegawai-idcard-grid");
  var pegawaiTbodyEl = document.getElementById("pegawai-data-tbody");
  summaryEl.innerHTML = '<div class="col-12 text-muted small">Memuat rekap monitoring...</div>';

  try {
    var res = await window.ApiClient.get("/api/monitoring");
    if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat monitoring");
    monitoringLoaded = true;
    var s = res.summary || {};
    var cards = [
      { label: "Total Pegawai", val: s.total || 0 },
      { label: "PNS", val: s.pns || 0 },
      { label: "PPPK", val: s.pppk || 0 },
      { label: "PPPK Paruh Waktu", val: s.pppkParuhWaktu || 0 },
      { label: "Kontrak / BLUD", val: s.kontrakBlud || 0 },
      { label: "Nusantara Sehat", val: s.nusantaraSehat || 0 },
      { label: "PTT Daerah", val: s.pttDaerah || 0 },
      { label: "Internsip / Magang", val: (s.internsip || 0) + (s.magangSukarela || 0) }
    ];
    summaryEl.innerHTML = cards.map(function (c, i) {
      var theme = getLuxuryTheme(i + 1);
      return '<div class="col-6 col-md-3"><div class="stat-card" style="background-color:' + theme.rowBg + ';color:#0f172a;border-left:4px solid ' + theme.borderAccent + ';">' +
        '<div class="text-muted small fw-semibold">' + escapeHtml(c.label) + '</div><div class="fs-4 fw-bold mt-1" style="color:' + theme.pillBg + ';">' + c.val + "</div></div></div>";
    }).join("");

    if (tbodyEl) {
      tbodyEl.innerHTML = (res.tabel || []).map(function (r, idx) {
        var theme = getLuxuryTheme(r.no || (idx + 1));
        return '<tr style="background-color:' + theme.rowBg + ';color:#0f172a;"><td class="text-center"><span class="row-no-pill" style="background-color:' + theme.pillBg + ';color:' + theme.pillText + ';">' + r.no + '</span></td>' +
          '<td class="fw-semibold" style="border-left:3px solid ' + theme.borderAccent + ';">' + escapeHtml(r.header) + "</td>" +
          '<td><span class="badge ' + (r.belumIsi > 0 ? "bg-warning text-dark" : "bg-success") + '">' + r.belumIsi + "</span></td>" +
          '<td style="min-width:140px;"><div class="d-flex align-items-center gap-2"><div class="progress flex-grow-1 bg-white border" style="height:9px;"><div class="progress-bar" style="width:' + r.persen + '%;background-color:' + theme.pillBg + ';"></div></div><span class="fw-bold" style="color:' + theme.pillBg + ';">' + r.persen + "%</span></div></td></tr>";
      }).join("");
    }

    allPegawaiData = Array.isArray(res.pegawaiList) ? res.pegawaiList : [];
    renderSebaranTugas(allPegawaiData);
    renderKgbAndPangkatProgress(allPegawaiData);
    populateStatusFilter(allPegawaiData);
    renderFilteredPegawaiViews();
  } catch (err) {
    summaryEl.innerHTML = '<div class="col-12"><div class="alert alert-danger py-2 small">' + escapeHtml(err.message) + "</div></div>";
    cardGridEl.innerHTML = "";
    pegawaiTbodyEl.innerHTML = "";
  }
}

async function loadSheetDashboard(forceRefresh) {
  if (sheetDashboardLoaded && !forceRefresh) return;
  var kpiEl = document.getElementById("rekap-sheet-kpi");
  var chartsEl = document.getElementById("rekap-sheet-charts");
  var sectionsEl = document.getElementById("rekap-sheet-sections");
  kpiEl.innerHTML = '<div class="col-12 text-muted small">Memuat ringkasan rekap kepegawaian...</div>';

  try {
    var res = await window.ApiClient.get("/api/rekap-dashboard");
    if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat rekap");
    sheetDashboardLoaded = true;
    document.getElementById("rekap-sheet-judul").textContent = res.judul;
    document.getElementById("rekap-sheet-subjudul").textContent = res.subJudul;

    kpiEl.innerHTML = (res.kpiCards || []).map(function (k, idx) {
      var theme = getLuxuryTheme(idx + 1);
      return '<div class="col-6 col-md-3"><div class="stat-card h-100" style="background-color:' + theme.rowBg + ';color:#0f172a;border-left:4px solid ' + theme.borderAccent + ';">' +
        '<div class="text-muted small fw-semibold">' + escapeHtml(k.label) + '</div><div class="fs-3 fw-bold mt-1" style="color:' + theme.pillBg + ';">' + escapeHtml(k.value) + "</div></div></div>";
    }).join("");

    var sections = res.sections || [];
    chartsEl.innerHTML = sections.slice(0, 2).map(function (sec, sIdx) {
      var rows = (sec.rows || []).filter(function (r) { return !r.isTotal; }).slice(0, 10);
      var items = rows.map(function (r) { return { label: r.cells[1], val: Number(r.cells[2]) || 0, pct: r.cells[3] || "" }; });
      var maxVal = Math.max.apply(null, items.map(function (x) { return x.val; }).concat([1]));
      var barColor = sIdx === 0 ? "#0f766e" : "#0284c7";
      return '<div class="col-lg-6"><div class="rekap-chart-box h-100"><h6 class="fw-bold mb-3"><i class="bi bi-bar-chart-fill me-1" style="color:' + barColor + ';"></i>' + escapeHtml(sec.title) + "</h6>" +
        items.map(function (it) {
          var w = Math.round((it.val / maxVal) * 100);
          return '<div class="rekap-bar-row"><div class="d-flex justify-content-between small mb-1 gap-2"><span class="fw-semibold text-truncate">' + escapeHtml(it.label) + '</span><span class="fw-bold text-nowrap" style="color:' + barColor + ';">' + it.val + " (" + escapeHtml(it.pct) + ')</span></div>' +
            '<div class="progress" style="height:8px;"><div class="progress-bar" style="width:' + w + '%;background-color:' + barColor + ';"></div></div></div>';
        }).join("") + "</div></div>";
    }).join("");

    sectionsEl.innerHTML = sections.map(function (sec) {
      var ths = (sec.headers || []).map(function (h) { return "<th>" + escapeHtml(h) + "</th>"; }).join("");
      var trs = (sec.rows || []).map(function (r, rIdx) {
        var theme = getLuxuryTheme(rIdx + 1);
        var style = r.isTotal ? 'style="background-color:#0f766e;color:#fff;font-weight:700;"' : 'style="background-color:' + theme.rowBg + ';color:#0f172a;"';
        var tds = (r.cells || []).map(function (c, cIdx) {
          if (cIdx === 0 && !r.isTotal && c) return '<td class="text-center"><span class="row-no-pill" style="background-color:' + theme.pillBg + ';color:' + theme.pillText + ';">' + escapeHtml(c) + "</span></td>";
          return "<td>" + escapeHtml(c || "-") + "</td>";
        }).join("");
        return "<tr " + style + ">" + tds + "</tr>";
      }).join("");
      return '<div class="surface-card p-4 mb-4"><h6 class="fw-bold mb-3">' + escapeHtml(sec.title) + '</h6><div class="table-responsive"><table class="table table-bordered align-middle small mb-0 pegawai-table"><thead class="table-light"><tr>' + ths + "</tr></thead><tbody>" + trs + "</tbody></table></div></div>";
    }).join("");
  } catch (err) {
    kpiEl.innerHTML = '<div class="col-12"><div class="alert alert-danger py-2 small">' + escapeHtml(err.message) + "</div></div>";
  }
}

function populateStatusFilter(list) {
  var select = document.getElementById("filter-status-pegawai");
  var currentVal = select.value;
  var statuses = Array.from(new Set(list.map(function (p) { return (p.statusPegawai || "").trim(); }).filter(Boolean))).sort();
  select.innerHTML = '<option value="">Semua Status Pegawai</option>' + statuses.map(function (st) {
    return '<option value="' + escapeHtml(st) + '">' + escapeHtml(st) + "</option>";
  }).join("");
  if (statuses.indexOf(currentVal) !== -1) select.value = currentVal;
}

function getFilteredPegawaiList() {
  var query = (document.getElementById("search-pegawai").value || "").toLowerCase().trim();
  var statusFilter = (document.getElementById("filter-status-pegawai").value || "").trim();
  return allPegawaiData.filter(function (p) {
    if (statusFilter && (p.statusPegawai || "").trim() !== statusFilter) return false;
    if (selectedLokasiFilter && getUnitPenempatanLabel(p) !== selectedLokasiFilter) return false;
    if (!query) return true;
    return [p.idPegawai, p.nama, p.nik, p.nip, p.jabatan, p.unitPenempatan, p.profesi, p.statusPegawai].join(" ").toLowerCase().indexOf(query) !== -1;
  });
}

function renderFilteredPegawaiViews() {
  var filtered = getFilteredPegawaiList();
  var locSuffix = selectedLokasiFilter ? " di " + selectedLokasiFilter : "";
  document.getElementById("pegawai-count-info").textContent = "Menampilkan " + filtered.length + " dari " + allPegawaiData.length + " pegawai aktif" + locSuffix;
  renderPegawaiIdCards(filtered);
  renderPegawaiTable(filtered);
}

function renderPegawaiIdCards(filtered) {
  var gridEl = document.getElementById("pegawai-idcard-grid");
  if (!filtered || !filtered.length) {
    gridEl.innerHTML = '<div class="text-muted small py-3">Tidak ada kartu pegawai yang cocok.</div>';
    return;
  }
  gridEl.innerHTML = filtered.map(function (p, idx) {
    var stTheme = getStatusCardTheme(p.statusPegawai);
    var initials = getInitials(p.nama);
    var unitLabel = getUnitPenempatanLabel(p);
    var asnFlag = isAsnStatus(p.statusPegawai, p.isAsn);
    var nipClean = String(p.nip || "").trim();
    var pangkatClean = String(p.pangkatGol || "").trim();
    var pangkatLabel = (pangkatClean && pangkatClean !== "-") ? pangkatClean : (p.jabatan || unitLabel || "Staf Puskesmas");
    var qrInfo = getIdCardQrUrl(p.idPegawai);

    var avatarHtml = p.fotoProfil
      ? '<img src="' + sanitizeUrl(p.fotoProfil) + '" alt="' + escapeHtml(p.nama) + '" class="idcard-oval-photo" onerror="this.outerHTML=\'<div class=\\\'idcard-oval-fallback\\\'>' + escapeHtml(initials) + '</div>\';">'
      : '<div class="idcard-oval-fallback">' + escapeHtml(initials) + "</div>";

    var nipPillHtml = asnFlag
      ? '<div class="idcard-nip-box"><i class="bi bi-person-vcard me-1"></i>NIP. ' + escapeHtml(nipClean || "-") + "</div>"
      : '<div class="idcard-nip-box"><i class="bi bi-upc-scan me-1"></i>ID. ' + escapeHtml(p.idPegawai || "-") + "</div>";

    var cssVars = "--status-primary:" + stTheme.primary + ";--status-secondary:" + stTheme.secondary + ";--kalbar-accent-1:" + stTheme.accent1 + ";--kalbar-accent-2:" + stTheme.accent2 + ";--kalbar-gold:" + stTheme.gold + ";";

    var hpClean = String(p.noHp || "").trim();
    var hpLabel = (hpClean && hpClean !== "-" && hpClean !== "0") ? hpClean : "-";
    var waUrl = buildWhatsAppUrl(hpClean);

    var backRows = [
      ["bi-person-fill", "Nama", p.nama || "-"],
      ["bi-award-fill", "Pangkat/Gol.", (pangkatClean && pangkatClean !== "-") ? pangkatClean : "-"],
      ["bi-person-vcard-fill", "NIP", asnFlag ? (nipClean || "-") : "-"],
      ["bi-upc-scan", "ID Presensi", p.idPegawai || "-"],
      ["bi-telephone-fill", "No. HP", hpLabel, true],
      ["bi-building-fill", "Unit Tugas", unitLabel],
      ["bi-briefcase-fill", "Jabatan", p.jabatan || "-"],
      ["bi-heart-pulse-fill", "Profesi", p.profesi || "-"],
      ["bi-people-fill", "Status", p.statusPegawai || "-"]
    ];

    var backRowsHtml = backRows.map(function (r) {
      if (r[3] && waUrl) {
        return '<div class="idcard-meta-row"><i class="bi ' + r[0] + ' idcard-meta-ico"></i><span class="idcard-meta-label">' + r[1] + '</span><span>:</span><span class="idcard-meta-val idcard-hp-wrap"><span>' + escapeHtml(r[2]) + '</span><a href="' + sanitizeUrl(waUrl) + '" target="_blank" rel="noopener noreferrer" class="idcard-wa-btn no-print" onclick="event.stopPropagation();" title="Kirim WhatsApp ke ' + escapeHtml(r[2]) + '"><i class="bi bi-whatsapp"></i><span>WA</span></a></span></div>';
      }
      return '<div class="idcard-meta-row"><i class="bi ' + r[0] + ' idcard-meta-ico"></i><span class="idcard-meta-label">' + r[1] + '</span><span>:</span><span class="idcard-meta-val">' + escapeHtml(r[2]) + "</span></div>";
    }).join("");

    var waActionBtnHtml = waUrl
      ? '<a href="' + sanitizeUrl(waUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm fw-semibold" style="font-size:0.72rem;background-color:#25d366;border-color:#1ebe5d;" title="Kirim WhatsApp ke ' + escapeHtml(hpLabel) + '"><i class="bi bi-whatsapp"></i></a>'
      : '<button type="button" class="btn btn-outline-secondary btn-sm fw-semibold opacity-50" style="font-size:0.72rem;" disabled title="Nomor HP belum diisi"><i class="bi bi-whatsapp"></i></button>';

    return '<div class="idcard-item-wrap">' +
      '<div class="idcard-scene" style="' + cssVars + '" onclick="this.classList.toggle(\'flipped\')" title="Klik kartu untuk membalik Sisi Depan / Belakang">' +
        '<div class="idcard-inner">' +
          '<div class="idcard-side-front">' +
            '<div class="idcard-face-body">' +
              '<div class="idc-corner-top"></div><div class="idc-corner-bl"></div><div class="idc-corner-br"></div>' +
              '<div class="idc-top-logos">' +
                '<div class="idc-logo-pair"><img src="' + IDCARD_PEMDA_SVG + '" alt="Pemda"><div class="idc-logo-txt">PEMERINTAH<br>KABUPATEN<br>SINTANG</div></div>' +
                '<div class="idc-logo-div"></div>' +
                '<div class="idc-logo-pair"><img src="' + IDCARD_PKM_SVG + '" alt="PKM"><div class="idc-logo-txt">UPTD<br>PUSKESMAS<br>MENSIKU</div></div>' +
              "</div>" +
              '<div class="idcard-header-banner"><div class="idcard-instansi-title">UPTD PUSKESMAS MENSIKU</div><div class="idcard-instansi-sub">Kabupaten Sintang &bull; Kalimantan Barat</div></div>' +
              '<div class="idcard-oval-stage"><div class="idcard-oval-ring">' + avatarHtml + "</div></div>" +
              '<div class="idcard-identity-block">' +
                '<div class="idcard-nama">' + escapeHtml(p.nama || "-") + "</div>" +
                '<div><span class="idcard-pangkat-ribbon">🌿 ' + escapeHtml(pangkatLabel) + " 🌿</span></div>" +
                nipPillHtml +
              "</div>" +
              '<div class="idc-qr-row">' +
                '<div class="idc-qr-box"><img class="idc-qr-img" src="' + qrInfo.qrImgUrl + '" alt="QR ' + escapeHtml(p.idPegawai) + '" loading="lazy"><img class="idc-qr-center-logo" src="' + IDCARD_PKM_SVG + '" alt=""></div>' +
                '<div class="idc-qr-div"></div>' +
                '<div class="idc-qr-info"><div class="idc-qr-pill">SCAN QR CODE</div><div class="idc-qr-caption">Lihat Identitas<br>Pegawai Digital</div></div>' +
              "</div>" +
              '<div class="idcard-footer-status"><div class="idcard-status-pill">' + escapeHtml(p.statusPegawai || "Pegawai") + "</div></div>" +
            "</div>" +
          "</div>" +
          '<div class="idcard-side-back">' +
            '<div class="idcard-back-body">' +
              '<div class="idcb-header"><img src="' + IDCARD_PKM_SVG + '" alt=""><div><div class="idcb-title">UPTD PUSKESMAS MENSIKU</div><div class="idcb-sub">Kabupaten Sintang &bull; Kalimantan Barat</div></div></div>' +
              '<div class="idcb-ribbon">IDENTITAS PEGAWAI</div>' +
              '<div class="idcb-table">' + backRowsHtml + "</div>" +
              '<div class="idcb-gedung"><img src="assets/gedung-mensiku.jpg" alt="Gedung Puskesmas Mensiku"></div>' +
              '<div class="idcb-motto">~ Anda Sehat, Kami Bahagia.</div>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="idcard-actions no-print">' +
        '<button type="button" class="btn btn-outline-primary btn-sm flex-grow-1 fw-semibold" style="font-size:0.72rem;" onclick="downloadIdCardPng(' + idx + ')"><i class="bi bi-download me-1"></i>PNG</button>' +
        '<button type="button" class="btn btn-outline-info btn-sm fw-semibold" style="font-size:0.72rem;" onclick="openTugasPegawaiModal(\'' + escapeHtml(p.idPegawai) + '\')" title="Lihat Tugas &amp; Uraian Pekerjaan Pegawai"><i class="bi bi-briefcase-fill me-1"></i>Tugas</button>' +
        waActionBtnHtml +
        '<a href="' + qrInfo.publicUrl + '" target="_blank" rel="noopener" class="btn btn-outline-success btn-sm fw-semibold" style="font-size:0.72rem;" title="Buka Halaman Scan QR"><i class="bi bi-qr-code-scan me-1"></i>QR</a>' +
        '<button type="button" class="btn btn-outline-secondary btn-sm fw-semibold" style="font-size:0.72rem;" onclick="window.print()" title="Cetak ID Card"><i class="bi bi-printer"></i></button>' +
      "</div></div>";
  }).join("");
}

function renderPegawaiTable(filtered) {
  var tbody = document.getElementById("pegawai-data-tbody");
  if (!filtered || !filtered.length) {
    tbody.innerHTML = '<tr><td colspan="20" class="text-center text-muted py-4">Tidak ada data pegawai yang cocok.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(function (p, idx) {
    var theme = getLuxuryTheme(p.no || (idx + 1));
    return '<tr style="background-color:' + theme.rowBg + ';color:#0f172a;">' +
      '<td class="text-center"><span class="row-no-pill" style="background-color:' + theme.pillBg + ';color:' + theme.pillText + ';">' + p.no + "</span></td>" +
      '<td class="fw-bold text-nowrap">' + escapeHtml(p.idPegawai) + "</td>" +
      '<td class="fw-semibold" style="min-width:185px;border-left:3px solid ' + theme.borderAccent + ';">' + renderCellValue(p.nama) + "</td>" +
      "<td>" + renderCellValue(p.nik) + "</td><td>" + renderCellValue(p.tempatLahir) + '</td><td class="text-nowrap">' + renderCellValue(p.tglLahir) + "</td>" +
      "<td>" + renderCellValue(p.nip) + "</td><td>" + renderCellValue(p.noHp) + "</td><td>" + renderCellValue(p.noRek) + "</td><td>" + renderCellValue(p.npwp) + "</td>" +
      '<td class="text-nowrap">' + renderStatusBadge(p.statusPegawai, theme) + '</td><td class="text-nowrap">' + renderCellValue(p.pangkatGol) + "</td>" +
      '<td style="min-width:160px;">' + renderCellValue(p.jabatan) + '</td><td style="min-width:170px;">' + renderCellValue(p.unitPenempatan) + "</td>" +
      '<td class="text-nowrap">' + renderCellValue(p.tmtPangkatTerakhir) + '</td><td class="text-nowrap">' + renderCellValue(p.tmtBerkalaTerakhir) + "</td>" +
      "<td>" + renderCellValue(p.email) + "</td><td>" + renderCellValue(p.profesi) + "</td><td>" + renderCellValue(p.pendidikan) + '</td><td style="min-width:220px;">' + renderCellValue(p.alamat) + "</td></tr>";
  }).join("");
}

function isEmptyValue(val) {
  var s = String(val || "").trim();
  return !s || s === "-" || s === "0";
}

function renderCellValue(val) {
  return isEmptyValue(val) ? '<span class="empty-cell">Kosong</span>' : escapeHtml(val);
}

function renderStatusBadge(status, theme) {
  if (isEmptyValue(status)) return '<span class="empty-cell">Kosong</span>';
  return '<span class="badge" style="background-color:' + (theme ? theme.pillBg : "#0f766e") + ';color:' + (theme ? theme.pillText : "#fff") + ';">' + escapeHtml(status) + "</span>";
}

function escapeHtml(text) {
  return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function sanitizeUrl(url) {
  var trimmed = String(url || "").trim();
  if (/^https?:\/\//i.test(trimmed)) return escapeHtml(trimmed);
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) return escapeHtml(trimmed);
  return "#";
}

function sanitizeIconClass(icon) {
  var cleaned = String(icon || "").trim().replace(/^bi\s+/i, "").replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || "bi-box-arrow-up-right";
}
