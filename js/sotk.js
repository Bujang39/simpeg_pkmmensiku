/**
 * ============================================================================
 * MODUL FRONTEND: SOTK, DAFTAR PJ PROGRAM & SK TIM AKREDITASI ILP
 * UPTD Puskesmas Mensiku — Terintegrasi langsung dengan SIMPEG Cloudflare D1
 * ============================================================================
 */
(function () {
  var sotkState = {
    loaded: false,
    isAdmin: false,
    nodes: [],
    pjPrograms: [],
    skConfig: null,
    pegawaiOptions: [],
    pengaturan: {},
    activeKlaster: "ALL",
    search: "",
    activeSubTab: "bagan",
    syncTupoksiInSk: true,
  };

  var KLASTER_THEMES = [
    { key: "KLASTER 1", label: "Klaster 1 (Manajemen)", match: "KLASTER 1", bg: "#0284c7", light: "#e0f2fe", border: "#38bdf8" },
    { key: "KLASTER 2", label: "Klaster 2 (Ibu & Anak)", match: "KLASTER 2", bg: "#db2777", light: "#fce7f3", border: "#f472b6" },
    { key: "KLASTER 3", label: "Klaster 3 (Dewasa & Lansia)", match: "KLASTER 3", bg: "#d97706", light: "#fef3c7", border: "#fbbf24" },
    { key: "KLASTER 4", label: "Klaster 4 (P2P & Kesling)", match: "KLASTER 4", bg: "#059669", light: "#d1fae5", border: "#34d399" },
    { key: "LINTAS KLASTER", label: "Lintas Klaster", match: "LINTAS KLASTER", bg: "#7c3aed", light: "#ede9fe", border: "#a78bfa" },
  ];

  function esc(t) {
    return typeof escapeHtml === "function" ? escapeHtml(t) : String(t || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c];
    });
  }

  function getThemeByKlaster(kl) {
    var up = String(kl || "").toUpperCase();
    for (var i = 0; i < KLASTER_THEMES.length; i++) {
      if (up.indexOf(KLASTER_THEMES[i].match) !== -1) return KLASTER_THEMES[i];
    }
    return { key: "PIMPINAN", label: "Pimpinan", bg: "#0f2b5b", light: "#dbeafe", border: "#1d4ed8" };
  }

  function getInitialsLocal(name) {
    var parts = String(name || "?").replace(/^(dr\.|bd\.|bdn\.|apt\.|ns\.)\s*/i, "").trim().split(/\s+/);
    return ((parts[0] || "U")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function formatTupoksiHtml(raw) {
    var txt = String(raw || "").trim();
    if (!txt) return '<div class="text-muted fst-italic">Uraian tupoksi belum diisi.</div>';
    var lines = txt.split(/\r?\n/);
    return lines
      .map(function (ln) {
        var clean = ln.trim();
        if (!clean) return '<div style="height:6px;"></div>';
        // Ubah **teks** menjadi bold
        var html = esc(clean).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        if (/^(Rincian Tugas|Tanggung Jawab|Wewenang|URAIAN TUGAS)/i.test(clean.replace(/\*/g, ""))) {
          return '<div class="fw-bold text-primary mt-2 mb-1">' + html + "</div>";
        }
        return '<div class="mb-1" style="line-height:1.45;">' + html + "</div>";
      })
      .join("");
  }

  function avatarHtml(fotoUrl, nama, sizePx) {
    var sz = sizePx || 44;
    var ini = getInitialsLocal(nama);
    if (fotoUrl) {
      return (
        '<img src="' + esc(fotoUrl) + '" alt="' + esc(nama) + '" class="sotk-avatar" style="width:' + sz + "px;height:" + sz + 'px;" ' +
        'onerror="this.outerHTML=\'<div class=\\\'sotk-avatar-fallback\\\' style=\\\'width:' + sz + "px;height:" + sz + "px;\\'>" + esc(ini) + "</div>'\">"
      );
    }
    return '<div class="sotk-avatar-fallback" style="width:' + sz + "px;height:" + sz + 'px;">' + esc(ini) + "</div>";
  }

  window.loadSotkModule = async function (forceRefresh) {
    var wrap = document.getElementById("sotk-bagan-canvas");
    if (!wrap) return;
    if (!sotkState.loaded || forceRefresh) {
      wrap.innerHTML = '<div class="text-center text-muted py-5"><div class="spinner-border spinner-border-sm me-2"></div>Memuat data SOTK, PJ Program &amp; SK Tim dari Cloudflare D1...</div>';
    }
    try {
      var res = await window.ApiClient.get("/api/sotk/all");
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat data SOTK.");
      sotkState.loaded = true;
      sotkState.isAdmin = Boolean(res.isAdmin);
      sotkState.nodes = res.nodes || [];
      sotkState.pjPrograms = res.pjPrograms || [];
      sotkState.skConfig = res.skConfig || {};
      sotkState.pegawaiOptions = res.pegawaiOptions || [];
      sotkState.pengaturan = res.pengaturan || {};

      document.querySelectorAll(".sotk-admin-only").forEach(function (el) {
        el.classList.toggle("d-none", !sotkState.isAdmin);
      });

      populateSotkPegawaiSelects();
      renderSotkFilterPills();
      renderSotkBagan();
      renderSotkPjPrograms();
      populateSkFormAndPreview();
      if (typeof window.loadRekapTugasPerPegawai === "function") {
        window.loadRekapTugasPerPegawai(true);
      }
    } catch (err) {
      wrap.innerHTML = '<div class="alert alert-danger small">' + esc(err.message) + "</div>";
    }
  };

  function populateSotkPegawaiSelects() {
    var opts =
      '<option value="">-- Pilih Pegawai SIMPEG (Otomatis Sinkron Foto) --</option>' +
      sotkState.pegawaiOptions
        .map(function (p) {
          return '<option value="' + esc(p.idPegawai) + '" data-nama="' + esc(p.nama) + '">' + esc(p.nama + " (" + p.idPegawai + ")") + "</option>";
        })
        .join("");
    ["sotk-node-pegawai", "sotk-pj-pegawai"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = opts;
    });
  }

  window.onSotkPegawaiSelectChange = function (selectId, targetNameInputId) {
    var sel = document.getElementById(selectId);
    var inp = document.getElementById(targetNameInputId);
    if (!sel || !inp) return;
    var opt = sel.options[sel.selectedIndex];
    if (opt && opt.getAttribute("data-nama")) {
      inp.value = opt.getAttribute("data-nama");
    }
  };

  function renderSotkFilterPills() {
    var box = document.getElementById("sotk-klaster-pills");
    if (!box) return;
    var pills = [{ key: "ALL", label: "Semua Klaster" }].concat(KLASTER_THEMES);
    box.innerHTML = pills
      .map(function (p) {
        var active = sotkState.activeKlaster === p.key;
        return (
          '<button type="button" class="btn btn-sm rounded-pill fw-semibold ' +
          (active ? "btn-primary" : "btn-outline-secondary") +
          '" onclick="sotkSetKlasterFilter(\'' + p.key + "')\">" +
          esc(p.label) +
          "</button>"
        );
      })
      .join("");
  }

  window.sotkSetKlasterFilter = function (key) {
    sotkState.activeKlaster = key || "ALL";
    renderSotkFilterPills();
    renderSotkBagan();
    renderSotkPjPrograms();
  };

  window.sotkOnSearchInput = function (val) {
    sotkState.search = String(val || "").toLowerCase().trim();
    renderSotkBagan();
    renderSotkPjPrograms();
    if (typeof window.tugasOnSotkSearch === "function") window.tugasOnSotkSearch(val);
  };

  function matchesSearch(objText) {
    if (!sotkState.search) return true;
    return String(objText || "").toLowerCase().indexOf(sotkState.search) !== -1;
  }

  function renderSotkBagan() {
    var wrap = document.getElementById("sotk-bagan-canvas");
    if (!wrap) return;
    var activeNodes = sotkState.nodes.filter(function (n) {
      return String(n.statusAktif || "AKTIF").toUpperCase() === "AKTIF";
    });
    if (!activeNodes.length) {
      wrap.innerHTML = '<div class="text-center text-muted py-4">Belum ada data SOTK.</div>';
      return;
    }

    var kapus = activeNodes.find(function (n) { return n.level === 1 || n.idJabatan === "KAPUS"; }) || activeNodes[0];

    var kapusHtml =
      '<div class="d-flex justify-content-center mb-3">' +
        '<div class="sotk-kapus-card" onclick="sotkOpenTupoksiModal(\'node\', \'' + esc(kapus.idJabatan) + '\')">' +
          avatarHtml(kapus.fotoProfil, kapus.namaPj, 54) +
          '<div class="min-w-0">' +
            '<div class="sotk-kapus-role">' + esc(kapus.namaJabatan) + "</div>" +
            '<div class="sotk-kapus-name">' + esc(kapus.namaPj || "-") + "</div>" +
            '<span class="badge bg-warning text-dark mt-1" style="font-size:0.68rem;"><i class="bi bi-file-text me-1"></i>Lihat Tupoksi</span>' +
          "</div>" +
        "</div>" +
      "</div>";

    var columns = KLASTER_THEMES.filter(function (th) {
      return sotkState.activeKlaster === "ALL" || sotkState.activeKlaster === th.key;
    });

    var colsHtml = columns
      .map(function (th) {
        var klNodes = activeNodes.filter(function (n) {
          return n.level > 1 && String(n.klaster || "").toUpperCase().indexOf(th.match) !== -1;
        });
        var pjNode = klNodes.find(function (n) { return n.level === 2; });
        var subNodes = klNodes
          .filter(function (n) { return n.level >= 3; })
          .filter(function (n) {
            return matchesSearch(n.namaJabatan + " " + n.namaPj + " " + n.klaster + " " + n.tupoksi);
          });

        var pjMatches = !pjNode || matchesSearch(pjNode.namaJabatan + " " + pjNode.namaPj + " " + pjNode.klaster + " " + pjNode.tupoksi);
        if (!pjMatches && !subNodes.length && sotkState.search) return "";

        var pjCardHtml = pjNode
          ? '<div class="sotk-pj-card" style="border-top:4px solid ' + th.bg + ';" onclick="sotkOpenTupoksiModal(\'node\', \'' + esc(pjNode.idJabatan) + '\')">' +
              '<div class="sotk-pj-banner" style="background:' + th.bg + ';">' + esc(pjNode.namaJabatan) + "</div>" +
              '<div class="p-2 text-center">' +
                '<div class="d-flex justify-content-center my-1">' + avatarHtml(pjNode.fotoProfil, pjNode.namaPj, 50) + "</div>" +
                '<div class="fw-bold small text-dark">' + esc(pjNode.namaPj || "-") + "</div>" +
                '<div class="text-muted" style="font-size:0.7rem;">' + esc(pjNode.klaster) + "</div>" +
                '<span class="badge mt-1" style="background:' + th.light + ";color:" + th.bg + ';font-size:0.66rem;"><i class="bi bi-book me-1"></i>Tupoksi</span>' +
              "</div>" +
            "</div>"
          : "";

        var subCardsHtml = subNodes
          .map(function (sub) {
            return (
              '<div class="sotk-sub-card" style="border-left:3px solid ' + th.bg + ';" onclick="sotkOpenTupoksiModal(\'node\', \'' + esc(sub.idJabatan) + '\')">' +
                avatarHtml(sub.fotoProfil, sub.namaPj, 38) +
                '<div class="min-w-0 flex-grow-1">' +
                  '<div class="fw-bold text-primary-emphasis" style="font-size:0.73rem;line-height:1.25;">' + esc(sub.namaJabatan) + "</div>" +
                  '<div class="small text-dark fw-semibold text-truncate" style="font-size:0.74rem;">' + esc(sub.namaPj || "-") + "</div>" +
                  '<span class="badge bg-light text-secondary border mt-1" style="font-size:0.64rem;"><i class="bi bi-list-check me-1"></i>Tupoksi</span>' +
                "</div>" +
              "</div>"
            );
          })
          .join("");

        return '<div class="sotk-klaster-col">' + pjCardHtml + '<div class="sotk-sub-list">' + subCardsHtml + "</div></div>";
      })
      .filter(Boolean)
      .join("");

    wrap.innerHTML =
      '<div class="text-center mb-2">' +
        '<h6 class="fw-bold mb-0 text-uppercase">STRUKTUR ORGANISASI DAN TATA KELOLA (SOTK) UPTD PUSKESMAS MENSIKU TAHUN 2026</h6>' +
        '<small class="text-muted">Klik kartu jabatan untuk melihat Uraian Tugas Pokok &amp; Fungsi (Tupoksi) lengkap &bull; Foto sinkron otomatis dari SIMPEG</small>' +
      "</div>" +
      kapusHtml +
      '<div class="sotk-tree-grid" style="grid-template-columns:repeat(' + Math.max(1, columns.length) + ', minmax(210px, 1fr));">' +
        (colsHtml || '<div class="text-center text-muted py-4">Tidak ada unit SOTK yang cocok dengan pencarian.</div>') +
      "</div>";
  }

  function renderSotkPjPrograms() {
    var grid = document.getElementById("sotk-pj-grid");
    if (!grid) return;
    var list = sotkState.pjPrograms.filter(function (p) {
      if (String(p.status || "AKTIF").toUpperCase() !== "AKTIF" && !sotkState.isAdmin) return false;
      if (sotkState.activeKlaster !== "ALL" && String(p.klasterUnit || "").toUpperCase().indexOf(sotkState.activeKlaster) === -1) return false;
      return matchesSearch(p.namaProgram + " " + p.namaPj + " " + p.klasterUnit + " " + p.keterangan + " " + p.tupoksi);
    });

    if (!list.length) {
      grid.innerHTML = '<div class="col-12 text-center text-muted py-4">Tidak ada daftar PJ Program yang cocok.</div>';
      return;
    }

    grid.innerHTML = list
      .map(function (p) {
        var th = getThemeByKlaster(p.klasterUnit);
        var isOff = String(p.status || "AKTIF").toUpperCase() !== "AKTIF";
        var admBtns = sotkState.isAdmin
          ? '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2" onclick="sotkOpenEditPjModal(\'' + esc(p.idProg) + '\')"><i class="bi bi-pencil me-1"></i>Edit</button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="sotkDeletePjProgram(\'' + esc(p.idProg) + '\')"><i class="bi bi-trash"></i></button>'
          : "";
        return (
          '<div class="col-md-6 col-xl-4">' +
            '<div class="sotk-prog-card h-100 ' + (isOff ? "opacity-50" : "") + '" style="border-top:4px solid ' + th.bg + ';">' +
              '<div class="d-flex align-items-start gap-2 mb-2">' +
                '<div class="' + (p.idPegawai ? 'clickable-avatar' : '') + '" ' + (p.idPegawai ? 'onclick="openTugasPegawaiModal(\'' + esc(p.idPegawai) + '\')" title="Klik foto untuk melihat seluruh tugas &amp; uraian pekerjaan ' + esc(p.namaPj || '') + '"' : '') + '>' +
                  avatarHtml(p.fotoProfil, p.namaPj, 46) +
                "</div>" +
                '<div class="min-w-0 flex-grow-1">' +
                  '<span class="badge mb-1" style="background:' + th.light + ";color:" + th.bg + ';font-size:0.65rem;">' + esc(p.klasterUnit) + "</span>" +
                  (isOff ? ' <span class="badge bg-secondary" style="font-size:0.62rem;">NONAKTIF</span>' : "") +
                  '<div class="fw-bold text-dark" style="font-size:0.86rem;line-height:1.25;">' + esc(p.namaProgram) + "</div>" +
                  '<div class="small text-muted fw-semibold"><i class="bi bi-person-fill me-1"></i>' + esc(p.namaPj || "-") + "</div>" +
                "</div>" +
              "</div>" +
              '<p class="small text-muted mb-3" style="font-size:0.76rem;line-height:1.45;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;">' +
                esc(p.keterangan || "Klik Tupoksi untuk membaca uraian tugas program lengkap.") +
              "</p>" +
              '<div class="d-flex justify-content-between align-items-center gap-1 pt-2 border-top mt-auto">' +
                '<button type="button" class="btn btn-outline-dark btn-sm py-0 px-2 fw-semibold" onclick="sotkOpenTupoksiModal(\'pj\', \'' + esc(p.idProg) + '\')"><i class="bi bi-file-text me-1"></i>Tupoksi</button>' +
                '<div class="d-flex gap-1">' + admBtns + "</div>" +
              "</div>" +
            "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  window.sotkOpenTupoksiModal = function (kind, id) {
    var item = kind === "node"
      ? sotkState.nodes.find(function (x) { return x.idJabatan === id; })
      : sotkState.pjPrograms.find(function (x) { return x.idProg === id; });
    if (!item) return;

    var kl = kind === "node" ? item.klaster : item.klasterUnit;
    var title = kind === "node" ? item.namaJabatan : item.namaProgram;
    document.getElementById("sotk-tupoksi-klaster").textContent = kl || "-";
    document.getElementById("sotk-tupoksi-title").textContent = title || "-";
    document.getElementById("sotk-tupoksi-pj").textContent = item.namaPj || "-";
    document.getElementById("sotk-tupoksi-avatar").innerHTML = avatarHtml(item.fotoProfil, item.namaPj, 54);
    document.getElementById("sotk-tupoksi-body").innerHTML = formatTupoksiHtml(item.tupoksi || item.keterangan);

    var allTugasBtn = document.getElementById("sotk-tupoksi-alltugas-btn");
    if (allTugasBtn) {
      allTugasBtn.classList.toggle("d-none", !item.idPegawai);
      allTugasBtn.onclick = function () {
        var m = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("sotkTupoksiModal"));
        if (m) m.hide();
        if (typeof window.openTugasPegawaiModal === "function") window.openTugasPegawaiModal(item.idPegawai);
      };
    }

    var editBtn = document.getElementById("sotk-tupoksi-edit-btn");
    if (editBtn) {
      editBtn.classList.toggle("d-none", !sotkState.isAdmin);
      editBtn.onclick = function () {
        var m = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("sotkTupoksiModal"));
        if (m) m.hide();
        if (kind === "node") window.sotkOpenEditNodeModal(id);
        else window.sotkOpenEditPjModal(id);
      };
    }

    var modalEl = document.getElementById("sotkTupoksiModal");
    if (modalEl && window.bootstrap) new window.bootstrap.Modal(modalEl).show();
  };

  window.sotkOpenEditNodeModal = function (idJabatan) {
    if (!sotkState.isAdmin) return;
    var n = idJabatan ? sotkState.nodes.find(function (x) { return x.idJabatan === idJabatan; }) : null;
    var setV = function (elId, val) { var el = document.getElementById(elId); if (el) el.value = val == null ? "" : String(val); };
    document.getElementById("sotk-node-modal-title").textContent = n ? "Edit Unit SOTK: " + n.namaJabatan : "Tambah Unit SOTK Baru";
    setV("sotk-node-id", n ? n.idJabatan : "");
    setV("sotk-node-parent", n ? n.parentId : "K1_PJ");
    setV("sotk-node-klaster", n ? n.klaster : "KLASTER 1 - MANAJEMEN");
    setV("sotk-node-level", n ? n.level : 3);
    setV("sotk-node-urutan", n ? n.urutan : 10);
    setV("sotk-node-jabatan", n ? n.namaJabatan : "");
    setV("sotk-node-pegawai", n ? n.idPegawai : "");
    setV("sotk-node-namapj", n ? n.namaPj : "");
    setV("sotk-node-status", n ? n.statusAktif : "AKTIF");
    setV("sotk-node-tupoksi", n ? n.tupoksi : "");

    var delBtn = document.getElementById("sotk-node-delete-btn");
    if (delBtn) {
      delBtn.classList.toggle("d-none", !n || n.idJabatan === "KAPUS");
      delBtn.onclick = function () { window.sotkDeleteNode(n.idJabatan); };
    }
    var modalEl = document.getElementById("sotkNodeModal");
    if (modalEl && window.bootstrap) new window.bootstrap.Modal(modalEl).show();
  };

  window.submitSotkNodeForm = async function (e) {
    e.preventDefault();
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var payload = {
      idJabatan: getV("sotk-node-id"),
      parentId: getV("sotk-node-parent"),
      klaster: getV("sotk-node-klaster"),
      level: Number(getV("sotk-node-level") || 3),
      urutan: Number(getV("sotk-node-urutan") || 1),
      namaJabatan: getV("sotk-node-jabatan"),
      idPegawai: getV("sotk-node-pegawai"),
      namaPj: getV("sotk-node-namapj"),
      statusAktif: getV("sotk-node-status") || "AKTIF",
      tupoksi: getV("sotk-node-tupoksi"),
    };
    var res = await window.ApiClient.post("/api/sotk/nodes", payload);
    alert((res && res.message) || "Selesai");
    if (res && res.success) {
      var m = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("sotkNodeModal"));
      if (m) m.hide();
      window.loadSotkModule(true);
    }
  };

  window.sotkDeleteNode = async function (idJabatan) {
    if (!confirm("Hapus unit SOTK " + idJabatan + "?")) return;
    var res = await window.ApiClient.del("/api/sotk/nodes/" + encodeURIComponent(idJabatan));
    alert((res && res.message) || "Terhapus");
    if (res && res.success) {
      var m = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("sotkNodeModal"));
      if (m) m.hide();
      window.loadSotkModule(true);
    }
  };

  window.sotkOpenEditPjModal = function (idProg) {
    if (!sotkState.isAdmin) return;
    var p = idProg ? sotkState.pjPrograms.find(function (x) { return x.idProg === idProg; }) : null;
    var setV = function (elId, val) { var el = document.getElementById(elId); if (el) el.value = val == null ? "" : String(val); };
    document.getElementById("sotk-pj-modal-title").textContent = p ? "Edit PJ Program: " + p.namaProgram : "Tambah PJ Program Baru";
    setV("sotk-pj-id", p ? p.idProg : "");
    setV("sotk-pj-klaster", p ? p.klasterUnit : "KLASTER 1 - MANAJEMEN");
    setV("sotk-pj-nama", p ? p.namaProgram : "");
    setV("sotk-pj-pegawai", p ? p.idPegawai : "");
    setV("sotk-pj-namapj", p ? p.namaPj : "");
    setV("sotk-pj-status", p ? p.status : "AKTIF");
    setV("sotk-pj-ket", p ? p.keterangan : "");
    setV("sotk-pj-tupoksi", p ? p.tupoksi : "");

    var modalEl = document.getElementById("sotkPjModal");
    if (modalEl && window.bootstrap) new window.bootstrap.Modal(modalEl).show();
  };

  window.submitSotkPjForm = async function (e) {
    e.preventDefault();
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var payload = {
      idProg: getV("sotk-pj-id"),
      klasterUnit: getV("sotk-pj-klaster"),
      namaProgram: getV("sotk-pj-nama"),
      idPegawai: getV("sotk-pj-pegawai"),
      namaPj: getV("sotk-pj-namapj"),
      status: getV("sotk-pj-status") || "AKTIF",
      keterangan: getV("sotk-pj-ket"),
      tupoksi: getV("sotk-pj-tupoksi"),
    };
    var res = await window.ApiClient.post("/api/sotk/pj-program", payload);
    alert((res && res.message) || "Selesai");
    if (res && res.success) {
      var m = window.bootstrap && window.bootstrap.Modal.getInstance(document.getElementById("sotkPjModal"));
      if (m) m.hide();
      window.loadSotkModule(true);
    }
  };

  window.sotkDeletePjProgram = async function (idProg) {
    if (!confirm("Hapus PJ Program ini dari Cloudflare D1?")) return;
    var res = await window.ApiClient.del("/api/sotk/pj-program/" + encodeURIComponent(idProg));
    alert((res && res.message) || "Terhapus");
    if (res && res.success) window.loadSotkModule(true);
  };

  // Mode Layar TV Fullscreen
  window.sotkToggleTvMode = function () {
    var box = document.getElementById("sotk-bagan-canvas");
    if (!box) return;
    if (!document.fullscreenElement) {
      box.classList.add("sotk-tv-fullscreen");
      if (box.requestFullscreen) box.requestFullscreen().catch(function () {});
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
    }
  };

  document.addEventListener("fullscreenchange", function () {
    var box = document.getElementById("sotk-bagan-canvas");
    if (box && !document.fullscreenElement) box.classList.remove("sotk-tv-fullscreen");
  });

  window.sotkPrintBagan = function () {
    var baganEl = document.getElementById("sotk-bagan-canvas");
    if (!baganEl || !window.SkpPrintEngine) return;
    var html =
      "<style>" +
        ".sotk-kapus-card{display:inline-flex;align-items:center;gap:10px;background:#0f2b5b;color:#fff;padding:10px 18px;border-radius:12px;margin:0 auto 14px;}" +
        ".sotk-tree-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;}" +
        ".sotk-pj-card,.sotk-sub-card{border:1px solid #cbd5e1;border-radius:8px;padding:6px;margin-bottom:6px;background:#fff;}" +
        ".sotk-pj-banner{color:#fff;font-size:8pt;font-weight:bold;padding:4px;text-align:center;border-radius:4px;}" +
        ".sotk-avatar,.sotk-avatar-fallback{width:34px!important;height:34px!important;border-radius:50%;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;background:#1e3a8a;color:#fff;font-weight:bold;font-size:10px;}" +
        ".sotk-sub-card{display:flex;align-items:center;gap:6px;}" +
        ".badge{display:none!important;}" +
      "</style>" +
      baganEl.innerHTML;
    window.SkpPrintEngine.printRekapEvidenResmi(html, "Bagan_SOTK_UPTD_Puskesmas_Mensiku_2026");
  };

  // ==========================================================================
  // TAB 3: SK TIM & AKREDITASI (EDITOR KIRI + LIVE PREVIEW F4 KANAN)
  // ==========================================================================
  function populateSkFormAndPreview() {
    var sk = sotkState.skConfig || {};
    var setV = function (id, val) { var el = document.getElementById(id); if (el) el.value = val == null ? "" : String(val); };
    setV("sk-nomor", sk.nomorKeputusan || "10 TAHUN 2026");
    setV("sk-tentang", sk.tentang || "");
    setV("sk-tempat", sk.ditetapkanDi || "Binjai Hulu");
    setV("sk-tanggal", sk.padaTanggal || "21 November 2026");
    setV("sk-kapus-nama", sk.namaKapus || sotkState.pengaturan.NAMA_PIMPINAN || "MARYONO, SKM");
    setV("sk-kapus-nip", sk.nipKapus || sotkState.pengaturan.NIP_PIMPINAN || "19821115 200604 1 009");
    setV("sk-kop-b64", sk.kopBase64 || "");
    setV("sk-menimbang", sk.menimbangText || "");
    setV("sk-mengingat", sk.mengingatText || "");
    setV("sk-memutuskan", sk.memutuskanText || "");
    setV("sk-lamp1-text", (sk.lampiran1 || []).map(function (r) { return r.kedudukan + " | " + r.nama; }).join("\n"));
    setV("sk-lamp2", sk.lampiran2Text || "");
    setV("sk-lamp3", sk.lampiran3Text || "");
    window.sotkRenderSkPreview();
  }

  window.sotkHandleKopUpload = function (ev) {
    var file = ev.target && ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var el = document.getElementById("sk-kop-b64");
      if (el) el.value = reader.result;
      window.sotkRenderSkPreview();
    };
    reader.readAsDataURL(file);
  };

  function readSkFormData() {
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var lamp1Lines = getV("sk-lamp1-text").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var lampiran1 = lamp1Lines.map(function (ln, idx) {
      var parts = ln.split("|");
      return { no: idx + 1, kedudukan: (parts[0] || "").trim(), nama: (parts[1] || "-").trim() };
    });
    return {
      nomorKeputusan: getV("sk-nomor").trim(),
      tentang: getV("sk-tentang").trim(),
      ditetapkanDi: getV("sk-tempat").trim(),
      padaTanggal: getV("sk-tanggal").trim(),
      namaKapus: getV("sk-kapus-nama").trim(),
      nipKapus: getV("sk-kapus-nip").trim(),
      kopBase64: getV("sk-kop-b64").trim(),
      menimbangText: getV("sk-menimbang"),
      mengingatText: getV("sk-mengingat"),
      memutuskanText: getV("sk-memutuskan"),
      lampiran1: lampiran1,
      lampiran2Text: getV("sk-lamp2"),
      lampiran3Text: getV("sk-lamp3"),
    };
  }

  window.sotkSyncSkFromSotk = function () {
    var kapus = sotkState.nodes.find(function (n) { return n.level === 1; });
    var k1 = sotkState.nodes.find(function (n) { return n.idJabatan === "K1_PJ"; });
    var k2 = sotkState.nodes.find(function (n) { return n.idJabatan === "K2_PJ"; });
    var k3 = sotkState.nodes.find(function (n) { return n.idJabatan === "K3_PJ"; });
    var k4 = sotkState.nodes.find(function (n) { return n.idJabatan === "K4_PJ"; });
    var lk = sotkState.nodes.find(function (n) { return n.idJabatan === "LK_PJ"; });

    var cur = readSkFormData().lampiran1;
    var updated = cur.map(function (row) {
      var k = row.kedudukan.toLowerCase();
      if (k === "penanggung jawab" && kapus) row.nama = kapus.namaPj;
      if (k.indexOf("klaster 1") !== -1 && k1) row.nama = k1.namaPj;
      if (k.indexOf("klaster 2") !== -1 && k2) row.nama = k2.namaPj;
      if (k.indexOf("klaster 3") !== -1 && k3) row.nama = k3.namaPj;
      if (k.indexOf("klaster 4") !== -1 && k4) row.nama = k4.namaPj;
      if (k.indexOf("lintas klaster") !== -1 && lk) row.nama = lk.namaPj;
      return row;
    });
    if (kapus) {
      document.getElementById("sk-kapus-nama").value = kapus.namaPj;
    }
    document.getElementById("sk-lamp1-text").value = updated.map(function (r) { return r.kedudukan + " | " + r.nama; }).join("\n");
    sotkState.syncTupoksiInSk = true;
    if (typeof window.loadRekapTugasPerPegawai === "function") {
      window.loadRekapTugasPerPegawai(true).then(function () {
        window.sotkRenderSkPreview();
      });
    } else {
      window.sotkRenderSkPreview();
    }
    alert("Susunan Tim, Lampiran Tupoksi, serta Lampiran IV & V (Multi-Tugas Seluruh Staf) berhasil disinkronkan!");
  };

  function cleanNipSk(nip) {
    var s = String(nip || "").trim();
    if (!s || s === "-") return "-";
    return s.replace(/^NIP\.?\s*/i, "").trim();
  }

  function kategoriSkLabel(kat) {
    var k = String(kat || "TAMBAHAN").toUpperCase();
    if (k === "UTAMA") return "Jabatan Utama";
    if (k === "SOTK") return "SOTK / Klaster";
    if (k === "PROGRAM") return "PJ Program";
    return "Tugas Tambahan";
  }

  function buildLampiranPegawaiHtml(sk, ttdHtml, incLamp4, incLamp5) {
    var pegList = typeof window.getCachedRekapTugasPegawai === "function" ? window.getCachedRekapTugasPegawai() : [];
    var totalPeran = 0;
    pegList.forEach(function (p) { totalPeran += (p.tugasList || []).length; });

    var infoEl = document.getElementById("sk-lamp-tugas-info");
    if (infoEl) {
      infoEl.textContent = pegList.length
        ? "Tersinkron otomatis: " + pegList.length + " pegawai aktif • " + totalPeran + " tugas/peran disetujui Admin."
        : "Memuat data multi-tugas seluruh staf dari Cloudflare D1...";
    }

    if (!incLamp4 && !incLamp5) return "";

    var out = "";

    // LAMPIRAN IV: TABEL PEMBAGIAN TUGAS SELURUH STAF (TUGAS 1, 2, 3, ...)
    if (incLamp4) {
      var rows4 = pegList.length
        ? pegList
            .map(function (p, idx) {
              var nipClean = cleanNipSk(p.nip);
              var nipLine = nipClean !== "-" ? "<br>NIP. " + esc(nipClean) : "<br>ID. " + esc(p.idPegawai);
              var pangkatLine = p.pangkatGol && p.pangkatGol !== "-" ? "<br><span style='font-size:8.5pt;'>" + esc(p.pangkatGol) + "</span>" : "";
              var tugasArr = p.tugasList || [];
              var tugasHtml = tugasArr.length
                ? tugasArr
                    .map(function (t, ti) {
                      return (
                        "<div style='margin-bottom:3px;'><strong>Tugas " +
                        (ti + 1) +
                        " (" +
                        esc(kategoriSkLabel(t.kategori)) +
                        "):</strong> " +
                        esc(t.namaPeran) +
                        "</div>"
                      );
                    })
                    .join("")
                : "<div style='color:#64748b;font-style:italic;'>1. " + esc(p.jabatan || "Pelaksana Unit") + "</div>";

              return (
                "<tr>" +
                "<td style='text-align:center;width:36px;'>" +
                (idx + 1) +
                "</td>" +
                "<td style='width:28%;'><strong>" +
                esc(p.nama) +
                "</strong>" +
                nipLine +
                pangkatLine +
                "</td>" +
                "<td style='width:24%;'>" +
                esc(p.jabatan || "-") +
                (p.unitPenempatan ? "<br><span style='font-size:8.5pt;'>(" + esc(p.unitPenempatan) + ")</span>" : "") +
                "</td>" +
                "<td>" +
                tugasHtml +
                "</td>" +
                "</tr>"
              );
            })
            .join("")
        : "<tr><td colspan='4' style='text-align:center;font-style:italic;'>Data pegawai sedang dimuat...</td></tr>";

      out +=
        '<div class="sk-page-break"></div>' +
        '<div style="margin-top:20px;">' +
        '<div style="font-weight:bold;">LAMPIRAN IV</div>' +
        '<div style="font-weight:bold;">KEPUTUSAN KEPALA UPTD PUSKESMAS MENSIKU</div>' +
        "<div>Nomor : " +
        esc(sk.nomorKeputusan) +
        "</div>" +
        "<div>Tanggal : " +
        esc(sk.padaTanggal) +
        "</div>" +
        "<div>Tentang : " +
        esc(sk.tentang) +
        "</div>" +
        '<div style="text-align:center;font-weight:bold;margin:12px 0;">DAFTAR PEMBAGIAN TUGAS, TANGGUNG JAWAB, DAN PENUGASAN GANDA SELURUH PEGAWAI UPTD PUSKESMAS MENSIKU</div>' +
        '<table class="sk-tbl"><thead><tr><th>No.</th><th>Nama Pegawai / NIP / Pangkat</th><th>Jabatan Utama &amp; Unit</th><th>Tugas &amp; Tanggung Jawab yang Dibebankan</th></tr></thead><tbody>' +
        rows4 +
        "</tbody></table>" +
        (!incLamp5 ? ttdHtml : "") +
        "</div>";
    }

    // LAMPIRAN V: RINCIAN URAIAN TUGAS, TANGGUNG JAWAB & WEWENANG PER PEGAWAI (OTOMATIS DARI ISIAN PEGAWAI DISETUJUI ADMIN)
    if (incLamp5) {
      var blocks5 = pegList.length
        ? pegList
            .map(function (p, idx) {
              var nipClean = cleanNipSk(p.nip);
              var idMeta =
                (nipClean !== "-" ? "NIP. " + esc(nipClean) : "ID. " + esc(p.idPegawai)) +
                (p.pangkatGol && p.pangkatGol !== "-" ? " &bull; " + esc(p.pangkatGol) : "") +
                " &bull; " +
                esc(p.jabatan || "-");
              var tugasArr = p.tugasList || [];
              var tugasDetailHtml = tugasArr.length
                ? tugasArr
                    .map(function (t, ti) {
                      var rincianHtml = t.rincianPekerjaan
                        ? formatTupoksiHtml(t.rincianPekerjaan)
                        : "<div style='font-style:italic;color:#64748b;'>Melaksanakan tugas dan fungsi sebagai " + esc(t.namaPeran) + ".</div>";
                      var tjHtml = t.tanggungJawab
                        ? "<div style='margin-top:4px;'><strong>Tanggung Jawab:</strong>" + formatTupoksiHtml(t.tanggungJawab) + "</div>"
                        : "";
                      var wwHtml = t.wewenang
                        ? "<div style='margin-top:4px;'><strong>Wewenang:</strong>" + formatTupoksiHtml(t.wewenang) + "</div>"
                        : "";
                      return (
                        "<div style='margin-top:6px;margin-left:14px;padding:6px 10px;border-left:2px solid #334155;'>" +
                        "<div style='font-weight:bold;margin-bottom:3px;'>Tugas " +
                        (ti + 1) +
                        ": " +
                        esc(t.namaPeran) +
                        " <span style='font-weight:normal;font-size:8.8pt;'>[" +
                        esc(kategoriSkLabel(t.kategori)) +
                        (t.klaster ? " &bull; " + esc(t.klaster) : "") +
                        "]</span></div>" +
                        "<div style='text-align:justify;font-size:9.5pt;'>" +
                        rincianHtml +
                        tjHtml +
                        wwHtml +
                        "</div>" +
                        "</div>"
                      );
                    })
                    .join("")
                : "<div style='margin-left:14px;font-style:italic;color:#64748b;'>Belum ada rincian uraian tugas tambahan yang diinput.</div>";

              return (
                "<div style='margin-top:14px;page-break-inside:avoid;'>" +
                "<div style='font-weight:bold;background:#f1f5f9;border:1px solid #cbd5e1;padding:5px 8px;'>" +
                (idx + 1) +
                ". " +
                esc(p.nama) +
                " <span style='font-weight:normal;font-size:9pt;'>(" +
                idMeta +
                ")</span></div>" +
                tugasDetailHtml +
                "</div>"
              );
            })
            .join("")
        : "<div style='text-align:center;font-style:italic;padding:16px;'>Data uraian tugas pegawai sedang dimuat...</div>";

      out +=
        '<div class="sk-page-break"></div>' +
        '<div style="margin-top:20px;">' +
        '<div style="font-weight:bold;">LAMPIRAN V</div>' +
        '<div style="font-weight:bold;">KEPUTUSAN KEPALA UPTD PUSKESMAS MENSIKU</div>' +
        "<div>Nomor : " +
        esc(sk.nomorKeputusan) +
        "</div>" +
        "<div>Tanggal : " +
        esc(sk.padaTanggal) +
        "</div>" +
        "<div>Tentang : " +
        esc(sk.tentang) +
        "</div>" +
        '<div style="text-align:center;font-weight:bold;margin:12px 0;">RINCIAN URAIAN TUGAS, TANGGUNG JAWAB, DAN WEWENANG PER PEGAWAI UPTD PUSKESMAS MENSIKU</div>' +
        blocks5 +
        ttdHtml +
        "</div>";
    }

    return out;
  }

  function buildSkDocumentHtml(sk) {
    var logoPemda = sotkState.pengaturan.LOGO_PEMDA_URL || (typeof IDCARD_PEMDA_SVG !== "undefined" ? IDCARD_PEMDA_SVG : "");
    var logoPkm = sotkState.pengaturan.LOGO_PUSKESMAS_URL || (typeof IDCARD_PKM_SVG !== "undefined" ? IDCARD_PKM_SVG : "");
    var kopHtml = sk.kopBase64
      ? '<div style="text-align:center;margin-bottom:14px;"><img src="' + esc(sk.kopBase64) + '" style="max-width:100%;max-height:110px;object-fit:contain;"></div>'
      : '<div class="sk-kop-bar">' +
          (logoPemda ? '<img src="' + esc(logoPemda) + '" alt="Pemda">' : "") +
          '<div class="sk-kop-text">' +
            '<div style="font-size:11pt;font-weight:bold;">PEMERINTAH KABUPATEN SINTANG</div>' +
            '<div style="font-size:11pt;font-weight:bold;">DINAS KESEHATAN</div>' +
            '<div style="font-size:12.5pt;font-weight:bold;">UPTD PUSKESMAS MENSIKU</div>' +
            '<div style="font-size:8.8pt;">Jalan Lintas Sintang - Ketungau Kecamatan Binjai Hulu Kabupaten Sintang Kode Pos 78651</div>' +
            '<div style="font-size:8.5pt;">Email: pkm.mensiku@gmail.com Hp. 081256861210</div>' +
          "</div>" +
          (logoPkm ? '<img src="' + esc(logoPkm) + '" alt="Puskesmas">' : "") +
        "</div>";

    var menimbangLines = String(sk.menimbangText || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var letters = "abcdefghijklmnopqrstuvwxyz";
    var menimbangHtml = menimbangLines
      .map(function (ln, idx) {
        return "<tr><td style='width:24px;vertical-align:top;'>" + (letters[idx] || (idx + 1)) + ".</td><td style='text-align:justify;'>" + esc(ln) + "</td></tr>";
      })
      .join("");

    var mengingatLines = String(sk.mengingatText || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var mengingatHtml = mengingatLines
      .map(function (ln, idx) {
        return "<tr><td style='width:24px;vertical-align:top;'>" + (idx + 1) + ".</td><td style='text-align:justify;'>" + esc(ln) + "</td></tr>";
      })
      .join("");

    var memutuskanHtml = String(sk.memutuskanText || "")
      .split(/\r?\n/)
      .map(function (ln) {
        var t = ln.trim();
        if (!t) return "<div style='height:8px;'></div>";
        return "<div style='text-align:justify;margin-bottom:4px;'>" + esc(t) + "</div>";
      })
      .join("");

    var lamp1Rows = (sk.lampiran1 || [])
      .map(function (r) {
        return "<tr><td style='text-align:center;width:44px;'>" + r.no + "</td><td>" + esc(r.kedudukan) + "</td><td>" + esc(r.nama) + "</td></tr>";
      })
      .join("");

    // Sinkron Tupoksi Unit SOTK + PJ Program untuk Lampiran II
    var syncTupoksiHtml = "";
    if (sotkState.syncTupoksiInSk) {
      var activeNodes = sotkState.nodes.filter(function (n) { return String(n.statusAktif || "AKTIF").toUpperCase() === "AKTIF"; });
      var activePjs = sotkState.pjPrograms.filter(function (p) { return String(p.status || "AKTIF").toUpperCase() === "AKTIF"; });
      syncTupoksiHtml =
        "<div style='margin-top:16px;font-weight:bold;'>TUPOKSI UNIT SOTK &amp; PEMEGANG PROGRAM (SINKRON DATA):</div>" +
        activeNodes.map(function (n) {
          return "<div style='margin-top:10px;text-align:justify;'><strong>&bull; " + esc(n.namaJabatan) + " (" + esc(n.namaPj || "-") + "):</strong><div style='margin-left:14px;'>" + formatTupoksiHtml(n.tupoksi) + "</div></div>";
        }).join("") +
        activePjs.map(function (p) {
          return "<div style='margin-top:10px;text-align:justify;'><strong>&bull; " + esc(p.namaProgram) + " [" + esc(p.klasterUnit) + "] &ndash; PJ: " + esc(p.namaPj || "-") + ":</strong><div style='margin-left:14px;'>" + formatTupoksiHtml(p.tupoksi || p.keterangan) + "</div></div>";
        }).join("");
    }

    var ttdHtml =
      '<div class="sk-ttd">' +
        "<div>Ditetapkan di : " + esc(sk.ditetapkanDi || "Binjai Hulu") + "</div>" +
        "<div>Pada tanggal : " + esc(sk.padaTanggal || "-") + "</div>" +
        '<div style="font-weight:bold;margin-top:8px;">KEPALA UPTD PUSKESMAS MENSIKU</div>' +
        '<div style="height:56px;"></div>' +
        '<div style="font-weight:bold;text-decoration:underline;">' + esc(sk.namaKapus || "MARYONO, SKM") + "</div>" +
        "<div>NIP. " + esc(cleanNipSk(sk.nipKapus || "19821115 200604 1 009")) + "</div>" +
      "</div>";

    var chk4 = document.getElementById("sk-inc-lamp4");
    var chk5 = document.getElementById("sk-inc-lamp5");
    var incLamp4 = chk4 ? chk4.checked : true;
    var incLamp5 = chk5 ? chk5.checked : true;
    var lampiranPegawaiHtml = buildLampiranPegawaiHtml(sk, ttdHtml, incLamp4, incLamp5);

    return (
      kopHtml +
      '<div style="text-align:center;font-weight:bold;margin-bottom:14px;">' +
        "<div>KEPUTUSAN KEPALA UPTD PUSKESMAS MENSIKU</div>" +
        "<div>NOMOR: " + esc(sk.nomorKeputusan) + "</div>" +
        '<div style="margin:6px 0;">TENTANG</div>' +
        "<div>" + esc(sk.tentang) + "</div>" +
        '<div style="margin-top:10px;">KEPALA UPTD PUSKESMAS MENSIKU,</div>' +
      "</div>" +
      '<div style="font-weight:bold;margin-bottom:4px;">Menimbang :</div>' +
      '<table style="width:100%;border-collapse:collapse;margin-bottom:10px;">' + menimbangHtml + "</table>" +
      '<div style="font-weight:bold;margin-bottom:4px;">Mengingat :</div>' +
      '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;">' + mengingatHtml + "</table>" +
      '<div style="text-align:center;font-weight:bold;margin:10px 0;">MEMUTUSKAN :</div>' +
      '<div style="font-weight:bold;margin-bottom:6px;">Menetapkan :</div>' +
      memutuskanHtml +
      ttdHtml +
      '<div class="sk-page-break"></div>' +
      '<div style="margin-top:20px;">' +
        '<div style="font-weight:bold;">LAMPIRAN I</div>' +
        '<div style="font-weight:bold;">KEPUTUSAN KEPALA UPTD PUSKESMAS MENSIKU</div>' +
        "<div>Nomor : " + esc(sk.nomorKeputusan) + "</div>" +
        "<div>Tanggal : " + esc(sk.padaTanggal) + "</div>" +
        "<div>Tentang : " + esc(sk.tentang) + "</div>" +
        '<div style="text-align:center;font-weight:bold;margin:12px 0;">SUSUNAN TIM PENANGGUNG JAWAB, TIM AKREDITASI DAN PENYELENGGARAAN ILP UPTD PUSKESMAS MENSIKU</div>' +
        '<table class="sk-tbl"><thead><tr><th>No.</th><th>Kedudukan dalam Tim</th><th>Nama/NIP</th></tr></thead><tbody>' + lamp1Rows + "</tbody></table>" +
      "</div>" +
      '<div class="sk-page-break"></div>' +
      '<div style="margin-top:20px;">' +
        '<div style="font-weight:bold;">LAMPIRAN II</div>' +
        '<div style="text-align:center;font-weight:bold;margin:8px 0 12px;">URAIAN TUGAS DAN TANGGUNG JAWAB TIM PENANGGUNG JAWAB DAN AKREDITASI</div>' +
        '<div style="text-align:justify;">' + formatTupoksiHtml(sk.lampiran2Text) + "</div>" +
        syncTupoksiHtml +
      "</div>" +
      '<div class="sk-page-break"></div>' +
      '<div style="margin-top:20px;">' +
        '<div style="font-weight:bold;">LAMPIRAN III</div>' +
        '<div style="text-align:center;font-weight:bold;margin:8px 0 12px;">URAIAN TUGAS PENANGGUNG JAWAB KLASTER INTEGRASI LAYANAN PRIMER (ILP)</div>' +
        '<div style="text-align:justify;">' + formatTupoksiHtml(sk.lampiran3Text) + "</div>" +
        (!lampiranPegawaiHtml ? ttdHtml : "") +
      "</div>" +
      lampiranPegawaiHtml
    );
  }

  window.sotkPrintLampiranPegawai = function () {
    var sk = readSkFormData();
    var ttdHtml =
      '<div class="sk-ttd">' +
        "<div>Ditetapkan di : " + esc(sk.ditetapkanDi || "Binjai Hulu") + "</div>" +
        "<div>Pada tanggal : " + esc(sk.padaTanggal || "-") + "</div>" +
        '<div style="font-weight:bold;margin-top:8px;">KEPALA UPTD PUSKESMAS MENSIKU</div>' +
        '<div style="height:56px;"></div>' +
        '<div style="font-weight:bold;text-decoration:underline;">' + esc(sk.namaKapus || "MARYONO, SKM") + "</div>" +
        "<div>NIP. " + esc(cleanNipSk(sk.nipKapus || "19821115 200604 1 009")) + "</div>" +
      "</div>";
    var chk4 = document.getElementById("sk-inc-lamp4");
    var chk5 = document.getElementById("sk-inc-lamp5");
    var inc4 = chk4 ? chk4.checked : true;
    var inc5 = chk5 ? chk5.checked : true;
    if (!inc4 && !inc5) {
      alert("Centang minimal Lampiran IV atau Lampiran V terlebih dahulu.");
      return;
    }
    var html = buildLampiranPegawaiHtml(sk, ttdHtml, inc4, inc5).replace(/^\s*<div class="sk-page-break"><\/div>/, "");
    if (!window.SkpPrintEngine) return;
    window.SkpPrintEngine.printSkResmiF4(html, "Lampiran_IV_V_Pembagian_dan_Uraian_Tugas_Staf_Mensiku");
  };

  window.sotkRenderSkPreview = function () {
    var box = document.getElementById("sk-live-preview");
    if (!box) return;
    box.innerHTML = buildSkDocumentHtml(readSkFormData());
  };

  window.sotkSaveSkConfig = async function () {
    if (!sotkState.isAdmin) {
      alert("Hanya Admin / Super Admin yang dapat menyimpan perubahan SK.");
      return;
    }
    var sk = readSkFormData();
    var res = await window.ApiClient.put("/api/sotk/sk-config", sk);
    alert((res && res.message) || "SK disimpan");
    if (res && res.success) {
      sotkState.skConfig = sk;
      window.sotkRenderSkPreview();
    }
  };

  window.sotkPrintSkTim = function () {
    if (!window.SkpPrintEngine) return;
    var sk = readSkFormData();
    window.SkpPrintEngine.printSkTimResmi(buildSkDocumentHtml(sk), "SK_Tim_Akreditasi_ILP_Mensiku_" + (sk.nomorKeputusan || "2026"));
  };
})();
