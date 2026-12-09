/**
 * Konfigurasi Aplikasi SPMB Yayasan Ar Rahmah Yosowilangun
 * Tahun Ajaran 2027/2028
 */
const CONFIG = {
  // Tempelkan URL Web App Google Apps Script di sini setelah deploy.
  // Biarkan kosong ("") untuk menjalankan Mode Demo Lokal (localStorage) dengan data seed otomatis.
  API_URL: 'https://script.google.com/macros/s/AKfycbxGqgjlMsSYmzusK56A8FX0pxdvuzVVHCWMO-ArxGIyXTZQc7B6yvULe3NcZZm9gUiRvQ/exec',

  APP_NAME: 'Yayasan Ar Rahmah Yosowilangun',
  TAHUN_AJARAN: '2027/2028',
  DEFAULT_TAHUN_PENDAFTARAN: '2027',
  SESSION_KEY: 'ar_rahmah_spmb_session',
  DEMO_STORE_KEY: 'ar_rahmah_spmb_demo_db_v2',

  // 5 Jenjang Tetap (sesuai database)
  JENJANG_LIST: [
    { kode: 'KBTK', nama_jenjang: 'KB-TK TAHFIDZ', kuota: 30 },
    { kode: 'KBIT', nama_jenjang: 'KBIT (Kelompok Bermain Islam Terpadu)', kuota: 30 },
    { kode: 'TKIT', nama_jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)', kuota: 50 },
    { kode: 'SDIT', nama_jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', kuota: 90 },
    { kode: 'SMPIT', nama_jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', kuota: 60 }
  ],

  // Jenjang yang tidak memiliki input NISN
  NO_NISN_JENJANG: [
    'KB-TK TAHFIDZ',
    'KBIT (Kelompok Bermain Islam Terpadu)'
  ]
};

const Helpers = {
  escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatTanggalIndo(dateStr) {
    if (!dateStr) return '-';
    const clean = String(dateStr).substring(0, 10);
    const parts = clean.split('-');
    if (parts.length !== 3) return String(dateStr);
    const bulan = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const mIdx = parseInt(parts[1], 10) - 1;
    const dNum = parseInt(parts[2], 10);
    if (mIdx < 0 || mIdx > 11 || isNaN(dNum)) return clean;
    return `${dNum} ${bulan[mIdx]} ${parts[0]}`;
  },

  parseManualDate(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';

    let year, month, day;
    const isoMatch = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    const dmyMatch = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);

    if (isoMatch) {
      year = parseInt(isoMatch[1], 10);
      month = parseInt(isoMatch[2], 10);
      day = parseInt(isoMatch[3], 10);
    } else if (dmyMatch) {
      day = parseInt(dmyMatch[1], 10);
      month = parseInt(dmyMatch[2], 10);
      year = parseInt(dmyMatch[3], 10);
    } else {
      return '';
    }

    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1950 || year > 2035) {
      return '';
    }

    const d = new Date(year, month - 1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
      return '';
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  },

  formatDateTime(dtStr) {
    if (!dtStr) return '-';
    const s = String(dtStr).trim();
    const parts = s.split(' ');
    const tgl = this.formatTanggalIndo(parts[0]);
    return parts[1] ? `${tgl}, ${parts[1].substring(0, 5)} WIB` : tgl;
  },

  requiresNisn(jenjang) {
    return Boolean(jenjang) && !CONFIG.NO_NISN_JENJANG.includes(jenjang);
  },

  getPendaftarYear(pendaftar) {
    if (!pendaftar) return this.DEFAULT_TAHUN_PENDAFTARAN || CONFIG.DEFAULT_TAHUN_PENDAFTARAN;
    const explicit = String(pendaftar.tahun_pendaftaran || '').trim();
    if (/^\d{4}$/.test(explicit)) return explicit;
    const tgl = String(pendaftar.tanggal_daftar || '').trim();
    const match = tgl.match(/^(\d{4})/);
    return match ? match[1] : CONFIG.DEFAULT_TAHUN_PENDAFTARAN;
  },

  computeJenjangStats(jenjangList, pendaftarList, tahunFilter = '') {
    const cleanTahun = String(tahunFilter || '').trim();
    const scopedPendaftar = cleanTahun
      ? pendaftarList.filter((p) => this.getPendaftarYear(p) === cleanTahun)
      : pendaftarList;
    const totalSemuaPendaftar = scopedPendaftar.length;

    return jenjangList.map((j) => {
      const items = scopedPendaftar.filter((p) => p.jenjang === j.nama_jenjang);
      const diterima = items.filter((p) => p.status === 'Diterima').length;
      const ditolak = items.filter((p) => p.status === 'Ditolak').length;
      const diproses = items.filter((p) => p.status === 'Diproses').length;
      const kuota = Number(j.kuota) || 0;
      const sisaKuota = Math.max(0, kuota - diterima);
      const persenKuotaTerisi = kuota > 0 ? Math.min(100, Math.round((diterima / kuota) * 100)) : 0;
      const persenDariTotalPendaftar = totalSemuaPendaftar > 0
        ? Math.round((items.length / totalSemuaPendaftar) * 100)
        : 0;

      return {
        kode: j.kode,
        nama_jenjang: j.nama_jenjang,
        kuota,
        total_pendaftar: items.length,
        diterima,
        ditolak,
        diproses,
        sisa_kuota: sisaKuota,
        persen_kuota_terisi: persenKuotaTerisi,
        persen_pendaftar: persenDariTotalPendaftar
      };
    });
  },

  getSession() {
    try {
      const raw = sessionStorage.getItem(CONFIG.SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  },

  setSession(user) {
    sessionStorage.setItem(CONFIG.SESSION_KEY, JSON.stringify(user));
  },

  clearSession() {
    sessionStorage.removeItem(CONFIG.SESSION_KEY);
  },

  FLASH_KEY: 'ar_rahmah_spmb_flash',

  setFlash(payload) {
    try {
      sessionStorage.setItem(this.FLASH_KEY, JSON.stringify(payload));
    } catch (_) {}
  },

  consumeFlash() {
    try {
      const raw = sessionStorage.getItem(this.FLASH_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(this.FLASH_KEY);
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  },

  swalAlert({ icon = 'info', title = '', text = '', html = '', timer = 0, showConfirmButton = true } = {}) {
    if (typeof Swal !== 'undefined') {
      const opts = {
        icon,
        title,
        confirmButtonColor: icon === 'error' ? '#dc2626' : '#059669',
        confirmButtonText: 'OK',
        showConfirmButton
      };
      if (html) opts.html = html;
      else opts.text = text;
      if (timer > 0) {
        opts.timer = timer;
        opts.timerProgressBar = true;
      }
      return Swal.fire(opts);
    }
    if (text || title) window.alert(`${title ? title + '\n' : ''}${text}`);
    return Promise.resolve({ isConfirmed: true });
  },

  swalToast({ icon = 'success', title = '', timer = 2600 } = {}) {
    if (typeof Swal !== 'undefined') {
      return Swal.fire({
        toast: true,
        position: 'bottom-end',
        icon,
        title,
        showConfirmButton: false,
        timer,
        timerProgressBar: true
      });
    }
    return Promise.resolve();
  },

  swalLoadingToast(title = 'Memproses ke database...') {
    if (typeof Swal !== 'undefined') {
      return Swal.fire({
        toast: true,
        position: 'bottom-end',
        title,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });
    }
    return Promise.resolve();
  },

  async swalConfirm({ title = 'Konfirmasi', text = '', confirmText = 'Ya, Lanjutkan', cancelText = 'Batal', danger = false } = {}) {
    if (typeof Swal !== 'undefined') {
      const res = await Swal.fire({
        icon: 'warning',
        title,
        text,
        showCancelButton: true,
        confirmButtonColor: danger ? '#dc2626' : '#059669',
        cancelButtonColor: '#6b7280',
        confirmButtonText: confirmText,
        cancelButtonText: cancelText,
        reverseButtons: true
      });
      return Boolean(res.isConfirmed);
    }
    return window.confirm(`${title}\n${text}`);
  }
};
