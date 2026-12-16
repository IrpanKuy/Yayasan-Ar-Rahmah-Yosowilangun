/**
 * Logika Dashboard & RBAC SPMB Yayasan Ar Rahmah Yosowilangun
 * Role:
 * 1. Pemimpin Utama -> Akses seluruh 5 menu
 * 2. Pemimpin -> Akses Data Pendaftar & Data Jenjang (Read-Only)
 * 3. Admin -> Tanpa Sidebar, hanya akses Data Pendaftar sesuai jenjangnya
 */
document.addEventListener('DOMContentLoaded', () => {
  const session = Helpers.getSession();
  if (!session) {
    window.location.replace('../login/');
    return;
  }

  state.user = session;
  initRoleUI();
  bindEvents();

  const flash = Helpers.consumeFlash();
  const initialSuccessText = flash?.toast && flash.title
    ? `${flash.title} — Data berhasil dimuat`
    : 'Data dashboard berhasil dimuat';
  if (flash && !flash.toast) {
    Helpers.swalAlert({ icon: flash.icon || 'success', title: flash.title || '', text: flash.text || '' });
  }

  loadDashboardData(!(flash && !flash.toast), {
    loadingText: 'Mengambil data dari server...',
    successText: initialSuccessText
  });
});

const state = {
  user: null,
  pendaftar: [],
  jenjang: [],
  users: [],
  activeTab: 'pendaftar',
  tahun: CONFIG.DEFAULT_TAHUN_PENDAFTARAN
};

const mutationQueue = {
  items: [],
  running: false,
  currentLabel: ''
};

function updateQueueToast() {
  if (!mutationQueue.running) return;
  const pending = mutationQueue.items.length;
  const label = pending > 0
    ? `${mutationQueue.currentLabel} (${pending} antrean menunggu)`
    : mutationQueue.currentLabel;
  Helpers.swalLoadingToast(label);
}

function enqueueMutation({ key = '', loadingText = 'Memproses...', run, onSuccess, errorTitle = 'Gagal Memproses' }) {
  if (key && mutationQueue.items.some((it) => it.key === key)) {
    Helpers.swalToast({ icon: 'info', title: 'Permintaan ini sudah ada di antrean', timer: 1800 });
    return;
  }

  mutationQueue.items.push({ key, loadingText, run, onSuccess, errorTitle });

  if (mutationQueue.running) {
    updateQueueToast();
    return;
  }

  processMutationQueue();
}

async function processMutationQueue() {
  if (mutationQueue.running) return;
  mutationQueue.running = true;
  let lastSuccessMsg = '';
  let hadError = false;

  try {
    while (mutationQueue.items.length > 0) {
      const task = mutationQueue.items.shift();
      mutationQueue.currentLabel = task.loadingText;
      updateQueueToast();

      try {
        const res = await task.run();
        if (!res || res.status !== 'success') {
          hadError = true;
          Helpers.swalToast({
            icon: 'error',
            title: res?.message || task.errorTitle,
            timer: 3200
          });
        } else {
          if (typeof task.onSuccess === 'function') {
            lastSuccessMsg = task.onSuccess(res) || res.message || 'Berhasil disimpan';
          } else {
            lastSuccessMsg = res.message || 'Berhasil disimpan';
          }
          // Jika masih ada antrean berikutnya, tampilkan singkat di toast berikutnya; jika terakhir, sinkronkan penuh nanti
          if (mutationQueue.items.length > 0) {
            Helpers.swalToast({ icon: 'success', title: lastSuccessMsg, timer: 1400 });
          }
        }
      } catch (err) {
        hadError = true;
        Helpers.swalToast({
          icon: 'error',
          title: 'Gagal terhubung ke server Spreadsheet',
          timer: 3200
        });
      }
    }

    await loadDashboardData(false);
    if (!hadError && lastSuccessMsg) {
      Helpers.swalToast({ icon: 'success', title: lastSuccessMsg, timer: 2600 });
    }
  } finally {
    mutationQueue.running = false;
    mutationQueue.currentLabel = '';
  }
}

const TAB_META = {
  pendaftar: { title: 'Data Pendaftar', subtitle: 'Daftar calon peserta didik dan verifikasi penerimaan' },
  jenjang: { title: 'Data Jenjang & Kuota', subtitle: 'Overview persentase pendaftar dan sisa kuota 5 jenjang' },
  admin: { title: 'Akun Admin', subtitle: 'Kelola akun admin per jenjang pendidikan' },
  pemimpin: { title: 'Akun Pemimpin', subtitle: 'Kelola akun pemimpin dengan akses lihat (read-only)' },
  pengaturan: { title: 'Pengaturan', subtitle: 'Ubah nama, username, dan password Pemimpin Utama' }
};

function initRoleUI() {
  const role = String(state.user.role || '').trim();
  const shell = document.getElementById('dashShell');
  const adminInlineLogo = document.getElementById('adminInlineLogo');

  const roleLabel = role === 'Admin' ? `Admin • ${state.user.jenjang}` : role;
  document.getElementById('userDisplayName').textContent = state.user.name;
  document.getElementById('userRoleLabel').textContent = roleLabel;

  const sidebarNameEl = document.getElementById('sidebarUserName');
  const sidebarRoleEl = document.getElementById('sidebarUserRole');
  const sidebarAvatarEl = document.getElementById('sidebarUserAvatar');
  const topbarAvatarEl = document.getElementById('topbarUserAvatar');
  if (sidebarNameEl) sidebarNameEl.textContent = state.user.name;
  if (sidebarRoleEl) sidebarRoleEl.textContent = roleLabel;
  const initials = String(state.user.name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'U';
  if (sidebarAvatarEl) sidebarAvatarEl.textContent = initials;
  if (topbarAvatarEl) topbarAvatarEl.textContent = initials;

  const filterJenjang = document.getElementById('filterJenjang');
  if (role === 'Admin') {
    // Admin hanya akses 1 menu: hilangkan sidebar sepenuhnya
    shell.classList.add('no-sidebar');
    adminInlineLogo?.classList.remove('hidden');

    // Kunci & sembunyikan filter jenjang karena data sudah terfilter jenjang admin
    if (filterJenjang) {
      filterJenjang.value = state.user.jenjang;
      filterJenjang.classList.add('hidden');
    }
  } else {
    shell.classList.remove('no-sidebar');
    adminInlineLogo?.classList.add('hidden');
    filterJenjang?.classList.remove('hidden');
    document.querySelectorAll('#sidebarNav .nav-item').forEach((btn) => {
      const allowed = (btn.dataset.roles || '').split(',').map((s) => s.trim());
      btn.classList.toggle('hidden', !allowed.includes(role));
    });
  }

  // Hanya Pemimpin biasa (Read-Only) yang disembunyikan kolom Aksi dan input Tahun Pendaftaran;
  // Pemimpin Utama tetap memiliki input Tahun Pendaftaran.
  const isPemimpinBiasa = role === 'Pemimpin';
  document.getElementById('thPendaftarAksi')?.classList.toggle('hidden', isPemimpinBiasa);
  document.getElementById('thJenjangAksi')?.classList.toggle('hidden', isPemimpinBiasa);
  document.getElementById('filterTahun')?.classList.toggle('hidden', isPemimpinBiasa);
  document.querySelector('#tab-jenjang .jenjang-year-bar')?.classList.toggle('hidden', isPemimpinBiasa);
  if (isPemimpinBiasa) {
    state.tahun = CONFIG.DEFAULT_TAHUN_PENDAFTARAN;
  }

  const bannerRoleEl = document.getElementById('bannerRolePill');
  if (bannerRoleEl) {
    bannerRoleEl.textContent = role === 'Pemimpin' ? 'Pemimpin (Read-Only)' : roleLabel;
  }
  updateBannerYearPill();
  syncFilterActiveStyles();
}

function updateBannerYearPill() {
  const el = document.getElementById('bannerYearPill');
  if (!el) return;
  const tahun = String(state.tahun || '').trim();
  el.textContent = tahun ? `Tahun ${tahun}` : 'Semua Tahun';
}

function getKuotaTone(persenTerisi, sisaKuota) {
  if (sisaKuota <= 0 || persenTerisi >= 100) return 'full';
  if (persenTerisi >= 75) return 'warn';
  return 'safe';
}

function splitJenjangTitle(namaJenjang) {
  const raw = String(namaJenjang || '').trim();
  const match = raw.match(/^([^(]+)\(([^)]+)\)$/);
  if (match) {
    return { title: match[1].trim(), subtitle: match[2].trim() };
  }
  if (raw === 'KB-TK TAHFIDZ') {
    return { title: 'KB-TK TAHFIDZ', subtitle: 'Program Tahfidz Usia Dini' };
  }
  return { title: raw, subtitle: '' };
}

function syncFilterActiveStyles() {
  ['filterSearch', 'filterJenjang', 'filterStatus', 'filterGender'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('filter-active', String(el.value || '').trim() !== '');
  });
  const fTahun = document.getElementById('filterTahun');
  if (fTahun) {
    const val = String(fTahun.value || '').trim();
    fTahun.classList.toggle('filter-active', val !== '' && val !== CONFIG.DEFAULT_TAHUN_PENDAFTARAN);
  }
}

function bindEvents() {
  // Navigasi Sidebar
  document.querySelectorAll('#sidebarNav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
      closeMobileSidebar();
    });
  });

  // Mobile sidebar
  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.add('open');
    document.getElementById('sidebarBackdrop')?.classList.add('open');
  });
  document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

  // Topbar & Sidebar logout actions
  const handleLogout = async () => {
    const pendingCount = mutationQueue.items.length + (mutationQueue.running ? 1 : 0);
    const confirmText = pendingCount > 0
      ? `Masih ada ${pendingCount} proses penyimpanan berjalan. Tetap keluar?`
      : 'Anda akan keluar dari sesi portal pengelola.';
    const ok = await Helpers.swalConfirm({
      title: 'Keluar dari Dashboard?',
      text: confirmText,
      confirmText: 'Ya, Keluar',
      cancelText: 'Batal',
      danger: true
    });
    if (!ok) return;

    Helpers.swalLoadingToast('Mengakhiri sesi...');
    try {
      await ApiClient.request('logout', {}, 'POST');
    } catch (_) {}
    Helpers.clearSession();
    Helpers.setFlash({
      icon: 'success',
      title: 'Berhasil Logout',
      text: 'Anda telah keluar dari dashboard dengan aman.'
    });
    window.location.replace('../login/');
  };
  document.getElementById('refreshBtn')?.addEventListener('click', () =>
    loadDashboardData(true, {
      loadingText: 'Memuat ulang data dari server...',
      successText: 'Data berhasil dimuat ulang'
    })
  );
  document.getElementById('logoutBtn')?.addEventListener('click', handleLogout);
  document.getElementById('sidebarLogoutBtn')?.addEventListener('click', handleLogout);

  // Sync filter tahun pendaftaran (Data Pendaftar <-> Data Jenjang)
  const syncTahunFilter = (val) => {
    state.tahun = String(val || '').trim();
    const fTahun = document.getElementById('filterTahun');
    const jTahun = document.getElementById('jenjangFilterTahun');
    if (fTahun && fTahun.value !== state.tahun) fTahun.value = state.tahun;
    if (jTahun && jTahun.value !== state.tahun) jTahun.value = state.tahun;

    updateBannerYearPill();
    syncFilterActiveStyles();
    renderPendaftarStats();
    renderPendaftarTable();
    if (state.user.role === 'Pemimpin Utama' || state.user.role === 'Pemimpin') {
      renderJenjangView();
    }
  };

  ['filterTahun', 'jenjangFilterTahun'].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => syncTahunFilter(el.value));
    el?.addEventListener('change', () => syncTahunFilter(el.value));
  });

  // Filter pendaftar
  ['filterSearch', 'filterJenjang', 'filterStatus', 'filterGender'].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', renderPendaftarTable);
    el?.addEventListener('change', renderPendaftarTable);
  });

  document.getElementById('resetFilterBtn')?.addEventListener('click', () => {
    document.getElementById('filterSearch').value = '';
    if (state.user.role !== 'Admin') {
      document.getElementById('filterJenjang').value = '';
    }
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterGender').value = '';
    syncTahunFilter(CONFIG.DEFAULT_TAHUN_PENDAFTARAN);
  });

  // Tutup modal
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close)?.classList.add('hidden');
    });
  });

  // Submit Keputusan Pendaftar
  document.getElementById('decisionForm')?.addEventListener('submit', submitDecision);

  // Submit Edit Kuota
  document.getElementById('kuotaForm')?.addEventListener('submit', submitKuota);

  // Tombol Tambah Admin & Pemimpin
  document.getElementById('addAdminBtn')?.addEventListener('click', () => openUserModal('Admin'));
  document.getElementById('addPemimpinBtn')?.addEventListener('click', () => openUserModal('Pemimpin'));
  document.getElementById('userForm')?.addEventListener('submit', submitUserForm);

  // Submit Pengaturan Pemimpin Utama
  document.getElementById('settingsForm')?.addEventListener('submit', submitSettingsForm);
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('open');
}

function switchTab(tab) {
  if (state.user.role === 'Admin' && tab !== 'pendaftar') return;
  if (state.user.role === 'Pemimpin' && !['pendaftar', 'jenjang'].includes(tab)) return;

  state.activeTab = tab;
  document.querySelectorAll('#sidebarNav .nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== `tab-${tab}`);
  });

  const meta = TAB_META[tab] || TAB_META.pendaftar;
  document.getElementById('pageTitle').textContent = meta.title;
  document.getElementById('pageSubtitle').textContent =
    tab === 'pendaftar' && state.user.role === 'Admin'
      ? `Menampilkan khusus pendaftar jenjang ${state.user.jenjang}`
      : meta.subtitle;
}

function showDashAlert(msg, type = 'success') {
  return Helpers.swalToast({
    icon: type === 'error' ? 'error' : 'success',
    title: msg
  });
}

async function loadDashboardData(showToast = false, toastOpts = {}) {
  const loadingText = toastOpts.loadingText || 'Mengambil data dari server...';
  const successText = toastOpts.successText || 'Data berhasil dimuat';
  if (showToast) {
    Helpers.swalLoadingToast(loadingText);
  }
  try {
    const res = await ApiClient.request('getDashboardData', {}, 'POST');
    if (res.code === 'UNAUTHORIZED') {
      await Helpers.swalAlert({
        icon: 'warning',
        title: 'Sesi Berakhir',
        text: 'Sesi Anda tidak valid atau telah berubah. Silakan login kembali.'
      });
      Helpers.clearSession();
      window.location.replace('../login/');
      return;
    }
    if (res.status !== 'success') {
      showDashAlert(res.message || 'Gagal memuat data dashboard.', 'error');
      return;
    }

    state.pendaftar = Array.isArray(res.pendaftar) ? res.pendaftar : [];
    state.jenjang = Array.isArray(res.jenjang) ? res.jenjang : [];
    state.users = Array.isArray(res.users) ? res.users : [];

    renderPendaftarStats();
    renderPendaftarTable();

    if (state.user.role === 'Pemimpin Utama' || state.user.role === 'Pemimpin') {
      renderJenjangView();
    }

    if (state.user.role === 'Pemimpin Utama') {
      renderAdminTable();
      renderPemimpinTable();
      fillSettingsForm();
    }

    if (showToast) {
      Helpers.swalToast({ icon: 'success', title: successText });
    }
  } catch (err) {
    showDashAlert('Terjadi gangguan koneksi saat mengambil data dashboard.', 'error');
  }
}

/* ==================== TAB 1: DATA PENDAFTAR ==================== */

function getScopedPendaftarByYear() {
  const tahun = String(state.tahun || '').trim();
  if (!tahun) return state.pendaftar;
  return state.pendaftar.filter((p) => Helpers.getPendaftarYear(p) === tahun);
}

function renderPendaftarStats() {
  const grid = document.getElementById('pendaftarStatsGrid');
  if (!grid) return;

  const tahun = String(state.tahun || '').trim();
  const scoped = getScopedPendaftarByYear();
  const total = scoped.length;
  const diterima = scoped.filter((p) => p.status === 'Diterima').length;
  const ditolak = scoped.filter((p) => p.status === 'Ditolak').length;
  const diproses = scoped.filter((p) => p.status === 'Diproses').length;
  const scopeLabel = tahun ? `Tahun ${Helpers.escapeHtml(tahun)}` : 'Semua tahun';

  grid.innerHTML = `
    <div class="stat-card stat-card--total">
      <div class="stat-label"><span class="stat-dot"></span>Total Pendaftar</div>
      <div class="stat-value">${total}</div>
      <div class="stat-sub">${state.user.role === 'Admin' ? Helpers.escapeHtml(state.user.jenjang) : 'Seluruh jenjang'} &bull; ${scopeLabel}</div>
    </div>
    <div class="stat-card stat-card--pending">
      <div class="stat-label"><span class="stat-dot"></span>Sedang Diproses</div>
      <div class="stat-value">${diproses}</div>
      <div class="stat-sub">Menunggu verifikasi (${scopeLabel})</div>
    </div>
    <div class="stat-card stat-card--success">
      <div class="stat-label"><span class="stat-dot"></span>Diterima</div>
      <div class="stat-value">${diterima}</div>
      <div class="stat-sub">Lolos seleksi (${scopeLabel})</div>
    </div>
    <div class="stat-card stat-card--danger">
      <div class="stat-label"><span class="stat-dot"></span>Ditolak</div>
      <div class="stat-value">${ditolak}</div>
      <div class="stat-sub">Tidak lolos seleksi (${scopeLabel})</div>
    </div>
  `;
}

function renderPendaftarTable() {
  syncFilterActiveStyles();
  const tbody = document.getElementById('pendaftarTableBody');
  const countBadge = document.getElementById('pendaftarCountBadge');
  if (!tbody) return;

  const q = (document.getElementById('filterSearch')?.value || '').trim().toLowerCase();
  const fTahun = String(state.tahun || '').trim();
  const fJenjang = document.getElementById('filterJenjang')?.value || '';
  const fStatus = document.getElementById('filterStatus')?.value || '';
  const fGender = document.getElementById('filterGender')?.value || '';

  const filtered = state.pendaftar.filter((p) => {
    if (state.user.role === 'Admin' && p.jenjang !== state.user.jenjang) return false;
    if (fTahun && Helpers.getPendaftarYear(p) !== fTahun) return false;
    if (fJenjang && p.jenjang !== fJenjang) return false;
    if (fStatus && p.status !== fStatus) return false;
    if (fGender && p.gender !== fGender) return false;
    if (q) {
      const hay = `${p.id} ${p.nama} ${p.nisn} ${p.tempat_lahir} ${p.jenjang}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (countBadge) {
    countBadge.className = 'badge badge-info';
    countBadge.textContent = fTahun ? `${filtered.length} Data (${fTahun})` : `${filtered.length} Data`;
  }

  const isReadOnly = state.user.role === 'Pemimpin';

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${isReadOnly ? 10 : 11}" style="text-align:center; color:var(--muted); padding:24px;">Tidak ada data pendaftar yang sesuai filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((p) => {
      const badgeClass =
        p.status === 'Diterima'
          ? 'badge-success'
          : p.status === 'Ditolak'
            ? 'badge-danger'
            : 'badge-warning';
      const tahunVal = Helpers.getPendaftarYear(p);

      const canDecide =
        state.user.role === 'Pemimpin Utama' ||
        (state.user.role === 'Admin' && p.status === 'Diproses');

      const aksiCell = isReadOnly
        ? ''
        : canDecide
          ? `<td>
              <div class="action-group">
                <button type="button" class="btn btn-success btn-sm" onclick="openDecisionModal('${Helpers.escapeHtml(p.id)}', 'Diterima')">Terima</button>
                <button type="button" class="btn btn-danger btn-sm" onclick="openDecisionModal('${Helpers.escapeHtml(p.id)}', 'Ditolak')">Tolak</button>
              </div>
            </td>`
          : `<td>
              <span class="badge badge-neutral" title="Status sudah diputuskan. Hanya Pemimpin Utama yang dapat mengubah kembali.">Terkunci</span>
            </td>`;

      return `
        <tr>
          <td>
            <strong>${Helpers.escapeHtml(p.id)}</strong><br />
            <small style="color:var(--muted);">${Helpers.escapeHtml(p.tanggal_daftar || '-')}</small>
          </td>
          <td><span class="badge badge-neutral">${Helpers.escapeHtml(tahunVal)}</span></td>
          <td><strong>${Helpers.escapeHtml(p.nama)}</strong></td>
          <td>${Helpers.escapeHtml(p.jenjang)}</td>
          <td>${p.nisn ? Helpers.escapeHtml(p.nisn) : '<span style="color:var(--muted);">-</span>'}</td>
          <td>${Helpers.escapeHtml(p.gender)}</td>
          <td>Anak ke-${p.anak_ke} dari ${p.jumlah_saudara}</td>
          <td>${Helpers.escapeHtml(p.tempat_lahir)}, ${Helpers.formatTanggalIndo(p.tanggal_lahir)}</td>
          <td><span class="badge ${badgeClass}">${Helpers.escapeHtml(p.status)}</span></td>
          <td>
            ${p.catatan ? `<div>${Helpers.escapeHtml(p.catatan)}</div>` : '<span style="color:var(--muted);">-</span>'}
            ${p.diproses_oleh ? `<small style="color:var(--primary-mid); font-weight:600;">Oleh: ${Helpers.escapeHtml(p.diproses_oleh)}</small>` : ''}
          </td>
          ${aksiCell}
        </tr>
      `;
    })
    .join('');
}

window.openDecisionModal = function (id, status) {
  if (state.user.role === 'Pemimpin') return;
  const item = state.pendaftar.find((p) => p.id === id);
  if (!item) return;

  if (state.user.role === 'Admin' && item.status !== 'Diproses') {
    Helpers.swalAlert({
      icon: 'warning',
      title: 'Status Sudah Terkunci',
      text: `Status Ananda ${item.nama} sudah "${item.status}". Hanya Pemimpin Utama yang dapat mengubah status setelah diproses.`
    });
    return;
  }

  document.getElementById('decId').value = item.id;
  document.getElementById('decStatus').value = status;
  document.getElementById('decisionModalTitle').textContent =
    status === 'Diterima' ? 'Terima Calon Peserta Didik' : 'Tolak Calon Peserta Didik';
  document.getElementById('decTargetText').innerHTML =
    `Ananda <strong>${Helpers.escapeHtml(item.nama)}</strong> (${Helpers.escapeHtml(item.jenjang)}) akan ditandai sebagai <strong>${status}</strong>.`;
  document.getElementById('decCatatan').value = item.catatan || '';
  document.getElementById('decActorName').textContent = state.user.name;

  const submitBtn = document.getElementById('decSubmitBtn');
  submitBtn.className = status === 'Diterima' ? 'btn btn-success' : 'btn btn-danger';
  submitBtn.textContent = status === 'Diterima' ? 'Konfirmasi Terima' : 'Konfirmasi Tolak';

  document.getElementById('decisionModal').classList.remove('hidden');
};

async function submitDecision(e) {
  e.preventDefault();
  const id = document.getElementById('decId').value;
  const status = document.getElementById('decStatus').value;
  const catatan = document.getElementById('decCatatan').value.trim();

  document.getElementById('decisionModal').classList.add('hidden');
  const item = state.pendaftar.find((p) => p.id === id);
  const shortName = item ? item.nama : id;

  enqueueMutation({
    key: `decision:${id}`,
    loadingText: `Menyimpan status ${status} (${shortName})...`,
    errorTitle: 'Gagal memperbarui status pendaftar',
    run: () => ApiClient.request('updatePendaftarStatus', { id, status, catatan }, 'POST'),
    onSuccess: (res) => {
      if (item && res.data) {
        item.status = res.data.status || status;
        item.catatan = res.data.catatan ?? catatan;
        item.diproses_oleh = res.data.diproses_oleh || state.user.name;
        item.tanggal_diproses = res.data.tanggal_diproses || item.tanggal_diproses;
        renderPendaftarStats();
        renderPendaftarTable();
        if (state.user.role === 'Pemimpin Utama' || state.user.role === 'Pemimpin') {
          renderJenjangView();
        }
      }
      return `${shortName} ditandai ${status}`;
    }
  });
}

/* ==================== TAB 2: DATA JENJANG & OVERVIEW ==================== */

function renderJenjangView() {
  const tahun = String(state.tahun || '').trim();
  const scoped = getScopedPendaftarByYear();
  const stats = Helpers.computeJenjangStats(state.jenjang, state.pendaftar, tahun);
  const summaryGrid = document.getElementById('jenjangSummaryGrid');
  const cardsWrap = document.getElementById('jenjangOverviewCards');
  const tbody = document.getElementById('jenjangTableBody');
  const isPemimpinUtama = state.user.role === 'Pemimpin Utama';

  const totalKuota = stats.reduce((s, j) => s + j.kuota, 0);
  const totalDiterima = stats.reduce((s, j) => s + j.diterima, 0);
  const totalSisa = stats.reduce((s, j) => s + j.sisa_kuota, 0);
  const totalPendaftar = scoped.length;
  const scopeLabel = tahun ? `Tahun ${Helpers.escapeHtml(tahun)}` : 'Semua tahun';

  if (summaryGrid) {
    summaryGrid.innerHTML = `
      <div class="stat-card stat-card--total">
        <div class="stat-label"><span class="stat-dot"></span>Total Kuota Yayasan</div>
        <div class="stat-value">${totalKuota}</div>
        <div class="stat-sub">5 jenjang pendidikan tetap</div>
      </div>
      <div class="stat-card stat-card--info">
        <div class="stat-label"><span class="stat-dot"></span>Total Pendaftar Masuk</div>
        <div class="stat-value">${totalPendaftar}</div>
        <div class="stat-sub">Seluruh jenjang &bull; ${scopeLabel}</div>
      </div>
      <div class="stat-card stat-card--success">
        <div class="stat-label"><span class="stat-dot"></span>Total Diterima</div>
        <div class="stat-value">${totalDiterima}</div>
        <div class="stat-sub">${totalKuota > 0 ? Math.round((totalDiterima / totalKuota) * 100) : 0}% kuota terisi (${scopeLabel})</div>
      </div>
      <div class="stat-card ${totalSisa === 0 ? 'stat-card--danger' : 'stat-card--pending'}">
        <div class="stat-label"><span class="stat-dot"></span>Total Sisa Kuota</div>
        <div class="stat-value">${totalSisa}</div>
        <div class="stat-sub">Kursi tersedia (${scopeLabel})</div>
      </div>
    `;
  }

  if (cardsWrap) {
    cardsWrap.innerHTML = stats
      .map((j) => {
        const tone = getKuotaTone(j.persen_kuota_terisi, j.sisa_kuota);
        const badgeCls = tone === 'full' ? 'badge-danger' : tone === 'warn' ? 'badge-warning' : 'badge-success';
        const label = splitJenjangTitle(j.nama_jenjang);
        return `
        <div class="jenjang-card jenjang-card--${tone}">
          <div class="jenjang-card-top">
            <div class="jenjang-card-heading">
              <h3>${Helpers.escapeHtml(label.title)}</h3>
              ${label.subtitle ? `<span class="jenjang-card-sub">${Helpers.escapeHtml(label.subtitle)}</span>` : ''}
            </div>
            <span class="badge ${badgeCls}">${j.persen_pendaftar}% Pendaftar</span>
          </div>
          <div class="jenjang-card-body">
            <div class="progress-head">
              <span>Kuota terisi</span>
              <strong>${j.persen_kuota_terisi}%</strong>
            </div>
            <div class="progress-track" title="Terisi ${j.persen_kuota_terisi}% dari kuota">
              <div class="progress-fill" style="width:${j.persen_kuota_terisi}%"></div>
            </div>
            <div class="jenjang-metrics">
              <div class="jenjang-metric-chip"><span>Pendaftar</span><strong>${j.total_pendaftar} (${j.persen_pendaftar}%)</strong></div>
              <div class="jenjang-metric-chip"><span>Diterima</span><strong style="color:var(--success);">${j.diterima}</strong></div>
              <div class="jenjang-metric-chip"><span>Kuota</span><strong>${j.kuota}</strong></div>
              <div class="jenjang-metric-chip"><span>Sisa Kuota</span><strong style="color:${j.sisa_kuota === 0 ? 'var(--danger)' : '#0f3a5d'};">${j.sisa_kuota}</strong></div>
            </div>
          </div>
        </div>
      `;
      })
      .join('');
  }

  if (tbody) {
    tbody.innerHTML = stats
      .map((j) => {
        const tone = getKuotaTone(j.persen_kuota_terisi, j.sisa_kuota);
        const sisaBadge = tone === 'full' ? 'badge-danger' : tone === 'warn' ? 'badge-warning' : 'badge-info';
        return `
        <tr>
          <td><span class="badge badge-neutral">${Helpers.escapeHtml(j.kode)}</span></td>
          <td><strong>${Helpers.escapeHtml(j.nama_jenjang)}</strong></td>
          <td><strong>${j.kuota}</strong></td>
          <td>${j.total_pendaftar}</td>
          <td><span class="badge badge-neutral">${j.persen_pendaftar}%</span></td>
          <td><span class="badge badge-success">${j.diterima}</span></td>
          <td><span class="badge ${sisaBadge}">${j.sisa_kuota}</span></td>
          ${isPemimpinUtama ? `<td><button type="button" class="btn btn-primary btn-sm" onclick="openKuotaModal('${Helpers.escapeHtml(j.kode)}')">Edit Kuota</button></td>` : ''}
        </tr>
      `;
      })
      .join('');
  }
}

window.openKuotaModal = function (kode) {
  const item = state.jenjang.find((j) => j.kode === kode);
  if (!item) return;
  document.getElementById('kuotaKode').value = item.kode;
  document.getElementById('kuotaNamaJenjang').value = item.nama_jenjang;
  document.getElementById('kuotaNilai').value = item.kuota;
  document.getElementById('kuotaModal').classList.remove('hidden');
};

async function submitKuota(e) {
  e.preventDefault();
  const kode = document.getElementById('kuotaKode').value;
  const kuota = parseInt(document.getElementById('kuotaNilai').value, 10);

  document.getElementById('kuotaModal').classList.add('hidden');
  enqueueMutation({
    key: `kuota:${kode}`,
    loadingText: `Menyimpan kuota jenjang ${kode}...`,
    errorTitle: 'Gagal memperbarui kuota jenjang',
    run: () => ApiClient.request('updateJenjangKuota', { kode, kuota }, 'POST'),
    onSuccess: () => `Kuota ${kode} diperbarui menjadi ${kuota} kursi`
  });
}

/* ==================== TAB 3 & 4: AKUN ADMIN & AKUN PEMIMPIN ==================== */

function renderAdminTable() {
  const tbody = document.getElementById('adminTableBody');
  if (!tbody) return;
  const admins = state.users.filter((u) => u.role === 'Admin');

  if (admins.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--muted);">Belum ada akun Admin.</td></tr>';
    return;
  }

  tbody.innerHTML = admins
    .map((u) => `
      <tr>
        <td><span class="badge badge-neutral">${Helpers.escapeHtml(u.id)}</span></td>
        <td><strong>${Helpers.escapeHtml(u.name)}</strong></td>
        <td><code>${Helpers.escapeHtml(u.username)}</code></td>
        <td><span class="badge badge-info">${Helpers.escapeHtml(u.jenjang)}</span></td>
        <td>
          <div class="action-group">
            <button type="button" class="btn btn-outline btn-sm" onclick="openUserModal('Admin', '${Helpers.escapeHtml(u.id)}')">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteUserAccount('${Helpers.escapeHtml(u.id)}', '${Helpers.escapeHtml(u.name)}')">Hapus</button>
          </div>
        </td>
      </tr>
    `)
    .join('');
}

function renderPemimpinTable() {
  const tbody = document.getElementById('pemimpinTableBody');
  if (!tbody) return;
  const leaders = state.users.filter((u) => u.role === 'Pemimpin');

  if (leaders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--muted);">Belum ada akun Pemimpin.</td></tr>';
    return;
  }

  tbody.innerHTML = leaders
    .map((u) => `
      <tr>
        <td><span class="badge badge-neutral">${Helpers.escapeHtml(u.id)}</span></td>
        <td><strong>${Helpers.escapeHtml(u.name)}</strong></td>
        <td><code>${Helpers.escapeHtml(u.username)}</code></td>
        <td><span class="badge badge-warning">Read-Only (Pendaftar &amp; Jenjang)</span></td>
        <td>
          <div class="action-group">
            <button type="button" class="btn btn-outline btn-sm" onclick="openUserModal('Pemimpin', '${Helpers.escapeHtml(u.id)}')">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteUserAccount('${Helpers.escapeHtml(u.id)}', '${Helpers.escapeHtml(u.name)}')">Hapus</button>
          </div>
        </td>
      </tr>
    `)
    .join('');
}

window.openUserModal = function (role, id = '') {
  const existing = id ? state.users.find((u) => u.id === id) : null;
  document.getElementById('usrId').value = existing ? existing.id : '';
  document.getElementById('usrRole').value = role;
  document.getElementById('usrName').value = existing ? existing.name : '';
  document.getElementById('usrUsername').value = existing ? existing.username : '';
  const pwdInput = document.getElementById('usrPassword');
  const pwdLabel = document.getElementById('usrPasswordLabel');
  if (pwdInput) {
    pwdInput.value = '';
    pwdInput.required = !existing;
    pwdInput.placeholder = existing
      ? 'Kosongkan jika tidak ingin mengubah password'
      : 'Masukkan password baru';
  }
  if (pwdLabel) {
    pwdLabel.textContent = existing ? 'Password Baru (Opsional)' : 'Password';
  }

  const jenjangGroup = document.getElementById('usrJenjangGroup');
  const jenjangSelect = document.getElementById('usrJenjang');
  if (role === 'Admin') {
    jenjangGroup.classList.remove('hidden');
    jenjangSelect.required = true;
    jenjangSelect.value = existing ? existing.jenjang : '';
  } else {
    jenjangGroup.classList.add('hidden');
    jenjangSelect.required = false;
    jenjangSelect.value = '';
  }

  document.getElementById('userModalTitle').textContent = existing
    ? `Edit Akun ${role}`
    : `Tambah Akun ${role}`;

  document.getElementById('userModal').classList.remove('hidden');
};

async function submitUserForm(e) {
  e.preventDefault();
  const id = document.getElementById('usrId').value;
  const role = document.getElementById('usrRole').value;
  const name = document.getElementById('usrName').value.trim();
  const username = document.getElementById('usrUsername').value.trim();
  const password = document.getElementById('usrPassword').value.trim();
  const jenjang = role === 'Admin' ? document.getElementById('usrJenjang').value : 'ALL';

  document.getElementById('userModal').classList.add('hidden');
  enqueueMutation({
    key: id ? `user:${id}` : `user:new:${username}`,
    loadingText: id ? `Memperbarui akun ${name}...` : `Menambahkan akun ${name}...`,
    errorTitle: 'Gagal menyimpan akun',
    run: () => ApiClient.request('saveUser', { id, name, username, password, role, jenjang }, 'POST'),
    onSuccess: (res) => res.message || (id ? 'Akun berhasil diperbarui' : 'Akun baru berhasil ditambahkan')
  });
}

window.deleteUserAccount = async function (id, name) {
  const ok = await Helpers.swalConfirm({
    title: 'Hapus Akun?',
    text: `Akun "${name}" akan dihapus permanen dan tidak bisa digunakan lagi.`,
    confirmText: 'Ya, Hapus',
    cancelText: 'Batal',
    danger: true
  });
  if (!ok) return;

  enqueueMutation({
    key: `deleteUser:${id}`,
    loadingText: `Menghapus akun ${name}...`,
    errorTitle: 'Gagal menghapus akun',
    run: () => ApiClient.request('deleteUser', { id }, 'POST'),
    onSuccess: () => `Akun "${name}" berhasil dihapus`
  });
};

/* ==================== TAB 5: PENGATURAN PEMIMPIN UTAMA ==================== */

function fillSettingsForm() {
  const me = state.users.find((u) => u.id === state.user.id) || state.user;
  document.getElementById('setNama').value = me.name || '';
  document.getElementById('setUsername').value = me.username || '';
  document.getElementById('setPassword').value = '';
}

async function submitSettingsForm(e) {
  e.preventDefault();
  const name = document.getElementById('setNama').value.trim();
  const username = document.getElementById('setUsername').value.trim();
  const password = document.getElementById('setPassword').value.trim();

  enqueueMutation({
    key: 'settings:pemimpin-utama',
    loadingText: 'Menyimpan pengaturan Pemimpin Utama...',
    errorTitle: 'Gagal menyimpan pengaturan',
    run: () => ApiClient.request('updatePemimpinUtama', { name, username, password }, 'POST'),
    onSuccess: (res) => {
      if (res.user) {
        state.user = res.user;
        Helpers.setSession(res.user);
        initRoleUI();
      }
      return 'Pengaturan Pemimpin Utama berhasil disimpan';
    }
  });
}
