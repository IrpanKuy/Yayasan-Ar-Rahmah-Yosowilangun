/**
 * Lapisan komunikasi API (Google Apps Script + Fallback Mode Demo Lokal)
 * Saat CONFIG.API_URL kosong, seluruh operasi membaca/menulis ke localStorage
 * menggunakan struktur, tahun_pendaftaran, dan hashing SHA-256 yang identik dengan code.gs.
 */
const ApiClient = {
  isLive() {
    return Boolean(CONFIG.API_URL && CONFIG.API_URL.trim() !== '');
  },

  async request(action, payload = {}, method = 'POST') {
    if (this.isLive()) {
      return this._fetchLive(action, payload, method);
    }
    return this._handleLocalDemo(action, payload);
  },

  async _fetchLive(action, payload, method) {
    const baseUrl = CONFIG.API_URL.trim();
    if (method === 'GET') {
      const cleanPayload = {};
      Object.keys(payload || {}).forEach((k) => {
        if (payload[k] !== undefined && payload[k] !== null && payload[k] !== '') {
          cleanPayload[k] = payload[k];
        }
      });
      const qs = new URLSearchParams({ action, ...cleanPayload });
      const res = await fetch(`${baseUrl}?${qs.toString()}`, { method: 'GET' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    }

    const session = Helpers.getSession();
    const body = {
      action,
      ...payload,
      auth: session
        ? { id: session.id, username: session.username, token: session.token || '' }
        : null
    };

    // Pakai text/plain agar Google Apps Script tidak memicu CORS preflight
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  /* ==================== HASHING HELPER (SHA-256 SALT) ==================== */

  async _sha256Hex(input) {
    const data = new TextEncoder().encode(String(input));
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  },

  _randomSalt(len = 16) {
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .substring(0, len);
  },

  async _hashPassword(plainPassword, saltOptional = '') {
    const salt = saltOptional || this._randomSalt(16);
    const hex = await this._sha256Hex(`${salt}:${String(plainPassword)}`);
    return `sha256$${salt}$${hex}`;
  },

  async _verifyPassword(plainPassword, storedValue) {
    const stored = String(storedValue || '').trim();
    if (!stored.startsWith('sha256$')) return false;
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const expected = await this._sha256Hex(`${parts[1]}:${String(plainPassword)}`);
    return expected === parts[2];
  },

  /* ==================== LOCAL DEMO STORE ==================== */

  async _getSeedDb() {
    const defaultPwdHash1 = await this._hashPassword('admin123');
    const defaultPwdHash2 = await this._hashPassword('admin123');
    const defaultPwdHash3 = await this._hashPassword('admin123');
    const defaultPwdHash4 = await this._hashPassword('admin123');
    const defaultPwdHash5 = await this._hashPassword('admin123');
    const defaultPwdHash6 = await this._hashPassword('admin123');
    const defaultPwdHash7 = await this._hashPassword('admin123');

    return {
      jenjang: CONFIG.JENJANG_LIST.map((j) => ({ ...j })),
      users: [
        { id: 'USR-001', name: 'Pemimpin Utama Yayasan', username: 'pemimpinutama', password: defaultPwdHash1, role: 'Pemimpin Utama', jenjang: 'ALL' },
        { id: 'USR-002', name: 'Admin KB-TK Tahfidz', username: 'admin_kbtk', password: defaultPwdHash2, role: 'Admin', jenjang: 'KB-TK TAHFIDZ' },
        { id: 'USR-003', name: 'Admin KBIT', username: 'admin_kbit', password: defaultPwdHash3, role: 'Admin', jenjang: 'KBIT (Kelompok Bermain Islam Terpadu)' },
        { id: 'USR-004', name: 'Admin TKIT', username: 'admin_tkit', password: defaultPwdHash4, role: 'Admin', jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)' },
        { id: 'USR-005', name: 'Admin SDIT', username: 'admin_sdit', password: defaultPwdHash5, role: 'Admin', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)' },
        { id: 'USR-006', name: 'Admin SMPIT', username: 'admin_smpit', password: defaultPwdHash6, role: 'Admin', jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)' },
        { id: 'USR-007', name: 'Ustadz Ahmad Fauzi', username: 'pemimpin1', password: defaultPwdHash7, role: 'Pemimpin', jenjang: 'ALL' }
      ],
      pendaftar: [
        { id: 'SPMB-2026-001', tanggal_daftar: '2026-01-10 08:15:00', tahun_pendaftaran: '2026', nama: 'Abdullah Azam', jenjang: 'KB-TK TAHFIDZ', nisn: '', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2021-05-14', status: 'Diterima', catatan: 'Diterima pada gelombang tahun 2026.', diproses_oleh: 'Admin KB-TK Tahfidz', tanggal_diproses: '2026-01-11 09:00:00' },
        { id: 'SPMB-2026-002', tanggal_daftar: '2026-01-12 09:30:00', tahun_pendaftaran: '2026', nama: 'Zahra Kamila Putri', jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)', nisn: '0204589610', gender: 'Perempuan', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2020-08-21', status: 'Diterima', catatan: 'Berkas lengkap tahun ajaran 2026.', diproses_oleh: 'Admin TKIT', tanggal_diproses: '2026-01-13 10:00:00' },
        { id: 'SPMB-2026-003', tanggal_daftar: '2026-01-14 10:20:00', tahun_pendaftaran: '2026', nama: 'Fajar Rizki Pratama', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', nisn: '0188845110', gender: 'Laki-laki', anak_ke: 2, jumlah_saudara: 3, tempat_lahir: 'Lumajang', tanggal_lahir: '2019-04-12', status: 'Diterima', catatan: 'Lulus observasi tahun 2026.', diproses_oleh: 'Admin SDIT', tanggal_diproses: '2026-01-15 11:00:00' },
        { id: 'SPMB-2026-004', tanggal_daftar: '2026-01-15 11:00:00', tahun_pendaftaran: '2026', nama: 'Nadia Safira', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', nisn: '0188845111', gender: 'Perempuan', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Jember', tanggal_lahir: '2019-07-09', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },
        { id: 'SPMB-2026-005', tanggal_daftar: '2026-01-16 13:45:00', tahun_pendaftaran: '2026', nama: 'Luqman Hakim', jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', nisn: '0137723400', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2013-09-18', status: 'Diterima', catatan: 'Lulus seleksi gelombang 2026.', diproses_oleh: 'Admin SMPIT', tanggal_diproses: '2026-01-17 09:30:00' },

        { id: 'SPMB-2027-001', tanggal_daftar: '2027-01-07 08:15:00', tahun_pendaftaran: '2027', nama: 'Muhammad Fatih Al-Ghazali', jenjang: 'KB-TK TAHFIDZ', nisn: '', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2022-05-14', status: 'Diterima', catatan: 'Berkas lengkap dan memenuhi syarat usia tahfidz.', diproses_oleh: 'Admin KB-TK Tahfidz', tanggal_diproses: '2027-01-08 09:00:00' },
        { id: 'SPMB-2027-002', tanggal_daftar: '2027-01-07 09:20:00', tahun_pendaftaran: '2027', nama: 'Aisyah Humaira Zahra', jenjang: 'KB-TK TAHFIDZ', nisn: '', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 3, tempat_lahir: 'Lumajang', tanggal_lahir: '2022-08-21', status: 'Diterima', catatan: 'Lolos observasi kesiapan belajar.', diproses_oleh: 'Pemimpin Utama Yayasan', tanggal_diproses: '2027-01-08 10:15:00' },
        { id: 'SPMB-2027-003', tanggal_daftar: '2027-01-08 10:05:00', tahun_pendaftaran: '2027', nama: 'Zayd Abdurrahman', jenjang: 'KB-TK TAHFIDZ', nisn: '', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 1, tempat_lahir: 'Jember', tanggal_lahir: '2023-01-10', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },

        { id: 'SPMB-2027-004', tanggal_daftar: '2027-01-08 11:30:00', tahun_pendaftaran: '2027', nama: 'Khadijah Azzahra', jenjang: 'KBIT (Kelompok Bermain Islam Terpadu)', nisn: '', gender: 'Perempuan', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2023-04-19', status: 'Diterima', catatan: 'Diterima di kelas Kelompok Bermain A.', diproses_oleh: 'Admin KBIT', tanggal_diproses: '2027-01-09 08:40:00' },
        { id: 'SPMB-2027-005', tanggal_daftar: '2027-01-09 08:50:00', tahun_pendaftaran: '2027', nama: 'Umar Al-Faruq', jenjang: 'KBIT (Kelompok Bermain Islam Terpadu)', nisn: '', gender: 'Laki-laki', anak_ke: 3, jumlah_saudara: 3, tempat_lahir: 'Lumajang', tanggal_lahir: '2023-07-02', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },
        { id: 'SPMB-2027-006', tanggal_daftar: '2027-01-09 13:12:00', tahun_pendaftaran: '2027', nama: 'Nayla Putri Salsabila', jenjang: 'KBIT (Kelompok Bermain Islam Terpadu)', nisn: '', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 2, tempat_lahir: 'Probolinggo', tanggal_lahir: '2024-02-11', status: 'Ditolak', catatan: 'Usia calon peserta didik belum mencukupi batas minimal KBIT.', diproses_oleh: 'Admin KBIT', tanggal_diproses: '2027-01-10 09:10:00' },

        { id: 'SPMB-2027-007', tanggal_daftar: '2027-01-10 07:45:00', tahun_pendaftaran: '2027', nama: 'Hasan Maulana Malik', jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)', nisn: '0214589631', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2021-06-18', status: 'Diterima', catatan: 'Lulus wawancara orang tua dan observasi ananda.', diproses_oleh: 'Admin TKIT', tanggal_diproses: '2027-01-11 10:00:00' },
        { id: 'SPMB-2027-008', tanggal_daftar: '2027-01-10 10:30:00', tahun_pendaftaran: '2027', nama: 'Fatimah Az-Zahro', jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)', nisn: '0214589632', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 4, tempat_lahir: 'Lumajang', tanggal_lahir: '2021-09-25', status: 'Diterima', catatan: 'Diterima di TKIT Kelompok B.', diproses_oleh: 'Admin TKIT', tanggal_diproses: '2027-01-11 10:20:00' },
        { id: 'SPMB-2027-009', tanggal_daftar: '2027-01-11 09:00:00', tahun_pendaftaran: '2027', nama: 'Rayyan Pratama Wijaya', jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)', nisn: '0214589633', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 1, tempat_lahir: 'Malang', tanggal_lahir: '2021-11-03', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },
        { id: 'SPMB-2027-010', tanggal_daftar: '2027-01-11 14:15:00', tahun_pendaftaran: '2027', nama: 'Salma Qonita Rahma', jenjang: 'TKIT (Taman Kanak-Kanak Islam Terpadu)', nisn: '0214589634', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2022-01-15', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },

        { id: 'SPMB-2027-011', tanggal_daftar: '2027-01-12 08:00:00', tahun_pendaftaran: '2027', nama: 'Ahmad Zaki Ramadhan', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', nisn: '0198845120', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 3, tempat_lahir: 'Lumajang', tanggal_lahir: '2020-03-12', status: 'Diterima', catatan: 'Lulus tes kesiapan calistung dasar dan tahfidz.', diproses_oleh: 'Admin SDIT', tanggal_diproses: '2027-01-13 11:00:00' },
        { id: 'SPMB-2027-012', tanggal_daftar: '2027-01-12 09:45:00', tahun_pendaftaran: '2027', nama: 'Hafshah Nurul Hidayah', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', nisn: '0198845121', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2020-05-27', status: 'Diterima', catatan: 'Berkas administrasi dan tes masuk dinyatakan lolos.', diproses_oleh: 'Admin SDIT', tanggal_diproses: '2027-01-13 11:15:00' },
        { id: 'SPMB-2027-013', tanggal_daftar: '2027-01-12 13:20:00', tahun_pendaftaran: '2027', nama: 'Ibrahim Khalilullah', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', nisn: '0198845122', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Jember', tanggal_lahir: '2020-12-08', status: 'Ditolak', catatan: 'Kuota gelombang awal penuh / belum memenuhi syarat usia per Juli 2027.', diproses_oleh: 'Pemimpin Utama Yayasan', tanggal_diproses: '2027-01-13 14:00:00' },
        { id: 'SPMB-2027-014', tanggal_daftar: '2027-01-13 10:10:00', tahun_pendaftaran: '2027', nama: 'Maryam Al-Qibtiyah', jenjang: 'SDIT (Sekolah Dasar Islam Terpadu)', nisn: '0198845123', gender: 'Perempuan', anak_ke: 3, jumlah_saudara: 4, tempat_lahir: 'Lumajang', tanggal_lahir: '2020-07-19', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },

        { id: 'SPMB-2027-015', tanggal_daftar: '2027-01-14 08:30:00', tahun_pendaftaran: '2027', nama: 'Yusuf Mansur Hakim', jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', nisn: '0147723401', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2014-04-05', status: 'Diterima', catatan: "Lulus seleksi akademik, baca Al-Qur'an, dan wawancara.", diproses_oleh: 'Admin SMPIT', tanggal_diproses: '2027-01-15 09:30:00' },
        { id: 'SPMB-2027-016', tanggal_daftar: '2027-01-14 11:05:00', tahun_pendaftaran: '2027', nama: 'Shafira Aulia Rahmawati', jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', nisn: '0147723402', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 3, tempat_lahir: 'Probolinggo', tanggal_lahir: '2014-08-17', status: 'Diterima', catatan: "Nilai tes Al-Qur'an sangat baik.", diproses_oleh: 'Admin SMPIT', tanggal_diproses: '2027-01-15 10:00:00' },
        { id: 'SPMB-2027-017', tanggal_daftar: '2027-01-15 09:40:00', tahun_pendaftaran: '2027', nama: 'Bilal Adz-Dzakwan', jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', nisn: '0147723403', gender: 'Laki-laki', anak_ke: 1, jumlah_saudara: 2, tempat_lahir: 'Lumajang', tanggal_lahir: '2014-10-22', status: 'Diproses', catatan: '', diproses_oleh: '', tanggal_diproses: '' },
        { id: 'SPMB-2027-018', tanggal_daftar: '2027-01-15 14:25:00', tahun_pendaftaran: '2027', nama: 'Rania Kusuma Wardani', jenjang: 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', nisn: '0147723404', gender: 'Perempuan', anak_ke: 2, jumlah_saudara: 2, tempat_lahir: 'Jember', tanggal_lahir: '2015-01-09', status: 'Ditolak', catatan: 'Tidak hadir pada jadwal seleksi wawancara.', diproses_oleh: 'Admin SMPIT', tanggal_diproses: '2027-01-16 10:45:00' }
      ]
    };
  },

  async _loadDb() {
    try {
      const raw = localStorage.getItem(CONFIG.DEMO_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.jenjang) && Array.isArray(parsed.users) && Array.isArray(parsed.pendaftar)) {
          return parsed;
        }
      }
    } catch (_) {}
    const seed = await this._getSeedDb();
    localStorage.setItem(CONFIG.DEMO_STORE_KEY, JSON.stringify(seed));
    return seed;
  },

  _saveDb(db) {
    localStorage.setItem(CONFIG.DEMO_STORE_KEY, JSON.stringify(db));
  },

  _nowFormatted() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  },

  async _handleLocalDemo(action, payload) {
    const db = await this._loadDb();

    if (action === 'getPublicJenjang') {
      const tahun = String(payload.tahun || '').trim();
      const stats = Helpers.computeJenjangStats(db.jenjang, db.pendaftar, tahun);
      return {
        status: 'success',
        tahun: tahun || 'ALL',
        data: stats.map((j) => ({
          kode: j.kode,
          nama_jenjang: j.nama_jenjang,
          penuh: j.sisa_kuota <= 0
        }))
      };
    }

    if (action === 'checkStatus') {
      const cleanNama = String(payload.nama || '').trim().toLowerCase();
      const cleanTgl = String(payload.tanggal_lahir || '').trim().substring(0, 10);
      if (!cleanNama || !cleanTgl) {
        return { status: 'error', message: 'Nama lengkap dan tanggal lahir wajib diisi.' };
      }
      const matches = db.pendaftar.filter(
        (p) => p.nama.trim().toLowerCase() === cleanNama && p.tanggal_lahir === cleanTgl
      );
      if (matches.length === 0) {
        return {
          status: 'not_found',
          message: 'Data pendaftar dengan nama dan tanggal lahir tersebut tidak ditemukan.'
        };
      }
      return { status: 'success', data: matches[matches.length - 1] };
    }

    if (action === 'register') {
      const nama = String(payload.nama || '').trim();
      const jenjang = String(payload.jenjang || '').trim();
      const gender = String(payload.gender || '').trim();
      const anakKe = parseInt(payload.anak_ke, 10);
      const jumlahSaudara = parseInt(payload.jumlah_saudara, 10);
      const tempatLahir = String(payload.tempat_lahir || '').trim();
      const tanggalLahir = String(payload.tanggal_lahir || '').trim().substring(0, 10);
      const tahunPendaftaran = String(payload.tahun_pendaftaran || CONFIG.DEFAULT_TAHUN_PENDAFTARAN).trim();
      let nisn = String(payload.nisn || '').trim();

      if (!nama || !jenjang || !gender || !tempatLahir || !tanggalLahir) {
        return { status: 'error', message: 'Semua kolom wajib harus diisi.' };
      }
      if (gender !== 'Laki-laki' && gender !== 'Perempuan') {
        return { status: 'error', message: 'Jenis kelamin harus Laki-laki atau Perempuan.' };
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir)) {
        return { status: 'error', message: 'Format tanggal lahir tidak valid.' };
      }
      if (!/^\d{4}$/.test(tahunPendaftaran)) {
        return { status: 'error', message: 'Tahun pendaftaran harus berupa 4 digit tahun.' };
      }
      if (isNaN(anakKe) || isNaN(jumlahSaudara) || anakKe < 1 || jumlahSaudara < 1 || anakKe > jumlahSaudara) {
        return { status: 'error', message: 'Data anak ke / jumlah saudara tidak valid.' };
      }
      if (!Helpers.requiresNisn(jenjang)) {
        nisn = '';
      } else if (!/^\d{6,12}$/.test(nisn)) {
        return { status: 'error', message: `NISN wajib berupa angka (6-12 digit) untuk jenjang ${jenjang}.` };
      }

      const jenjangStat = Helpers.computeJenjangStats(db.jenjang, db.pendaftar, tahunPendaftaran)
        .find((j) => j.nama_jenjang === jenjang);
      if (!jenjangStat) {
        return { status: 'error', message: 'Jenjang yang dipilih tidak valid.' };
      }
      if (jenjangStat.sisa_kuota <= 0) {
        return {
          status: 'error',
          message: `Maaf, kuota jenjang ${jenjang} pada tahun ${tahunPendaftaran} sudah penuh.`
        };
      }

      const id = `SPMB-${tahunPendaftaran}-${String(db.pendaftar.length + 1).padStart(3, '0')}`;
      const nowStr = this._nowFormatted();
      const record = {
        id,
        tanggal_daftar: nowStr,
        tahun_pendaftaran: tahunPendaftaran,
        nama,
        jenjang,
        nisn,
        gender,
        anak_ke: anakKe,
        jumlah_saudara: jumlahSaudara,
        tempat_lahir: tempatLahir,
        tanggal_lahir: tanggalLahir,
        status: 'Diproses',
        catatan: '',
        diproses_oleh: '',
        tanggal_diproses: ''
      };
      db.pendaftar.push(record);
      this._saveDb(db);
      return { status: 'success', message: 'Pendaftaran berhasil disimpan.', data: record };
    }

    if (action === 'login') {
      const uname = String(payload.username || '').trim();
      const pwd = String(payload.password || '');
      let matched = null;
      for (const u of db.users) {
        if (u.username === uname && (await this._verifyPassword(pwd, u.password))) {
          matched = u;
          break;
        }
      }
      if (!matched) {
        return { status: 'error', message: 'Username atau password salah.' };
      }
      const token = `demo-${this._randomSalt(16)}`;
      return {
        status: 'success',
        user: {
          id: matched.id,
          name: matched.name,
          username: matched.username,
          role: matched.role,
          jenjang: matched.jenjang,
          token
        }
      };
    }

    if (action === 'logout') {
      return { status: 'success', message: 'Sesi berhasil diakhiri.' };
    }

    // Validasi sesi untuk endpoint dashboard
    const session = Helpers.getSession();
    const actor = session ? db.users.find((u) => u.id === session.id && u.username === session.username) : null;
    if (!actor) {
      return { status: 'error', code: 'UNAUTHORIZED', message: 'Sesi tidak valid. Silakan login kembali.' };
    }

    if (action === 'getDashboardData') {
      const pendaftar = actor.role === 'Admin'
        ? db.pendaftar.filter((p) => p.jenjang === actor.jenjang)
        : db.pendaftar;

      const res = { status: 'success', pendaftar };
      if (actor.role === 'Pemimpin Utama' || actor.role === 'Pemimpin') {
        res.jenjang = db.jenjang;
      }
      if (actor.role === 'Pemimpin Utama') {
        res.users = db.users.map((u) => ({
          id: u.id,
          name: u.name,
          username: u.username,
          has_password: Boolean(u.password),
          role: u.role,
          jenjang: u.jenjang
        }));
      }
      return res;
    }

    if (action === 'updatePendaftarStatus') {
      if (actor.role === 'Pemimpin') {
        return { status: 'error', message: 'Role Pemimpin hanya memiliki akses lihat (read-only).' };
      }
      const item = db.pendaftar.find((p) => p.id === payload.id);
      if (!item) return { status: 'error', message: 'Data pendaftar tidak ditemukan.' };
      if (actor.role === 'Admin' && item.jenjang !== actor.jenjang) {
        return { status: 'error', message: 'Anda tidak berwenang memproses jenjang lain.' };
      }
      if (actor.role === 'Admin' && item.status !== 'Diproses') {
        return {
          status: 'error',
          message: `Status pendaftar sudah diputuskan (${item.status}). Hanya Pemimpin Utama yang dapat mengubah status setelah diproses.`
        };
      }
      if (actor.role === 'Admin' && payload.status !== 'Diterima' && payload.status !== 'Ditolak') {
        return { status: 'error', message: 'Admin hanya dapat menetapkan status ke Diterima atau Ditolak.' };
      }
      item.status = payload.status;
      item.catatan = String(payload.catatan || '').trim();
      item.diproses_oleh = actor.name;
      item.tanggal_diproses = this._nowFormatted();
      this._saveDb(db);
      return { status: 'success', message: 'Status pendaftar berhasil diperbarui.', data: item };
    }

    if (action === 'updateJenjangKuota') {
      if (actor.role !== 'Pemimpin Utama') {
        return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat mengubah kuota jenjang.' };
      }
      const jen = db.jenjang.find((j) => j.kode === payload.kode);
      if (!jen) return { status: 'error', message: 'Jenjang tidak ditemukan.' };
      const kuota = parseInt(payload.kuota, 10);
      if (isNaN(kuota) || kuota < 0) return { status: 'error', message: 'Kuota tidak valid.' };
      jen.kuota = kuota;
      this._saveDb(db);
      return { status: 'success', message: 'Kuota jenjang berhasil diperbarui.' };
    }

    if (action === 'saveUser') {
      if (actor.role !== 'Pemimpin Utama') {
        return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat mengelola akun.' };
      }
      const id = String(payload.id || '').trim();
      const name = String(payload.name || '').trim();
      const username = String(payload.username || '').trim();
      const password = String(payload.password || '').trim();
      const role = String(payload.role || '').trim();
      const jenjang = role === 'Pemimpin' ? 'ALL' : String(payload.jenjang || '').trim();

      if (!name || !username || (role !== 'Admin' && role !== 'Pemimpin')) {
        return { status: 'error', message: 'Data akun tidak lengkap.' };
      }
      if (!id && !password) {
        return { status: 'error', message: 'Password wajib diisi saat membuat akun baru.' };
      }
      if (role === 'Admin' && !jenjang) {
        return { status: 'error', message: 'Admin wajib memilih jenjang.' };
      }
      const dup = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== id);
      if (dup) {
        return { status: 'error', message: 'Username sudah digunakan akun lain.' };
      }

      if (id) {
        const existing = db.users.find((u) => u.id === id);
        if (!existing) return { status: 'error', message: 'Akun tidak ditemukan.' };
        if (existing.role === 'Pemimpin Utama') return { status: 'error', message: 'Ubah Pemimpin Utama di Pengaturan.' };
        existing.name = name;
        existing.username = username;
        if (password) {
          existing.password = await this._hashPassword(password);
        }
        existing.role = role;
        existing.jenjang = jenjang;
        this._saveDb(db);
        return { status: 'success', message: 'Akun berhasil diperbarui.' };
      } else {
        const maxNum = db.users.reduce((max, u) => {
          const n = parseInt(String(u.id).replace('USR-', ''), 10);
          return !isNaN(n) && n > max ? n : max;
        }, 0);
        const newId = `USR-${String(maxNum + 1).padStart(3, '0')}`;
        const hashed = await this._hashPassword(password);
        db.users.push({ id: newId, name, username, password: hashed, role, jenjang });
        this._saveDb(db);
        return { status: 'success', message: 'Akun baru berhasil ditambahkan.' };
      }
    }

    if (action === 'deleteUser') {
      if (actor.role !== 'Pemimpin Utama') {
        return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat menghapus akun.' };
      }
      const idx = db.users.findIndex((u) => u.id === payload.id);
      if (idx === -1) return { status: 'error', message: 'Akun tidak ditemukan.' };
      if (db.users[idx].role === 'Pemimpin Utama') {
        return { status: 'error', message: 'Akun Pemimpin Utama tidak dapat dihapus.' };
      }
      db.users.splice(idx, 1);
      this._saveDb(db);
      return { status: 'success', message: 'Akun berhasil dihapus.' };
    }

    if (action === 'updatePemimpinUtama') {
      if (actor.role !== 'Pemimpin Utama') {
        return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat mengubah pengaturan ini.' };
      }
      const name = String(payload.name || '').trim();
      const username = String(payload.username || '').trim();
      const password = String(payload.password || '').trim();
      if (!name || !username) {
        return { status: 'error', message: 'Nama dan username wajib diisi.' };
      }
      const dup = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== actor.id);
      if (dup) return { status: 'error', message: 'Username sudah dipakai oleh akun lain.' };

      actor.name = name;
      actor.username = username;
      if (password) {
        actor.password = await this._hashPassword(password);
      }
      this._saveDb(db);
      return {
        status: 'success',
        message: 'Pengaturan akun Pemimpin Utama berhasil disimpan.',
        user: {
          id: actor.id,
          name: actor.name,
          username: actor.username,
          role: actor.role,
          jenjang: actor.jenjang,
          token: session?.token || ''
        }
      };
    }

    return { status: 'error', message: 'Action tidak dikenal.' };
  }
};
