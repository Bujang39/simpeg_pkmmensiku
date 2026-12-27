/**
 * ============================================================================
 * ID CARD PRO — TAMPILAN APLIKASI & HASIL DOWNLOAD PNG 100% IDENTIK
 * Mendukung: UPTD Puskesmas Mensiku, Senaning, Nanga Ketungau, dan Serangas
 * Logo Resmi Pemkab Sintang & Puskesmas Kemenkes RI (Bebas CORS & Tajam)
 * ============================================================================
 */
(function () {
  "use strict";

  var DEFAULT_PEMDA_LOGO_LOCAL = "assets/logo-pemkab-sintang.png";
  var DEFAULT_PKM_LOGO_LOCAL = "assets/logo-puskesmas.png";
  var KNOWN_PEMDA_DRIVE_ID = "1MMyYiqmaJeUzWpU3dzAIk_EqDmSlqDuJ";
  var KNOWN_PKM_DRIVE_ID = "1yyqfPXkwpG8QMqOmwyYv7c7jRulJEzcr";

  function detectSiteDefaults() {
    var api = (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) || "";
    var portal = (window.APP_CONFIG && window.APP_CONFIG.PUBLIC_PORTAL_URL) || "";
    var title = (typeof document !== "undefined" && document.title) || "";
    var probe = (api + " " + portal + " " + title).toLowerCase();

    if (probe.indexOf("mensiku") !== -1) {
      return {
        namaInstansi: "UPTD PUSKESMAS MENSIKU",
        shortName: "MENSIKU",
        subInstansi: "Kabupaten Sintang \u2022 Kalimantan Barat",
        defaultGedung: "assets/gedung-mensiku.jpg",
        defaultMotto: "Anda Sehat, Kami Bahagia.",
        defaultPortal: "https://simpegmensiku.pages.dev"
      };
    }
    if (probe.indexOf("senaning") !== -1) {
      return {
        namaInstansi: "UPTD PUSKESMAS SENANING",
        shortName: "SENANING",
        subInstansi: "Kec. Ketungau Hulu \u2022 Kab. Sintang",
        defaultGedung: "assets/gedung-senaning.svg",
        defaultMotto: "Melayani Dengan Hati, Profesional dan Bermutu",
        defaultPortal: "https://simpegsenaning.pages.dev"
      };
    }
    if (probe.indexOf("serangas") !== -1) {
      return {
        namaInstansi: "UPTD PUSKESMAS SERANGAS",
        shortName: "SERANGAS",
        subInstansi: "Kec. Ketungau Hilir \u2022 Kab. Sintang",
        defaultGedung: "assets/gedung-serangas.svg",
        defaultMotto: "Melayani Dengan Sepenuh Hati",
        defaultPortal: "https://simpegserangas.pages.dev"
      };
    }
    return {
      namaInstansi: "UPTD PUSKESMAS NANGA KETUNGAU",
      shortName: "NANGA KETUNGAU",
      subInstansi: "Kec. Ketungau Hilir \u2022 Kab. Sintang",
      defaultGedung: "assets/gedung-nanga-ketungau.svg",
      defaultMotto: "Melayani Sebagaimana Ingin Dilayani",
      defaultPortal: "https://simpegnangaketungau.pages.dev"
    };
  }

  var SITE_META = detectSiteDefaults();

  var idCardBranding = {
    namaInstansi: SITE_META.namaInstansi,
    subInstansi: SITE_META.subInstansi,
    motto: SITE_META.defaultMotto,
    logoPemdaUrl: "",
    logoPuskesmasUrl: "",
    fotoGedungUrl: ""
  };

  function cleanMotto(raw) {
    return String(raw || "")
      .replace(/^["'\u201c\u201d\s]+|["'\u201c\u201d\s]+$/g, "")
      .replace(/^MOTTO\s*:\s*/i, "")
      .replace(/^["'\u201c\u201d\s]+|["'\u201c\u201d\s]+$/g, "")
      .trim();
  }

  function resolvePemdaLogoUrl() {
    var u = String(idCardBranding.logoPemdaUrl || "").trim();
    if (!u || u.indexOf(KNOWN_PEMDA_DRIVE_ID) !== -1) return DEFAULT_PEMDA_LOGO_LOCAL;
    return u;
  }

  function resolvePkmLogoUrl() {
    var u = String(idCardBranding.logoPuskesmasUrl || "").trim();
    if (!u || u.indexOf(KNOWN_PKM_DRIVE_ID) !== -1) return DEFAULT_PKM_LOGO_LOCAL;
    return u;
  }

  function resolveGedungUrl() {
    var u = String(idCardBranding.fotoGedungUrl || "").trim();
    if (!u) return SITE_META.defaultGedung;
    return u;
  }

  function resolveMotto() {
    var m = cleanMotto(idCardBranding.motto);
    if (!m && typeof window.appBranding !== "undefined" && window.appBranding && window.appBranding.motto) {
      m = cleanMotto(window.appBranding.motto);
    }
    return m || SITE_META.defaultMotto;
  }

  function syncIdCardBranding(b) {
    if (!b || typeof b !== "object") return;
    if (b.NAMA_INSTANSI) idCardBranding.namaInstansi = String(b.NAMA_INSTANSI).trim();
    if (b.SUB_INSTANSI) idCardBranding.subInstansi = String(b.SUB_INSTANSI).trim();
    if (b.MOTTO !== undefined) {
      var cm = cleanMotto(b.MOTTO);
      if (cm) idCardBranding.motto = cm;
    }
    if (b.LOGO_PEMDA_URL !== undefined) idCardBranding.logoPemdaUrl = String(b.LOGO_PEMDA_URL || "").trim();
    if (b.LOGO_PUSKESMAS_URL !== undefined) idCardBranding.logoPuskesmasUrl = String(b.LOGO_PUSKESMAS_URL || "").trim();
    if (b.FOTO_GEDUNG_URL !== undefined) idCardBranding.fotoGedungUrl = String(b.FOTO_GEDUNG_URL || "").trim();
  }

  // Hook existing applyAppBranding so any Admin update refreshes ID Card logos & motto immediately
  var prevApplyBranding = window.applyAppBranding;
  window.applyAppBranding = function (b) {
    syncIdCardBranding(b);
    if (typeof prevApplyBranding === "function") {
      try { prevApplyBranding(b); } catch (e) {}
    } else if (typeof window.renderFilteredPegawaiViews === "function") {
      try { window.renderFilteredPegawaiViews(); } catch (e) {}
    }
  };

  // Load branding on page load (works on Mensiku too!)
  async function loadIdCardBranding() {
    try {
      if (!window.ApiClient || typeof window.ApiClient.get !== "function") return;
      var res = await window.ApiClient.get("/api/public/branding", { noAuth: true });
      if (res && res.success && res.branding) {
        syncIdCardBranding(res.branding);
        if (typeof prevApplyBranding === "function") {
          try { prevApplyBranding(res.branding); } catch (e) {}
        } else if (typeof window.renderFilteredPegawaiViews === "function") {
          try { window.renderFilteredPegawaiViews(); } catch (e) {}
        }
      }
    } catch (e) {}
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", loadIdCardBranding);
    } else {
      loadIdCardBranding();
    }
  }

  // ==========================================================================
  // IMAGE LOADING HELPERS (BEBAS CORS & SELF-FETCH WORKER)
  // ==========================================================================

  function loadImgCanvas(srcUrl, isDataUrl) {
    return new Promise(function (resolve) {
      if (!srcUrl) return resolve(null);
      var img = new Image();
      if (!isDataUrl && srcUrl.indexOf("data:") !== 0) {
        img.crossOrigin = "anonymous";
      }
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = srcUrl;
    });
  }

  async function fetchBlobDataUrl(url) {
    try {
      var resp = await fetch(url, { mode: "cors", cache: "no-store" });
      if (!resp.ok) return "";
      var blob = await resp.blob();
      if (!blob || !blob.size) return "";
      return await new Promise(function (resolve) {
        var reader = new FileReader();
        reader.onload = function () { resolve(typeof reader.result === "string" ? reader.result : ""); };
        reader.onerror = function () { resolve(""); };
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      return "";
    }
  }

  async function fetchFotoDataUrlSmart(rawUrl) {
    var raw = String(rawUrl || "").trim();
    if (!raw) return "";
    if (raw.indexOf("data:image/") === 0) return raw;

    var base = (window.ApiClient && typeof window.ApiClient.getBaseUrl === "function")
      ? window.ApiClient.getBaseUrl()
      : "";
    var fullUrl = raw.indexOf("/api/") === 0 ? base + raw : raw;

    // 1. Foto lokal / relatif (assets/...) langsung load tanpa proxy
    if (!/^https?:\/\//i.test(fullUrl)) {
      return fullUrl;
    }

    // 2. Foto dari Worker sendiri (/api/foto-pegawai/ atau /api/foto-r2/): fetch CORS langsung
    if (fullUrl.indexOf("/api/foto-pegawai/") !== -1 || fullUrl.indexOf("/api/foto-r2/") !== -1) {
      var directDataUrl = await fetchBlobDataUrl(fullUrl);
      if (directDataUrl && directDataUrl.indexOf("data:image/") === 0) return directDataUrl;
    }

    // 3. Proxy melalui Cloudflare Worker (untuk Google Drive / QR / URL eksternal / D1 fallback)
    try {
      if (window.ApiClient && typeof window.ApiClient.get === "function") {
        var res = await window.ApiClient.get("/api/foto-proxy?url=" + encodeURIComponent(fullUrl));
        if (res && res.success && res.dataUrl) return res.dataUrl;
      }
    } catch (e) {}

    // 4. Fallback terakhir: fetch CORS langsung
    return await fetchBlobDataUrl(fullUrl);
  }

  async function loadAssetWithFallback(primaryUrl, fallbackLocalUrl) {
    var src = String(primaryUrl || "").trim();
    if (src) {
      if (!/^https?:\/\//i.test(src) && src.indexOf("data:") !== 0) {
        var localImg = await loadImgCanvas(src, false);
        if (localImg) return localImg;
      } else {
        var dataUrl = await fetchFotoDataUrlSmart(src);
        if (dataUrl && dataUrl.indexOf("data:image/") === 0) {
          var loaded = await loadImgCanvas(dataUrl, true);
          if (loaded) return loaded;
        }
        var direct = await loadImgCanvas(src, false);
        if (direct) return direct;
      }
    }
    if (fallbackLocalUrl && fallbackLocalUrl !== src) {
      return await loadImgCanvas(fallbackLocalUrl, false);
    }
    return null;
  }

  // ==========================================================================
  // CANVAS VECTOR HELPERS (PERSIS TAMPILAN APLIKASI GAMBAR 2)
  // ==========================================================================

  function rrect(ctx, x, y, w, h, r) {
    var rad = typeof r === "number" ? { tl: r, tr: r, br: r, bl: r } : r;
    ctx.beginPath();
    ctx.moveTo(x + rad.tl, y);
    ctx.lineTo(x + w - rad.tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad.tr);
    ctx.lineTo(x + w, y + h - rad.br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad.br, y + h);
    ctx.lineTo(x + rad.bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad.bl);
    ctx.lineTo(x, y + rad.tl);
    ctx.quadraticCurveTo(x, y, x + rad.tl, y);
    ctx.closePath();
  }

  function drawImageContain(ctx, img, x, y, maxW, maxH) {
    if (!img || !img.width || !img.height) return;
    var ratio = Math.min(maxW / img.width, maxH / img.height);
    var dw = img.width * ratio;
    var dh = img.height * ratio;
    ctx.drawImage(img, x + (maxW - dw) / 2, y + (maxH - dh) / 2, dw, dh);
  }

  function drawLeafCluster(ctx, cx, cy, flipX) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flipX) ctx.scale(-1, 1);
    // Main stem
    ctx.strokeStyle = "#bef264";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 7);
    ctx.quadraticCurveTo(0, 0, 5, -8);
    ctx.stroke();
    // Three tiny leaves
    var leaves = [
      { x: -1, y: 1, rx: 4.2, ry: 2.1, rot: -0.9, col: "#86efac" },
      { x: 3, y: -3, rx: 4.0, ry: 2.0, rot: -0.6, col: "#a3e635" },
      { x: 5, y: -7, rx: 3.4, ry: 1.8, rot: -0.3, col: "#fef08a" },
      { x: 2, y: 3, rx: 3.6, ry: 1.8, rot: 0.35, col: "#4ade80" }
    ];
    for (var i = 0; i < leaves.length; i++) {
      var lf = leaves[i];
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.rx, lf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawIdCardIcon(ctx, x, y, color) {
    ctx.save();
    ctx.strokeStyle = color || "#0f172a";
    ctx.fillStyle = color || "#0f172a";
    ctx.lineWidth = 1.9;
    rrect(ctx, x, y, 22, 16, 3);
    ctx.stroke();
    // Person head + body on left
    ctx.beginPath();
    ctx.arc(x + 6.5, y + 6.2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 6.5, y + 12.2, 3.6, Math.PI, 0);
    ctx.fill();
    // Text lines on right
    ctx.fillRect(x + 12, y + 5, 7, 1.8);
    ctx.fillRect(x + 12, y + 9.2, 5.5, 1.8);
    ctx.restore();
  }

  function wrapLinesList(ctx, text, maxW) {
    var words = String(text || "-").trim().split(/\s+/);
    var lines = [];
    var cur = "";
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : ["-"];
  }

  function fitNamaCanvas(ctx, text, maxW) {
    var sz = 28;
    var lines = [];
    while (sz >= 17) {
      ctx.font = "900 " + sz + "px 'Segoe UI', Tahoma, sans-serif";
      lines = wrapLinesList(ctx, text, maxW);
      if (lines.length <= 2) break;
      sz -= 1;
    }
    if (lines.length > 2) {
      sz = 16;
      ctx.font = "900 " + sz + "px 'Segoe UI', Tahoma, sans-serif";
      lines = wrapLinesList(ctx, text, maxW);
    }
    var lineH = lines.length >= 3 ? 21 : (sz >= 24 ? 31 : sz + 5);
    return { fontSize: sz, lines: lines, lineH: lineH };
  }

  function getNamaHtmlFontSize(namaStr) {
    var len = String(namaStr || "").trim().length;
    if (len <= 22) return "0.88rem";
    if (len <= 30) return "0.78rem";
    if (len <= 38) return "0.70rem";
    if (len <= 48) return "0.62rem";
    return "0.56rem";
  }

  function getJabatanHtmlFontSize(jabStr) {
    var len = String(jabStr || "").trim().length;
    if (len <= 24) return "0.60rem";
    if (len <= 34) return "0.54rem";
    if (len <= 44) return "0.48rem";
    return "0.44rem";
  }

  function drawWrapLines(ctx, text, cx, y, maxW, lineH, maxLines, align) {
    var words = String(text || "-").trim().split(/\s+/);
    var lines = [];
    var cur = "";
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
        if (maxLines && lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (cur && (!maxLines || lines.length < maxLines)) lines.push(cur);
    ctx.textAlign = align || "center";
    for (var j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], cx, y + j * lineH);
    }
    return y + Math.max(0, lines.length - 1) * lineH;
  }

  // ==========================================================================
  // FRONT CARD CANVAS (640 x 1000) — IDENTIK DENGAN GAMBAR 2 DI APLIKASI
  // ==========================================================================

  function drawFrontCardPro(ctx, offsetX, offsetY, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, loadedImg, initials, gedungImg, qrImg, pemdaImg, pkmImg) {
    ctx.save();
    ctx.translate(offsetX, offsetY);

    // 1. Outer Gold-to-Primary Metallic Frame
    var frameGrad = ctx.createLinearGradient(0, 0, cardW, cardH);
    frameGrad.addColorStop(0, "#fef08a");
    frameGrad.addColorStop(0.32, stTheme.gold || "#e6b843");
    frameGrad.addColorStop(0.68, stTheme.primary || "#047857");
    frameGrad.addColorStop(1, stTheme.gold || "#e6b843");
    ctx.fillStyle = frameGrad;
    rrect(ctx, 0, 0, cardW, cardH, 34);
    ctx.fill();

    // 2. Inner White Rounded Face (clipped so corner ribbons stay perfectly inside!)
    var pad = 14;
    var innerW = cardW - pad * 2;
    var innerH = cardH - pad * 2;

    ctx.save();
    rrect(ctx, pad, pad, innerW, innerH, 24);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.clip();

    // 3. Corner Ribbons (exact match to .idc-corner-top, .idc-corner-bl, .idc-corner-br)
    // Top-right corner diagonal ribbon
    ctx.save();
    // Gold stripe
    ctx.fillStyle = stTheme.gold || "#e6b843";
    ctx.beginPath();
    ctx.moveTo(pad + innerW - 148, pad);
    ctx.lineTo(pad + innerW - 118, pad);
    ctx.lineTo(pad + innerW, pad + 118);
    ctx.lineTo(pad + innerW, pad + 148);
    ctx.closePath();
    ctx.fill();
    // Primary corner triangle
    ctx.fillStyle = stTheme.primary || "#047857";
    ctx.beginPath();
    ctx.moveTo(pad + innerW - 122, pad);
    ctx.lineTo(pad + innerW, pad);
    ctx.lineTo(pad + innerW, pad + 122);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bottom-left corner ribbon
    ctx.save();
    ctx.fillStyle = stTheme.gold || "#e6b843";
    ctx.beginPath();
    ctx.moveTo(pad, pad + innerH - 134);
    ctx.lineTo(pad, pad + innerH - 104);
    ctx.lineTo(pad + 104, pad + innerH);
    ctx.lineTo(pad + 134, pad + innerH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stTheme.secondary || "#064e3b";
    ctx.beginPath();
    ctx.moveTo(pad, pad + innerH - 108);
    ctx.lineTo(pad, pad + innerH);
    ctx.lineTo(pad + 108, pad + innerH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bottom-right corner ribbon
    ctx.save();
    ctx.fillStyle = stTheme.gold || "#e6b843";
    ctx.beginPath();
    ctx.moveTo(pad + innerW, pad + innerH - 134);
    ctx.lineTo(pad + innerW, pad + innerH - 104);
    ctx.lineTo(pad + innerW - 104, pad + innerH);
    ctx.lineTo(pad + innerW - 134, pad + innerH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stTheme.secondary || "#064e3b";
    ctx.beginPath();
    ctx.moveTo(pad + innerW, pad + innerH - 108);
    ctx.lineTo(pad + innerW, pad + innerH);
    ctx.lineTo(pad + innerW - 108, pad + innerH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 4. Dual Logo Top Header (.idc-top-logos)
    var topY = pad + 18;
    var logoBoxH = 56;
    var logoBoxW = 54;
    var pkmShort = SITE_META.shortName;
    var pkmShortSize = pkmShort.length > 10 ? 12.5 : 15;

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#0f172a";

    // Measure left pair & right pair to center cleanly with divider
    ctx.font = "900 15px 'Segoe UI', Tahoma, sans-serif";
    var leftTextW = Math.max(
      ctx.measureText("PEMERINTAH").width,
      ctx.measureText("KABUPATEN").width,
      ctx.measureText("SINTANG").width
    );
    ctx.font = "900 " + pkmShortSize + "px 'Segoe UI', Tahoma, sans-serif";
    var rightTextW = Math.max(
      ctx.measureText("UPTD").width,
      ctx.measureText("PUSKESMAS").width,
      ctx.measureText(pkmShort).width
    );
    var gapLogoTxt = 10;
    var divGap = 18;
    var pairLeftW = logoBoxW + gapLogoTxt + leftTextW;
    var pairRightW = logoBoxW + gapLogoTxt + rightTextW;
    var totalHdrW = pairLeftW + divGap * 2 + 2 + pairRightW;
    // Shift slightly left of center if right corner ribbon gets close
    var hdrStartX = Math.max(pad + 22, (cardW - totalHdrW) / 2 - 12);

    // Draw Left Pair (Pemkab Sintang Logo + 3 lines)
    if (pemdaImg) {
      drawImageContain(ctx, pemdaImg, hdrStartX, topY, logoBoxW, logoBoxH);
    }
    var ltX = hdrStartX + logoBoxW + gapLogoTxt;
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 14.5px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("PEMERINTAH", ltX, topY + 16);
    ctx.fillText("KABUPATEN", ltX, topY + 34);
    ctx.fillText("SINTANG", ltX, topY + 52);

    // Vertical Divider
    var divX = hdrStartX + pairLeftW + divGap;
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(divX, topY + 4, 2, logoBoxH - 8);

    // Draw Right Pair (Puskesmas Logo + 3 lines)
    var rtLogoX = divX + 2 + divGap;
    if (pkmImg) {
      drawImageContain(ctx, pkmImg, rtLogoX, topY, logoBoxW, logoBoxH);
    }
    var rtX = rtLogoX + logoBoxW + gapLogoTxt;
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 14.5px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("UPTD", rtX, topY + 16);
    ctx.fillText("PUSKESMAS", rtX, topY + 34);
    ctx.font = "900 " + pkmShortSize + "px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(pkmShort, rtX, topY + 52);

    // 5. Banner Instansi (with soft drop shadow + gold border)
    var bannerX = pad + 26;
    var bannerY = topY + logoBoxH + 14;
    var bannerW = innerW - 52;
    var bannerH = 84;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    var bannerGrad = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY + bannerH);
    bannerGrad.addColorStop(0, stTheme.primary || "#047857");
    bannerGrad.addColorStop(1, stTheme.secondary || "#064e3b");
    ctx.fillStyle = bannerGrad;
    rrect(ctx, bannerX, bannerY, bannerW, bannerH, 18);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = stTheme.gold || "#e6b843";
    ctx.lineWidth = 2;
    rrect(ctx, bannerX, bannerY, bannerW, bannerH, 18);
    ctx.stroke();

    var instTitle = String(idCardBranding.namaInstansi || SITE_META.namaInstansi).toUpperCase();
    var titleFontSize = instTitle.length > 26 ? 21 : 25;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 " + titleFontSize + "px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(instTitle, cardW / 2, bannerY + 38);
    ctx.font = "600 15.5px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#f1f5f9";
    ctx.fillText(idCardBranding.subInstansi || SITE_META.subInstansi, cardW / 2, bannerY + 65);

    // 6. Building Photo Backdrop Stage (.idcard-oval-stage)
    var bgY = bannerY + bannerH + 14;
    var bgH = 264;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, bgY, innerW, bgH);
    ctx.clip();
    if (gedungImg) {
      var gScale = Math.max(innerW / gedungImg.width, bgH / gedungImg.height);
      var gw = gedungImg.width * gScale;
      var gh = gedungImg.height * gScale;
      ctx.drawImage(gedungImg, pad + (innerW - gw) / 2, bgY + (bgH - gh) / 2, gw, gh);
      var bgTint = ctx.createLinearGradient(0, bgY, 0, bgY + bgH);
      bgTint.addColorStop(0, "rgba(255,255,255,0.18)");
      bgTint.addColorStop(1, "rgba(15,23,42,0.10)");
      ctx.fillStyle = bgTint;
      ctx.fillRect(pad, bgY, innerW, bgH);
    } else {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(pad, bgY, innerW, bgH);
    }
    ctx.restore();

    ctx.fillStyle = stTheme.gold || "#e6b843";
    ctx.fillRect(pad, bgY, innerW, 5);
    ctx.fillRect(pad, bgY + bgH - 6, innerW, 6);

    // 7. Circular Employee Photo with Gold-to-Green Outer Ring + Crisp White Inner Ring + Shadow
    var cx = cardW / 2;
    var cy = bgY + bgH / 2;
    var rad = 112;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.34)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    var ringGrad = ctx.createLinearGradient(cx - rad - 10, cy - rad - 10, cx + rad + 10, cy + rad + 10);
    ringGrad.addColorStop(0, "#fef08a");
    ringGrad.addColorStop(0.45, stTheme.gold || "#e6b843");
    ringGrad.addColorStop(1, stTheme.primary || "#047857");
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // White inner border circle (matches border: 2px solid #ffffff)
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();
    if (loadedImg && loadedImg.width && loadedImg.height) {
      var scale = Math.max((rad * 2) / loadedImg.width, (rad * 2) / loadedImg.height);
      var drawW = loadedImg.width * scale;
      var drawH = loadedImg.height * scale;
      // object-position: center top (matches app!)
      ctx.drawImage(loadedImg, cx - drawW / 2, cy - rad, drawW, drawH);
    } else {
      var fbGrad = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      fbGrad.addColorStop(0, stTheme.primary || "#047857");
      fbGrad.addColorStop(1, stTheme.secondary || "#064e3b");
      ctx.fillStyle = fbGrad;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "900 66px 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText(initials, cx, cy + 23);
    }
    ctx.restore();

    // 8. Nama Pegawai (sesuai inputan, tanpa paksa huruf kapital, auto-fit agar tidak terpotong)
    var namaText = String(p.nama || "-").trim() || "-";
    var namaFit = fitNamaCanvas(ctx, namaText, innerW - 44);
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.font = "900 " + namaFit.fontSize + "px 'Segoe UI', Tahoma, sans-serif";
    var namaStartY = namaFit.lines.length >= 3 ? bgY + bgH + 38 : bgY + bgH + 45;
    for (var ni = 0; ni < namaFit.lines.length; ni++) {
      ctx.fillText(namaFit.lines[ni], cardW / 2, namaStartY + ni * namaFit.lineH);
    }
    var namaBottomY = namaStartY + Math.max(0, namaFit.lines.length - 1) * namaFit.lineH;

    // 9. Pangkat / Jabatan Ribbon Pill (with drawn leaf ornaments on both sides!)
    var pangkatText = String(p.pangkatGol || "").trim();
    if (!pangkatText || pangkatText === "-") {
      pangkatText = String(p.jabatan || unitLabel || "Staf Puskesmas").trim();
    }
    pangkatText = pangkatText.slice(0, 38);
    ctx.font = "800 18.5px 'Segoe UI', Tahoma, sans-serif";
    var pkTextW = ctx.measureText(pangkatText).width;
    var pkW = Math.min(innerW - 60, Math.max(290, pkTextW + 96));
    var pkX = (cardW - pkW) / 2;
    var pkY = namaBottomY + 18;
    var pkH = 44;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    var pkGrad = ctx.createLinearGradient(pkX, pkY, pkX + pkW, pkY + pkH);
    pkGrad.addColorStop(0, stTheme.primary || "#047857");
    pkGrad.addColorStop(1, stTheme.secondary || "#064e3b");
    ctx.fillStyle = pkGrad;
    rrect(ctx, pkX, pkY, pkW, pkH, 21);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = stTheme.gold || "#e6b843";
    ctx.lineWidth = 2.5;
    rrect(ctx, pkX, pkY, pkW, pkH, 21);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 18.5px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(pangkatText, cardW / 2, pkY + 27);
    // Left & right leaf ornaments matching "🌿 ... 🌿"
    var leafOffset = Math.min(pkW / 2 - 22, pkTextW / 2 + 22);
    drawLeafCluster(ctx, cardW / 2 - leafOffset, pkY + 22, false);
    drawLeafCluster(ctx, cardW / 2 + leafOffset, pkY + 22, true);

    // 10. Pill NIP / ID Presensi (with vector ID card icon!)
    var nipLabel = asnFlag ? "NIP. " + (nipClean || "-") : "ID. " + (p.idPegawai || "-");
    ctx.font = "800 18.5px 'Segoe UI', Tahoma, sans-serif";
    var nipTextW = ctx.measureText(nipLabel).width;
    var nipBoxW = Math.min(innerW - 80, Math.max(300, nipTextW + 84));
    var nipBoxX = (cardW - nipBoxW) / 2;
    var nipBoxY = pkY + 56;
    var nipBoxH = 40;

    ctx.fillStyle = "#f8fafc";
    rrect(ctx, nipBoxX, nipBoxY, nipBoxW, nipBoxH, 19);
    ctx.fill();
    ctx.strokeStyle = stTheme.primary || "#047857";
    ctx.lineWidth = 2;
    rrect(ctx, nipBoxX, nipBoxY, nipBoxW, nipBoxH, 19);
    ctx.stroke();

    var iconGap = 9;
    var combinedNipW = 22 + iconGap + nipTextW;
    var nipStartX = (cardW - combinedNipW) / 2;
    drawIdCardIcon(ctx, nipStartX, nipBoxY + 11, "#0f172a");
    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 18.5px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(nipLabel, nipStartX + 22 + iconGap, nipBoxY + 25);

    // 11. QR Code Section (Rounded white card + centered Puskesmas logo + divider + info)
    var qrBoxSize = 150;
    var qrY = nipBoxY + 50;
    var qrX = pad + 82;

    // Rounded white QR card with border & soft shadow
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.10)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = "#ffffff";
    rrect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 16);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    rrect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 16);
    ctx.stroke();

    if (qrImg) {
      ctx.drawImage(qrImg, qrX + 8, qrY + 8, qrBoxSize - 16, qrBoxSize - 16);
    }

    // Vertical divider
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(qrX + qrBoxSize + 24, qrY + 14, 3, qrBoxSize - 28);

    // Right info column
    var infoCx = qrX + qrBoxSize + 146;
    var scanGrad = ctx.createLinearGradient(infoCx - 102, qrY + 22, infoCx + 102, qrY + 58);
    scanGrad.addColorStop(0, stTheme.primary || "#047857");
    scanGrad.addColorStop(1, stTheme.secondary || "#064e3b");
    ctx.fillStyle = scanGrad;
    rrect(ctx, infoCx - 102, qrY + 22, 204, 38, 10);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 17px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("SCAN QR CODE", infoCx, qrY + 47);

    ctx.fillStyle = "#1e293b";
    ctx.font = "700 18.5px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("Lihat Identitas", infoCx, qrY + 90);
    ctx.fillText("Pegawai Digital", infoCx, qrY + 115);

    // 12. Jabatan Badge + Bottom Status Pill (sitting cleanly above the bottom corner ribbons)
    var pillW = innerW - 96;
    var pillX = (cardW - pillW) / 2;
    var pillH = 48;
    var pillY = pad + innerH - 66;

    var jabatanText = String(p.jabatan || "").trim();
    if (jabatanText && jabatanText !== "-") {
      var jabMaxW = innerW - 116;
      var jabSz = 16;
      var jabLines = [];
      while (jabSz >= 11.5) {
        ctx.font = "800 " + jabSz + "px 'Segoe UI', Tahoma, sans-serif";
        jabLines = wrapLinesList(ctx, jabatanText, jabMaxW);
        if (jabLines.length <= 1) break;
        jabSz -= 0.5;
      }
      if (jabLines.length > 2) {
        jabLines = jabLines.slice(0, 2);
      }
      var jabLineH = jabSz + 3;
      var jabBoxH = jabLines.length > 1 ? (jabLines.length * jabLineH + 10) : 28;
      var jabBoxW = Math.min(innerW - 84, Math.max(250, (jabLines.length === 1 ? ctx.measureText(jabLines[0]).width + 36 : jabMaxW + 32)));
      var jabBoxX = (cardW - jabBoxW) / 2;
      var jabBoxY = pillY - jabBoxH - 8;

      ctx.fillStyle = "#f0fdf4";
      rrect(ctx, jabBoxX, jabBoxY, jabBoxW, jabBoxH, 14);
      ctx.fill();
      ctx.strokeStyle = stTheme.primary || "#047857";
      ctx.lineWidth = 1.6;
      rrect(ctx, jabBoxX, jabBoxY, jabBoxW, jabBoxH, 14);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = stTheme.secondary || "#064e3b";
      ctx.font = "800 " + jabSz + "px 'Segoe UI', Tahoma, sans-serif";
      var jabTextStartY = jabLines.length > 1
        ? jabBoxY + 18
        : jabBoxY + 19;
      for (var ji = 0; ji < jabLines.length; ji++) {
        ctx.fillText(jabLines[ji], cardW / 2, jabTextStartY + ji * jabLineH);
      }
    }

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.28)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    var pillGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY + pillH);
    pillGrad.addColorStop(0, stTheme.primary || "#047857");
    pillGrad.addColorStop(1, stTheme.secondary || "#064e3b");
    ctx.fillStyle = pillGrad;
    rrect(ctx, pillX, pillY, pillW, pillH, 26);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = stTheme.gold || "#e6b843";
    ctx.lineWidth = 3;
    rrect(ctx, pillX, pillY, pillW, pillH, 26);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 21px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(String(p.statusPegawai || "PEGAWAI").toUpperCase(), cardW / 2, pillY + 32);

    ctx.restore(); // end inner rounded clip
    ctx.restore();
  }

  // ==========================================================================
  // BACK CARD CANVAS (640 x 1000) — IDENTIK DENGAN SISI BELAKANG DI APLIKASI
  // ==========================================================================

  function drawBackCardPro(ctx, offsetX, offsetY, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, gedungImg, pkmImg) {
    ctx.save();
    ctx.translate(offsetX, offsetY);

    // 1. Outer Frame
    var frameGrad = ctx.createLinearGradient(0, 0, cardW, cardH);
    frameGrad.addColorStop(0, "#fef08a");
    frameGrad.addColorStop(0.32, stTheme.gold || "#e6b843");
    frameGrad.addColorStop(0.68, stTheme.primary || "#047857");
    frameGrad.addColorStop(1, stTheme.gold || "#e6b843");
    ctx.fillStyle = frameGrad;
    rrect(ctx, 0, 0, cardW, cardH, 34);
    ctx.fill();

    // 2. Inner Navy-Green Vertical Gradient Body (clipped to rounded corners!)
    var pad = 14;
    var innerW = cardW - pad * 2;
    var innerH = cardH - pad * 2;

    ctx.save();
    rrect(ctx, pad, pad, innerW, innerH, 24);
    var bodyGrad = ctx.createLinearGradient(0, pad, 0, pad + innerH);
    bodyGrad.addColorStop(0, stTheme.secondary || "#064e3b");
    bodyGrad.addColorStop(0.20, "#06213d");
    bodyGrad.addColorStop(0.72, "#06213d");
    bodyGrad.addColorStop(1, stTheme.secondary || "#064e3b");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.clip();

    // 3. Header with Puskesmas Logo on left (.idcb-header)
    var hdrH = 104;
    var hGrad = ctx.createLinearGradient(pad, pad, pad + innerW, pad + hdrH);
    hGrad.addColorStop(0, stTheme.secondary || "#064e3b");
    hGrad.addColorStop(1, stTheme.primary || "#047857");
    ctx.fillStyle = hGrad;
    ctx.fillRect(pad, pad, innerW, hdrH);

    // Subtle gold hairline under header
    ctx.fillStyle = "rgba(254, 240, 138, 0.45)";
    ctx.fillRect(pad, pad + hdrH - 2, innerW, 2);

    var instTitle = String(idCardBranding.namaInstansi || SITE_META.namaInstansi).toUpperCase();
    var instSub = idCardBranding.subInstansi || SITE_META.subInstansi;
    var hdrFontSize = instTitle.length > 26 ? 21 : 24;
    ctx.font = "900 " + hdrFontSize + "px 'Segoe UI', Tahoma, sans-serif";
    var hdrTxtW = ctx.measureText(instTitle).width;
    var pkmSz = 56;
    var hdrTotalW = pkmSz + 14 + hdrTxtW;
    var hdrLeftX = Math.max(pad + 20, (cardW - hdrTotalW) / 2);

    if (pkmImg) {
      ctx.fillStyle = "#ffffff";
      rrect(ctx, hdrLeftX - 3, pad + 21, pkmSz + 6, pkmSz + 6, 12);
      ctx.fill();
      drawImageContain(ctx, pkmImg, hdrLeftX, pad + 24, pkmSz, pkmSz);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 " + hdrFontSize + "px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(instTitle, hdrLeftX + pkmSz + 14, pad + 52);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 15px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText(instSub, hdrLeftX + pkmSz + 14, pad + 78);

    // 4. Gold Ribbon Tab attached to header (.idcb-ribbon)
    var rbW = 316;
    var rbX = (cardW - rbW) / 2;
    var rbY = pad + hdrH;
    var rbH = 42;
    var rbGrad = ctx.createLinearGradient(rbX, rbY, rbX, rbY + rbH);
    rbGrad.addColorStop(0, "#fef08a");
    rbGrad.addColorStop(0.55, "#eab308");
    rbGrad.addColorStop(1, "#b45309");
    ctx.fillStyle = rbGrad;
    rrect(ctx, rbX, rbY, rbW, rbH, { tl: 0, tr: 0, br: 20, bl: 20 });
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#0b192c";
    ctx.font = "900 19px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("IDENTITAS PEGAWAI", cardW / 2, rbY + 28);

    // 5. 9 Identity Rows with Gold Bullet Markers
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

    var curY = rbY + 74;
    for (var i = 0; i < rows.length; i++) {
      // Gold accent dot (mirrors Bootstrap gold icon)
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(pad + 34, curY - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "left";
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 17px 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText(rows[i][0], pad + 50, curY);
      ctx.fillText(":", pad + 182, curY);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 17px 'Segoe UI', Tahoma, sans-serif";
      var endY = drawWrapLines(ctx, rows[i][1], pad + 198, curY, innerW - 226, 21, 2, "left");

      if (i < rows.length - 1) {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad + 28, endY + 12);
        ctx.lineTo(pad + innerW - 28, endY + 12);
        ctx.stroke();
      }
      curY = endY + 38;
    }

    // 6. Building Photo Strip
    var gY = pad + innerH - 266;
    var gH = 192;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, gY, innerW, gH);
    ctx.clip();
    if (gedungImg) {
      var s2 = Math.max(innerW / gedungImg.width, gH / gedungImg.height);
      var gw2 = gedungImg.width * s2;
      var gh2 = gedungImg.height * s2;
      ctx.drawImage(gedungImg, pad + (innerW - gw2) / 2, gY + (gH - gh2) / 2, gw2, gh2);
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(pad, gY, innerW, gH);
    }
    ctx.restore();
    ctx.fillStyle = stTheme.gold || "#e6b843";
    ctx.fillRect(pad, gY, innerW, 6);
    ctx.fillRect(pad, gY + gH - 6, innerW, 6);

    // 7. Motto Footer
    var mY = gY + gH;
    ctx.fillStyle = hGrad;
    ctx.fillRect(pad, mY, innerW, pad + innerH - mY);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    var mottoStr = "~ " + resolveMotto();
    var mSize = 26;
    ctx.font = "italic 700 " + mSize + "px Georgia, serif";
    while (mSize > 14 && ctx.measureText(mottoStr).width > innerW - 40) {
      mSize -= 1;
      ctx.font = "italic 700 " + mSize + "px Georgia, serif";
    }
    ctx.fillText(mottoStr, cardW / 2, pad + innerH - 27);

    ctx.restore(); // end inner rounded clip
    ctx.restore();
  }

  // ==========================================================================
  // OVERRIDE GLOBAL renderIdCards & downloadIdCardPng
  // ==========================================================================

  window.renderIdCards = function (filtered) {
    var grid = document.getElementById("idcard-grid");
    if (!grid) return;
    if (!filtered || !filtered.length) {
      grid.innerHTML = '<div class="text-muted small py-3">Tidak ada pegawai yang cocok dengan filter pencarian.</div>';
      return;
    }

    var pemdaLogo = resolvePemdaLogoUrl();
    var pkmLogo = resolvePkmLogoUrl();
    var gedungUrl = resolveGedungUrl();
    var instTitle = idCardBranding.namaInstansi || SITE_META.namaInstansi;
    var instSub = idCardBranding.subInstansi || SITE_META.subInstansi;
    var mottoTxt = resolveMotto();
    var hasTugasModal = typeof window.openTugasPegawaiModal === "function";

    grid.innerHTML = filtered.map(function (p, idx) {
      var stTheme = window.getStatusCardTheme(p.statusPegawai);
      var asnFlag = window.isAsnStatus(p.statusPegawai, p.isAsn);
      var unitLabel = window.getUnitPenempatanLabel(p);
      var initials = window.getInitials(p.nama);
      var nipClean = String(p.nip || "").trim();
      var pangkatClean = String(p.pangkatGol || "").trim();
      var pangkatLabel = (pangkatClean && pangkatClean !== "-") ? pangkatClean : (p.jabatan || unitLabel || "Staf Puskesmas");
      var qrInfo = window.getIdCardQrUrl(p.idPegawai);

      var fotoUrlFull = p.fotoProfil
        ? (p.fotoProfil.indexOf("/api/") === 0 && window.ApiClient ? window.ApiClient.getBaseUrl() + p.fotoProfil : p.fotoProfil)
        : "";
      var avatarHtml = fotoUrlFull
        ? '<img src="' + window.sanitizeUrl(fotoUrlFull) + '" alt="' + window.escapeHtml(p.nama) + '" class="idcard-oval-photo" onerror="this.outerHTML=\'<div class=\\\'idcard-oval-fallback\\\'>' + window.escapeHtml(initials) + '</div>\';">'
        : '<div class="idcard-oval-fallback">' + window.escapeHtml(initials) + "</div>";

      var nipPillHtml = asnFlag
        ? '<div class="idcard-nip-box"><i class="bi bi-person-vcard me-1"></i>NIP. ' + window.escapeHtml(nipClean || "-") + "</div>"
        : '<div class="idcard-nip-box"><i class="bi bi-upc-scan me-1"></i>ID. ' + window.escapeHtml(p.idPegawai || "-") + "</div>";

      var cssVars = "--status-primary:" + stTheme.primary + ";--status-secondary:" + stTheme.secondary + ";--kalbar-accent-1:" + stTheme.accent1 + ";--kalbar-accent-2:" + stTheme.accent2 + ";--kalbar-gold:" + stTheme.gold + ";";
      var stageBgStyle = gedungUrl ? ' style="background-image:url(\'' + window.escapeHtml(gedungUrl) + '\');"' : "";

      var hpClean = String(p.noHp || "").trim();
      var hpLabel = (hpClean && hpClean !== "-" && hpClean !== "0") ? hpClean : "-";
      var waUrl = typeof window.buildWhatsAppUrl === "function" ? window.buildWhatsAppUrl(hpClean) : "";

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
          return '<div class="idcard-meta-row"><i class="bi ' + r[0] + ' idcard-meta-ico"></i><span class="idcard-meta-label">' + r[1] + '</span><span>:</span><span class="idcard-meta-val idcard-hp-wrap"><span>' + window.escapeHtml(r[2]) + '</span><a href="' + window.sanitizeUrl(waUrl) + '" target="_blank" rel="noopener noreferrer" class="idcard-wa-btn no-print" onclick="event.stopPropagation();" title="Kirim WhatsApp ke ' + window.escapeHtml(r[2]) + '"><i class="bi bi-whatsapp"></i><span>WA</span></a></span></div>';
        }
        return '<div class="idcard-meta-row"><i class="bi ' + r[0] + ' idcard-meta-ico"></i><span class="idcard-meta-label">' + r[1] + '</span><span>:</span><span class="idcard-meta-val">' + window.escapeHtml(r[2]) + "</span></div>";
      }).join("");

      var waActionBtnHtml = waUrl
        ? '<a href="' + window.sanitizeUrl(waUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm fw-semibold" style="font-size:0.72rem;background-color:#25d366;border-color:#1ebe5d;" title="Kirim WhatsApp ke ' + window.escapeHtml(hpLabel) + '"><i class="bi bi-whatsapp"></i></a>'
        : '<button type="button" class="btn btn-outline-secondary btn-sm fw-semibold opacity-50" style="font-size:0.72rem;" disabled title="Nomor HP belum diisi"><i class="bi bi-whatsapp"></i></button>';

      var tugasBtnHtml = hasTugasModal
        ? '<button type="button" class="btn btn-outline-info btn-sm fw-semibold" style="font-size:0.72rem;" onclick="openTugasPegawaiModal(\'' + window.escapeHtml(p.idPegawai) + '\')" title="Lihat Tugas &amp; Uraian Pekerjaan Pegawai"><i class="bi bi-briefcase-fill me-1"></i>Tugas</button>'
        : "";

      var namaDisplay = String(p.nama || "-").trim() || "-";
      var namaFontStyle = ' style="font-size:' + getNamaHtmlFontSize(namaDisplay) + ';"';
      var jabatanClean = String(p.jabatan || "").trim();
      var jabatanBadgeHtml = (jabatanClean && jabatanClean !== "-")
        ? '<div class="idcard-jabatan-badge" style="font-size:' + getJabatanHtmlFontSize(jabatanClean) + ';">' + window.escapeHtml(jabatanClean) + "</div>"
        : "";

      return '<div class="idcard-item-wrap">' +
        '<div class="idcard-scene" style="' + cssVars + '" onclick="this.classList.toggle(\'flipped\')" title="Klik kartu untuk membalik Sisi Depan / Belakang">' +
          '<div class="idcard-inner">' +
            '<div class="idcard-side-front">' +
              '<div class="idcard-face-body">' +
                '<div class="idc-corner-top"></div><div class="idc-corner-bl"></div><div class="idc-corner-br"></div>' +
                '<div class="idc-top-logos">' +
                  '<div class="idc-logo-pair"><img src="' + window.escapeHtml(pemdaLogo) + '" alt="Pemda Kab. Sintang" onerror="this.src=\'' + DEFAULT_PEMDA_LOGO_LOCAL + '\'"><div class="idc-logo-txt">PEMERINTAH<br>KABUPATEN<br>SINTANG</div></div>' +
                  '<div class="idc-logo-div"></div>' +
                  '<div class="idc-logo-pair"><img src="' + window.escapeHtml(pkmLogo) + '" alt="Logo Puskesmas" onerror="this.src=\'' + DEFAULT_PKM_LOGO_LOCAL + '\'"><div class="idc-logo-txt">UPTD<br>PUSKESMAS<br>' + window.escapeHtml(SITE_META.shortName) + "</div></div>" +
                "</div>" +
                '<div class="idcard-header-banner"><div class="idcard-instansi-title">' + window.escapeHtml(instTitle) + '</div><div class="idcard-instansi-sub">' + window.escapeHtml(instSub) + "</div></div>" +
                '<div class="idcard-oval-stage"' + stageBgStyle + '><div class="idcard-oval-ring">' + avatarHtml + "</div></div>" +
                '<div class="idcard-identity-block">' +
                  '<div class="idcard-nama"' + namaFontStyle + '>' + window.escapeHtml(namaDisplay) + "</div>" +
                  '<div><span class="idcard-pangkat-ribbon">\ud83c\udf3f ' + window.escapeHtml(pangkatLabel) + " \ud83c\udf3f</span></div>" +
                  nipPillHtml +
                "</div>" +
                '<div class="idc-qr-row">' +
                  '<div class="idc-qr-box"><img class="idc-qr-img" src="' + qrInfo.qrImgUrl + '" alt="QR ' + window.escapeHtml(p.idPegawai) + '" loading="lazy"></div>' +
                  '<div class="idc-qr-div"></div>' +
                  '<div class="idc-qr-info"><div class="idc-qr-pill">SCAN QR CODE</div><div class="idc-qr-caption">Lihat Identitas<br>Pegawai Digital</div></div>' +
                "</div>" +
                '<div class="idcard-footer-status">' + jabatanBadgeHtml + '<div class="idcard-status-pill">' + window.escapeHtml(p.statusPegawai || "Pegawai") + "</div></div>" +
              "</div>" +
            "</div>" +
            '<div class="idcard-side-back">' +
              '<div class="idcard-back-body">' +
                '<div class="idcb-header"><img src="' + window.escapeHtml(pkmLogo) + '" alt="Logo Puskesmas" onerror="this.src=\'' + DEFAULT_PKM_LOGO_LOCAL + '\'"><div><div class="idcb-title">' + window.escapeHtml(instTitle) + '</div><div class="idcb-sub">' + window.escapeHtml(instSub) + "</div></div></div>" +
                '<div class="idcb-ribbon">IDENTITAS PEGAWAI</div>' +
                '<div class="idcb-table">' + backRowsHtml + "</div>" +
                '<div class="idcb-gedung"><img src="' + window.escapeHtml(gedungUrl) + '" alt="Gedung ' + window.escapeHtml(instTitle) + '" onerror="this.src=\'' + SITE_META.defaultGedung + '\'"></div>' +
                '<div class="idcb-motto">~ ' + window.escapeHtml(mottoTxt) + "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="idcard-actions no-print">' +
          '<button type="button" class="btn btn-outline-primary btn-sm flex-grow-1 fw-semibold" style="font-size:0.72rem;" onclick="downloadIdCardPng(' + idx + ')"><i class="bi bi-download me-1"></i>Simpan PNG</button>' +
          tugasBtnHtml +
          waActionBtnHtml +
          '<a href="' + qrInfo.publicUrl + '" target="_blank" rel="noopener" class="btn btn-outline-success btn-sm fw-semibold" style="font-size:0.72rem;" title="Buka Halaman Scan QR"><i class="bi bi-qr-code-scan me-1"></i>QR</a>' +
          '<button type="button" class="btn btn-outline-secondary btn-sm fw-semibold" style="font-size:0.72rem;" onclick="window.print()" title="Cetak ID Card"><i class="bi bi-printer"></i></button>' +
        "</div></div>";
    }).join("");
  };

  window.downloadIdCardPng = async function (index) {
    var list = window.getFilteredPegawaiList();
    var p = list[index];
    if (!p) return;

    var stTheme = window.getStatusCardTheme(p.statusPegawai);
    var asnFlag = window.isAsnStatus(p.statusPegawai, p.isAsn);
    var unitLabel = window.getUnitPenempatanLabel(p);
    var nipClean = String(p.nip || "").trim();
    var initials = window.getInitials(p.nama);
    var qrInfo = window.getIdCardQrUrl(p.idPegawai);

    var fotoSrc = p.fotoProfil
      ? (p.fotoProfil.indexOf("/api/") === 0 && window.ApiClient ? window.ApiClient.getBaseUrl() + p.fotoProfil : p.fotoProfil)
      : "";

    var results = await Promise.all([
      fotoSrc ? loadAssetWithFallback(fotoSrc, "") : Promise.resolve(null),
      loadAssetWithFallback(resolveGedungUrl(), SITE_META.defaultGedung),
      loadAssetWithFallback(qrInfo.qrImgUrl, ""),
      loadAssetWithFallback(resolvePemdaLogoUrl(), DEFAULT_PEMDA_LOGO_LOCAL),
      loadAssetWithFallback(resolvePkmLogoUrl(), DEFAULT_PKM_LOGO_LOCAL)
    ]);

    var loadedImg = results[0];
    var gedungImg = results[1];
    var qrImg = results[2];
    var pemdaImg = results[3];
    var pkmImg = results[4];

    var cardW = 640;
    var cardH = 1000;
    var gap = 28;
    var canvas = document.createElement("canvas");
    canvas.width = cardW * 2 + gap;
    canvas.height = cardH;
    var ctx = canvas.getContext("2d");

    drawFrontCardPro(ctx, 0, 0, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, loadedImg, initials, gedungImg, qrImg, pemdaImg, pkmImg);
    drawBackCardPro(ctx, cardW + gap, 0, cardW, cardH, p, stTheme, asnFlag, unitLabel, nipClean, gedungImg, pkmImg);

    var fileName = "ID_Card_Depan_Belakang_" + window.sanitizeFilenamePart(p.nama) + "_" + window.sanitizeFilenamePart(p.statusPegawai) + ".png";
    window.triggerCanvasDownload(canvas.toDataURL("image/png"), fileName);
  };

  // Expose renderer for testing/preview
  window.__IDCARD_PRO_RENDER__ = {
    drawFrontCardPro: drawFrontCardPro,
    drawBackCardPro: drawBackCardPro,
    syncIdCardBranding: syncIdCardBranding
  };
})();
