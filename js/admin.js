/**
 * Modul Panel Admin Khusus UPTD Puskesmas Mensiku
 * - Tambah Admin Baru dari Aplikasi (Angkat Pegawai / Buat Akun Admin Khusus)
 * - Tambah & Kelola Pegawai (SIMPEG + Presensi)
 * - Kelola Aplikasi Lain seperti di SIMPEG (Menu Aplikasi, Aplikasi Pelayanan, Embed, Info, Jadwal, Galeri, Lokasi, Kop Surat)
 * - Monitor & Tindak Lanjut Log Error Absen
 * - Verifikasi & Approve Kendala Absen (Otomatis Susulan)
 * - Audit Log Admin
 */
(function () {
  var adminUsersCache = [];
  var adminAppsCache = null;

  function showAdminToast(type, msg) {
    var el = document.getElementById("admin-global-alert");
    if (!el) return;
    el.className = "alert alert-" + type + " py-2 small";
    el.textContent = msg;
    el.classList.remove("d-none");
    setTimeout(function () { el.classList.add("d-none"); }, 6000);
  }

  function isCurrentUserSuperAdmin() {
    var u = typeof currentUser !== "undefined" ? currentUser : null;
    if (!u) {
      try {
        var raw = localStorage.getItem((window.APP_CONFIG && window.APP_CONFIG.SESSION_KEY) || "simpeg_mensiku_session_v1");
        if (raw) u = JSON.parse(raw);
      } catch (e) {}
    }
    return Boolean(u && (u.isSuperAdmin || String(u.roleAkses || "").toUpperCase() === "SUPER ADMIN"));
  }

  function applySuperAdminVisibility() {
    var isSA = isCurrentUserSuperAdmin();
    document.querySelectorAll(".super-admin-only-block").forEach(function (el) {
      el.classList.toggle("d-none", !isSA);
    });
    var noticeEl = document.getElementById("adm-non-superadmin-notice");
    if (noticeEl) noticeEl.classList.toggle("d-none", isSA);
    var rightCol = document.getElementById("adm-users-right-col");
    if (rightCol) {
      rightCol.classList.toggle("col-lg-12", !isSA);
      rightCol.classList.toggle("col-lg-6", isSA);
    }
  }

  window.loadAdminPanel = async function () {
    applySuperAdminVisibility();
    await Promise.all([
      window.loadAdminUsers(),
      window.loadAdminDevices(),
      window.loadAdminPresensiLogs(),
      window.loadAdminApps(),
      window.loadAdminErrorLogs(),
      window.loadAdminKendala(),
      window.loadAdminAuditLogs()
    ]);
  };

  // --------------------------------------------------------------------------
  // TAB 1: KELOLA ADMIN & PEGAWAI
  // --------------------------------------------------------------------------

  window.loadAdminUsers = async function () {
    var tbody = document.getElementById("admin-users-tbody");
    var promoteSel = document.getElementById("adm-promote-pegawai");
    if (!tbody) return;

    try {
      var res = await window.ApiClient.get("/api/admin/users");
      adminUsersCache = (res && res.items) || [];

      var isSA = isCurrentUserSuperAdmin();
      if (promoteSel) {
        promoteSel.innerHTML =
          '<option value="">-- Pilih Pegawai --</option>' +
          adminUsersCache
            .filter(function (u) { return !u.isSystemAccount && String(u.roleAkses || "").toUpperCase() !== "SUPER ADMIN"; })
            .map(function (u) {
              return '<option value="' + escapeHtml(u.idPegawai) + '">' + escapeHtml(u.idPegawai + " - " + u.nama + " (" + u.roleAkses + ")") + "</option>";
            })
            .join("");
      }

      tbody.innerHTML = adminUsersCache.map(function (u) {
        var isTargetSA = String(u.roleAkses || "").toUpperCase() === "SUPER ADMIN";
        var roleBadge =
          isTargetSA ? "bg-danger" :
          u.roleAkses === "Admin" ? "bg-primary" : "bg-secondary";
        var sysTag = u.isSystemAccount ? '<span class="badge bg-dark ms-1">Akun Khusus</span>' : "";
        var canManageRow = isSA || !isTargetSA;
        var roleBtnHtml = (isSA && !isTargetSA)
          ? '<button type="button" class="btn btn-outline-warning btn-sm py-0 px-2 me-1" onclick="adminQuickToggleRole(\'' + escapeHtml(u.idPegawai) + '\', \'' + escapeHtml(u.roleAkses) + '\')" title="Ubah Role Admin/Anggota (Super Admin)"><i class="bi bi-shield-lock"></i></button>'
          : "";
        var powerBtnHtml = (canManageRow && !isTargetSA)
          ? '<button type="button" class="btn btn-outline-' + (u.aktif ? "danger" : "success") + ' btn-sm py-0 px-2" onclick="adminQuickToggleActive(\'' + escapeHtml(u.idPegawai) + '\', ' + (u.aktif ? 0 : 1) + ')" title="Aktif/Nonaktif"><i class="bi bi-power"></i></button>'
          : "";
        var editFullBtnHtml = canManageRow
          ? '<button type="button" class="btn btn-outline-success btn-sm py-0 px-2 me-1" onclick="adminOpenEditFullPegawaiModal(\'' + escapeHtml(u.idPegawai) + '\')" title="Edit Data Lengkap Pegawai"><i class="bi bi-pencil-square"></i></button>'
          : "";
        var delBtnHtml = (canManageRow && !isTargetSA && (isSA || !u.isSystemAccount))
          ? '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2 ms-1" onclick="adminDeletePegawai(\'' + escapeHtml(u.idPegawai) + '\', \'' + escapeHtml(u.nama).replace(/'/g, "\\'") + '\')" title="Hapus Permanen Pegawai"><i class="bi bi-trash"></i></button>'
          : "";
        var actionButtons = canManageRow
          ? editFullBtnHtml +
            '<button type="button" class="btn btn-outline-info btn-sm py-0 px-2 me-1" onclick="adminOpenEditShiftModal(\'' + escapeHtml(u.idPegawai) + '\')" title="Edit Shift R/PSM, Jam & Lokasi"><i class="bi bi-clock-history"></i></button>' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="adminQuickResetPass(\'' + escapeHtml(u.idPegawai) + '\', \'' + escapeHtml(u.nama).replace(/'/g, "\\'") + '\')" title="Reset Password"><i class="bi bi-key"></i></button>' +
            roleBtnHtml + powerBtnHtml + delBtnHtml
          : '<span class="badge bg-light text-muted border"><i class="bi bi-lock-fill me-1"></i>Pemilik</span>';

        return (
          "<tr>" +
            '<td class="fw-semibold text-nowrap">' + escapeHtml(u.idPegawai) + (u.username ? '<div class="text-muted" style="font-size:0.7rem;">@' + escapeHtml(u.username) + "</div>" : "") + "</td>" +
            '<td class="fw-semibold">' + escapeHtml(u.nama) + sysTag + '<div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(u.jabatan || "-") + (u.unitPenempatan ? " &bull; " + escapeHtml(u.unitPenempatan) : "") + "</div></td>" +
            '<td><span class="badge ' + roleBadge + '">' + escapeHtml(u.roleAkses) + '</span>' + (u.statusPegawai ? '<div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(u.statusPegawai) + "</div>" : "") + "</td>" +
            '<td class="small text-nowrap"><span class="badge ' + (u.idShift === "PSM" ? "bg-info text-dark" : "bg-dark") + ' me-1">' + escapeHtml(u.idShift || "R") + "</span>" + escapeHtml(u.jamMasuk) + "-" + escapeHtml(u.jamPulang) + "</td>" +
            '<td><span class="badge ' + (u.aktif ? "bg-success" : "bg-secondary") + '">' + (u.aktif ? "Aktif" : "Nonaktif") + "</span></td>" +
            '<td class="text-nowrap">' + actionButtons + "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-danger text-center py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.submitCreateAdminNew = async function (e) {
    e.preventDefault();
    var res = await window.ApiClient.post("/api/admin/create-admin", {
      mode: "new",
      nama: document.getElementById("adm-new-nama").value.trim(),
      username: document.getElementById("adm-new-username").value.trim(),
      email: document.getElementById("adm-new-email").value.trim(),
      jabatan: document.getElementById("adm-new-jabatan").value.trim(),
      roleAkses: document.getElementById("adm-new-role").value,
      password: document.getElementById("adm-new-pass").value.trim()
    });
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) {
      e.target.reset();
      window.loadAdminUsers();
    }
  };

  window.submitPromoteAdmin = async function (e) {
    e.preventDefault();
    var res = await window.ApiClient.post("/api/admin/create-admin", {
      mode: "promote",
      idPegawai: document.getElementById("adm-promote-pegawai").value,
      roleAkses: document.getElementById("adm-promote-role").value
    });
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) window.loadAdminUsers();
  };

  window.submitAddPegawai = async function (e) {
    e.preventDefault();
    var res = await window.ApiClient.post("/api/admin/pegawai", {
      nama: document.getElementById("peg-new-nama").value.trim(),
      nik: document.getElementById("peg-new-nik").value.trim(),
      nip: document.getElementById("peg-new-nip").value.trim(),
      statusPegawai: document.getElementById("peg-new-status").value.trim(),
      jabatan: document.getElementById("peg-new-jabatan").value.trim(),
      unitPenempatan: document.getElementById("peg-new-unit").value.trim(),
      jamMasuk: document.getElementById("peg-new-masuk").value.trim() || "08:00",
      jamPulang: document.getElementById("peg-new-pulang").value.trim() || "13:00",
      password: document.getElementById("peg-new-pass").value.trim() || "123456"
    });
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) {
      e.target.reset();
      window.loadAdminUsers();
    }
  };

  window.adminOpenEditFullPegawaiModal = function (idPegawai) {
    var u = adminUsersCache.find(function (x) { return x.idPegawai === idPegawai; });
    if (!u) return;
    var setV = function (id, val) { var el = document.getElementById(id); if (el) el.value = val == null ? "" : String(val); };
    document.getElementById("fp-modal-title").textContent = "Edit Data Lengkap: " + u.nama + " (" + u.idPegawai + ")";
    setV("fp-id-pegawai", u.idPegawai);
    setV("fp-nama", u.nama);
    setV("fp-nik", u.nik);
    setV("fp-nip", u.nip);
    setV("fp-status", u.statusPegawai);
    setV("fp-pangkat-gol", u.pangkatGol);
    setV("fp-jabatan", u.jabatan);
    setV("fp-unit", u.unitPenempatan);
    setV("fp-profesi", u.profesi);
    setV("fp-pendidikan", u.pendidikan);
    setV("fp-no-hp", u.noHp);
    setV("fp-email", u.email);
    setV("fp-no-rek", u.noRek);
    setV("fp-npwp", u.npwp);
    setV("fp-tempat-lahir", u.tempatLahir);
    setV("fp-tgl-lahir", u.tglLahir);
    setV("fp-tmt-pangkat", u.tmtPangkatTerakhir);
    setV("fp-tmt-berkala", u.tmtBerkalaTerakhir);
    setV("fp-shift", (u.idShift || "R").toUpperCase() === "PSM" ? "PSM" : "R");
    setV("fp-masuk", u.jamMasuk || "08:00");
    setV("fp-pulang", u.jamPulang || "13:00");
    setV("fp-alamat", u.alamat);
    setV("fp-link-foto", u.linkFotoInput);
    setV("fp-password", "");
    var fpPrev = document.getElementById("fp-foto-preview");
    if (fpPrev) fpPrev.src = u.fotoProfil || "https://via.placeholder.com/48?text=FOTO";
    var fpSt = document.getElementById("fp-foto-status");
    if (fpSt) fpSt.textContent = u.fotoProfil ? "Foto profil saat ini terpasang." : "Belum ada foto profil.";

    var lokSel = document.getElementById("fp-lokasi");
    if (lokSel) {
      var lokList = (adminAppsCache && adminAppsCache.lokasi) || [];
      lokSel.innerHTML = lokList.map(function (l) {
        var sel = String(l.nama_lokasi || "").toUpperCase() === String(u.namaLokasi || "").toUpperCase() ? " selected" : "";
        return '<option value="' + escapeHtml(l.nama_lokasi) + '"' + sel + ">" + escapeHtml(l.nama_lokasi) + "</option>";
      }).join("") || '<option value="UPTD PUSKESMAS MENSIKU">UPTD PUSKESMAS MENSIKU</option>';
    }

    var modalEl = document.getElementById("fullPegawaiModal");
    if (modalEl && window.bootstrap) new window.bootstrap.Modal(modalEl).show();
  };

  window.submitFullPegawaiForm = async function (e) {
    e.preventDefault();
    var getV = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var idPegawai = getV("fp-id-pegawai");
    var payload = {
      nama: getV("fp-nama"),
      nik: getV("fp-nik"),
      nip: getV("fp-nip"),
      statusPegawai: getV("fp-status"),
      pangkatGol: getV("fp-pangkat-gol"),
      jabatan: getV("fp-jabatan"),
      unitPenempatan: getV("fp-unit") || "UPTD PUSKESMAS MENSIKU",
      profesi: getV("fp-profesi"),
      pendidikan: getV("fp-pendidikan"),
      noHp: getV("fp-no-hp"),
      email: getV("fp-email"),
      noRek: getV("fp-no-rek"),
      npwp: getV("fp-npwp"),
      tempatLahir: getV("fp-tempat-lahir"),
      tglLahir: getV("fp-tgl-lahir"),
      tmtPangkatTerakhir: getV("fp-tmt-pangkat"),
      tmtBerkalaTerakhir: getV("fp-tmt-berkala"),
      idShift: getV("fp-shift") || "R",
      jamMasuk: getV("fp-masuk") || "08:00",
      jamPulang: getV("fp-pulang") || "13:00",
      namaLokasi: getV("fp-lokasi") || getV("fp-unit") || "UPTD PUSKESMAS MENSIKU",
      alamat: getV("fp-alamat"),
      linkFotoInput: getV("fp-link-foto")
    };
    var pw = getV("fp-password");
    if (pw) payload.newPassword = pw;

    var res = await window.ApiClient.put("/api/admin/pegawai/" + encodeURIComponent(idPegawai), payload);
    showAdminToast(res.success ? "success" : "danger", res.message || "Data pegawai diperbarui");
    if (res.success) {
      var modalEl = document.getElementById("fullPegawaiModal");
      if (modalEl && window.bootstrap) {
        var inst = window.bootstrap.Modal.getInstance(modalEl);
        if (inst) inst.hide();
      }
      window.loadAdminUsers();
      if (typeof window.loadMonitoring === "function") window.loadMonitoring(true);
    }
  };

  window.adminDeletePegawai = async function (idPegawai, nama) {
    if (!confirm('Hapus permanen pegawai "' + nama + '" (' + idPegawai + ') dari database SIMPEG Mensiku?\n\nTindakan ini tidak dapat dibatalkan.')) return;
    var res = await window.ApiClient.del("/api/admin/pegawai/" + encodeURIComponent(idPegawai));
    showAdminToast(res.success ? "success" : "danger", res.message || "Pegawai dihapus");
    if (res.success) {
      window.loadAdminUsers();
      if (typeof window.loadMonitoring === "function") window.loadMonitoring(true);
    }
  };

  window.adminQuickResetPass = async function (idPegawai, nama) {
    var newPass = prompt("Masukkan password baru untuk " + nama + " (" + idPegawai + ") [min. 4 karakter]:", "123456");
    if (!newPass) return;
    var res = await window.ApiClient.put("/api/admin/users/" + encodeURIComponent(idPegawai), { newPassword: newPass });
    showAdminToast(res.success ? "success" : "danger", res.message || "Password direset");
  };

  window.adminQuickToggleRole = async function (idPegawai, currentRole) {
    if (!isCurrentUserSuperAdmin()) {
      showAdminToast("danger", "Hanya Super Admin yang dapat mengubah role Admin/Anggota.");
      return;
    }
    var nextRole = currentRole === "Admin" ? "Anggota" : "Admin";
    if (!confirm("Ubah role akun " + idPegawai + " dari " + currentRole + " menjadi " + nextRole + "?")) return;
    var res = await window.ApiClient.put("/api/admin/users/" + encodeURIComponent(idPegawai), { roleAkses: nextRole });
    showAdminToast(res.success ? "success" : "danger", res.message || "Role diperbarui");
    if (res.success) window.loadAdminUsers();
  };

  window.adminQuickToggleActive = async function (idPegawai, nextAktif) {
    var res = await window.ApiClient.put("/api/admin/users/" + encodeURIComponent(idPegawai), { aktif: nextAktif });
    showAdminToast(res.success ? "success" : "danger", res.message || "Status diperbarui");
    if (res.success) window.loadAdminUsers();
  };

  window.adminOpenEditShiftModal = function (idPegawai) {
    var u = adminUsersCache.find(function (x) { return x.idPegawai === idPegawai; });
    if (!u) return;
    document.getElementById("shift-modal-title").textContent = "Edit Shift & Jam: " + u.nama + " (" + u.idPegawai + ")";
    document.getElementById("edit-shift-id").value = u.idPegawai;
    document.getElementById("edit-shift-tipe").value = (u.idShift || "R").toUpperCase() === "PSM" ? "PSM" : "R";
    document.getElementById("edit-shift-masuk").value = u.jamMasuk || "08:00";
    document.getElementById("edit-shift-pulang").value = u.jamPulang || "13:00";
    document.getElementById("edit-shift-tol").value = u.toleransiAbsen !== undefined ? u.toleransiAbsen : 30;

    var lokSel = document.getElementById("edit-shift-lokasi");
    var lokList = (adminAppsCache && adminAppsCache.lokasi) || [];
    lokSel.innerHTML = lokList.map(function (l) {
      var sel = String(l.nama_lokasi || "").toUpperCase() === String(u.namaLokasi || "").toUpperCase() ? " selected" : "";
      return '<option value="' + escapeHtml(l.nama_lokasi) + '"' + sel + ">" + escapeHtml(l.nama_lokasi) + " (Radius " + l.radius_meter + "m)</option>";
    }).join("");

    var modalEl = document.getElementById("editShiftModal");
    if (modalEl && window.bootstrap) new window.bootstrap.Modal(modalEl).show();
  };

  window.onShiftTipeChange = function () {
    var tipe = document.getElementById("edit-shift-tipe").value;
    if (tipe === "PSM") {
      document.getElementById("edit-shift-masuk").value = "08:00";
      document.getElementById("edit-shift-pulang").value = "08:00";
    } else {
      document.getElementById("edit-shift-masuk").value = "08:00";
      document.getElementById("edit-shift-pulang").value = "13:00";
    }
  };

  window.submitEditShiftPegawai = async function (e) {
    e.preventDefault();
    var idPegawai = document.getElementById("edit-shift-id").value;
    var res = await window.ApiClient.put("/api/admin/users/" + encodeURIComponent(idPegawai), {
      idShift: document.getElementById("edit-shift-tipe").value,
      jamMasuk: document.getElementById("edit-shift-masuk").value,
      jamPulang: document.getElementById("edit-shift-pulang").value,
      toleransiAbsen: Number(document.getElementById("edit-shift-tol").value || 30),
      namaLokasi: document.getElementById("edit-shift-lokasi").value
    });
    showAdminToast(res.success ? "success" : "danger", res.message || "Shift diperbarui");
    if (res.success) {
      var modalEl = document.getElementById("editShiftModal");
      if (modalEl && window.bootstrap) {
        var inst = window.bootstrap.Modal.getInstance(modalEl);
        if (inst) inst.hide();
      }
      window.loadAdminUsers();
    }
  };

  // --------------------------------------------------------------------------
  // TAB 2: INPUT & KELOLA APLIKASI LAIN (MENU, PELAYANAN, EMBED, INFO, JADWAL, GALERI, LOKASI)
  // --------------------------------------------------------------------------

  window.loadAdminApps = async function () {
    try {
      var res = await window.ApiClient.get("/api/admin/apps");
      if (!res || !res.success) return;
      adminAppsCache = res;
      renderAdminAppsTables(res);
    } catch (err) {
      showAdminToast("danger", err.message);
    }
  };

  function renderAdminAppsTables(data) {
    var renderSimple = function (tbodyId, list, type, colsFn, colSpanCount) {
      var el = document.getElementById(tbodyId);
      if (!el) return;
      if (!list || !list.length) {
        el.innerHTML = '<tr><td colspan="' + (colSpanCount || 4) + '" class="text-center text-muted py-2">Belum ada data.</td></tr>';
        return;
      }
      el.innerHTML = list.map(function (it) {
        var rowId = it.id !== undefined ? it.id : it.lokasi_id;
        return "<tr>" + colsFn(it) +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="adminEditAppItem(\'' + type + '\', \'' + escapeHtml(String(rowId)) + '\')" title="Edit / Ganti"><i class="bi bi-pencil"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="adminDeleteAppItem(\'' + type + '\', \'' + escapeHtml(String(rowId)) + '\')" title="Hapus"><i class="bi bi-trash"></i></button>' +
          "</td></tr>";
      }).join("");
    };

    renderSimple("adm-menu-tbody", data.menu, "menu", function (it) {
      return '<td class="fw-semibold"><i class="bi ' + sanitizeIconClass(it.ikon) + ' me-1"></i>' + escapeHtml(it.nama_menu) + '</td>' +
        '<td class="small text-truncate" style="max-width:210px;"><a href="' + sanitizeUrl(it.link_url) + '" target="_blank">' + escapeHtml(it.link_url) + "</a></td>" +
        '<td class="text-center">' + it.urutan + "</td>";
    }, 4);

    renderSimple("adm-pelayanan-tbody", data.pelayanan, "pelayanan", function (it) {
      return '<td class="fw-semibold"><i class="bi ' + sanitizeIconClass(it.ikon) + ' me-1"></i>' + escapeHtml(it.nama_aplikasi) + '</td>' +
        '<td class="small text-truncate" style="max-width:210px;"><a href="' + sanitizeUrl(it.link_url) + '" target="_blank">' + escapeHtml(it.link_url) + "</a></td>" +
        '<td class="text-center">' + it.urutan + "</td>";
    }, 4);

    renderSimple("adm-info-tbody", data.info, "info", function (it) {
      var bg = /^#[0-9a-fA-F]{6}$/.test(it.warna_hex || "") ? it.warna_hex : "#0f766e";
      return '<td><span class="badge me-1" style="background:' + bg + ';">' + escapeHtml(it.tag || "Info") + '</span><div class="fw-semibold mt-1">' + escapeHtml(it.judul) + "</div></td>" +
        '<td class="small">' + escapeHtml((it.isi || "").slice(0, 120)) + ((it.isi || "").length > 120 ? "..." : "") + "</td>";
    }, 3);

    renderSimple("adm-galeri-tbody", data.galeri, "galeri", function (it) {
      return '<td class="fw-semibold">' + escapeHtml(it.judul_konten) + (it.deskripsi_singkat ? '<div class="text-muted fw-normal" style="font-size:0.72rem;">' + escapeHtml(it.deskripsi_singkat) + "</div>" : "") + "</td>" +
        '<td class="small text-truncate" style="max-width:200px;"><a href="' + sanitizeUrl(it.link_asli) + '" target="_blank" rel="noopener">' + escapeHtml(it.link_asli) + "</a></td>";
    }, 3);

    renderSimple("adm-tl-tbody", data.jadwalTl, "jadwal-tl", function (it) {
      return '<td class="text-nowrap"><div class="fw-semibold text-success">' + escapeHtml(it.tanggal || "-") + '</div><div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(it.lokasi_unit || "-") + "</div></td>" +
        '<td><div class="fw-semibold">' + escapeHtml(it.kegiatan_tl) + '</div><div class="text-muted" style="font-size:0.72rem;">Petugas: ' + escapeHtml(it.petugas || "-") + "</div></td>";
    }, 3);

    renderSimple("adm-poli-tbody", data.jadwalPoli, "jadwal-poli", function (it) {
      return '<td><div class="fw-semibold text-primary">' + escapeHtml(it.hari_tanggal || "-") + '</div><span class="badge bg-info text-dark">' + escapeHtml(it.poli_pelayanan) + "</span></td>" +
        '<td><div class="fw-semibold">' + escapeHtml(it.petugas_jaga || "-") + '</div><div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(it.shift_waktu || "-") + "</div></td>";
    }, 3);

    var lokTbody = document.getElementById("adm-lokasi-tbody");
    if (lokTbody) {
      lokTbody.innerHTML = (data.lokasi || []).map(function (it) {
        return "<tr>" +
          '<td class="fw-semibold">' + escapeHtml(it.nama_lokasi) + ' <span class="text-muted small">(' + escapeHtml(it.lokasi_id) + ")</span></td>" +
          '<td class="small">' + it.latitude + ", " + it.longitude + "</td>" +
          '<td class="text-center">' + it.radius_meter + " m</td>" +
          '<td class="text-center text-nowrap">' +
            '<button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="adminFillEditLokasi(\'' + escapeHtml(it.lokasi_id) + '\', \'' + escapeHtml(it.nama_lokasi).replace(/'/g, "\\'") + '\', ' + it.latitude + ', ' + it.longitude + ', ' + it.radius_meter + ')"><i class="bi bi-pencil"></i></button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="adminDeleteAppItem(\'lokasi\', \'' + escapeHtml(it.lokasi_id) + '\')"><i class="bi bi-trash"></i></button>' +
          "</td></tr>";
      }).join("") || '<tr><td colspan="4" class="text-center text-muted py-2">Belum ada lokasi.</td></tr>';
    }

    var liburTbody = document.getElementById("adm-libur-tbody");
    if (liburTbody) {
      liburTbody.innerHTML = (data.libur || []).map(function (it) {
        return "<tr>" +
          '<td class="fw-semibold text-nowrap">' + escapeHtml(it.tanggal) + "</td>" +
          "<td>" + escapeHtml(it.keterangan) + "</td>" +
          '<td class="text-center"><button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="adminDeleteAppItem(\'libur\', \'' + escapeHtml(String(it.id)) + '\')"><i class="bi bi-trash"></i></button></td></tr>';
      }).join("") || '<tr><td colspan="3" class="text-center text-muted py-2">Belum ada hari libur nasional.</td></tr>';
    }

    // Isi form Pengaturan Kop, Logo, Kadinkes & Bridge Google Drive e-Kinerja
    var pengMap = {};
    (data.pengaturan || []).forEach(function (p) { pengMap[p.kunci] = p.nilai; });
    var setVal = function (id, val) { var el = document.getElementById(id); if (el) el.value = val || ""; };
    setVal("cfg-logo-pemda", pengMap.LOGO_PEMDA_URL);
    setVal("cfg-logo-pkm", pengMap.LOGO_PUSKESMAS_URL);
    setVal("cfg-nama-pimpinan", pengMap.NAMA_PIMPINAN);
    setVal("cfg-pangkat-pimpinan", pengMap.PANGKAT_PIMPINAN);
    setVal("cfg-nip-pimpinan", pengMap.NIP_PIMPINAN);
    setVal("cfg-atasan-nama", pengMap.ATASAN_PIMPINAN_NAMA || "EDY HARMAINI, SE., M.Si");
    setVal("cfg-atasan-nip", pengMap.ATASAN_PIMPINAN_NIP || "196707211996031004");
    setVal("cfg-atasan-pangkat", pengMap.ATASAN_PIMPINAN_PANGKAT || "Pembina Utama Muda / IV/c");
    setVal("cfg-ekin-bridge-url", pengMap.EKIN_DRIVE_BRIDGE_URL || "");
    setVal("cfg-gas-spt-lapangan", pengMap.GAS_URL_SPT_LAPANGAN || "");
    setVal("cfg-gas-spt-undangan", pengMap.GAS_URL_SPT_UNDANGAN || "");
    setVal("cfg-gas-e-agenda", pengMap.GAS_URL_E_AGENDA || "");
    setVal("cfg-gas-upload-kegiatan", pengMap.GAS_URL_UPLOAD_KEGIATAN || "");
  }

  window.adminFillEditLokasi = function (id, nama, lat, lng, rad) {
    document.getElementById("adm-lok-id").value = id;
    document.getElementById("adm-lok-nama").value = nama;
    document.getElementById("adm-lok-lat").value = lat;
    document.getElementById("adm-lok-lng").value = lng;
    document.getElementById("adm-lok-rad").value = rad;
    document.getElementById("adm-lok-nama").focus();
  };

  window.adminCaptureMyGpsToForm = function () {
    if (!navigator.geolocation) {
      showAdminToast("danger", "Browser tidak mendukung Geolocation GPS.");
      return;
    }
    showAdminToast("info", "Mengambil titik GPS lokasi Anda sekarang...");
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        document.getElementById("adm-lok-lat").value = Number(pos.coords.latitude.toFixed(7));
        document.getElementById("adm-lok-lng").value = Number(pos.coords.longitude.toFixed(7));
        showAdminToast("success", "Koordinat GPS terisi otomatis (Akurasi ±" + Math.round(pos.coords.accuracy) + " m)!");
      },
      function (err) {
        showAdminToast("danger", "Gagal mengambil GPS: " + (err.message || "Izin ditolak"));
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  window.submitAdminPengaturanLogo = async function (e) {
    e.preventDefault();
    var getVal = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var items = [
      { kunci: "LOGO_PEMDA_URL", nilai: getVal("cfg-logo-pemda"), keterangan: "URL Logo Pemda Kab. Sintang (Kiri Kop)" },
      { kunci: "LOGO_PUSKESMAS_URL", nilai: getVal("cfg-logo-pkm"), keterangan: "URL Logo Puskesmas Mensiku (Kanan Kop)" },
      { kunci: "NAMA_PIMPINAN", nilai: getVal("cfg-nama-pimpinan"), keterangan: "Nama pimpinan di rekap" },
      { kunci: "PANGKAT_PIMPINAN", nilai: getVal("cfg-pangkat-pimpinan"), keterangan: "Pangkat/golongan pimpinan" },
      { kunci: "NIP_PIMPINAN", nilai: getVal("cfg-nip-pimpinan"), keterangan: "NIP pimpinan di rekap" },
      { kunci: "ATASAN_PIMPINAN_NAMA", nilai: getVal("cfg-atasan-nama"), keterangan: "Nama Atasan Pejabat Penilai (Kadinkes Kab. Sintang)" },
      { kunci: "ATASAN_PIMPINAN_NIP", nilai: getVal("cfg-atasan-nip"), keterangan: "NIP Atasan Pejabat Penilai" },
      { kunci: "ATASAN_PIMPINAN_PANGKAT", nilai: getVal("cfg-atasan-pangkat"), keterangan: "Pangkat/Gol Ruang Atasan Pejabat Penilai" },
      { kunci: "EKIN_DRIVE_BRIDGE_URL", nilai: getVal("cfg-ekin-bridge-url"), keterangan: "URL Bridge Web App GAS Upload Bukti Dukung Google Drive" },
      { kunci: "GAS_URL_SPT_LAPANGAN", nilai: getVal("cfg-gas-spt-lapangan"), keterangan: "URL Web App GAS SPT & SPD Lapangan" },
      { kunci: "GAS_URL_SPT_UNDANGAN", nilai: getVal("cfg-gas-spt-undangan"), keterangan: "URL Web App GAS SPT & SPD Khusus Undangan" },
      { kunci: "GAS_URL_E_AGENDA", nilai: getVal("cfg-gas-e-agenda"), keterangan: "URL Web App GAS E-Agenda Surat, Dokumen & SKD" },
      { kunci: "GAS_URL_UPLOAD_KEGIATAN", nilai: getVal("cfg-gas-upload-kegiatan"), keterangan: "URL Web App GAS Upload Dokumentasi Kegiatan & BOK" }
    ];
    var res = await window.ApiClient.put("/api/admin/pengaturan", { items: items });
    showAdminToast(res.success ? "success" : "danger", res.message || "Pengaturan Kop, SKP & Drive disimpan!");
  };

  window.adminHandleUploadFotoModal = function (ev) {
    var file = ev.target && ev.target.files && ev.target.files[0];
    if (!file) return;
    var st = document.getElementById("fp-foto-status");
    if (st) st.textContent = "Mengompres foto...";
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 480;
        var w = img.width, h = img.height;
        if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
        var canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        var dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        var hid = document.getElementById("fp-link-foto");
        if (hid) hid.value = dataUrl;
        var prev = document.getElementById("fp-foto-preview");
        if (prev) prev.src = dataUrl;
        if (st) st.innerHTML = '<span class="text-success fw-semibold">Foto siap disimpan (klik Simpan Data Pegawai).</span>';
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    ev.target.value = "";
  };

  window.adminResetAppForm = function (type) {
    var form = document.getElementById("adm-form-" + type);
    if (form) form.reset();
    var idMap = {
      menu: ["adm-menu-id", "adm-menu-btn", "+ Tambah Menu"],
      pelayanan: ["adm-pelayanan-id", "adm-pelayanan-btn", "+ Tambah Pelayanan"],
      info: ["adm-info-id", "adm-info-btn", "+ Info Tim"],
      galeri: ["adm-galeri-id", "adm-galeri-btn", "+ Video TV"],
      "jadwal-tl": ["adm-tl-id", "adm-tl-btn", "+ TL"],
      "jadwal-poli": ["adm-poli-id", "adm-poli-btn", "+ Poli"]
    };
    var cfg = idMap[type];
    if (cfg) {
      var idEl = document.getElementById(cfg[0]);
      if (idEl) idEl.value = "";
      var btnEl = document.getElementById(cfg[1]);
      if (btnEl) btnEl.textContent = cfg[2];
    }
  };

  window.adminEditAppItem = function (type, id) {
    if (!adminAppsCache) return;
    var listMap = {
      menu: adminAppsCache.menu,
      pelayanan: adminAppsCache.pelayanan,
      info: adminAppsCache.info,
      galeri: adminAppsCache.galeri,
      "jadwal-tl": adminAppsCache.jadwalTl,
      "jadwal-poli": adminAppsCache.jadwalPoli
    };
    var list = listMap[type] || [];
    var it = list.find(function (x) { return String(x.id) === String(id); });
    if (!it) return;

    var setV = function (elId, val) { var el = document.getElementById(elId); if (el) el.value = val == null ? "" : String(val); };
    if (type === "menu") {
      setV("adm-menu-id", it.id); setV("adm-menu-nama", it.nama_menu); setV("adm-menu-url", it.link_url);
      setV("adm-menu-ikon", it.ikon); setV("adm-menu-urutan", it.urutan);
      document.getElementById("adm-menu-btn").textContent = "Update Menu";
      document.getElementById("adm-menu-nama").focus();
    } else if (type === "pelayanan") {
      setV("adm-pelayanan-id", it.id); setV("adm-pelayanan-nama", it.nama_aplikasi); setV("adm-pelayanan-url", it.link_url);
      setV("adm-pelayanan-ikon", it.ikon); setV("adm-pelayanan-urutan", it.urutan);
      document.getElementById("adm-pelayanan-btn").textContent = "Update Pelayanan";
      document.getElementById("adm-pelayanan-nama").focus();
    } else if (type === "info") {
      setV("adm-info-id", it.id); setV("adm-info-tag", it.tag); setV("adm-info-judul", it.judul);
      setV("adm-info-isi", it.isi);
      setV("adm-info-warna", /^#[0-9a-fA-F]{6}$/.test(it.warna_hex || "") ? it.warna_hex : "#0f766e");
      document.getElementById("adm-info-btn").textContent = "Update Info";
      document.getElementById("adm-info-judul").focus();
    } else if (type === "galeri") {
      setV("adm-galeri-id", it.id); setV("adm-galeri-judul", it.judul_konten);
      setV("adm-galeri-url", it.link_asli); setV("adm-galeri-desk", it.deskripsi_singkat);
      document.getElementById("adm-galeri-btn").textContent = "Update Video";
      document.getElementById("adm-galeri-judul").focus();
    } else if (type === "jadwal-tl") {
      setV("adm-tl-id", it.id); setV("adm-tl-tanggal", it.tanggal); setV("adm-tl-kegiatan", it.kegiatan_tl);
      setV("adm-tl-lokasi", it.lokasi_unit); setV("adm-tl-petugas", it.petugas);
      document.getElementById("adm-tl-btn").textContent = "Update TL";
      document.getElementById("adm-tl-kegiatan").focus();
    } else if (type === "jadwal-poli") {
      setV("adm-poli-id", it.id); setV("adm-poli-hari", it.hari_tanggal); setV("adm-poli-nama", it.poli_pelayanan);
      setV("adm-poli-shift", it.shift_waktu); setV("adm-poli-petugas", it.petugas_jaga);
      document.getElementById("adm-poli-btn").textContent = "Update Poli";
      document.getElementById("adm-poli-nama").focus();
    }
  };

  window.submitAdminAppItem = async function (e, type) {
    e.preventDefault();
    var form = e.target;
    var fd = new FormData(form);
    var payload = {};
    fd.forEach(function (v, k) { payload[k] = v; });

    var editId = String(payload.id || "").trim();
    delete payload.id;
    var res = (editId && type !== "lokasi" && type !== "libur")
      ? await window.ApiClient.put("/api/admin/apps/" + type + "/" + encodeURIComponent(editId), payload)
      : await window.ApiClient.post("/api/admin/apps/" + type, payload);
    showAdminToast(res.success ? "success" : "danger", res.message || "Tersimpan");
    if (res.success) {
      if (type === "lokasi") {
        form.reset();
        var idEl = document.getElementById("adm-lok-id");
        if (idEl) idEl.value = "";
      } else if (type === "libur") {
        form.reset();
      } else {
        window.adminResetAppForm(type);
      }
      await window.loadAdminApps();
      if (type === "menu" && typeof loadMenuAplikasi === "function") loadMenuAplikasi();
      if (type === "pelayanan" && typeof loadAplikasiPelayanan === "function") loadAplikasiPelayanan(true);
      if ((type === "info" || type === "jadwal-tl" || type === "jadwal-poli") && typeof loadPapanDanJadwal === "function") loadPapanDanJadwal(true);
      if (type === "galeri" && typeof loadGaleriMedia === "function") loadGaleriMedia(true);
    }
  };

  window.adminDeleteAppItem = async function (type, id) {
    if (!confirm("Hapus item ini dari database Cloudflare D1?")) return;
    var res = await window.ApiClient.del("/api/admin/apps/" + type + "/" + encodeURIComponent(id));
    showAdminToast(res.success ? "success" : "danger", res.message || "Terhapus");
    if (res.success) {
      await window.loadAdminApps();
      if (type === "menu" && typeof loadMenuAplikasi === "function") loadMenuAplikasi();
      if (type === "pelayanan" && typeof loadAplikasiPelayanan === "function") loadAplikasiPelayanan(true);
      if ((type === "info" || type === "jadwal-tl" || type === "jadwal-poli") && typeof loadPapanDanJadwal === "function") loadPapanDanJadwal(true);
      if (type === "galeri" && typeof loadGaleriMedia === "function") loadGaleriMedia(true);
    }
  };

  // --------------------------------------------------------------------------
  // TAB 3: LOG ERROR ABSEN
  // --------------------------------------------------------------------------

  window.loadAdminErrorLogs = async function () {
    var tbody = document.getElementById("adm-error-tbody");
    var summaryEl = document.getElementById("adm-error-summary");
    if (!tbody) return;

    var kode = (document.getElementById("adm-err-filter-kode") && document.getElementById("adm-err-filter-kode").value) || "";
    var status = (document.getElementById("adm-err-filter-status") && document.getElementById("adm-err-filter-status").value) || "";

    try {
      var res = await window.ApiClient.get(
        "/api/admin/error-logs?kode=" + encodeURIComponent(kode) + "&status=" + encodeURIComponent(status)
      );
      if (summaryEl) {
        var sum = (res && res.summaryByCode) || [];
        summaryEl.innerHTML = sum.length
          ? sum.map(function (s) {
              return '<span class="badge bg-danger-subtle text-danger-emphasis border px-2 py-1">' + escapeHtml(s.kode_error) + ": <strong>" + s.jumlah + "</strong></span>";
            }).join(" ")
          : '<span class="badge bg-success-subtle text-success-emphasis border">Belum ada error absen tercatat</span>';
      }

      var items = (res && res.items) || [];
      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Tidak ada log error absen sesuai filter.</td></tr>';
        return;
      }

      tbody.innerHTML = items.map(function (it) {
        var stBadge = it.status_tindak_lanjut === "Selesai" ? "bg-success" : it.status_tindak_lanjut === "Ditinjau" ? "bg-info text-dark" : "bg-danger";
        return (
          "<tr>" +
            '<td class="small text-nowrap">' + escapeHtml((it.timestamp_iso || "").replace("T", " ").slice(0, 19)) + "</td>" +
            '<td class="small fw-semibold">' + escapeHtml(it.nama_pegawai || it.id_pegawai || "-") + '<div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(it.id_pegawai) + " &bull; " + escapeHtml(it.jenis_absen || "-") + "</div></td>" +
            '<td><span class="badge bg-danger">' + escapeHtml(it.kode_error) + '</span> <span class="badge bg-light text-dark border">' + escapeHtml(it.sumber) + "</span></td>" +
            '<td class="small">' + escapeHtml(it.pesan_error) + (it.catatan_admin ? '<div class="text-primary mt-1">Catatan: ' + escapeHtml(it.catatan_admin) + "</div>" : "") + "</td>" +
            '<td class="small text-nowrap">Jarak: ' + it.jarak_meter + "m<br>Acc: " + it.akurasi_gps + "m</td>" +
            '<td><span class="badge ' + stBadge + '">' + escapeHtml(it.status_tindak_lanjut) + "</span></td>" +
            '<td class="text-nowrap"><button type="button" class="btn btn-outline-success btn-sm py-0 px-2" onclick="adminMarkErrorLog(' + it.id + ')"><i class="bi bi-check2-circle"></i></button></td>' +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-danger text-center py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.adminMarkErrorLog = async function (id) {
    var catatan = prompt("Catatan tindak lanjut Admin (opsional):", "Sudah dibantu verifikasi / edukasi GPS");
    if (catatan === null) return;
    var res = await window.ApiClient.put("/api/admin/error-logs/" + id, {
      statusTindakLanjut: "Selesai",
      catatanAdmin: catatan
    });
    showAdminToast(res.success ? "success" : "danger", res.message || "Diperbarui");
    if (res.success) window.loadAdminErrorLogs();
  };

  // --------------------------------------------------------------------------
  // TAB 4: VERIFIKASI KENDALA ABSEN
  // --------------------------------------------------------------------------

  window.loadAdminKendala = async function () {
    var tbody = document.getElementById("adm-kendala-tbody");
    if (!tbody) return;
    try {
      var res = await window.ApiClient.get("/api/presensi/kendala");
      var items = (res && res.items) || [];
      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">Belum ada laporan kendala absen.</td></tr>';
        return;
      }
      tbody.innerHTML = items.map(function (k) {
        var stBadge = k.status_proses === "Disetujui" ? "bg-success" : k.status_proses === "Ditolak" ? "bg-danger" : "bg-warning text-dark";
        var actions = k.status_proses === "Menunggu"
          ? '<button type="button" class="btn btn-success btn-sm py-0 px-2 me-1" onclick="adminProsesKendala(' + k.id + ', \'Disetujui\')">Setujui</button>' +
            '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="adminProsesKendala(' + k.id + ', \'Ditolak\')">Tolak</button>'
          : '<span class="text-muted small">' + escapeHtml(k.diproses_oleh || "Selesai") + "</span>";
        return (
          "<tr>" +
            '<td class="text-nowrap">' + escapeHtml(k.tanggal_kejadian) + "</td>" +
            '<td class="fw-semibold">' + escapeHtml(k.nama_tampil || k.id_pegawai) + '<div class="text-muted" style="font-size:0.7rem;">' + escapeHtml(k.id_pegawai) + "</div></td>" +
            "<td>" + escapeHtml(k.jenis_kendala) + "</td>" +
            '<td class="small">' + escapeHtml(k.keterangan || "-") + "</td>" +
            '<td><span class="badge ' + stBadge + '">' + escapeHtml(k.status_proses) + "</span></td>" +
            '<td class="text-nowrap">' + actions + "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-danger text-center py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.adminProsesKendala = async function (id, keputusan) {
    if (!confirm(keputusan === "Disetujui" ? "Setujui kendala ini dan buat absen masuk/pulang susulan otomatis?" : "Tolak laporan kendala ini?")) return;
    var res = await window.ApiClient.post("/api/admin/kendala/" + id + "/proses", { keputusan: keputusan });
    showAdminToast(res.success ? "success" : "danger", res.message || "Diproses");
    if (res.success) window.loadAdminKendala();
  };

  // --------------------------------------------------------------------------
  // TAB KHUSUS: PERSETUJUAN PERANGKAT HP (ANTI-TITIP HP)
  // --------------------------------------------------------------------------

  window.loadAdminDevices = async function () {
    var tbody = document.getElementById("adm-devices-tbody");
    var sumEl = document.getElementById("adm-dev-summary");
    var badgeEl = document.getElementById("adm-dev-pending-badge");
    var toggleEl = document.getElementById("adm-dev-wajib-toggle");
    if (!tbody) return;
    try {
      var res = await window.ApiClient.get("/api/admin/devices");
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat perangkat");
      var items = res.items || [];
      var s = res.summary || { total: 0, pending: 0, approved: 0, rejected: 0 };

      if (toggleEl) toggleEl.checked = res.wajibApproval !== false;
      if (badgeEl) {
        badgeEl.textContent = String(s.pending || 0);
        badgeEl.classList.toggle("d-none", !(s.pending > 0));
      }
      if (sumEl) {
        sumEl.innerHTML =
          '<div class="col-6 col-md-3"><div class="p-2 rounded border bg-light text-center"><div class="small text-muted">Total HP</div><div class="fw-bold fs-5">' + s.total + "</div></div></div>" +
          '<div class="col-6 col-md-3"><div class="p-2 rounded border bg-warning-subtle text-center"><div class="small text-warning-emphasis">Menunggu Approval</div><div class="fw-bold fs-5 text-warning-emphasis">' + s.pending + "</div></div></div>" +
          '<div class="col-6 col-md-3"><div class="p-2 rounded border bg-success-subtle text-center"><div class="small text-success-emphasis">Disetujui</div><div class="fw-bold fs-5 text-success">' + s.approved + "</div></div></div>" +
          '<div class="col-6 col-md-3"><div class="p-2 rounded border bg-danger-subtle text-center"><div class="small text-danger-emphasis">Ditolak</div><div class="fw-bold fs-5 text-danger">' + s.rejected + "</div></div></div>";
      }

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">Belum ada perangkat HP yang mendaftar. Saat pegawai login di APK v3.0 atau PWA iPhone, kode perangkatnya akan muncul di sini.</td></tr>';
        return;
      }

      tbody.innerHTML = items.map(function (d) {
        var stCls = d.status === "APPROVED" ? "bg-success" : d.status === "REJECTED" ? "bg-danger" : "bg-warning text-dark";
        var stLbl = d.status === "APPROVED" ? "Disetujui" : d.status === "REJECTED" ? "Ditolak" : "Menunggu";
        var hpDigits = String(d.noHp || "").replace(/[^0-9]/g, "");
        if (hpDigits.indexOf("0") === 0) hpDigits = "62" + hpDigits.slice(1);
        var waLink = hpDigits.length >= 10
          ? '<a href="https://wa.me/' + hpDigits + '" target="_blank" rel="noopener" class="btn btn-outline-success btn-sm py-0 px-2 mt-1"><i class="bi bi-whatsapp me-1"></i>' + escapeHtml(d.noHp) + "</a>"
          : '<span class="text-muted">' + escapeHtml(d.noHp || "-") + "</span>";

        return (
          "<tr>" +
            '<td><div class="fw-bold">' + escapeHtml(d.namaPegawai) + ' <span class="badge bg-light text-dark border">' + escapeHtml(d.idPegawai) + "</span></div>" +
            '<div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(d.jabatan) + " &bull; " + escapeHtml(d.unitPenempatan) + "</div></td>" +
            '<td>' + waLink + "</td>" +
            '<td><div class="font-monospace fw-bold text-primary">' + escapeHtml(d.deviceId) + '</div><div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(d.platform) + " &bull; " + escapeHtml(d.deviceName) + "</div></td>" +
            '<td class="text-center"><span class="badge ' + stCls + '">' + stLbl + "</span>" + (d.approvedBy ? '<div class="text-muted" style="font-size:0.68rem;">oleh ' + escapeHtml(d.approvedBy) + "</div>" : "") + "</td>" +
            '<td class="small text-muted">Ajuan: ' + escapeHtml((d.requestedAt || "").replace("T", " ").slice(0, 16)) + '<br>Aktif: ' + escapeHtml((d.lastSeenAt || "").replace("T", " ").slice(0, 16)) + "</td>" +
            '<td class="text-center text-nowrap">' +
              (d.status !== "APPROVED" ? '<button type="button" class="btn btn-success btn-sm py-0 px-2 me-1" onclick="adminSetDeviceStatus(\'' + escapeHtml(d.idPegawai) + '\', \'APPROVED\')" title="Setujui HP ini"><i class="bi bi-check-lg"></i> Setujui</button>' : "") +
              (d.status !== "REJECTED" ? '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2 me-1" onclick="adminSetDeviceStatus(\'' + escapeHtml(d.idPegawai) + '\', \'REJECTED\')" title="Tolak / Blokir HP"><i class="bi bi-x-lg"></i></button>' : "") +
              '<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" onclick="adminResetDevice(\'' + escapeHtml(d.idPegawai) + '\', \'' + escapeHtml(d.namaPegawai).replace(/'/g, "\\'") + '\')" title="Reset / Lepas Ikatan HP (untuk ganti HP baru)"><i class="bi bi-arrow-repeat"></i></button>' +
            "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-danger text-center py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.adminSetDeviceStatus = async function (idPegawai, status) {
    var catatan = "";
    if (status === "REJECTED") {
      catatan = prompt("Alasan penolakan perangkat (opsional):") || "";
    }
    var res = await window.ApiClient.post("/api/admin/devices/" + encodeURIComponent(idPegawai) + "/status", {
      status: status,
      catatanAdmin: catatan
    });
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) window.loadAdminDevices();
  };

  window.adminResetDevice = async function (idPegawai, nama) {
    if (!confirm("Reset ikatan perangkat milik " + nama + "? Pegawai bisa mendaftarkan HP baru setelah di-reset.")) return;
    var res = await window.ApiClient.del("/api/admin/devices/" + encodeURIComponent(idPegawai));
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) window.loadAdminDevices();
  };

  window.toggleWajibApprovalPerangkat = async function (checked) {
    var val = checked ? "YA" : "TIDAK";
    var res = await window.ApiClient.put("/api/admin/pengaturan", { WAJIB_APPROVAL_PERANGKAT: val });
    showAdminToast(res.success ? "success" : "danger", checked ? "Mode Wajib Persetujuan Perangkat HP DIAKTIFKAN (Anti-Titip HP)." : "Mode Wajib Persetujuan Perangkat HP DINONAKTIFKAN.");
  };

  // --------------------------------------------------------------------------
  // TAB KHUSUS: LOG PRESENSI SEMUA STAF (ADMIN BISA FILTER & HAPUS DARI D1)
  // --------------------------------------------------------------------------

  window.loadAdminPresensiLogs = async function () {
    var tbody = document.getElementById("adm-presensi-tbody");
    var bulanEl = document.getElementById("adm-prs-bulan");
    var tglEl = document.getElementById("adm-prs-tanggal");
    var jenisEl = document.getElementById("adm-prs-jenis");
    var qEl = document.getElementById("adm-prs-q");
    var metaEl = document.getElementById("adm-prs-meta");
    if (!tbody) return;

    if (bulanEl && !bulanEl.value) {
      var now = new Date();
      bulanEl.value = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    }

    var params = [];
    if (tglEl && tglEl.value) params.push("tanggal=" + encodeURIComponent(tglEl.value));
    else if (bulanEl && bulanEl.value) params.push("bulan=" + encodeURIComponent(bulanEl.value));
    if (jenisEl && jenisEl.value) params.push("jenis=" + encodeURIComponent(jenisEl.value));
    if (qEl && qEl.value.trim()) params.push("q=" + encodeURIComponent(qEl.value.trim()));

    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Memuat log presensi dari Cloudflare D1...</td></tr>';
    var checkAll = document.getElementById("adm-prs-checkall");
    if (checkAll) checkAll.checked = false;
    updateAdminPresensiBulkBtn();

    window.loadAdminStorageStats();
    try {
      var res = await window.ApiClient.get("/api/admin/presensi" + (params.length ? "?" + params.join("&") : ""));
      if (!res || !res.success) throw new Error((res && res.message) || "Gagal memuat log presensi");
      var items = res.items || [];
      if (metaEl) metaEl.textContent = "Menampilkan " + items.length + " baris log presensi (maks. 400 terbaru)";

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada log presensi pada filter yang dipilih.</td></tr>';
        return;
      }

      tbody.innerHTML = items.map(function (r) {
        var jCls =
          r.jenis === "Absen Masuk" ? "bg-success" :
          r.jenis === "Absen Pulang" ? "bg-primary" :
          r.jenis === "Tugas Luar" || r.jenis === "Dinas Luar" ? "bg-info text-dark" :
          r.jenis === "Sakit" ? "bg-danger" : "bg-warning text-dark";
        var fotoBtn = r.fotoUrl
          ? '<button type="button" class="btn btn-outline-info btn-sm py-0 px-2 me-1" onclick="openSelfieModal(\'' +
            escapeHtml(r.fotoUrl).replace(/'/g, "\\'") + '\', \'' +
            escapeHtml(r.nama).replace(/'/g, "\\'") + '\', \'' +
            escapeHtml(r.jenis + " • " + r.tanggal + " " + r.jam).replace(/'/g, "\\'") + '\')" title="Lihat Selfie"><i class="bi bi-image"></i></button>'
          : "";
        return (
          "<tr>" +
            '<td class="text-center"><input type="checkbox" class="adm-prs-chk" value="' + escapeHtml(r.idPresensi) + '" onchange="updateAdminPresensiBulkBtn()"></td>' +
            '<td class="text-nowrap"><div class="fw-bold">' + escapeHtml(r.tanggal) + '</div><div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(r.jam) + ' WIB &bull; <code>' + escapeHtml(r.idPresensi) + "</code></div></td>" +
            '<td><div class="fw-semibold">' + escapeHtml(r.nama) + '</div><div class="text-muted" style="font-size:0.72rem;">' + escapeHtml(r.idPegawai) + "</div></td>" +
            '<td class="text-center"><span class="badge ' + jCls + '">' + escapeHtml(r.jenis) + "</span></td>" +
            '<td class="small">' + escapeHtml(r.statusLokasi) + (r.jarakMeter ? ' <span class="text-primary fw-semibold">(' + r.jarakMeter + " m)</span>" : "") + "</td>" +
            '<td class="small">' + escapeHtml(r.keterangan || "-") + "</td>" +
            '<td class="text-center text-nowrap">' +
              fotoBtn +
              '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="adminDeletePresensi(\'' + escapeHtml(r.idPresensi) + '\', \'' + escapeHtml(r.nama + " - " + r.jenis + " (" + r.tanggal + ")").replace(/'/g, "\\'") + '\')" title="Hapus log ini"><i class="bi bi-trash3"></i></button>' +
            "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-danger text-center py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };

  window.toggleAllAdminPresensiCheck = function (checked) {
    document.querySelectorAll(".adm-prs-chk").forEach(function (el) { el.checked = checked; });
    updateAdminPresensiBulkBtn();
  };

  window.updateAdminPresensiBulkBtn = function () {
    var checked = document.querySelectorAll(".adm-prs-chk:checked");
    var btn = document.getElementById("btn-adm-prs-bulkdel");
    var cnt = document.getElementById("adm-prs-sel-count");
    if (cnt) cnt.textContent = String(checked.length);
    if (btn) btn.classList.toggle("d-none", checked.length === 0);
  };

  window.adminDeletePresensi = async function (idPresensi, label) {
    if (!confirm("Hapus permanen log presensi ini dari Cloudflare D1?\n\n" + label)) return;
    var res = await window.ApiClient.del("/api/admin/presensi/" + encodeURIComponent(idPresensi));
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) window.loadAdminPresensiLogs();
  };


  window.loadAdminStorageStats = async function () {
    var infoEl = document.getElementById("adm-storage-info");
    var migBtn = document.getElementById("btn-adm-migrate-r2");
    if (!infoEl) return;
    try {
      var res = await window.ApiClient.get("/api/admin/storage-stats");
      if (!res || !res.success) return;
      var modeBadge = res.r2Enabled
        ? '<span class="badge bg-success me-1">Cloudflare R2 Aktif (10 GB)</span>'
        : '<span class="badge bg-info text-dark me-1">D1 Terkompresi (Auto-Retensi ' + res.retensiHari + ' Hr)</span>';
      infoEl.innerHTML =
        modeBadge +
        ' <strong>' + res.totalRows + '</strong> log absen &bull; <strong>' + res.totalWithPhoto +
        '</strong> foto selfie (D1: <strong>' + res.d1PhotoMb + ' MB</strong>' +
        (res.r2PhotoCount > 0 ? ' | R2: <strong>' + res.r2PhotoCount + '</strong> foto' : '') +
        ') &bull; &gt;30 hr: <strong>' + res.older30Count + '</strong> foto';
      if (migBtn) {
        migBtn.classList.toggle("d-none", !(res.r2Enabled && res.d1PhotoCount > 0));
      }
    } catch (e) {}
  };

  window.adminCleanupSelfiePhotos = async function (days) {
    if (!confirm("Bersihkan file foto selfie yang lebih lama dari " + days + " hari?\n\nCatatan: Seluruh data riwayat absensi (tanggal, jam masuk/pulang, GPS, keterlambatan, matriks & laporan PDF) TETAP 100% UTUH. Hanya file gambar selfie lama yang dikosongkan agar memori hemat.")) {
      return;
    }
    try {
      var res = await window.ApiClient.post("/api/admin/presensi/cleanup-photos", { olderThanDays: days });
      showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
      if (res.success) {
        window.loadAdminStorageStats();
        window.loadAdminPresensiLogs();
      }
    } catch (err) {
      showAdminToast("danger", err.message || "Gagal membersihkan foto");
    }
  };

  window.adminMigratePhotosToR2 = async function () {
    if (!confirm("Pindahkan foto selfie dari database D1 ke penyimpanan Cloudflare R2 (hingga 40 foto per batch)?")) return;
    try {
      var res = await window.ApiClient.post("/api/admin/presensi/migrate-r2", { batchSize: 40 });
      showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
      if (res.success) {
        window.loadAdminStorageStats();
        window.loadAdminPresensiLogs();
      }
    } catch (err) {
      showAdminToast("danger", err.message || "Gagal migrasi ke R2");
    }
  };

  window.adminBulkDeletePresensi = async function () {
    var ids = Array.from(document.querySelectorAll(".adm-prs-chk:checked")).map(function (el) { return el.value; });
    if (!ids.length) return;
    if (!confirm("Hapus permanen " + ids.length + " baris log presensi terpilih dari Cloudflare D1?")) return;
    var res = await window.ApiClient.post("/api/admin/presensi/bulk-delete", { ids: ids });
    showAdminToast(res.success ? "success" : "danger", res.message || "Selesai");
    if (res.success) window.loadAdminPresensiLogs();
  };

  // --------------------------------------------------------------------------
  // TAB 5: AUDIT LOG ADMIN
  // --------------------------------------------------------------------------

  window.loadAdminAuditLogs = async function () {
    var tbody = document.getElementById("adm-audit-tbody");
    if (!tbody) return;
    try {
      var res = await window.ApiClient.get("/api/admin/audit-logs");
      var items = (res && res.items) || [];
      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">Belum ada catatan aktivitas admin.</td></tr>';
        return;
      }
      tbody.innerHTML = items.map(function (a) {
        return (
          "<tr>" +
            '<td class="small text-nowrap">' + escapeHtml((a.timestamp_iso || "").replace("T", " ").slice(0, 19)) + "</td>" +
            '<td class="small fw-semibold">' + escapeHtml(a.actor_nama) + " (" + escapeHtml(a.actor_id) + ")</td>" +
            '<td><span class="badge bg-secondary">' + escapeHtml(a.aksi) + "</span></td>" +
            '<td class="small">' + escapeHtml(a.detail) + "</td>" +
          "</tr>"
        );
      }).join("");
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-danger text-center py-3">' + escapeHtml(err.message) + "</td></tr>";
    }
  };
})();
