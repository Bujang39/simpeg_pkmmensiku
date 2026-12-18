/**
 * ============================================================================
 * MODUL FRONTEND: MULTI-TUGAS & URAIAN PEKERJAAN PEGAWAI + APPROVAL WORKFLOW
 * UPTD Puskesmas Mensiku — Klik Foto Profil, View Per Pegawai, Approval & PDF Resmi
 * ============================================================================
 */
(function () {
  var tugasState = {
    currentDetail: null,
    rekapItems: [],
    rekapLoaded: false,
    canApprove: false,
    approverRole: "",
    pendingCount: 0,
    pjViewMode: "program", // "program" | "pegawai"
    usulanQueue: [],
    searchText: "",
  };

  var KAT_META = {
    UTAMA: { label: "Jabatan Utama", bg: "#dbeafe", color: "#1d4ed8", border: "#93c5fd", icon: "bi-briefcase-fill" },
    SOTK: { label: "SOTK / Klaster", bg: "#fef3c7", color: "#b45309", border: "#fcd34d", icon: "bi-diagram-3-fill" },
    PROGRAM: { label: "PJ Program", bg: "#d1fae5", color: "#047857", border: "#6ee7b7", icon: "bi-clipboard2-check-fill" },
    TAMBAHAN: { label: "Tugas Tambahan", bg: "#ede9fe", color: "#6d28d9", border: "#c4b5fd", icon: "bi-stars" },
  };

  function esc(t) {
    return typeof escapeHtml === "function"
      ? escapeHtml(t)
      : String(t || "").replace(/[&<>"']/g, function (c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c];
        });
  }

  function getKat(k) {
    return KAT_META[String(k || "TAMBAHAN").toUpperCase()] || KAT_META.TAMBAHAN;
  }

  function getInitialsLocal(name) {
    var parts = String(name || "?").replace(/^(dr\.|bd\.|bdn\.|apt\.|ns\.)\s*/i, "").trim().split(/\s+/);
    return ((parts[0] || "U")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function cleanNipText(nip) {
    var s = String(nip || "").trim();
    if (!s || s === "-") return "-";
    return s.replace(/^NIP\.?\s*/i, "").trim();
  }

  function formatMultilineHtml(raw) {
    var txt = String(raw || "").trim();
    if (!txt) return '<span class="text-muted fst-italic">Belum diisi.</span>';
    return txt
      .split(/\r?\n/)
      .map(function (ln) {
        var c = ln.trim();
        if (!c) return '<div style="height:4px;"></div>';
        var html = esc(c).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        if (/^(Rincian Tugas|Uraian Tugas|Tanggung Jawab|Wewenang)/i.test(c.replace(/\*/g, ""))) {
          return '<div class="fw-bold text-primary mt-2 mb-1">' + html + "</div>";
        }
        return '<div class="mb-1" style="line-height:1.45;">' + html + "</div>";
      })
      .join("");
  }

  function showModalAlert(elId, type, msg) {
    var el = document.getElementById(elId);
    if (!el) return;
    el.className = "alert alert-" + type + " py-2 small";
    el.textContent = msg;
    el.classList.remove("d-none");
    setTimeout(function () {
      el.classList.add("d-none");
    }, 5500);
  }

  function updatePendingBadges(count, canApprove) {
    tugasState.pendingCount = Number(count || 0);
    if (typeof canApprove === "boolean") tugasState.canApprove = canApprove;

    var tabLi = document.getElementById("sotk-tab-approval-li");
    if (tabLi) tabLi.classList.toggle("d-none", !tugasState.canApprove);

    var tabBadge = document.getElementById("sotk-approval-badge");
    if (tabBadge) {
      tabBadge.textContent = tugasState.pendingCount;
      tabBadge.classList.toggle("d-none", tugasState.pendingCount <= 0);
    }

    var sideBadge = document.getElementById("side-sotk-pending-badge");
    if (sideBadge) {
      sideBadge.textContent = tugasState.pendingCount;
      sideBadge.classList.toggle("d-none", !tugasState.canApprove || tugasState.pendingCount <= 0);
    }
  }

  // ==========================================================================
  // 1. KLIK FOTO PROFIL -> MODAL PORTOFOLIO MULTI-TUGAS & URAIAN PEKERJAAN
  // ==========================================================================
  window.openTugasPegawaiModal = async function (idPegawai) {
    var targetId = idPegawai || (typeof currentUser !== "undefined" && currentUser && currentUser.idPegawai) || "";
    if (!targetId) return;

    var modalEl = document.getElementById("tugasPegawaiModal");
    var bodyEl = document.getElementById("tugas-pegawai-modal-body");
    var alertEl = document.getElementById("tugas-pegawai-alert");
    if (alertEl) alertEl.classList.add("d-none");
    if (bodyEl) {
      bodyEl.innerHTML =
        '<div class="text-center text-muted py-5"><div class="spinner-border spinner-border-sm me-2"></div>Memuat daftar tugas, program &amp; uraian pekerjaan pegawai...</div>';
    }
    if (modalEl && window.bootstrap) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }

    try {
      var res = await window.ApiClient.get("/api/tugas/pegawai/" + encodeURIComponent(targetId));
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat data tugas pegawai.");
      tugasState.currentDetail = res;
      renderTugasPegawaiModal(res);
    } catch (err) {
      if (bodyEl) {
        bodyEl.innerHTML = '<div class="alert alert-danger small mb-0">' + esc(err.message) + "</div>";
      }
    }
  };

  function renderTugasPegawaiModal(data) {
    var p = data.pegawai || {};
    var tugasList = data.tugasList || [];
    var usulanList = data.usulanList || [];
    var canEdit = Boolean(data.isOwner || data.isAdmin);

    // Header modal
    var avBox = document.getElementById("tugas-m-avatar");
    if (avBox) {
      var ini = getInitialsLocal(p.nama);
      avBox.innerHTML = p.fotoProfil
        ? '<img src="' + esc(p.fotoProfil) + '" alt="' + esc(p.nama) + '" class="rounded-circle border border-2 border-white shadow-sm" style="width:62px;height:62px;object-fit:cover;object-position:top;" onerror="this.outerHTML=\'<div class=\\\'sotk-avatar-fallback\\\' style=\\\'width:62px;height:62px;font-size:1.1rem;\\\'>' + esc(ini) + '</div>\'">'
        : '<div class="sotk-avatar-fallback" style="width:62px;height:62px;font-size:1.1rem;">' + esc(ini) + "</div>";
    }
    var setT = function (id, txt) {
      var el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setT("tugas-m-nama", p.nama || "-");
    setT("tugas-m-meta", (p.idPegawai || "-") + " • " + (p.jabatan || "-") + (p.pangkatGol && p.pangkatGol !== "-" ? " (" + p.pangkatGol + ")" : ""));
    setT("tugas-m-unit", (p.unitPenempatan || "UPTD Puskesmas Mensiku") + (p.nip && p.nip !== "-" ? " • NIP. " + cleanNipText(p.nip) : ""));

    var addBtn = document.getElementById("tugas-m-btn-tambah");
    if (addBtn) {
      addBtn.classList.toggle("d-none", !canEdit);
      addBtn.onclick = function () {
        window.openFormUsulanTugasModal("TAMBAH", null);
      };
    }
    var printBtn = document.getElementById("tugas-m-btn-print");
    if (printBtn) {
      printBtn.onclick = function () {
        window.printLembarUraianTugasPdf();
      };
    }

    var bodyEl = document.getElementById("tugas-pegawai-modal-body");
    if (!bodyEl) return;

    // Ringkasan peran
    var roleChips = tugasList.length
      ? tugasList
          .map(function (t) {
            var km = getKat(t.kategori);
            return (
              '<span class="tugas-role-chip" style="background:' +
              km.bg +
              ";color:" +
              km.color +
              ";border-color:" +
              km.border +
              ';"><i class="bi ' +
              km.icon +
              ' me-1"></i>' +
              esc(t.namaPeran) +
              "</span>"
            );
          })
          .join("")
      : '<span class="text-muted small fst-italic">Belum ada tugas / peran yang terdaftar.</span>';

    // Kartu detail tiap peran
    var cardsHtml = tugasList.length
      ? tugasList
          .map(function (t, idx) {
            var km = getKat(t.kategori);
            var butirCount = (t.butirList || []).length;
            var actionBtns = canEdit
              ? '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 fw-semibold" onclick="window._tugasEditByIdx(' +
                idx +
                ')"><i class="bi bi-pencil-square me-1"></i>Edit Uraian</button>' +
                '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="window._tugasHapusByIdx(' +
                idx +
                ')" title="Ajukan Hapus Tugas"><i class="bi bi-trash"></i></button>'
              : "";
            var ekinBtn = data.isOwner
              ? '<button type="button" class="btn btn-outline-success btn-sm py-0 px-2 fw-semibold" onclick="window.laporKinerjaDariTugas(' +
                t.id +
                ')"><i class="bi bi-journal-check me-1"></i>Isi Kinerja Harian</button>'
              : "";

            return (
              '<div class="tugas-detail-card mb-3" style="border-left:4px solid ' +
              km.color +
              ';">' +
              '<div class="d-flex justify-content-between align-items-start gap-2 flex-wrap mb-2">' +
              '<div class="min-w-0">' +
              '<div class="d-flex align-items-center gap-1 flex-wrap mb-1">' +
              '<span class="badge" style="background:' +
              km.bg +
              ";color:" +
              km.color +
              ";border:1px solid " +
              km.border +
              ';font-size:0.68rem;"><i class="bi ' +
              km.icon +
              ' me-1"></i>' +
              esc(km.label) +
              "</span>" +
              (t.klaster ? '<span class="badge bg-light text-secondary border" style="font-size:0.67rem;">' + esc(t.klaster) + "</span>" : "") +
              '<span class="badge bg-success-subtle text-success-emphasis border" style="font-size:0.66rem;"><i class="bi bi-patch-check-fill me-1"></i>Aktif &amp; Disetujui (' +
              butirCount +
              " butir)</span>" +
              "</div>" +
              '<h6 class="fw-bold text-dark mb-0">' +
              (idx + 1) +
              ". " +
              esc(t.namaPeran) +
              "</h6>" +
              (t.ringkasan ? '<div class="small text-muted mt-1">' + esc(t.ringkasan) + "</div>" : "") +
              "</div>" +
              '<div class="d-flex gap-1 flex-wrap">' +
              ekinBtn +
              actionBtns +
              "</div>" +
              "</div>" +
              '<div class="tugas-rincian-box small">' +
              '<div class="fw-bold text-primary mb-1"><i class="bi bi-list-task me-1"></i>Rincian Pekerjaan / Uraian Tugas:</div>' +
              formatMultilineHtml(t.rincianPekerjaan) +
              (t.tanggungJawab
                ? '<div class="fw-bold text-dark mt-2 mb-1"><i class="bi bi-shield-check text-success me-1"></i>Tanggung Jawab:</div>' +
                  formatMultilineHtml(t.tanggungJawab)
                : "") +
              (t.wewenang
                ? '<div class="fw-bold text-dark mt-2 mb-1"><i class="bi bi-key-fill text-warning me-1"></i>Wewenang:</div>' +
                  formatMultilineHtml(t.wewenang)
                : "") +
              "</div>" +
              "</div>"
            );
          })
          .join("")
      : '<div class="alert alert-light border text-center small text-muted py-4">Belum ada uraian tugas aktif. Klik tombol <strong>+ Ajukan Tambah Tugas</strong> di bawah untuk menambahkan.</div>';

    // Riwayat usulan pending / ditolak / disetujui
    var pendingOnly = usulanList.filter(function (u) {
      return u.statusApproval === "Menunggu" || u.statusApproval === "Ditolak";
    });
    var usulanHtml = "";
    if (pendingOnly.length) {
      usulanHtml =
        '<div class="mt-3 pt-3 border-top">' +
        '<div class="fw-bold small text-dark mb-2"><i class="bi bi-hourglass-split text-warning me-1"></i>Status Usulan Perubahan Tugas (' +
        pendingOnly.length +
        ")</div>" +
        pendingOnly
          .map(function (u) {
            var stCls = u.statusApproval === "Menunggu" ? "bg-warning text-dark" : "bg-danger";
            var jnCls = u.jenisUsulan === "HAPUS" ? "bg-danger-subtle text-danger" : u.jenisUsulan === "EDIT" ? "bg-primary-subtle text-primary" : "bg-success-subtle text-success";
            return (
              '<div class="p-2 rounded-3 border bg-light mb-2 small">' +
              '<div class="d-flex justify-content-between align-items-center flex-wrap gap-1">' +
              '<div><span class="badge ' +
              jnCls +
              ' me-1">' +
              esc(u.jenisUsulan) +
              "</span><strong>" +
              esc(u.namaPeran) +
              "</strong></div>" +
              '<span class="badge ' +
              stCls +
              '">' +
              esc(u.statusApproval) +
              "</span>" +
              "</div>" +
              (u.alasanUsulan ? '<div class="text-muted mt-1" style="font-size:0.74rem;">Alasan: ' + esc(u.alasanUsulan) + "</div>" : "") +
              (u.catatanAdmin
                ? '<div class="text-danger fw-semibold mt-1" style="font-size:0.74rem;"><i class="bi bi-chat-dots me-1"></i>Catatan Admin (' +
                  esc(u.reviewedByNama || "Admin") +
                  "): " +
                  esc(u.catatanAdmin) +
                  "</div>"
                : "") +
              "</div>"
            );
          })
          .join("") +
        "</div>";
    }

    bodyEl.innerHTML =
      '<div class="p-3 rounded-3 border bg-primary-subtle bg-opacity-25 mb-3">' +
      '<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">' +
      '<div class="fw-bold small text-primary-emphasis"><i class="bi bi-award-fill me-1"></i>Total Tugas &amp; Tanggung Jawab Aktif: ' +
      tugasList.length +
      " Peran</div>" +
      '<span class="small text-muted">Otomatis terhubung ke Dropdown Input Kinerja Harian</span>' +
      "</div>" +
      '<div class="d-flex flex-wrap gap-1">' +
      roleChips +
      "</div>" +
      "</div>" +
      cardsHtml +
      usulanHtml;
  }

  window._tugasEditByIdx = function (idx) {
    var list = (tugasState.currentDetail && tugasState.currentDetail.tugasList) || [];
    if (list[idx]) window.openFormUsulanTugasModal("EDIT", list[idx]);
  };

  window._tugasHapusByIdx = function (idx) {
    var list = (tugasState.currentDetail && tugasState.currentDetail.tugasList) || [];
    if (list[idx]) window.openFormUsulanTugasModal("HAPUS", list[idx]);
  };

  window.laporKinerjaDariTugas = function (tugasId) {
    var modalEl = document.getElementById("tugasPegawaiModal");
    if (modalEl && window.bootstrap) {
      var inst = window.bootstrap.Modal.getInstance(modalEl);
      if (inst) inst.hide();
    }
    var btnEkin = document.querySelector('.side-link[data-page="ekinerja"]');
    if (typeof switchPage === "function") switchPage("ekinerja", btnEkin);
    setTimeout(function () {
      var sel = document.getElementById("ekin-select-tupoksi");
      if (!sel) return;
      var prefix = "TUGAS::" + tugasId + "::";
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value.indexOf(prefix) === 0) {
          sel.selectedIndex = i;
          if (typeof onEkinTupoksiChange === "function") onEkinTupoksiChange();
          break;
        }
      }
      sel.focus();
    }, 650);
  };

  // ==========================================================================
  // 2. FORM USULAN TAMBAH / EDIT / HAPUS URAIAN TUGAS
  // ==========================================================================
  window.openFormUsulanTugasModal = function (mode, tugasObj) {
    var detail = tugasState.currentDetail;
    var p = (detail && detail.pegawai) || (typeof currentUser !== "undefined" ? currentUser : {}) || {};
    var isAdmin = Boolean(detail && detail.isAdmin);
    var m = String(mode || "TAMBAH").toUpperCase();

    var setV = function (id, val) {
      var el = document.getElementById(id);
      if (el) el.value = val == null ? "" : String(val);
    };

    var titleMap = {
      TAMBAH: "Ajukan Tambah Tugas / Program Baru",
      EDIT: "Ajukan Perubahan Uraian Tugas",
      HAPUS: "Ajukan Penghapusan Tugas / Peran",
    };
    document.getElementById("usulan-modal-title").textContent = titleMap[m] || "Usulan Tugas Pegawai";
    document.getElementById("usulan-target-nama").textContent = (p.nama || "-") + " (" + (p.idPegawai || "-") + ")";

    setV("usulan-jenis", m);
    setV("usulan-id-pegawai", p.idPegawai || "");
    setV("usulan-target-tugas-id", tugasObj ? tugasObj.id : 0);
    setV("usulan-kategori", tugasObj ? tugasObj.kategori : "PROGRAM");
    setV("usulan-klaster", tugasObj && tugasObj.klaster ? tugasObj.klaster : "KLASTER 1 - MANAJEMEN");
    setV("usulan-nama-peran", tugasObj ? tugasObj.namaPeran : "");
    setV("usulan-ringkasan", tugasObj ? tugasObj.ringkasan : "");
    setV("usulan-rincian", tugasObj ? tugasObj.rincianPekerjaan : "");
    setV("usulan-tanggung-jawab", tugasObj ? tugasObj.tanggungJawab : "");
    setV("usulan-wewenang", tugasObj ? tugasObj.wewenang : "");
    setV("usulan-alasan", "");

    var fieldsWrap = document.getElementById("usulan-fields-detail");
    var hapusWarn = document.getElementById("usulan-hapus-warning");
    if (fieldsWrap) fieldsWrap.classList.toggle("d-none", m === "HAPUS");
    if (hapusWarn) {
      hapusWarn.classList.toggle("d-none", m !== "HAPUS");
      if (m === "HAPUS" && tugasObj) {
        hapusWarn.innerHTML =
          '<i class="bi bi-exclamation-triangle-fill me-1"></i>Anda akan mengajukan penghapusan peran <strong>' +
          esc(tugasObj.namaPeran) +
          "</strong> dari daftar tugas aktif pegawai ini. Tugas baru hilang setelah disetujui Admin.";
      }
    }

    var namaInput = document.getElementById("usulan-nama-peran");
    if (namaInput) namaInput.required = m !== "HAPUS";

    var adminBox = document.getElementById("usulan-admin-direct-box");
    var adminChk = document.getElementById("usulan-langsung-aktif");
    if (adminBox) adminBox.classList.toggle("d-none", !isAdmin);
    if (adminChk) adminChk.checked = isAdmin;

    var submitBtn = document.getElementById("btn-submit-usulan-tugas");
    if (submitBtn) {
      submitBtn.className = m === "HAPUS" ? "btn btn-danger btn-sm fw-semibold" : "btn btn-primary btn-sm fw-semibold";
      submitBtn.textContent = m === "HAPUS" ? "Kirim Usulan Hapus" : "Kirim Usulan Tugas";
    }

    var modalEl = document.getElementById("usulanTugasModal");
    if (modalEl && window.bootstrap) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  };

  window.submitFormUsulanTugas = async function (e) {
    e.preventDefault();
    var getV = function (id) {
      var el = document.getElementById(id);
      return el ? el.value.trim() : "";
    };
    var chk = document.getElementById("usulan-langsung-aktif");
    var payload = {
      idPegawai: getV("usulan-id-pegawai"),
      jenisUsulan: getV("usulan-jenis"),
      targetTugasId: Number(getV("usulan-target-tugas-id") || 0),
      kategori: getV("usulan-kategori"),
      klaster: getV("usulan-klaster"),
      namaPeran: getV("usulan-nama-peran"),
      ringkasan: getV("usulan-ringkasan"),
      rincianPekerjaan: getV("usulan-rincian"),
      tanggungJawab: getV("usulan-tanggung-jawab"),
      wewenang: getV("usulan-wewenang"),
      alasanUsulan: getV("usulan-alasan"),
      langsungAktif: Boolean(chk && !document.getElementById("usulan-admin-direct-box").classList.contains("d-none") && chk.checked),
    };

    var btn = document.getElementById("btn-submit-usulan-tugas");
    if (btn) btn.disabled = true;
    try {
      var res = await window.ApiClient.post("/api/tugas/usulan", payload);
      if (!res || !res.success) {
        alert((res && res.message) || "Gagal mengirim usulan tugas.");
        return;
      }
      var usModal = document.getElementById("usulanTugasModal");
      if (usModal && window.bootstrap) {
        var inst = window.bootstrap.Modal.getInstance(usModal);
        if (inst) inst.hide();
      }
      await window.openTugasPegawaiModal(payload.idPegawai);
      showModalAlert("tugas-pegawai-alert", "success", res.message || "Usulan berhasil dikirim!");

      // Refresh data terkait di background
      window.loadRekapTugasPerPegawai(true);
      if (typeof window.loadSotkModule === "function") window.loadSotkModule(true);
      if (typeof window.loadEkinerjaModule === "function") window.loadEkinerjaModule(true);
    } catch (err) {
      alert(err.message || "Terjadi kesalahan saat menyimpan usulan.");
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  // ==========================================================================
  // 3. VIEW PER PEGAWAI (MULTI-TUGAS) DI TAB DAFTAR PJ PROGRAM
  // ==========================================================================
  window.setSotkPjViewMode = function (mode) {
    tugasState.pjViewMode = mode === "pegawai" ? "pegawai" : "program";
    var btnProg = document.getElementById("btn-pj-mode-program");
    var btnPeg = document.getElementById("btn-pj-mode-pegawai");
    var gridProg = document.getElementById("sotk-pj-grid");
    var gridPeg = document.getElementById("sotk-per-pegawai-grid");

    if (btnProg) {
      btnProg.classList.toggle("btn-primary", tugasState.pjViewMode === "program");
      btnProg.classList.toggle("btn-outline-primary", tugasState.pjViewMode !== "program");
    }
    if (btnPeg) {
      btnPeg.classList.toggle("btn-primary", tugasState.pjViewMode === "pegawai");
      btnPeg.classList.toggle("btn-outline-primary", tugasState.pjViewMode !== "pegawai");
    }
    if (gridProg) gridProg.classList.toggle("d-none", tugasState.pjViewMode !== "program");
    if (gridPeg) gridPeg.classList.toggle("d-none", tugasState.pjViewMode !== "pegawai");

    if (tugasState.pjViewMode === "pegawai") {
      window.loadRekapTugasPerPegawai(false);
    }
  };

  window.getCachedRekapTugasPegawai = function () {
    return tugasState.rekapItems || [];
  };

  window.loadRekapTugasPerPegawai = async function (force) {
    try {
      if (!tugasState.rekapLoaded || force) {
        var res = await window.ApiClient.get("/api/tugas/rekap-pegawai");
        if (!res || !res.success) return;
        tugasState.rekapLoaded = true;
        tugasState.rekapItems = res.items || [];
        tugasState.approverRole = res.approverRole || "";
        updatePendingBadges(res.pendingCount || 0, Boolean(res.canApprove));
      }
      renderRekapPerPegawaiGrid();
      if (typeof window.sotkRenderSkPreview === "function") {
        window.sotkRenderSkPreview();
      }
    } catch (e) {
      console.warn("Rekap tugas per pegawai error:", e);
    }
  };

  window.tugasOnSotkSearch = function (q) {
    tugasState.searchText = String(q || "").toLowerCase().trim();
    renderRekapPerPegawaiGrid();
  };

  function renderRekapPerPegawaiGrid() {
    var grid = document.getElementById("sotk-per-pegawai-grid");
    if (!grid) return;
    var q = tugasState.searchText;
    var list = (tugasState.rekapItems || []).filter(function (p) {
      if (!q) return true;
      var rolesTxt = (p.tugasList || []).map(function (t) { return t.namaPeran + " " + t.klaster; }).join(" ");
      return (p.nama + " " + p.idPegawai + " " + p.jabatan + " " + p.unitPenempatan + " " + rolesTxt).toLowerCase().indexOf(q) !== -1;
    });

    if (!list.length) {
      grid.innerHTML = '<div class="col-12 text-center text-muted py-4 small">Tidak ada pegawai yang cocok dengan pencarian.</div>';
      return;
    }

    grid.innerHTML = list
      .map(function (p) {
        var ini = getInitialsLocal(p.nama);
        var avHtml = p.fotoProfil
          ? '<img src="' + esc(p.fotoProfil) + '" alt="' + esc(p.nama) + '" class="sotk-avatar clickable-avatar" style="width:48px;height:48px;" onclick="openTugasPegawaiModal(\'' + esc(p.idPegawai) + '\')" title="Klik foto untuk melihat uraian tugas" onerror="this.outerHTML=\'<div class=\\\'sotk-avatar-fallback clickable-avatar\\\' style=\\\'width:48px;height:48px;\\\' onclick=\\\'openTugasPegawaiModal(&quot;' + esc(p.idPegawai) + '&quot;)\\\'>' + esc(ini) + '</div>\'">'
          : '<div class="sotk-avatar-fallback clickable-avatar" style="width:48px;height:48px;" onclick="openTugasPegawaiModal(\'' + esc(p.idPegawai) + '\')" title="Klik untuk melihat uraian tugas">' + esc(ini) + "</div>";

        var pills = (p.tugasList || []).length
          ? p.tugasList
              .map(function (t) {
                var km = getKat(t.kategori);
                return (
                  '<span class="tugas-role-chip" style="background:' +
                  km.bg +
                  ";color:" +
                  km.color +
                  ";border-color:" +
                  km.border +
                  ';font-size:0.68rem;">' +
                  esc(t.namaPeran) +
                  "</span>"
                );
              })
              .join("")
          : '<span class="small text-muted fst-italic">Belum ada tugas tercatat</span>';

        return (
          '<div class="col-md-6 col-xl-4">' +
          '<div class="sotk-prog-card h-100" style="border-top:4px solid ' +
          (p.totalTugas >= 2 ? "#0284c7" : "#64748b") +
          ';">' +
          '<div class="d-flex align-items-start gap-2 mb-2">' +
          avHtml +
          '<div class="min-w-0 flex-grow-1">' +
          '<div class="d-flex justify-content-between align-items-start gap-1">' +
          '<div class="fw-bold text-dark text-truncate" style="font-size:0.86rem;">' +
          esc(p.nama) +
          "</div>" +
          '<span class="badge ' +
          (p.totalTugas >= 2 ? "bg-primary" : "bg-secondary") +
          ' rounded-pill" style="font-size:0.66rem;">' +
          p.totalTugas +
          " Peran</span>" +
          "</div>" +
          '<div class="text-muted text-truncate" style="font-size:0.73rem;">' +
          esc(p.jabatan || "-") +
          "</div>" +
          '<div class="text-muted" style="font-size:0.68rem;">' +
          esc(p.idPegawai) +
          " &bull; " +
          esc(p.unitPenempatan || "-") +
          "</div>" +
          "</div>" +
          "</div>" +
          '<div class="d-flex flex-wrap gap-1 mb-3">' +
          pills +
          "</div>" +
          '<div class="pt-2 border-top mt-auto d-flex justify-content-between align-items-center">' +
          '<small class="text-muted" style="font-size:0.7rem;"><i class="bi bi-hand-index-thumb me-1"></i>Klik foto / tombol</small>' +
          '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 fw-semibold" onclick="openTugasPegawaiModal(\'' +
          esc(p.idPegawai) +
          '\')"><i class="bi bi-list-check me-1"></i>Lihat Uraian Tugas</button>' +
          "</div>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  // ==========================================================================
  // 4. TAB PERSETUJUAN USULAN URAIAN TUGAS (ADMIN, SUPER ADMIN, KAPUS, PJ KLASTER)
  // ==========================================================================
  window.refreshApprovalTugasBadge = async function () {
    await window.loadRekapTugasPerPegawai(true);
  };

  window.loadApprovalTugasQueue = async function () {
    var wrap = document.getElementById("sotk-approval-list");
    if (!wrap) return;
    var statusFilter = (document.getElementById("sotk-approval-status-filter") && document.getElementById("sotk-approval-status-filter").value) || "";
    wrap.innerHTML = '<div class="text-center text-muted py-4 small"><div class="spinner-border spinner-border-sm me-2"></div>Memuat antrean persetujuan uraian tugas...</div>';
    try {
      var q = statusFilter ? "?status=" + encodeURIComponent(statusFilter) : "";
      var res = await window.ApiClient.get("/api/tugas/usulan" + q);
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat antrean persetujuan.");
      tugasState.usulanQueue = res.items || [];
      updatePendingBadges(res.pendingCount || 0, true);
      renderApprovalQueue(tugasState.usulanQueue);
    } catch (err) {
      wrap.innerHTML = '<div class="alert alert-danger small mb-0">' + esc(err.message) + "</div>";
    }
  };

  function renderApprovalQueue(items) {
    var wrap = document.getElementById("sotk-approval-list");
    if (!wrap) return;
    if (!items.length) {
      wrap.innerHTML =
        '<div class="text-center text-muted py-5 small"><i class="bi bi-check-circle-fill text-success fs-3 d-block mb-2"></i>Tidak ada usulan perubahan uraian tugas pada filter ini.</div>';
      return;
    }

    wrap.innerHTML = items
      .map(function (u) {
        var jnCls =
          u.jenisUsulan === "HAPUS"
            ? "bg-danger"
            : u.jenisUsulan === "EDIT"
              ? "bg-primary"
              : "bg-success";
        var stCls =
          u.statusApproval === "Menunggu"
            ? "bg-warning text-dark"
            : u.statusApproval === "Disetujui"
              ? "bg-success"
              : "bg-danger";
        var isPending = u.statusApproval === "Menunggu";
        var lama = u.dataLama || {};

        var diffHtml = "";
        if (u.jenisUsulan === "EDIT") {
          diffHtml =
            '<div class="row g-2 mt-2">' +
            '<div class="col-md-6">' +
            '<div class="approval-diff-box approval-diff-old">' +
            '<div class="fw-bold text-secondary mb-1" style="font-size:0.74rem;">DATA LAMA:</div>' +
            '<div class="fw-semibold mb-1">' +
            esc(lama.namaPeran || "-") +
            "</div>" +
            formatMultilineHtml(lama.rincianPekerjaan || "-") +
            "</div></div>" +
            '<div class="col-md-6">' +
            '<div class="approval-diff-box approval-diff-new">' +
            '<div class="fw-bold text-primary mb-1" style="font-size:0.74rem;">USULAN BARU:</div>' +
            '<div class="fw-semibold mb-1">' +
            esc(u.namaPeran || "-") +
            "</div>" +
            formatMultilineHtml(u.rincianPekerjaan || "-") +
            (u.tanggungJawab ? '<div class="mt-1"><strong>Tanggung Jawab:</strong><br>' + formatMultilineHtml(u.tanggungJawab) + "</div>" : "") +
            (u.wewenang ? '<div class="mt-1"><strong>Wewenang:</strong><br>' + formatMultilineHtml(u.wewenang) + "</div>" : "") +
            "</div></div></div>";
        } else if (u.jenisUsulan === "TAMBAH") {
          diffHtml =
            '<div class="approval-diff-box approval-diff-new mt-2">' +
            '<div class="fw-bold text-success mb-1" style="font-size:0.74rem;">USULAN TUGAS / PROGRAM BARU (' +
            esc(u.kategori) +
            " &bull; " +
            esc(u.klaster || "-") +
            "):</div>" +
            (u.ringkasan ? '<div class="text-muted mb-1">' + esc(u.ringkasan) + "</div>" : "") +
            formatMultilineHtml(u.rincianPekerjaan || "-") +
            (u.tanggungJawab ? '<div class="mt-1"><strong>Tanggung Jawab:</strong><br>' + formatMultilineHtml(u.tanggungJawab) + "</div>" : "") +
            (u.wewenang ? '<div class="mt-1"><strong>Wewenang:</strong><br>' + formatMultilineHtml(u.wewenang) + "</div>" : "") +
            "</div>";
        } else {
          diffHtml =
            '<div class="approval-diff-box approval-diff-old mt-2">' +
            '<div class="fw-bold text-danger mb-1" style="font-size:0.74rem;">TUGAS YANG DIAJUKAN UNTUK DIHAPUS:</div>' +
            '<div class="fw-semibold">' +
            esc(u.namaPeran || lama.namaPeran || "-") +
            "</div>" +
            "</div>";
        }

        var actionArea = isPending
          ? '<div class="d-flex align-items-center gap-2 flex-wrap mt-3 pt-2 border-top">' +
            '<input type="text" id="appr-note-' +
            u.id +
            '" class="form-control form-control-sm flex-grow-1" style="min-width:200px;" placeholder="Catatan persetujuan / alasan penolakan (opsional)...">' +
            '<button type="button" class="btn btn-success btn-sm fw-semibold" onclick="prosesApprovalTugas(' +
            u.id +
            ', \'Disetujui\')"><i class="bi bi-check-circle-fill me-1"></i>Setujui &amp; Aktifkan</button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm fw-semibold" onclick="prosesApprovalTugas(' +
            u.id +
            ', \'Ditolak\')"><i class="bi bi-x-circle me-1"></i>Tolak</button>' +
            "</div>"
          : '<div class="small text-muted mt-2 pt-2 border-top">' +
            '<i class="bi bi-person-check me-1"></i>Diproses oleh <strong>' +
            esc(u.reviewedByNama || "-") +
            "</strong> pada " +
            esc((u.reviewedAt || "").replace("T", " ").slice(0, 16)) +
            (u.catatanAdmin ? " &bull; Catatan: <em>" + esc(u.catatanAdmin) + "</em>" : "") +
            "</div>";

        return (
          '<div class="p-3 rounded-3 border bg-white shadow-sm mb-3 small">' +
          '<div class="d-flex justify-content-between align-items-start gap-2 flex-wrap">' +
          "<div>" +
          '<span class="badge ' +
          jnCls +
          ' me-1">' +
          esc(u.jenisUsulan) +
          "</span>" +
          '<span class="badge ' +
          stCls +
          ' me-2">' +
          esc(u.statusApproval) +
          "</span>" +
          '<strong class="text-dark">' +
          esc(u.namaPegawai) +
          "</strong> <span class=\"text-muted\">(" +
          esc(u.idPegawai) +
          ")</span> &mdash; <strong class=\"text-primary\">" +
          esc(u.namaPeran) +
          "</strong>" +
          "</div>" +
          '<span class="text-muted" style="font-size:0.72rem;"><i class="bi bi-clock me-1"></i>' +
          esc((u.createdAt || "").replace("T", " ").slice(0, 16)) +
          "</span>" +
          "</div>" +
          (u.alasanUsulan
            ? '<div class="mt-1 text-muted"><strong>Alasan Pegawai:</strong> ' + esc(u.alasanUsulan) + "</div>"
            : "") +
          diffHtml +
          actionArea +
          "</div>"
        );
      })
      .join("");
  }

  window.prosesApprovalTugas = async function (usulanId, keputusan) {
    var noteEl = document.getElementById("appr-note-" + usulanId);
    var catatan = noteEl ? noteEl.value.trim() : "";
    if (keputusan === "Ditolak" && !catatan) {
      catatan = prompt("Masukkan alasan penolakan untuk pegawai:", "Mohon sesuaikan uraian tugas dengan SK Tim / Tupoksi unit.") || "";
      if (!catatan) return;
    }
    try {
      var res = await window.ApiClient.post("/api/tugas/usulan/" + usulanId + "/proses", {
        keputusan: keputusan,
        catatanAdmin: catatan,
      });
      showModalAlert("sotk-approval-alert", res && res.success ? "success" : "danger", (res && res.message) || "Selesai");
      if (res && res.success) {
        await window.loadApprovalTugasQueue();
        window.loadRekapTugasPerPegawai(true);
        if (typeof window.loadSotkModule === "function") window.loadSotkModule(true);
        if (typeof window.loadEkinerjaModule === "function") window.loadEkinerjaModule(true);
      }
    } catch (err) {
      showModalAlert("sotk-approval-alert", "danger", err.message || "Gagal memproses persetujuan.");
    }
  };

  // ==========================================================================
  // 5. CETAK LEMBAR URAIAN TUGAS PEGAWAI (PDF RESMI DINAS — TANPA BYOH TM)
  // ==========================================================================
  window.printLembarUraianTugasPdf = function () {
    var d = tugasState.currentDetail;
    if (!d || !d.pegawai) return;
    var p = d.pegawai;
    var tugasList = d.tugasList || [];
    var peng = d.pengaturan || {};

    var logoPemda = peng.LOGO_PEMDA_URL || "https://drive.google.com/thumbnail?id=1MMyYiqmaJeUzWpU3dzAIk_EqDmSlqDuJ&sz=w240";
    var logoPkm = peng.LOGO_PUSKESMAS_URL || "https://drive.google.com/thumbnail?id=1yyqfPXkwpG8QMqOmwyYv7c7jRulJEzcr&sz=w240";

    var now = new Date();
    var bln = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    var tglCetak = now.getDate() + " " + bln[now.getMonth()] + " " + now.getFullYear();

    var rowsHtml = tugasList
      .map(function (t, i) {
        var km = getKat(t.kategori);
        var rincian = esc(t.rincianPekerjaan || "-").replace(/\r?\n/g, "<br>");
        var extra =
          (t.tanggungJawab ? "<div style='margin-top:6px;'><strong>Tanggung Jawab:</strong><br>" + esc(t.tanggungJawab).replace(/\r?\n/g, "<br>") + "</div>" : "") +
          (t.wewenang ? "<div style='margin-top:6px;'><strong>Wewenang:</strong><br>" + esc(t.wewenang).replace(/\r?\n/g, "<br>") + "</div>" : "");
        return (
          "<tr>" +
          '<td style="text-align:center;font-weight:700;">' +
          (i + 1) +
          "</td>" +
          "<td><strong>" +
          esc(t.namaPeran) +
          "</strong><br><span style='font-size:8.5pt;color:#475569;'>" +
          esc(km.label) +
          (t.klaster ? " • " + esc(t.klaster) : "") +
          "</span></td>" +
          "<td style='text-align:justify;line-height:1.45;'>" +
          rincian +
          extra +
          "</td>" +
          "</tr>"
        );
      })
      .join("");

    var html =
      '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Uraian Tugas Pegawai - ' +
      esc(p.nama) +
      "</title><style>" +
      "@page{size:A4 portrait;margin:14mm 15mm;}" +
      "body{font-family:'Times New Roman',Georgia,serif;font-size:10.5pt;color:#000;margin:0;}" +
      ".kop{display:table;width:100%;border-bottom:3px double #000;padding-bottom:6px;margin-bottom:14px;}" +
      ".kop-logo{display:table-cell;width:72px;vertical-align:middle;text-align:center;}" +
      ".kop-logo img{width:62px;height:62px;object-fit:contain;}" +
      ".kop-txt{display:table-cell;vertical-align:middle;text-align:center;line-height:1.25;}" +
      ".title{text-align:center;font-weight:700;font-size:12pt;text-transform:uppercase;margin:10px 0 2px;}" +
      ".sub{text-align:center;font-size:10pt;margin-bottom:12px;}" +
      ".meta-tbl{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:10pt;}" +
      ".meta-tbl td{padding:3px 4px;vertical-align:top;}" +
      ".data-tbl{width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:18px;}" +
      ".data-tbl th,.data-tbl td{border:1px solid #1e293b;padding:6px 8px;vertical-align:top;}" +
      ".data-tbl th{background:#e2e8f0;text-align:center;font-weight:700;}" +
      ".ttd-tbl{width:100%;margin-top:22px;font-size:10pt;page-break-inside:avoid;}" +
      ".ttd-tbl td{width:50%;vertical-align:top;text-align:center;}" +
      "</style></head><body>" +
      '<div class="kop">' +
      '<div class="kop-logo"><img src="' +
      esc(logoPemda) +
      '" alt="Pemda"></div>' +
      '<div class="kop-txt">' +
      '<div style="font-size:12pt;font-weight:700;">PEMERINTAH KABUPATEN SINTANG</div>' +
      '<div style="font-size:12pt;font-weight:700;">DINAS KESEHATAN</div>' +
      '<div style="font-size:14pt;font-weight:900;">UPTD PUSKESMAS MENSIKU</div>' +
      '<div style="font-size:9pt;">Jalan Lintas Sintang - Ketungau Kecamatan Binjai Hulu Kabupaten Sintang Kode Pos 78651</div>' +
      '<div style="font-size:9pt;">Email: pkm.mensiku@gmail.com &nbsp; Hp. 081256861210</div>' +
      "</div>" +
      '<div class="kop-logo"><img src="' +
      esc(logoPkm) +
      '" alt="PKM"></div>' +
      "</div>" +
      '<div class="title">URAIAN TUGAS, TANGGUNG JAWAB, DAN WEWENANG PEGAWAI</div>' +
      '<div class="sub">UPTD Puskesmas Mensiku Tahun ' +
      now.getFullYear() +
      "</div>" +
      '<table class="meta-tbl">' +
      '<tr><td style="width:170px;">Nama Pegawai</td><td style="width:12px;">:</td><td><strong>' +
      esc(p.nama) +
      "</strong></td></tr>" +
      "<tr><td>NIP / ID Pegawai</td><td>:</td><td>" +
      (p.nip && p.nip !== "-" ? "NIP. " + esc(cleanNipText(p.nip)) : esc(p.idPegawai || "-")) +
      "</td></tr>" +
      "<tr><td>Pangkat / Golongan</td><td>:</td><td>" +
      esc(p.pangkatGol || "-") +
      "</td></tr>" +
      "<tr><td>Jabatan Utama</td><td>:</td><td>" +
      esc(p.jabatan || "-") +
      "</td></tr>" +
      "<tr><td>Unit Penempatan</td><td>:</td><td>" +
      esc(p.unitPenempatan || "UPTD Puskesmas Mensiku") +
      "</td></tr>" +
      "</table>" +
      '<table class="data-tbl"><thead><tr><th style="width:36px;">No</th><th style="width:210px;">Peran / Jabatan / Program</th><th>Rincian Pekerjaan, Tanggung Jawab &amp; Wewenang</th></tr></thead><tbody>' +
      (rowsHtml || '<tr><td colspan="3" style="text-align:center;">Belum ada uraian tugas aktif.</td></tr>') +
      "</tbody></table>" +
      '<table class="ttd-tbl"><tr>' +
      "<td>Mengetahui,<br><strong>KEPALA UPTD PUSKESMAS MENSIKU</strong><br><br><br><br><u><strong>" +
      esc(peng.NAMA_PIMPINAN || "MARYONO, SKM") +
      "</strong></u><br>" +
      esc(peng.PANGKAT_PIMPINAN || "Penata Tk I / III/d") +
      "<br>NIP. " +
      esc(cleanNipText(peng.NIP_PIMPINAN || "19821115 200604 1 009")) +
      "</td>" +
      "<td>Mensiku, " +
      esc(tglCetak) +
      "<br><strong>Pegawai Yang Bersangkutan,</strong><br><br><br><br><u><strong>" +
      esc(p.nama) +
      "</strong></u><br>" +
      esc(p.pangkatGol || p.statusPegawai || "-") +
      "<br>" +
      (p.nip && p.nip !== "-" ? "NIP. " + esc(cleanNipText(p.nip)) : "ID. " + esc(p.idPegawai || "-")) +
      "</td>" +
      "</tr></table>" +
      "<script>window.onload=function(){setTimeout(function(){window.print();},450);};</script></body></html>";

    var w = window.open("", "_blank");
    if (!w) {
      alert("Pop-up diblokir browser. Izinkan pop-up untuk mencetak Lembar Uraian Tugas.");
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };
})();
