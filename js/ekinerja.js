/**
 * ============================================================================
 * MODUL FRONTEND: EVIDEN KINERJA HARIAN, VERIFIKASI ATASAN, GENERATOR RHK & SKP BKN
 * UPTD Puskesmas Mensiku — Cloudflare D1 + Bridge Google Drive e-Kinerja
 * ============================================================================
 */
(function () {
  var ekinState = {
    loaded: false,
    tahun: new Date().getFullYear(),
    today: "",
    canVerify: false,
    verifierRole: "",
    selectedJabatan: "",
    allJabatanList: [],
    bankTupoksi: [],
    approvedTugasList: [],
    approvedTugasFlatMap: {},
    liburList: [],
    userShift: { idShift: "R", namaShift: "Reguler", jamMasuk: "08:00", jamPulang: "13:00" },
    bulkDrafts: [],
    evidenLinks: {},
    mySkpRhk: [],
    pegawaiList: [],
    pengaturan: {},
    berakhlakItems: [],
    myLogs: [],
    verifyLogs: [],
    lastGeneratedDraft: null,
    skpData: null,
  };

  function esc(t) {
    return typeof escapeHtml === "function" ? escapeHtml(t) : String(t || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c];
    });
  }

  function showEkinAlert(type, msg) {
    var el = document.getElementById("ekin-global-alert");
    if (!el) return;
    el.className = "alert alert-" + type + " py-2 small";
    el.textContent = msg;
    el.classList.remove("d-none");
    setTimeout(function () { el.classList.add("d-none"); }, 5500);
  }

  window.loadEkinerjaModule = async function (forceRefresh) {
    if (ekinState.loaded && !forceRefresh) return;
    try {
      var tahunEl = document.getElementById("skp-tahun");
      var tahun = tahunEl ? Number(tahunEl.value || 2026) : 2026;
      var res = await window.ApiClient.get("/api/ekinerja/bootstrap?tahun=" + tahun);
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat modul Eviden Kinerja.");

      ekinState.loaded = true;
      ekinState.tahun = res.tahun || 2026;
      ekinState.today = res.today || new Date().toISOString().slice(0, 10);
      ekinState.canVerify = Boolean(res.canVerify);
      ekinState.verifierRole = res.verifierRole || "";
      ekinState.selectedJabatan = res.selectedJabatan || "";
      ekinState.allJabatanList = res.allJabatanList || [];
      ekinState.bankTupoksi = res.bankTupoksi || [];
      ekinState.approvedTugasList = res.approvedTugasList || [];
      ekinState.liburList = res.liburList || [];
      ekinState.userShift = res.userShift || { idShift: "R", namaShift: "Reguler", jamMasuk: "08:00", jamPulang: "13:00" };
      ekinState.evidenLinks = res.evidenLinks || {};
      ekinState.mySkpRhk = res.mySkpRhk || [];
      ekinState.pegawaiList = res.pegawaiList || [];
      ekinState.pengaturan = res.pengaturan || {};
      ekinState.berakhlakItems = res.berakhlakItems || [];

      // Badge hak akses verifikator (Kapus, Super Admin, Admin, PJ Klaster)
      var verBadge = document.getElementById("ekin-verifier-badge");
      if (verBadge) {
        if (ekinState.canVerify) {
          verBadge.textContent = "Verifikator Aktif: " + ekinState.verifierRole;
          verBadge.classList.remove("d-none");
        } else {
          verBadge.classList.add("d-none");
        }
      }
      var tabVerBtn = document.getElementById("ekin-tab-verifikasi-li");
      if (tabVerBtn) tabVerBtn.classList.toggle("d-none", !ekinState.canVerify);

      var tglInput = document.getElementById("ekin-tanggal");
      if (tglInput && !tglInput.value) tglInput.value = ekinState.today;
      var liveTgl = document.getElementById("ekin-live-tanggal");
      if (liveTgl && !liveTgl.value) liveTgl.value = ekinState.today;
      var draftMonth = document.getElementById("ekin-draft-month");
      if (draftMonth && !draftMonth.value) draftMonth.value = (ekinState.today || "2027-01-01").slice(0, 7);
      var draftStart = document.getElementById("ekin-draft-start");
      if (draftStart && !draftStart.value) draftStart.value = ekinState.today || "2027-01-01";
      var draftJm = document.getElementById("ekin-draft-jam-mulai");
      var draftJs = document.getElementById("ekin-draft-jam-selesai");
      if (draftJm && ekinState.userShift && ekinState.userShift.jamMasuk) draftJm.value = ekinState.userShift.jamMasuk;
      if (draftJs && ekinState.userShift && ekinState.userShift.jamPulang) draftJs.value = ekinState.userShift.jamPulang;

      // Info status Bridge Google Drive
      var driveStatusEl = document.getElementById("ekin-drive-bridge-info");
      if (driveStatusEl) {
        var hasBridge = Boolean(ekinState.pengaturan.EKIN_DRIVE_BRIDGE_URL);
        driveStatusEl.innerHTML = hasBridge
          ? '<span class="badge bg-success-subtle text-success-emphasis border"><i class="bi bi-cloud-check-fill me-1"></i>Bridge Google Drive e-Kinerja Terhubung Otomatis</span>'
          : '<span class="badge bg-warning-subtle text-warning-emphasis border"><i class="bi bi-cloud-upload me-1"></i>Foto langsung disimpan aman / tempel Link Drive (Admin dapat atur Bridge GAS Drive di Panel Admin)</span>';
      }

      populateJabatanDropdown();
      populateTupoksiDropdowns();
      populateSkpPegawaiSelector();
      renderEvidenLinksBar();

      await Promise.all([
        window.loadEkinMyLogs(),
        window.loadEkinLiveRekan(),
        window.loadSkpDetail(),
      ]);
      if (ekinState.canVerify) window.loadEkinVerifikasiList();
    } catch (err) {
      showEkinAlert("danger", err.message || "Gagal memuat Eviden Kinerja");
    }
  };

  function populateJabatanDropdown() {
    var sel = document.getElementById("ekin-jabatan-filter");
    if (!sel) return;
    sel.innerHTML = ekinState.allJabatanList
      .map(function (j) {
        var s = j === ekinState.selectedJabatan ? " selected" : "";
        return '<option value="' + esc(j) + '"' + s + ">" + esc(j) + "</option>";
      })
      .join("");
  }

  window.onEkinJabatanFilterChange = async function () {
    var sel = document.getElementById("ekin-jabatan-filter");
    if (!sel) return;
    var jab = sel.value;
    try {
      var res = await window.ApiClient.get("/api/ekinerja/tupoksi?jabatan=" + encodeURIComponent(jab));
      if (res && res.success) {
        ekinState.selectedJabatan = jab;
        ekinState.bankTupoksi = res.items || [];
        populateTupoksiDropdowns();
      }
    } catch (err) {
      showEkinAlert("danger", err.message);
    }
  };

  function buildApprovedTugasFlatMap() {
    var map = {};
    var groups = [];
    (ekinState.approvedTugasList || []).forEach(function (t) {
      var butirs = Array.isArray(t.butirList) && t.butirList.length
        ? t.butirList
        : ["Melaksanakan tugas dan tanggung jawab sebagai " + t.namaPeran];
      var items = butirs.map(function (b, idx) {
        var key = "TUGAS::" + t.id + "::" + idx;
        var item = {
          idTupoksi: key,
          displayCode: "PERAN: " + t.namaPeran,
          jabatanTarget: t.namaPeran + (t.klaster ? " (" + t.klaster + ")" : ""),
          rhk: t.namaPeran,
          uraian: b,
          satuan: "Laporan / Kegiatan",
          isApprovedRole: true,
          relasi: {
            iki_kuantitas: "Jumlah Laporan / Kegiatan terkait peran " + t.namaPeran + " yang diselesaikan sesuai target",
            iki_kualitas: "Tingkat kesesuaian pelaksanaan tugas " + t.namaPeran + " dengan SOP dan standar pelayanan (100%)",
            iki_waktu: "Ketepatan waktu penyelesaian dan pelaporan kegiatan sesuai jadwal",
            checklist_bukti: [
              "Dokumen / catatan / laporan pelaksanaan kegiatan (" + t.namaPeran + ")",
              "Foto dokumentasi / register / bukti transaksi atau daftar hadir",
              "Lembar verifikasi atasan langsung / PJ Klaster / Kepala Puskesmas",
            ],
          },
        };
        map[key] = item;
        return item;
      });
      groups.push({ role: t, items: items });
    });
    ekinState.approvedTugasFlatMap = map;
    return groups;
  }

  function findSelectedTupoksiItem(idVal) {
    if (!idVal) return null;
    if (ekinState.approvedTugasFlatMap && ekinState.approvedTugasFlatMap[idVal]) {
      return ekinState.approvedTugasFlatMap[idVal];
    }
    return (ekinState.bankTupoksi || []).find(function (x) { return x.idTupoksi === idVal; }) || null;
  }

  function populateTupoksiDropdowns() {
    var list = ekinState.bankTupoksi || [];
    var roleGroups = buildApprovedTugasFlatMap();

    var approvedOptsHtml = "";
    if (roleGroups.length) {
      approvedOptsHtml = roleGroups
        .map(function (g) {
          var lbl = "★ PERAN SAYA (Disetujui): " + g.role.namaPeran;
          return (
            '<optgroup label="' + esc(lbl) + '">' +
            g.items
              .map(function (it) {
                var shortText = it.uraian.length > 95 ? it.uraian.slice(0, 95) + "..." : it.uraian;
                return '<option value="' + esc(it.idTupoksi) + '">[' + esc(g.role.namaPeran) + "] " + esc(shortText) + "</option>";
              })
              .join("") +
            "</optgroup>"
          );
        })
        .join("");
    }

    var bankOptsHtml =
      '<optgroup label="Bank Tupoksi Jabatan (' + esc(ekinState.selectedJabatan || "Standar") + ')">' +
      list
        .map(function (t) {
          return '<option value="' + esc(t.idTupoksi) + '">[' + esc(t.idTupoksi) + " | " + esc(t.rhk) + "] " + esc(t.uraian) + " (" + esc(t.satuan) + ")</option>";
        })
        .join("") +
      "</optgroup>";

    var optHtml = '<option value="">-- Pilih Peran / Tugas Saya atau Bank Tupoksi Jabatan --</option>' + approvedOptsHtml + bankOptsHtml;

    var selInput = document.getElementById("ekin-select-tupoksi");
    if (selInput) selInput.innerHTML = optHtml;
    var selGen = document.getElementById("ekin-gen-tupoksi");
    if (selGen) selGen.innerHTML = optHtml;

    var selRhkFilter = document.getElementById("ekin-rekap-filter-rhk");
    if (selRhkFilter) {
      var roleFilterOpts = (ekinState.approvedTugasList || [])
        .map(function (r) {
          return '<option value="PERAN: ' + esc(r.namaPeran) + '">★ PERAN: ' + esc(r.namaPeran) + "</option>";
        })
        .join("");
      selRhkFilter.innerHTML =
        '<option value="">-- Semua RHK / Peran / Tupoksi --</option>' +
        roleFilterOpts +
        list
          .map(function (t) {
            return '<option value="' + esc(t.idTupoksi) + '">' + esc(t.idTupoksi + " - " + t.uraian.slice(0, 65)) + "</option>";
          })
          .join("");
    }

    // Kaitkan ke RHK SKP jika sudah disusun
    var skpSel = document.getElementById("ekin-select-skp-rhk");
    if (skpSel) {
      skpSel.innerHTML =
        '<option value="0">-- Opsional: Kaitkan ke RHK SKP Tahun ' + ekinState.tahun + " --</option>" +
        (ekinState.mySkpRhk || [])
          .map(function (r, idx) {
            return '<option value="' + r.id + '">RHK #' + (idx + 1) + " [" + esc(r.kategori) + "] " + esc((r.rhk_pegawai || r.rhkPegawai || "").slice(0, 75)) + "</option>";
          })
          .join("");
    }
  }

  window.onEkinTupoksiChange = function () {
    var id = document.getElementById("ekin-select-tupoksi").value;
    var found = findSelectedTupoksiItem(id);
    var ikiBox = document.getElementById("ekin-panduan-iki");
    var chkBox = document.getElementById("ekin-panduan-checklist");
    var metaWrap = document.getElementById("ekin-panduan-meta-wrap");
    var metaBox = document.getElementById("ekin-panduan-meta");
    if (!found) {
      if (metaWrap) metaWrap.classList.add("d-none");
      if (ikiBox) ikiBox.innerHTML = "<li>Kuantitas: Sesuai target satuan hasil</li><li>Kualitas: Sesuai SOP dan standar pelayanan (100%)</li><li>Waktu: Ketepatan penyelesaian sesuai jadwal</li>";
      if (chkBox) chkBox.innerHTML = '<li class="text-muted">Pilih RHK / Tupoksi untuk melihat daftar bukti dukung.</li>';
      return;
    }
    if (metaWrap && metaBox) {
      var badges = "";
      if (found.klasterIlp) badges += '<span class="badge bg-info-subtle text-info-emphasis border"><i class="bi bi-diagram-3 me-1"></i>' + esc(found.klasterIlp) + "</span>";
      if (found.rhkInduk) badges += '<span class="badge bg-primary-subtle text-primary-emphasis border"><i class="bi bi-arrow-up-circle me-1"></i>Induk: ' + esc(found.rhkInduk) + "</span>";
      if (found.contohHarian) badges += '<div class="w-100 text-muted mt-1"><strong class="text-dark">Contoh Input MyASN Harian:</strong> ' + esc(found.contohHarian) + "</div>";
      if (badges) {
        metaBox.innerHTML = badges;
        metaWrap.classList.remove("d-none");
      } else {
        metaWrap.classList.add("d-none");
      }
    }
    var satEl = document.getElementById("ekin-satuan");
    if (satEl) satEl.value = found.satuan || "Dokumen";
    var rel = found.relasi || {};
    if (ikiBox) {
      ikiBox.innerHTML =
        "<li><strong>Kuantitas:</strong> " + esc(rel.iki_kuantitas || "-") + "</li>" +
        "<li><strong>Kualitas:</strong> " + esc(rel.iki_kualitas || "-") + "</li>" +
        "<li><strong>Waktu:</strong> " + esc(rel.iki_waktu || "-") + "</li>";
    }
    if (chkBox) {
      chkBox.innerHTML = (rel.checklist_bukti || [])
        .map(function (c) { return "<li>" + esc(c) + "</li>"; })
        .join("");
    }
  };

  window.ekinUseDefaultSentence = function () {
    var id = document.getElementById("ekin-select-tupoksi").value;
    var found = findSelectedTupoksiItem(id);
    if (!found) return showEkinAlert("warning", "Pilih RHK / Tugas / Tupoksi terlebih dahulu.");
    document.getElementById("ekin-uraian").value = found.contohHarian || found.uraian;
    document.getElementById("ekin-satuan").value = found.satuan || "Dokumen";
  };

  window.ekinAddDuration = function (minutes) {
    var startEl = document.getElementById("ekin-jam-mulai");
    var endEl = document.getElementById("ekin-jam-selesai");
    if (!startEl || !endEl) return;
    var parts = (startEl.value || "08:00").split(":");
    var total = (Number(parts[0]) || 8) * 60 + (Number(parts[1]) || 0) + Number(minutes || 60);
    if (total >= 24 * 60) total = 23 * 60 + 59;
    var hh = String(Math.floor(total / 60)).padStart(2, "0");
    var mm = String(total % 60).padStart(2, "0");
    endEl.value = hh + ":" + mm;
  };

  window.ekinCopyText = function (text, label) {
    if (!text) return showEkinAlert("warning", (label || "Teks") + " masih kosong.");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showEkinAlert("success", (label || "Teks") + " berhasil disalin — siap tempel ke MyASN!");
      });
    } else {
      showEkinAlert("success", (label || "Teks") + " siap disalin.");
    }
  };

  function getEvidenPublicUrl(idLog) {
    var base = (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL)
      ? window.APP_CONFIG.API_BASE_URL
      : "https://simpeg-presensi-mensiku-api.bujangyoha.workers.dev";
    return base.replace(/\/+$/, "") + "/eviden/" + encodeURIComponent(idLog);
  }

  window.ekinCopyLogField = function (idLog, field) {
    var l = (ekinState.myLogs || []).find(function (x) { return x.id_log === idLog; });
    if (!l) return;
    if (field === "kegiatan") {
      window.ekinCopyText(l.uraian_kerja || "", "Kegiatan Harian");
    } else if (field === "rhk") {
      var found = (ekinState.bankTupoksi || []).find(function (t) { return t.idTupoksi === l.id_tupoksi; });
      window.ekinCopyText(found ? found.uraian : (l.rhk_kode || l.id_tupoksi || ""), "Rencana Aksi / RHK");
    } else if (field === "drive") {
      var link = (l.link_bukti && l.link_bukti.startsWith("http"))
        ? l.link_bukti
        : getEvidenPublicUrl(l.id_log);
      window.ekinCopyText(link, l.link_bukti && l.link_bukti.startsWith("http") ? "Link Google Drive" : "Link Dokumen Eviden SIMPEG");
    }
  };

  window.ekinCopyLogToMyAsn = function (idLog) {
    var l = (ekinState.myLogs || []).find(function (x) { return x.id_log === idLog; });
    if (!l) return;
    var link = (l.link_bukti && l.link_bukti.startsWith("http")) ? l.link_bukti : getEvidenPublicUrl(l.id_log);
    var text = [
      "TANGGAL: " + l.tanggal,
      "KEGIATAN HARIAN: " + l.uraian_kerja,
      "JAM: " + (l.jam_mulai || "08:00") + " - " + (l.jam_selesai || "09:00"),
      "BUKTI DUKUNG: " + link,
    ].join("\n");
    window.ekinCopyText(text, "Ringkasan MyASN");
  };

  window.ekinCopyChecklist = function () {
    var id = document.getElementById("ekin-select-tupoksi").value;
    var found = findSelectedTupoksiItem(id);
    if (!found) return showEkinAlert("warning", "Pilih RHK / Tugas / Tupoksi terlebih dahulu.");
    var txt = "CHECKLIST BUKTI DUKUNG [" + (found.displayCode || found.idTupoksi) + "]:\n" +
      ((found.relasi && found.relasi.checklist_bukti) || []).map(function (c, i) { return (i + 1) + ". " + c; }).join("\n");
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    showEkinAlert("success", "Kerangka bukti dukung berhasil disalin!");
  };

  // Upload Foto / File Bukti Dukung (Otomatis ke Google Drive via GAS Bridge!)
  window.handleEkinUploadBukti = async function (ev) {
    var file = ev.target && ev.target.files && ev.target.files[0];
    if (!file) return;
    var statusEl = document.getElementById("ekin-upload-status");
    if (statusEl) statusEl.innerHTML = '<span class="text-primary fw-semibold"><span class="spinner-border spinner-border-sm me-1"></span>Mengunggah bukti dukung ke Google Drive e-Kinerja...</span>';

    try {
      var dataUrl = await new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onerror = function () { reject(new Error("Gagal membaca file.")); };
        reader.onload = function () {
          if (file.type && file.type.startsWith("image/")) {
            var img = new Image();
            img.onerror = function () { resolve(reader.result); };
            img.onload = function () {
              var maxW = 1280;
              var w = img.width, h = img.height;
              if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
              var canvas = document.createElement("canvas");
              canvas.width = w; canvas.height = h;
              canvas.getContext("2d").drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL("image/jpeg", 0.78));
            };
            img.src = reader.result;
          } else {
            resolve(reader.result);
          }
        };
        reader.readAsDataURL(file);
      });

      var tgl = document.getElementById("ekin-tanggal").value || ekinState.today;
      var res = await window.ApiClient.post("/api/ekinerja/upload-drive", {
        fileBase64: dataUrl,
        fileName: file.name || "eviden.jpg",
        mimeType: file.type || "image/jpeg",
        tanggal: tgl,
      });

      if (!res || !res.success) throw new Error((res && res.message) || "Gagal unggah bukti dukung.");
      document.getElementById("ekin-link-bukti").value = res.fileUrl || "";
      if (res.folderUrl) {
        var tw = "TW " + Math.ceil((Number(tgl.slice(5, 7)) || 1) / 3);
        ekinState.evidenLinks[tw] = res.folderUrl;
        renderEvidenLinksBar();
      }
      if (statusEl) {
        statusEl.innerHTML = '<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>' + esc(res.message) + "</span>";
      }
    } catch (err) {
      if (statusEl) statusEl.innerHTML = '<span class="text-danger fw-semibold">' + esc(err.message) + "</span>";
    } finally {
      ev.target.value = "";
    }
  };

  window.submitEkinLogHarian = async function (e) {
    e.preventDefault();
    var idTpk = document.getElementById("ekin-select-tupoksi").value;
    var found = findSelectedTupoksiItem(idTpk);
    var payload = {
      tanggal: document.getElementById("ekin-tanggal").value || ekinState.today,
      idTupoksi: found && found.isApprovedRole ? found.displayCode : idTpk,
      rhkKode: found ? found.rhk : "",
      skpRhkId: Number(document.getElementById("ekin-select-skp-rhk").value || 0),
      uraianKerja: document.getElementById("ekin-uraian").value.trim(),
      target: Number(document.getElementById("ekin-target").value || 1),
      capaian: Number(document.getElementById("ekin-capaian").value || 1),
      satuan: document.getElementById("ekin-satuan").value.trim() || "Dokumen",
      linkBukti: document.getElementById("ekin-link-bukti").value.trim(),
      jamMulai: (document.getElementById("ekin-jam-mulai") && document.getElementById("ekin-jam-mulai").value) || "08:00",
      jamSelesai: (document.getElementById("ekin-jam-selesai") && document.getElementById("ekin-jam-selesai").value) || "09:00",
    };

    var btn = document.getElementById("btn-simpan-ekin");
    if (btn) btn.disabled = true;
    try {
      var res = await window.ApiClient.post("/api/ekinerja/logs", payload);
      showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Selesai");
      if (res && res.success) {
        document.getElementById("ekin-uraian").value = "";
        document.getElementById("ekin-link-bukti").value = "";
        var st = document.getElementById("ekin-upload-status");
        if (st) st.innerHTML = "";
        await Promise.all([window.loadEkinMyLogs(), window.loadEkinLiveRekan()]);
        if (ekinState.canVerify) window.loadEkinVerifikasiList();
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.loadEkinMyLogs = async function () {
    var bulan = (document.getElementById("ekin-rekap-filter-bulan") && document.getElementById("ekin-rekap-filter-bulan").value) || "";
    var rhk = (document.getElementById("ekin-rekap-filter-rhk") && document.getElementById("ekin-rekap-filter-rhk").value) || "";
    var filterTahun = bulan && /^\d{4}-\d{2}$/.test(bulan) ? Number(bulan.slice(0, 4)) : ekinState.tahun;
    var q = "?scope=mine&tahun=" + filterTahun + (bulan ? "&bulan=" + encodeURIComponent(bulan) : "") + (rhk ? "&rhk=" + encodeURIComponent(rhk) : "");
    try {
      var res = await window.ApiClient.get("/api/ekinerja/logs" + q);
      ekinState.myLogs = (res && res.items) || [];
      renderMyLogsTable();
      renderRekapEvidenPreview();
    } catch (err) {
      showEkinAlert("danger", err.message);
    }
  };

  function renderBuktiCell(link, idLog) {
    if (link && link.startsWith("data:image/")) {
      return '<a href="' + link + '" target="_blank" class="badge bg-info text-dark text-decoration-none"><i class="bi bi-image me-1"></i>Lihat Foto</a>' + (idLog ? ' <a href="' + esc(getEvidenPublicUrl(idLog)) + '" target="_blank" rel="noopener" class="badge bg-success-subtle text-success-emphasis border text-decoration-none"><i class="bi bi-link-45deg"></i>Eviden</a>' : "");
    }
    if (link && /^https?:\/\//i.test(link)) {
      return '<a href="' + esc(link) + '" target="_blank" rel="noopener" class="badge bg-primary text-decoration-none"><i class="bi bi-google me-1"></i>Buka Drive</a>';
    }
    if (idLog) {
      return '<a href="' + esc(getEvidenPublicUrl(idLog)) + '" target="_blank" rel="noopener" class="badge bg-success text-decoration-none"><i class="bi bi-file-earmark-check me-1"></i>Link Eviden</a>';
    }
    return '<span class="text-muted">-</span>';
  }

  function statusVerBadge(st) {
    if (st === "Disetujui") return '<span class="badge bg-success">Disetujui</span>';
    if (st === "Perlu Perbaikan") return '<span class="badge bg-danger">Perlu Perbaikan</span>';
    return '<span class="badge bg-warning text-dark">Menunggu</span>';
  }

  function renderMyLogsTable() {
    var tbody = document.getElementById("ekin-mylogs-tbody");
    if (!tbody) return;
    if (!ekinState.myLogs.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Belum ada laporan kinerja harian tercatat pada filter ini.</td></tr>';
      return;
    }
    tbody.innerHTML = ekinState.myLogs
      .map(function (l) {
        return (
          "<tr>" +
            '<td class="text-nowrap fw-semibold">' + esc(l.tanggal) + '<div class="text-muted" style="font-size:0.7rem;">' + esc(l.triwulan) + (l.jam_mulai ? " &bull; " + esc(l.jam_mulai) + "-" + esc(l.jam_selesai || "") : "") + "</div></td>" +
            '<td><span class="badge bg-light text-dark border">' + esc(l.id_tupoksi || "Mandiri") + "</span></td>" +
            "<td>" + esc(l.uraian_kerja) + (l.catatan_atasan ? '<div class="text-primary small mt-1"><i class="bi bi-chat-left-text me-1"></i>Catatan: ' + esc(l.catatan_atasan) + "</div>" : "") + "</td>" +
            '<td class="text-center text-nowrap fw-semibold">' + l.capaian + " / " + l.target + " " + esc(l.satuan) + "</td>" +
            '<td class="text-center">' + renderBuktiCell(l.link_bukti, l.id_log) + "</td>" +
            '<td class="text-center">' + statusVerBadge(l.status_verifikasi) + "</td>" +
            '<td class="text-center text-nowrap">' +
              '<div class="btn-group btn-group-sm" role="group">' +
                '<button type="button" class="btn btn-outline-primary py-0 px-1" onclick="ekinCopyLogField(\'' + esc(l.id_log) + '\', \'kegiatan\')" title="Salin Kegiatan Harian"><i class="bi bi-card-text"></i></button>' +
                '<button type="button" class="btn btn-outline-info py-0 px-1" onclick="ekinCopyLogField(\'' + esc(l.id_log) + '\', \'rhk\')" title="Salin Rencana Aksi / RHK"><i class="bi bi-bullseye"></i></button>' +
                '<button type="button" class="btn btn-outline-success py-0 px-1" onclick="ekinCopyLogField(\'' + esc(l.id_log) + '\', \'drive\')" title="Salin Link Google Drive"><i class="bi bi-google"></i></button>' +
                '<button type="button" class="btn btn-outline-danger py-0 px-1" onclick="ekinDeleteLog(\'' + esc(l.id_log) + '\')" title="Hapus"><i class="bi bi-trash"></i></button>' +
              "</div>" +
            "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  window.ekinDeleteLog = async function (idLog) {
    if (!confirm("Hapus catatan kinerja harian ini?")) return;
    var res = await window.ApiClient.del("/api/ekinerja/logs/" + encodeURIComponent(idLog));
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Terhapus");
    if (res && res.success) {
      window.loadEkinMyLogs();
      window.loadEkinLiveRekan();
      if (ekinState.canVerify) window.loadEkinVerifikasiList();
    }
  };

  // ==========================================================================
  // TAB 2: LIVE REKAN KERJA (SPLIT 2 LAYAR KIRI & KANAN + STATUS PRESENSI)
  // ==========================================================================
  window.loadEkinLiveRekan = async function () {
    var tgl = (document.getElementById("ekin-live-tanggal") && document.getElementById("ekin-live-tanggal").value) || ekinState.today;
    try {
      var res = await window.ApiClient.get("/api/ekinerja/live-rekan?tanggal=" + encodeURIComponent(tgl));
      if (!res || !res.success) return;
      var s = res.summary || { total: 0, sudah: 0, belum: 0 };
      var setT = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
      setT("ekin-live-total", s.total);
      setT("ekin-live-sudah", s.sudah);
      setT("ekin-live-belum", s.belum);

      var items = res.items || [];
      var mid = Math.ceil(items.length / 2);
      var left = items.slice(0, mid);
      var right = items.slice(mid);

      var buildRows = function (arr) {
        if (!arr.length) return '<tr><td colspan="4" class="text-center text-muted py-3">-</td></tr>';
        return arr
          .map(function (it) {
            var stBadge = it.sudahIsi
              ? '<span class="badge bg-success"><i class="bi bi-check-circle me-1"></i>Sudah (' + it.jumlahLog + ")</span>"
              : '<span class="badge bg-danger-subtle text-danger-emphasis border">Belum</span>';
            var prsBadge = it.statusPresensi && it.statusPresensi !== "Belum Absen"
              ? '<span class="badge bg-info-subtle text-info-emphasis border ms-1" style="font-size:0.62rem;">' + esc(it.statusPresensi) + "</span>"
              : "";
            return (
              "<tr>" +
                '<td class="text-center fw-semibold">' + it.no + "</td>" +
                '<td><div class="fw-semibold" style="font-size:0.78rem;">' + esc(it.nama) + prsBadge + '</div><div class="text-muted" style="font-size:0.68rem;">' + esc(it.jabatan) + "</div></td>" +
                '<td class="text-center">' + stBadge + "</td>" +
                '<td class="small">' + (it.sudahIsi ? esc(it.uraianSingkat.slice(0, 70)) + '<div class="text-primary fw-semibold" style="font-size:0.68rem;">' + esc(it.targetCapaian) + "</div>" : '<span class="text-muted fst-italic">Belum mengisi hari ini</span>') + "</td>" +
              "</tr>"
            );
          })
          .join("");
      };

      var tbL = document.getElementById("ekin-live-left-tbody");
      var tbR = document.getElementById("ekin-live-right-tbody");
      if (tbL) tbL.innerHTML = buildRows(left);
      if (tbR) tbR.innerHTML = buildRows(right);
    } catch (err) {
      var tbL2 = document.getElementById("ekin-live-left-tbody");
      if (tbL2) tbL2.innerHTML = '<tr><td colspan="4" class="text-danger text-center py-3">' + esc(err.message || "Gagal memuat Live Rekan Kerja") + "</td></tr>";
    }
  };

  // ==========================================================================
  // TAB 3: VERIFIKASI ATASAN (KAPUS, SUPER ADMIN, ADMIN & PJ KLASTER)
  // ==========================================================================
  window.loadEkinVerifikasiList = async function () {
    if (!ekinState.canVerify) return;
    var tbody = document.getElementById("ekin-verifikasi-tbody");
    if (!tbody) return;
    var status = (document.getElementById("ekin-ver-status") && document.getElementById("ekin-ver-status").value) || "";
    var bulan = (document.getElementById("ekin-ver-bulan") && document.getElementById("ekin-ver-bulan").value) || "";
    var q = "?scope=all&tahun=" + ekinState.tahun + (status ? "&status=" + encodeURIComponent(status) : "") + (bulan ? "&bulan=" + encodeURIComponent(bulan) : "");
    try {
      var res = await window.ApiClient.get("/api/ekinerja/logs" + q);
      ekinState.verifyLogs = (res && res.items) || [];
      if (!ekinState.verifyLogs.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada log kinerja yang perlu ditampilkan pada filter ini.</td></tr>';
        return;
      }
      tbody.innerHTML = ekinState.verifyLogs
        .map(function (l) {
          return (
            "<tr>" +
              '<td class="text-nowrap fw-semibold">' + esc(l.tanggal) + "</td>" +
              '<td><div class="fw-semibold">' + esc(l.nama_pegawai) + '</div><div class="text-muted" style="font-size:0.7rem;">' + esc(l.jabatan || l.id_pegawai) + "</div></td>" +
              "<td>" + esc(l.uraian_kerja) + '<div class="text-muted" style="font-size:0.7rem;">Ref: ' + esc(l.id_tupoksi || "-") + (l.catatan_atasan ? " &bull; Catatan: " + esc(l.catatan_atasan) : "") + "</div></td>" +
              '<td class="text-center text-nowrap fw-semibold">' + l.capaian + "/" + l.target + " " + esc(l.satuan) + "</td>" +
              '<td class="text-center">' + renderBuktiCell(l.link_bukti, l.id_log) + "</td>" +
              '<td class="text-center">' + statusVerBadge(l.status_verifikasi) + (l.verified_by_nama ? '<div class="text-muted" style="font-size:0.65rem;">' + esc(l.verified_by_nama) + "</div>" : "") + "</td>" +
              '<td class="text-center text-nowrap">' +
                '<button type="button" class="btn btn-success btn-sm py-0 px-2 me-1 fw-semibold" onclick="ekinVerifyLog(\'' + esc(l.id_log) + '\', \'Disetujui\')" title="Setujui"><i class="bi bi-hand-thumbs-up-fill"></i></button>' +
                '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2 fw-semibold" onclick="ekinVerifyLog(\'' + esc(l.id_log) + '\', \'Perlu Perbaikan\')" title="Minta Perbaikan"><i class="bi bi-arrow-return-left"></i></button>' +
              "</td>" +
            "</tr>"
          );
        })
        .join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-danger text-center py-3">' + esc(err.message) + "</td></tr>";
    }
  };

  window.ekinVerifyLog = async function (idLog, status) {
    var catatan = "";
    if (status === "Perlu Perbaikan") {
      catatan = prompt("Masukkan catatan perbaikan untuk pegawai:", "Mohon lengkapi bukti dukung / uraian kegiatan.") || "";
    } else {
      catatan = "Disetujui 👍";
    }
    var res = await window.ApiClient.post("/api/ekinerja/logs/" + encodeURIComponent(idLog) + "/verify", {
      status: status,
      catatanAtasan: catatan,
    });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Selesai");
    if (res && res.success) {
      window.loadEkinVerifikasiList();
      window.loadEkinMyLogs();
    }
  };

  // ==========================================================================
  // TAB 4: REKAP SKP / EVIDEN GOOGLE DRIVE (MYASN BKN) & CETAK PDF RESMI
  // ==========================================================================
  function renderEvidenLinksBar() {
    var box = document.getElementById("ekin-eviden-pills");
    if (!box) return;
    var periods = ["TW 1", "TW 2", "TW 3", "TW 4", "Periode Akhir"];
    box.innerHTML = periods
      .map(function (p) {
        var url = ekinState.evidenLinks[p] || "";
        if (url) {
          return (
            '<div class="d-inline-flex align-items-center gap-1 border rounded-3 px-2 py-1 bg-white small">' +
              '<strong class="text-primary">' + esc(p) + ":</strong>" +
              '<a href="' + esc(url) + '" target="_blank" rel="noopener" class="text-truncate" style="max-width:150px;">' + esc(url) + "</a>" +
              '<button type="button" class="btn btn-success btn-sm py-0 px-2" style="font-size:0.7rem;" onclick="ekinCopyDriveLink(\'' + esc(p) + '\')"><i class="bi bi-clipboard-check me-1"></i>Salin</button>' +
            "</div>"
          );
        }
        return '<span class="badge bg-light text-muted border px-2 py-2">' + esc(p) + ": Belum diisi</span>";
      })
      .join("");
  }

  window.ekinCopyDriveLink = function (periode) {
    var url = ekinState.evidenLinks[periode] || "";
    if (!url) return;
    if (navigator.clipboard) navigator.clipboard.writeText(url);
    showEkinAlert("success", "Link Google Drive " + periode + " disalin! Siap ditempel ke MyASN BKN.");
  };

  window.submitEkinDriveLink = async function (e) {
    e.preventDefault();
    var periodeTw = document.getElementById("ekin-tw-periode").value;
    var linkDrive = document.getElementById("ekin-tw-link").value.trim();
    var res = await window.ApiClient.post("/api/ekinerja/eviden-links", {
      tahun: ekinState.tahun,
      periodeTw: periodeTw,
      linkDrive: linkDrive,
    });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Tersimpan");
    if (res && res.success) {
      ekinState.evidenLinks[periodeTw] = linkDrive;
      document.getElementById("ekin-tw-link").value = "";
      renderEvidenLinksBar();
    }
  };

  function buildRekapEvidenPrintHtml() {
    var u = typeof currentUser !== "undefined" && currentUser ? currentUser : {};
    var peng = ekinState.pengaturan || {};
    var logoPemda = peng.LOGO_PEMDA_URL || (typeof IDCARD_PEMDA_SVG !== "undefined" ? IDCARD_PEMDA_SVG : "");
    var logoPkm = peng.LOGO_PUSKESMAS_URL || (typeof IDCARD_PKM_SVG !== "undefined" ? IDCARD_PKM_SVG : "");
    var rows = ekinState.myLogs || [];
    var rowsHtml = !rows.length
      ? '<tr><td colspan="7" style="text-align:center;padding:16px;">Belum ada data capaian kinerja pada filter terpilih.</td></tr>'
      : rows
          .map(function (l) {
            var pct = l.target > 0 ? Math.min(100, Math.round((l.capaian / l.target) * 100)) : 100;
            return (
              "<tr>" +
                "<td style='text-align:center;'>" + esc(l.tanggal) + "</td>" +
                "<td>" + esc(l.nama_pegawai) + "</td>" +
                "<td>" + esc(l.uraian_kerja) + (l.id_tupoksi ? " [" + esc(l.id_tupoksi) + "]" : "") + "</td>" +
                "<td style='text-align:center;'>" + l.target + " " + esc(l.satuan) + "</td>" +
                "<td style='text-align:center;'>" + l.capaian + " " + esc(l.satuan) + "</td>" +
                "<td style='text-align:center;font-weight:bold;'>" + pct + "%</td>" +
                "<td style='text-align:center;'>" + esc(l.status_verifikasi) + "</td>" +
              "</tr>"
            );
          })
          .join("");

    return (
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:12px;">' +
        (logoPemda ? '<img src="' + esc(logoPemda) + '" style="height:66px;object-fit:contain;">' : "") +
        '<div style="flex:1;text-align:center;line-height:1.25;">' +
          '<div style="font-size:11pt;font-weight:bold;">PEMERINTAH KABUPATEN SINTANG</div>' +
          '<div style="font-size:11pt;font-weight:bold;">DINAS KESEHATAN</div>' +
          '<div style="font-size:12.5pt;font-weight:bold;">UPTD PUSKESMAS MENSIKU</div>' +
          '<div style="font-size:8.5pt;">Jalan Lintas Sintang - Ketungau Kecamatan Binjai Hulu Kabupaten Sintang Kode Pos 78651 Email: pkm.mensiku@gmail.com</div>' +
        "</div>" +
        (logoPkm ? '<img src="' + esc(logoPkm) + '" style="height:66px;object-fit:contain;">' : "") +
      "</div>" +
      '<div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:10px;font-size:10.5pt;">REKAPITULASI CAPAIAN KINERJA PER RHK (DATA DUKUNG SKP)</div>' +
      '<table class="bkn"><thead><tr class="hdr-blue"><th>TANGGAL</th><th>PEGAWAI</th><th>URAIAN KEGIATAN / RHK</th><th>TARGET</th><th>CAPAIAN</th><th>CAPAIAN (%)</th><th>STATUS</th></tr></thead><tbody>' +
        rowsHtml +
      "</tbody></table>" +
      '<div class="ttd-wrap">' +
        '<div class="ttd-box"><div>Mengetahui,</div><div style="font-weight:bold;">KEPALA UPTD PUSKESMAS MENSIKU</div><div class="ttd-space"></div><div style="font-weight:bold;text-decoration:underline;">' + esc(peng.NAMA_PIMPINAN || "MARYONO, SKM") + '</div><div>' + esc(peng.PANGKAT_PIMPINAN || "") + '</div><div>NIP. ' + esc(peng.NIP_PIMPINAN || "19821115 200604 1 009") + "</div></div>" +
        '<div class="ttd-box"><div>Binjai Hulu, ' + esc(ekinState.today) + '</div><div>Pegawai yang Melaporkan,</div><div class="ttd-space"></div><div style="font-weight:bold;text-decoration:underline;">' + esc(u.nama || "-") + '</div><div>' + esc(u.pangkatGol || "") + '</div><div>NIP. ' + esc(u.nip || u.idPegawai || "-") + "</div></div>" +
      "</div>"
    );
  }

  function renderRekapEvidenPreview() {
    var box = document.getElementById("ekin-rekap-preview");
    if (!box) return;
    box.innerHTML = buildRekapEvidenPrintHtml();
  }

  window.ekinPrintRekapPdf = function () {
    if (!window.SkpPrintEngine) return;
    window.SkpPrintEngine.printRekapEvidenResmi(buildRekapEvidenPrintHtml(), "Rekap_Eviden_Kinerja_SKP_Mensiku");
  };

  function downloadExcelFromHtml(tableHtml, filename) {
    var blob = new Blob(
      ['<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>' + tableHtml + "</body></html>"],
      { type: "application/vnd.ms-excel;charset=utf-8;" }
    );
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.ekinExportRekapExcel = function () {
    var rows = ekinState.myLogs || [];
    if (!rows.length) return showEkinAlert("warning", "Belum ada data kinerja harian pada filter ini untuk diexport.");
    var u = typeof currentUser !== "undefined" && currentUser ? currentUser : {};
    var bulan = (document.getElementById("ekin-rekap-filter-bulan") && document.getElementById("ekin-rekap-filter-bulan").value) || String(ekinState.tahun);
    var html =
      '<table border="1" cellspacing="0" cellpadding="4">' +
      '<tr><th colspan="9" style="font-size:14pt;">REKAPITULASI EVIDEN KINERJA HARIAN - UPTD PUSKESMAS MENSIKU</th></tr>' +
      '<tr><td colspan="9"><strong>Nama:</strong> ' + esc(u.nama || "-") + " | <strong>NIP:</strong> " + esc(u.nip || "-") + " | <strong>Jabatan/Profesi:</strong> " + esc(u.profesi || u.jabatan || "-") + " | <strong>Periode:</strong> " + esc(bulan) + "</td></tr>" +
      '<tr style="background:#dbeafe;"><th>Tanggal</th><th>Triwulan</th><th>Jam</th><th>Kode RHK</th><th>Kegiatan Harian</th><th>Target</th><th>Capaian</th><th>Status</th><th>Link Bukti Dukung</th></tr>' +
      rows.map(function (l) {
        var link = (l.link_bukti && l.link_bukti.startsWith("http")) ? l.link_bukti : getEvidenPublicUrl(l.id_log);
        return "<tr><td>" + esc(l.tanggal) + "</td><td>" + esc(l.triwulan) + "</td><td>" + esc((l.jam_mulai || "08:00") + "-" + (l.jam_selesai || "13:00")) + "</td><td>" + esc(l.id_tupoksi || "-") + "</td><td>" + esc(l.uraian_kerja) + "</td><td>" + l.target + " " + esc(l.satuan) + "</td><td>" + l.capaian + " " + esc(l.satuan) + "</td><td>" + esc(l.status_verifikasi) + "</td><td>" + esc(link) + "</td></tr>";
      }).join("") +
      "</table>";
    downloadExcelFromHtml(html, "Rekap_Eviden_Kinerja_" + (u.nama || "Pegawai").replace(/[^a-zA-Z0-9]+/g, "_") + "_" + bulan + ".xls");
    showEkinAlert("success", "File Excel rekap eviden kinerja berhasil diunduh — siap upload ke Google Drive!");
  };

  // ==========================================================================
  // GENERATOR DRAFT KINJERA HARIAN 1 MINGGU / 1 BULAN PER PROFESI (MYASN)
  // ==========================================================================
  window.onEkinDraftModeChange = function () {
    var mode = (document.getElementById("ekin-draft-mode") && document.getElementById("ekin-draft-mode").value) || "month";
    document.getElementById("ekin-draft-month-wrap").classList.toggle("d-none", mode !== "month");
    document.getElementById("ekin-draft-start-wrap").classList.toggle("d-none", mode !== "week");
  };

  window.onEkinDraftShiftChange = function () {
    var val = (document.getElementById("ekin-draft-shift") && document.getElementById("ekin-draft-shift").value) || "08:00-13:00";
    var parts = val.split("-");
    if (parts.length === 2) {
      document.getElementById("ekin-draft-jam-mulai").value = parts[0];
      document.getElementById("ekin-draft-jam-selesai").value = parts[1];
    }
  };

  function buildVariasiKegiatan(item, dayIndex) {
    var base = String(item.contohHarian || item.uraian || "").trim().replace(/\.+$/, "");
    var lowFirst = base.charAt(0).toLowerCase() + base.slice(1);
    var alreadyVerb = /^(melakukan|melaksanakan|menyusun|memberikan|merekap|memeriksa|menyiapkan|mencatat|mengisi|mengelola|memantau|memverifikasi|mengedukasi|mengagendakan|mendokumentasikan|mendesain|mendaftarkan|meracik|menata|menimbang|mengukur|mengkaji|menetapkan|berpartisipasi|memastikan|membantu|piket)/i.test(base);
    var prefixes = [
      "Melaksanakan kegiatan rutin: ",
      "Melakukan ",
      "Menyelesaikan ",
      "Melaksanakan pelayanan & pencatatan: ",
      "Melaksanakan dan mendokumentasikan ",
    ];
    var suffixes = [
      " sesuai SOP dan standar pelayanan UPTD Puskesmas Mensiku.",
      " serta mencatat hasil kegiatan ke register / sistem informasi.",
      " secara tertib dan tepat waktu.",
      " bersama tim klaster terkait.",
      " dan menyiapkan bukti dukung harian.",
    ];
    var sfx = suffixes[(dayIndex + Math.floor(Math.random() * suffixes.length)) % suffixes.length];
    if (alreadyVerb) {
      var core = base.replace(/^(melakukan|melaksanakan)\s+/i, "");
      var verb = ["Melaksanakan ", "Melakukan ", "Menyelesaikan ", "Menjalankan "][Math.floor(Math.random() * 4)];
      return (base.match(/^(melakukan|melaksanakan)/i) ? verb + core : base) + sfx;
    }
    var pfx = prefixes[Math.floor(Math.random() * prefixes.length)];
    return pfx + lowFirst + sfx;
  }

  window.ekinGenerateBulkDraft = function () {
    var pool = ekinState.bankTupoksi || [];
    if (!pool.length) return showEkinAlert("warning", "Bank RHK profesi belum tersedia. Klik Muat Ulang terlebih dahulu.");

    var mode = document.getElementById("ekin-draft-mode").value || "month";
    var workdays = Number(document.getElementById("ekin-draft-workdays").value || 5);
    var jamMulai = document.getElementById("ekin-draft-jam-mulai").value || "08:00";
    var jamSelesai = document.getElementById("ekin-draft-jam-selesai").value || "13:00";

    var liburMap = {};
    (ekinState.liburList || []).forEach(function (lb) {
      if (lb.tanggal) liburMap[lb.tanggal] = lb.keterangan || "Hari Libur";
    });

    var dates = [];
    var skippedHolidays = 0;
    if (mode === "month") {
      var ym = document.getElementById("ekin-draft-month").value || (ekinState.today || "2027-01-01").slice(0, 7);
      var y = Number(ym.slice(0, 4));
      var m = Number(ym.slice(5, 7));
      var daysInMonth = new Date(y, m, 0).getDate();
      for (var d = 1; d <= daysInMonth; d++) {
        var dt = new Date(y, m - 1, d);
        var dow = dt.getDay(); // 0=Min, 6=Sab
        if (dow === 0 || (workdays === 5 && dow === 6)) continue;
        var iso = y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
        if (liburMap[iso]) { skippedHolidays++; continue; }
        dates.push({ iso: iso, dt: dt });
      }
    } else {
      var startStr = document.getElementById("ekin-draft-start").value || ekinState.today || "2027-01-01";
      var sp = startStr.split("-");
      var cur = new Date(Number(sp[0]), Number(sp[1]) - 1, Number(sp[2]));
      var targetCount = workdays === 6 ? 6 : 5;
      var guard = 0;
      while (dates.length < targetCount && guard < 20) {
        guard++;
        var dow2 = cur.getDay();
        var iso2 = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0");
        if (dow2 !== 0 && !(workdays === 5 && dow2 === 6)) {
          if (liburMap[iso2]) skippedHolidays++;
          else dates.push({ iso: iso2, dt: new Date(cur) });
        }
        cur.setDate(cur.getDate() + 1);
      }
    }

    var dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    // Acak urutan awal pool RHK agar seimbang & tidak selalu mulai dari RHK 1
    var offset = Math.floor(Math.random() * pool.length);
    ekinState.bulkDrafts = dates.map(function (obj, idx) {
      var pickIdx = (idx + offset + (idx % 2 === 0 ? 0 : Math.floor(Math.random() * 2))) % pool.length;
      var item = pool[pickIdx];
      var tw = "TW " + Math.ceil(Number(obj.iso.slice(5, 7)) / 3);
      return {
        tanggal: obj.iso,
        hari: dayNames[obj.dt.getDay()],
        triwulan: tw,
        jamMulai: jamMulai,
        jamSelesai: jamSelesai,
        idTupoksi: item.idTupoksi,
        rhkKode: item.rhk,
        rencanaAksi: item.uraian,
        kegiatan: buildVariasiKegiatan(item, idx),
        satuan: item.satuan || "Kegiatan",
        linkDrive: ekinState.evidenLinks[tw] || "",
      };
    });

    renderBulkDraftTable(skippedHolidays);
  };

  function renderBulkDraftTable(skippedHolidays) {
    var tbody = document.getElementById("ekin-draft-tbody");
    var sumEl = document.getElementById("ekin-draft-summary");
    var list = ekinState.bulkDrafts || [];
    ["btn-bulk-draft-excel", "btn-bulk-draft-pdf", "btn-bulk-draft-save"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.disabled = !list.length;
    });
    if (!tbody) return;
    if (!list.length) {
      if (sumEl) sumEl.classList.add("d-none");
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Tidak ada hari kerja efektif pada periode ini.</td></tr>';
      return;
    }
    if (sumEl) {
      sumEl.classList.remove("d-none");
      sumEl.innerHTML =
        '<i class="bi bi-check-circle-fill text-success me-1"></i>Berhasil membuat <strong>' + list.length + " hari kerja</strong> draft untuk profesi <strong>" + esc(ekinState.selectedJabatan || "-") + "</strong>" +
        (skippedHolidays ? " &bull; melewati <strong>" + skippedHolidays + "</strong> hari libur nasional/instansi." : ".");
    }
    tbody.innerHTML = list
      .map(function (d, idx) {
        return (
          "<tr>" +
            '<td class="text-nowrap"><div class="fw-semibold">' + esc(d.tanggal) + '</div><div class="text-muted" style="font-size:0.7rem;">' + esc(d.hari) + " &bull; " + esc(d.triwulan) + "</div></td>" +
            '<td class="text-center text-nowrap"><span class="badge bg-light text-dark border">' + esc(d.jamMulai + " - " + d.jamSelesai) + "</span></td>" +
            '<td class="small"><span class="badge bg-primary-subtle text-primary-emphasis border mb-1">' + esc(d.idTupoksi + " • " + d.rhkKode) + '</span><div style="font-size:0.74rem;">' + esc(d.rencanaAksi.slice(0, 75)) + (d.rencanaAksi.length > 75 ? "..." : "") + "</div></td>" +
            '<td><textarea class="form-control form-control-sm" rows="2" onchange="ekinUpdateDraftText(' + idx + ', this.value)">' + esc(d.kegiatan) + "</textarea></td>" +
            '<td class="text-center text-nowrap">' +
              '<div class="d-flex flex-wrap gap-1 justify-content-center">' +
                '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2" style="font-size:0.7rem;" onclick="ekinCopyDraftField(' + idx + ', \'kegiatan\')">Kegiatan</button>' +
                '<button type="button" class="btn btn-outline-info btn-sm py-0 px-2" style="font-size:0.7rem;" onclick="ekinCopyDraftField(' + idx + ', \'rhk\')">RHK</button>' +
                '<button type="button" class="btn btn-outline-success btn-sm py-0 px-2" style="font-size:0.7rem;" onclick="ekinCopyDraftField(' + idx + ', \'drive\')">Drive</button>' +
              "</div>" +
            "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  window.ekinUpdateDraftText = function (idx, val) {
    if (ekinState.bulkDrafts && ekinState.bulkDrafts[idx]) {
      ekinState.bulkDrafts[idx].kegiatan = String(val || "").trim();
    }
  };

  window.ekinCopyDraftField = function (idx, field) {
    var d = ekinState.bulkDrafts && ekinState.bulkDrafts[idx];
    if (!d) return;
    if (field === "kegiatan") window.ekinCopyText(d.kegiatan, "Kegiatan Harian (" + d.tanggal + ")");
    else if (field === "rhk") window.ekinCopyText(d.rencanaAksi, "Rencana Aksi / RHK");
    else if (field === "drive") window.ekinCopyText(d.linkDrive || (ekinState.evidenLinks[d.triwulan] || ""), "Link Google Drive");
  };

  window.ekinExportDraftExcel = function () {
    var list = ekinState.bulkDrafts || [];
    if (!list.length) return;
    var u = typeof currentUser !== "undefined" && currentUser ? currentUser : {};
    var html =
      '<table border="1" cellspacing="0" cellpadding="4">' +
      '<tr><th colspan="8" style="font-size:14pt;">DRAFT KINERJA HARIAN (SIAP SALIN MYASN BKN) - UPTD PUSKESMAS MENSIKU</th></tr>' +
      '<tr><td colspan="8"><strong>Nama:</strong> ' + esc(u.nama || "-") + " | <strong>NIP:</strong> " + esc(u.nip || "-") + " | <strong>Profesi:</strong> " + esc(ekinState.selectedJabatan || "-") + "</td></tr>" +
      '<tr style="background:#dcfce7;"><th>Tanggal</th><th>Hari</th><th>Jam Mulai</th><th>Jam Selesai</th><th>Kode RHK</th><th>Rencana Aksi (MyASN)</th><th>Kegiatan Harian (MyASN)</th><th>Link Bukti Dukung</th></tr>' +
      list.map(function (d) {
        return "<tr><td>" + esc(d.tanggal) + "</td><td>" + esc(d.hari) + "</td><td>" + esc(d.jamMulai) + "</td><td>" + esc(d.jamSelesai) + "</td><td>" + esc(d.idTupoksi) + "</td><td>" + esc(d.rencanaAksi) + "</td><td>" + esc(d.kegiatan) + "</td><td>" + esc(d.linkDrive || "") + "</td></tr>";
      }).join("") +
      "</table>";
    downloadExcelFromHtml(html, "Draft_Kinerja_Harian_" + (u.nama || "Pegawai").replace(/[^a-zA-Z0-9]+/g, "_") + "_" + (list[0].tanggal || "").slice(0, 7) + ".xls");
    showEkinAlert("success", "Draft Excel siap salin MyASN berhasil diunduh!");
  };

  window.ekinPrintDraftPdf = function () {
    var list = ekinState.bulkDrafts || [];
    if (!list.length || !window.SkpPrintEngine) return;
    var u = typeof currentUser !== "undefined" && currentUser ? currentUser : {};
    var html =
      '<div style="text-align:center;font-weight:bold;font-size:11pt;margin-bottom:8px;">DRAFT KINERJA HARIAN (SIAP SALIN MYASN BKN)<br>UPTD PUSKESMAS MENSIKU</div>' +
      '<div style="font-size:9pt;margin-bottom:8px;"><strong>Pegawai:</strong> ' + esc(u.nama || "-") + " &bull; <strong>NIP:</strong> " + esc(u.nip || "-") + " &bull; <strong>Profesi:</strong> " + esc(ekinState.selectedJabatan || "-") + "</div>" +
      '<table class="bkn"><thead><tr class="hdr-blue"><th>Tanggal</th><th>Hari</th><th>Jam</th><th>Rencana Aksi / RHK</th><th>Kegiatan Harian</th></tr></thead><tbody>' +
      list.map(function (d) {
        return "<tr><td style='text-align:center;'>" + esc(d.tanggal) + "</td><td style='text-align:center;'>" + esc(d.hari) + "</td><td style='text-align:center;'>" + esc(d.jamMulai + "-" + d.jamSelesai) + "</td><td>" + esc(d.rencanaAksi) + "</td><td>" + esc(d.kegiatan) + "</td></tr>";
      }).join("") +
      "</tbody></table>";
    window.SkpPrintEngine.printRekapEvidenResmi(html, "Draft_Kinerja_Harian_MyASN");
  };

  window.ekinSaveAllDraftToLogs = async function () {
    var list = ekinState.bulkDrafts || [];
    if (!list.length) return;
    if (!confirm("Simpan " + list.length + " draft kegiatan harian ke Riwayat Log Harian Anda di server?")) return;
    var btn = document.getElementById("btn-bulk-draft-save");
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Menyimpan...'; }
    var ok = 0;
    try {
      for (var i = 0; i < list.length; i++) {
        var d = list[i];
        var res = await window.ApiClient.post("/api/ekinerja/logs", {
          tanggal: d.tanggal,
          idTupoksi: d.idTupoksi,
          rhkKode: d.rhkKode,
          skpRhkId: 0,
          uraianKerja: d.kegiatan,
          target: 1,
          capaian: 1,
          satuan: d.satuan || "Kegiatan",
          linkBukti: d.linkDrive || "",
          jamMulai: d.jamMulai,
          jamSelesai: d.jamSelesai,
        });
        if (res && res.success) ok++;
      }
      showEkinAlert("success", "Berhasil menyimpan " + ok + "/" + list.length + " draft ke Riwayat Log Harian!");
      await Promise.all([window.loadEkinMyLogs(), window.loadEkinLiveRekan()]);
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-cloud-arrow-up-fill me-1"></i>Simpan Semua ke Log'; }
    }
  };

  // ==========================================================================
  // TAB 5: GENERATOR DRAF RHK, IKI & KERANGKA BUKTI DUKUNG (VERSI BRO YOHANES)
  // ==========================================================================
  window.onEkinGenTupoksiChange = function () {
    var id = document.getElementById("ekin-gen-tupoksi").value;
    var found = findSelectedTupoksiItem(id);
    if (found) {
      document.getElementById("ekin-gen-satuan").value = found.satuan || "Dokumen";
      var akt = document.getElementById("ekin-gen-aktivitas");
      if (akt && !akt.value.trim()) akt.value = found.uraian;
    }
  };

  window.ekinGenerateDraftRhk = function () {
    var periode = document.getElementById("ekin-gen-periode").value;
    var idTpk = document.getElementById("ekin-gen-tupoksi").value;
    var aktivitas = document.getElementById("ekin-gen-aktivitas").value.trim();
    var target = Number(document.getElementById("ekin-gen-target").value) || 1;
    var satuan = (document.getElementById("ekin-gen-satuan").value || "Dokumen").trim();

    var foundTpk = findSelectedTupoksiItem(idTpk) || null;
    var bahan = aktivitas || (foundTpk ? foundTpk.uraian : "");
    if (!bahan) {
      showEkinAlert("warning", "Silakan pilih butir tupoksi atau tuliskan aktivitas nyata terlebih dahulu.");
      return;
    }

    var rhkKalimat = bahan;
    var low = bahan.toLowerCase();
    if (low.indexOf("tersusun") !== 0 && low.indexOf("tersedia") !== 0 && low.indexOf("terselenggara") !== 0) {
      rhkKalimat = "Tersusun dan terlaksananya " + bahan.charAt(0).toLowerCase() + bahan.slice(1) + " sesuai standar dan ketentuan (" + periode + ").";
    }

    var rel = foundTpk && foundTpk.relasi ? foundTpk.relasi : null;
    var ikiKuan = rel ? rel.iki_kuantitas : "Jumlah " + satuan + " yang dihasilkan/diselesaikan sesuai target";
    var ikiKual = rel ? rel.iki_kualitas : "Tingkat kesesuaian hasil kerja dengan SOP, regulasi, dan standar pelayanan (100%)";
    var ikiWkt = rel ? rel.iki_waktu : "Ketepatan waktu penyelesaian dan pelaporan pada periode " + periode;
    var checklist = rel && Array.isArray(rel.checklist_bukti)
      ? rel.checklist_bukti
      : ["Dokumen / rekap / laporan hasil kerja (" + satuan + ")", "Catatan pelaksanaan / daftar hadir / dokumentasi kegiatan", "Lembar verifikasi atau persetujuan atasan langsung"];
    var uNama = typeof currentUser !== "undefined" && currentUser ? currentUser.nama : "Pegawai";
    var judulEv = "Eviden " + periode + " - " + bahan + " (" + uNama + ")";

    ekinState.lastGeneratedDraft = {
      idTupoksi: foundTpk ? foundTpk.idTupoksi : "",
      rhkKode: foundTpk ? foundTpk.rhk : "RHK",
      rhkKalimat: rhkKalimat,
      uraianKerja: bahan,
      target: target,
      satuan: satuan,
      ikiKuantitas: ikiKuan,
      ikiKualitas: ikiKual,
      ikiWaktu: ikiWkt,
      judulEviden: judulEv,
      checklist: checklist,
    };

    document.getElementById("ekin-gen-empty").classList.add("d-none");
    document.getElementById("ekin-gen-result").classList.remove("d-none");
    document.getElementById("ekin-gen-out-rhk").textContent = rhkKalimat;
    document.getElementById("ekin-gen-out-meta").textContent =
      "Referensi: " + (foundTpk ? foundTpk.idTupoksi + " • " + foundTpk.rhk + " • " + foundTpk.jabatanTarget : "Input Mandiri") + " | Periode: " + periode;
    document.getElementById("ekin-gen-out-iki").innerHTML =
      '<tr><td class="fw-bold text-primary">Kuantitas</td><td>' + esc(ikiKuan) + '</td><td class="text-center fw-bold">' + target + " " + esc(satuan) + "</td></tr>" +
      '<tr><td class="fw-bold text-info">Kualitas</td><td>' + esc(ikiKual) + '</td><td class="text-center fw-bold">100%</td></tr>' +
      '<tr><td class="fw-bold text-success">Waktu</td><td>' + esc(ikiWkt) + '</td><td class="text-center fw-bold">12 Bulan</td></tr>';
    document.getElementById("ekin-gen-out-judul").textContent = judulEv;
    document.getElementById("ekin-gen-out-chk").innerHTML = checklist.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("");

    ["btn-gen-salin", "btn-gen-input", "btn-gen-skp"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.disabled = false;
    });
  };

  window.ekinCopyGeneratedDraft = function () {
    var d = ekinState.lastGeneratedDraft;
    if (!d) return;
    var u = typeof currentUser !== "undefined" && currentUser ? currentUser : {};
    var teks = [
      "DRAF RHK, IKI & BUKTI DUKUNG - UPTD PUSKESMAS MENSIKU",
      "Pegawai : " + (u.nama || "-") + " (NIP. " + (u.nip || "-") + ")",
      "",
      "1. RENCANA HASIL KERJA (RHK):",
      d.rhkKalimat,
      "",
      "2. INDIKATOR KINERJA INDIVIDU (IKI) & TARGET:",
      "- Kuantitas : " + d.ikiKuantitas + " -> " + d.target + " " + d.satuan,
      "- Kualitas  : " + d.ikiKualitas + " -> 100%",
      "- Waktu     : " + d.ikiWaktu + " -> 12 Bulan",
      "",
      "3. KERANGKA BUKTI DUKUNG (" + d.judulEviden + "):",
      d.checklist.map(function (c, i) { return (i + 1) + ". " + c; }).join("\n"),
    ].join("\n");
    if (navigator.clipboard) navigator.clipboard.writeText(teks);
    showEkinAlert("success", "Seluruh draf RHK, IKI & bukti dukung berhasil disalin!");
  };

  window.ekinSendDraftToInput = function () {
    var d = ekinState.lastGeneratedDraft;
    if (!d) return;
    var tabBtn = document.querySelector('[data-bs-target="#tab-ekin-input"]');
    if (tabBtn && window.bootstrap) new window.bootstrap.Tab(tabBtn).show();
    if (d.idTupoksi) {
      document.getElementById("ekin-select-tupoksi").value = d.idTupoksi;
      window.onEkinTupoksiChange();
    }
    document.getElementById("ekin-uraian").value = d.rhkKalimat || d.uraianKerja;
    document.getElementById("ekin-target").value = d.target;
    document.getElementById("ekin-satuan").value = d.satuan;
  };

  window.ekinSendDraftToSkp = async function () {
    var d = ekinState.lastGeneratedDraft;
    if (!d) return;
    var res = await window.ApiClient.post("/api/skp/rhk", {
      tahun: ekinState.tahun,
      kategori: "UTAMA",
      rhkPimpinan: "Meningkatnya Penyelenggaraan Upaya Kesehatan dan Mutu Pelayanan UPTD Puskesmas Mensiku",
      rhkPegawai: d.rhkKalimat,
      ikiKuantitas: d.ikiKuantitas,
      targetKuantitas: d.target + " " + d.satuan,
      ikiKualitas: d.ikiKualitas,
      targetKualitas: "100 %",
      ikiWaktu: "Waktu Penyelesaian",
      targetWaktu: "12 Bulan",
      idTupoksiRef: d.idTupoksi,
    });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Ditambahkan ke SKP");
    if (res && res.success) {
      await window.loadSkpDetail();
      var tabBtn = document.querySelector('[data-bs-target="#tab-ekin-skp"]');
      if (tabBtn && window.bootstrap) new window.bootstrap.Tab(tabBtn).show();
    }
  };

  // ==========================================================================
  // TAB 6: SKP & EVALUASI KINERJA RESMI BKN (3 FORMAT CETAK PDF)
  // ==========================================================================
  function populateSkpPegawaiSelector() {
    var wrap = document.getElementById("skp-pegawai-select-wrap");
    var sel = document.getElementById("skp-pegawai-select");
    if (!wrap || !sel) return;
    wrap.classList.toggle("d-none", !ekinState.canVerify);
    var myId = typeof currentUser !== "undefined" && currentUser ? currentUser.idPegawai : "";
    sel.innerHTML = ekinState.pegawaiList
      .map(function (p) {
        var s = p.idPegawai === myId ? " selected" : "";
        return '<option value="' + esc(p.idPegawai) + '"' + s + ">" + esc(p.nama + " (" + p.idPegawai + ")") + "</option>";
      })
      .join("");
  }

  function getSelectedSkpTargetId() {
    var sel = document.getElementById("skp-pegawai-select");
    if (ekinState.canVerify && sel && sel.value) return sel.value;
    return typeof currentUser !== "undefined" && currentUser ? currentUser.idPegawai : "";
  }

  window.loadSkpDetail = async function () {
    var tahun = Number((document.getElementById("skp-tahun") && document.getElementById("skp-tahun").value) || 2027);
    var periode = (document.getElementById("skp-periode") && document.getElementById("skp-periode").value) || "TRIWULAN I";
    var targetId = getSelectedSkpTargetId();

    try {
      var res = await window.ApiClient.get(
        "/api/skp/detail?tahun=" + tahun + "&periode=" + encodeURIComponent(periode) + "&idPegawai=" + encodeURIComponent(targetId)
      );
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat data SKP.");
      ekinState.skpData = res;
      if (targetId === (currentUser && currentUser.idPegawai)) {
        ekinState.mySkpRhk = res.rhkList || [];
        populateTupoksiDropdowns();
      }
      renderSkpEditor(res);
    } catch (err) {
      showEkinAlert("danger", err.message);
    }
  };

  function renderSkpEditor(data) {
    var p = data.pegawai || {};
    var h = data.header || {};
    var ev = data.evaluasi || {};
    var setV = function (id, val) { var el = document.getElementById(id); if (el) el.value = val == null ? "" : String(val); };

    // Info Identitas Pegawai & Summary Log
    var infoEl = document.getElementById("skp-identitas-bar");
    if (infoEl) {
      infoEl.innerHTML =
        '<div><strong>' + esc(p.nama) + '</strong> <span class="text-muted">(' + esc(p.nip) + ")</span> &bull; " + esc(p.pangkatGol) + " &bull; " + esc(p.jabatan) + "</div>" +
        '<div class="d-flex gap-2 flex-wrap">' +
          '<span class="badge bg-primary-subtle text-primary-emphasis border">RHK: ' + (data.rhkList || []).length + " butir</span>" +
          '<span class="badge bg-success-subtle text-success-emphasis border">Log Periode: ' + (data.logSummary ? data.logSummary.disetujuiPeriode : 0) + "/" + (data.logSummary ? data.logSummary.totalPeriode : 0) + " disetujui</span>" +
        "</div>";
    }

    // Header SKP Form
    setV("skp-h-periode", h.periodeLabel);
    setV("skp-h-tgl-penetapan", h.tanggalPenetapan);
    setV("skp-h-pj-nama", h.pejabatNama);
    setV("skp-h-pj-nip", h.pejabatNip);
    setV("skp-h-pj-pangkat", h.pejabatPangkat);
    setV("skp-h-atasan-nama", h.atasanNama);
    setV("skp-h-atasan-nip", h.atasanNip);
    setV("skp-h-atasan-pangkat", h.atasanPangkat);
    setV("skp-h-dukungan", (h.dukunganSd || []).join("\n"));
    setV("skp-h-skema", (h.skema || []).join("\n"));
    setV("skp-h-konsekuensi", (h.konsekuensi || []).join("\n"));

    // Tabel RHK + Realisasi & Umpan Balik
    var tbody = document.getElementById("skp-rhk-tbody");
    if (tbody) {
      var list = data.rhkList || [];
      var realMap = ev.realisasiRhk || {};
      if (!list.length) {
        tbody.innerHTML =
          '<tr><td colspan="6" class="text-center text-muted py-4">Belum ada RHK SKP tahun ' + data.tahun + '. Klik tombol <strong>Tarik Otomatis dari Bank Tupoksi</strong> atau <strong>+ Tambah RHK</strong> di atas!</td></tr>';
      } else {
        tbody.innerHTML = list
          .map(function (r, idx) {
            var rm = realMap[String(r.id)] || {};
            var rKuan = rm.realisasiKuantitas || ("100 % berdasarkan " + (r.ikiKuantitas || "bukti dukung"));
            var ub = rm.umpanBalikKuantitas || "Pimpinan: 👍";
            var autoBadge = r.autoLogCount > 0
              ? '<span class="badge bg-success-subtle text-success-emphasis border mt-1"><i class="bi bi-check2-all me-1"></i>' + r.autoLogCount + " log harian (" + r.autoCapaianSum + ")</span>"
              : '<span class="badge bg-light text-muted border mt-1">0 log tertaut</span>';
            return (
              "<tr>" +
                '<td class="text-center fw-bold">' + (idx + 1) + '<div><span class="badge ' + (r.kategori === "TAMBAHAN" ? "bg-warning text-dark" : "bg-primary") + '" style="font-size:0.62rem;">' + esc(r.kategori) + "</span></div></td>" +
                '<td class="small">' + esc(r.rhkPimpinan) + "</td>" +
                '<td class="small fw-semibold">' + esc(r.rhkPegawai) + "<div>" + autoBadge + "</div></td>" +
                '<td class="small">' +
                  "<div><strong>Kuan:</strong> " + esc(r.targetKuantitas) + "</div>" +
                  "<div><strong>Kual:</strong> " + esc(r.targetKualitas) + "</div>" +
                  "<div><strong>Wkt:</strong> " + esc(r.targetWaktu) + "</div>" +
                "</td>" +
                '<td>' +
                  '<textarea class="form-control form-control-sm mb-1 skp-real-input" data-rhk-id="' + r.id + '" rows="2" placeholder="Realisasi berdasarkan bukti dukung...">' + esc(rKuan) + "</textarea>" +
                  '<input type="text" class="form-control form-control-sm skp-ub-input" data-rhk-id="' + r.id + '" value="' + esc(ub) + '" placeholder="Umpan Balik (Pimpinan: 👍)" ' + (data.canVerify ? "" : "readonly") + ">" +
                "</td>" +
                '<td class="text-center text-nowrap">' +
                  '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="skpOpenEditRhkModal(' + r.id + ')" title="Edit RHK"><i class="bi bi-pencil"></i></button>' +
                  '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="skpDeleteRhk(' + r.id + ')" title="Hapus"><i class="bi bi-trash"></i></button>' +
                "</td>" +
              "</tr>"
            );
          })
          .join("");
      }
    }

    // Evaluasi Periodik & Predikat
    setV("skp-ev-periode-tgl", ev.periodeTanggal);
    setV("skp-ev-tgl-ttd", ev.tanggalTtd);
    setV("skp-ev-capaian-org", ev.capaianOrganisasi || "BAIK");
    setV("skp-ev-rating-hasil", ev.ratingHasilKerja || "SESUAI EKSPEKTASI");
    setV("skp-ev-rating-perilaku", ev.ratingPerilakuKerja || "SESUAI EKSPEKTASI");
    setV("skp-ev-predikat", ev.predikatKinerja || "BAIK");
    setV("skp-ev-catatan", ev.catatanRekomendasi || "");
  }

  window.skpAutoImportFromBank = async function () {
    var targetId = getSelectedSkpTargetId();
    var tahun = Number(document.getElementById("skp-tahun").value || 2026);
    if (!confirm("Tarik otomatis hingga 6 butir RHK dari Bank Tupoksi Jabatan ke SKP Tahun " + tahun + "?")) return;
    var res = await window.ApiClient.post("/api/skp/rhk/bulk-from-bank", { idPegawai: targetId, tahun: tahun });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Selesai");
    if (res && res.success) window.loadSkpDetail();
  };

  window.skpOpenEditRhkModal = function (rhkId) {
    var list = (ekinState.skpData && ekinState.skpData.rhkList) || [];
    var r = rhkId ? list.find(function (x) { return Number(x.id) === Number(rhkId); }) : null;
    var setV = function (id, val) { var el = document.getElementById(id); if (el) el.value = val == null ? "" : String(val); };
    document.getElementById("skp-rhk-modal-title").textContent = r ? "Edit RHK SKP" : "Tambah RHK SKP Baru";
    setV("skp-m-id", r ? r.id : "");
    setV("skp-m-kategori", r ? r.kategori : "UTAMA");
    setV("skp-m-urutan", r ? r.urutan : list.length + 1);
    setV("skp-m-rhk-pimpinan", r ? r.rhkPimpinan : "Meningkatnya Penyelenggaraan Upaya Kesehatan dan Mutu Pelayanan UPTD Puskesmas Mensiku");
    setV("skp-m-rhk-pegawai", r ? r.rhkPegawai : "");
    setV("skp-m-iki-kuan", r ? r.ikiKuantitas : "");
    setV("skp-m-tgt-kuan", r ? r.targetKuantitas : "12 Dokumen");
    setV("skp-m-iki-kual", r ? r.ikiKualitas : "Persentase kelengkapan dan kesesuaian dokumen/pelayanan dengan SOP dan NSPK");
    setV("skp-m-tgt-kual", r ? r.targetKualitas : "100 %");
    setV("skp-m-iki-wkt", r ? r.ikiWaktu : "Waktu Penyelesaian");
    setV("skp-m-tgt-wkt", r ? r.targetWaktu : "12 Bulan");
    var modalEl = document.getElementById("skpRhkModal");
    if (modalEl && window.bootstrap) new window.bootstrap.Modal(modalEl).show();
  };

  window.submitSkpRhkModal = async function (e) {
    e.preventDefault();
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var res = await window.ApiClient.post("/api/skp/rhk", {
      id: Number(getV("skp-m-id") || 0),
      idPegawai: getSelectedSkpTargetId(),
      tahun: Number(document.getElementById("skp-tahun").value || 2026),
      kategori: getV("skp-m-kategori"),
      urutan: Number(getV("skp-m-urutan") || 1),
      rhkPimpinan: getV("skp-m-rhk-pimpinan"),
      rhkPegawai: getV("skp-m-rhk-pegawai"),
      ikiKuantitas: getV("skp-m-iki-kuan"),
      targetKuantitas: getV("skp-m-tgt-kuan"),
      ikiKualitas: getV("skp-m-iki-kual"),
      targetKualitas: getV("skp-m-tgt-kual"),
      ikiWaktu: getV("skp-m-iki-wkt"),
      targetWaktu: getV("skp-m-tgt-wkt"),
    });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Tersimpan");
    if (res && res.success) {
      var m = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("skpRhkModal"));
      if (m) m.hide();
      window.loadSkpDetail();
    }
  };

  window.skpDeleteRhk = async function (rhkId) {
    if (!confirm("Hapus butir RHK ini dari SKP?")) return;
    var res = await window.ApiClient.del("/api/skp/rhk/" + rhkId);
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Terhapus");
    if (res && res.success) window.loadSkpDetail();
  };

  window.skpSaveHeader = async function () {
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var splitLines = function (id) { return getV(id).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean); };
    var res = await window.ApiClient.put("/api/skp/header", {
      idPegawai: getSelectedSkpTargetId(),
      tahun: Number(document.getElementById("skp-tahun").value || 2026),
      periodeLabel: getV("skp-h-periode"),
      tanggalPenetapan: getV("skp-h-tgl-penetapan"),
      pejabatNama: getV("skp-h-pj-nama"),
      pejabatNip: getV("skp-h-pj-nip"),
      pejabatPangkat: getV("skp-h-pj-pangkat"),
      atasanNama: getV("skp-h-atasan-nama"),
      atasanNip: getV("skp-h-atasan-nip"),
      atasanPangkat: getV("skp-h-atasan-pangkat"),
      dukunganSd: splitLines("skp-h-dukungan"),
      skema: splitLines("skp-h-skema"),
      konsekuensi: splitLines("skp-h-konsekuensi"),
    });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Header SKP tersimpan");
    if (res && res.success) window.loadSkpDetail();
  };

  window.skpSaveEvaluasi = async function () {
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var realisasiRhk = {};
    var rhkList = (ekinState.skpData && ekinState.skpData.rhkList) || [];
    rhkList.forEach(function (r) {
      var rEl = document.querySelector('.skp-real-input[data-rhk-id="' + r.id + '"]');
      var uEl = document.querySelector('.skp-ub-input[data-rhk-id="' + r.id + '"]');
      var rVal = rEl ? rEl.value.trim() : ("100 % berdasarkan " + r.ikiKuantitas);
      var uVal = uEl ? uEl.value.trim() : "Pimpinan: 👍";
      realisasiRhk[String(r.id)] = {
        realisasiKuantitas: rVal,
        realisasiKualitas: "100 % berdasarkan " + (r.ikiKualitas || "kesesuaian standar SOP"),
        realisasiWaktu: "100 % berdasarkan Waktu penyelesaian",
        umpanBalikKuantitas: uVal || "Pimpinan: 👍",
        umpanBalikKualitas: uVal || "Pimpinan: 👍",
        umpanBalikWaktu: uVal || "Pimpinan: 👍",
      };
    });

    var ubPerilaku = {};
    (ekinState.berakhlakItems || []).forEach(function (b) { ubPerilaku[String(b.no)] = "Pimpinan: 👍"; });

    var res = await window.ApiClient.put("/api/skp/evaluasi", {
      idPegawai: getSelectedSkpTargetId(),
      tahun: Number(document.getElementById("skp-tahun").value || 2026),
      periodeTw: document.getElementById("skp-periode").value || "TRIWULAN I",
      periodeTanggal: getV("skp-ev-periode-tgl"),
      tanggalTtd: getV("skp-ev-tgl-ttd"),
      capaianOrganisasi: getV("skp-ev-capaian-org"),
      ratingHasilKerja: getV("skp-ev-rating-hasil"),
      ratingPerilakuKerja: getV("skp-ev-rating-perilaku"),
      predikatKinerja: getV("skp-ev-predikat"),
      catatanRekomendasi: getV("skp-ev-catatan"),
      realisasiRhk: realisasiRhk,
      umpanBalikPerilaku: ubPerilaku,
    });
    showEkinAlert(res && res.success ? "success" : "danger", (res && res.message) || "Evaluasi disimpan");
    if (res && res.success) window.loadSkpDetail();
  };

  window.skpPrintFormat = function (kind) {
    if (!ekinState.skpData || !window.SkpPrintEngine) {
      showEkinAlert("warning", "Data SKP sedang dimuat. Tunggu sebentar lalu coba lagi.");
      return;
    }
    if (kind === "rhk") window.SkpPrintEngine.printRhkSkp(ekinState.skpData);
    else if (kind === "evaluasi") window.SkpPrintEngine.printEvaluasiKinerja(ekinState.skpData);
    else if (kind === "dokumen") window.SkpPrintEngine.printDokumenEvaluasi(ekinState.skpData);
  };
})();
