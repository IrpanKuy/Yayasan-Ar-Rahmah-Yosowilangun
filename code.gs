/**
 * Backend Google Apps Script untuk Sistem Penerimaan Murid Baru (SPMB)
 * Yayasan Ar Rahmah Yosowilangun - Tahun Ajaran 2027/2028
 *
 * Cara Setup:
 * 1. Buka Google Sheets baru, lalu buka Extensions > Apps Script.
 * 2. Salin seluruh kode ini ke Code.gs dan simpan.
 * 3. Jalankan fungsi setupDatabase() (atau generateSeed() untuk sekalian mengisi data contoh).
 * 4. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * 5. Salin URL Web App ke js/config.js pada properti CONFIG.API_URL.
 */

var SHEET_PENDAFTAR = 'Pendaftar';
var SHEET_JENJANG = 'Jenjang';
var SHEET_USERS = 'Users';

var HEADERS_PENDAFTAR = [
  'id',
  'tanggal_daftar',
  'nama',
  'jenjang',
  'nisn',
  'gender',
  'anak_ke',
  'jumlah_saudara',
  'tempat_lahir',
  'tanggal_lahir',
  'status',
  'catatan',
  'diproses_oleh',
  'tanggal_diproses',
  'tahun_pendaftaran'
];

var DEFAULT_TAHUN_PENDAFTARAN = '2027';
var SESSION_TTL_MS = 24 * 60 * 60 * 1000;

var HEADERS_JENJANG = ['kode', 'nama_jenjang', 'kuota'];
var HEADERS_USERS = ['id', 'name', 'username', 'password', 'role', 'jenjang'];

var DEFAULT_JENJANG = [
  ['KBTK', 'KB-TK TAHFIDZ', 30],
  ['KBIT', 'KBIT (Kelompok Bermain Islam Terpadu)', 30],
  ['TKIT', 'TKIT (Taman Kanak-Kanak Islam Terpadu)', 50],
  ['SDIT', 'SDIT (Sekolah Dasar Islam Terpadu)', 90],
  ['SMPIT', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', 60]
];

var NO_NISN_JENJANG = [
  'KB-TK TAHFIDZ',
  'KBIT (Kelompok Bermain Islam Terpadu)'
];

/**
 * Membuat sheet database beserta header, format kolom teks,
 * 5 data jenjang awal, dan akun default Pemimpin Utama.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Sheet Pendaftar
  var pendaftarSheet = getOrCreateSheet_(ss, SHEET_PENDAFTAR, HEADERS_PENDAFTAR);
  ensureSheetHeaders_(pendaftarSheet, HEADERS_PENDAFTAR);
  formatTextColumns_(pendaftarSheet, [1, 2, 5, 10, 14, 15]);

  // 2. Sheet Jenjang (5 jenjang tetap)
  var jenjangSheet = getOrCreateSheet_(ss, SHEET_JENJANG, HEADERS_JENJANG);
  if (jenjangSheet.getLastRow() <= 1) {
    jenjangSheet.getRange(2, 1, DEFAULT_JENJANG.length, 3).setValues(DEFAULT_JENJANG);
  }

  // 3. Sheet Users
  var usersSheet = getOrCreateSheet_(ss, SHEET_USERS, HEADERS_USERS);
  ensureSheetHeaders_(usersSheet, HEADERS_USERS);
  formatTextColumns_(usersSheet, [1, 3, 4]);
  if (usersSheet.getLastRow() <= 1) {
    usersSheet.appendRow([
      'USR-001',
      'Pemimpin Utama Yayasan',
      'pemimpinutama',
      asText_(hashPassword_('admin123')),
      'Pemimpin Utama',
      'ALL'
    ]);
  } else {
    migratePlaintextPasswords_(usersSheet);
  }

  return {
    status: 'success',
    message: 'Database berhasil disiapkan (Pendaftar, Jenjang, Users dengan hashing password).'
  };
}

/**
 * Mengisi data contoh (seed) untuk pengujian awal.
 * Aman dijalankan ulang karena mengecek duplikasi ID dan username.
 */
function generateSeed() {
  setupDatabase();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var usersSheet = ss.getSheetByName(SHEET_USERS);
  var pendaftarSheet = ss.getSheetByName(SHEET_PENDAFTAR);

  // Seed Akun Admin (1 per jenjang) & 1 Akun Pemimpin
  var seedUsers = [
    ['USR-002', 'Admin KB-TK Tahfidz', 'admin_kbtk', 'admin123', 'Admin', 'KB-TK TAHFIDZ'],
    ['USR-003', 'Admin KBIT', 'admin_kbit', 'admin123', 'Admin', 'KBIT (Kelompok Bermain Islam Terpadu)'],
    ['USR-004', 'Admin TKIT', 'admin_tkit', 'admin123', 'Admin', 'TKIT (Taman Kanak-Kanak Islam Terpadu)'],
    ['USR-005', 'Admin SDIT', 'admin_sdit', 'admin123', 'Admin', 'SDIT (Sekolah Dasar Islam Terpadu)'],
    ['USR-006', 'Admin SMPIT', 'admin_smpit', 'admin123', 'Admin', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)'],
    ['USR-007', 'Ustadz Ahmad Fauzi', 'pemimpin1', 'admin123', 'Pemimpin', 'ALL']
  ];

  var existingUsers = getRowsAsObjects_(usersSheet, HEADERS_USERS);
  var existingUsernames = {};
  for (var i = 0; i < existingUsers.length; i++) {
    existingUsernames[String(existingUsers[i].username).toLowerCase()] = true;
  }

  for (var u = 0; u < seedUsers.length; u++) {
    var row = seedUsers[u];
    if (!existingUsernames[String(row[2]).toLowerCase()]) {
      var hashedPwd = hashPassword_(row[3]);
      usersSheet.appendRow([row[0], row[1], row[2], asText_(hashedPwd), row[4], row[5]]);
      existingUsernames[String(row[2]).toLowerCase()] = true;
    }
  }

  // Seed Data Pendaftar (18 data 2027 + 5 data 2026 untuk uji filter tahun pendaftaran)
  var seedPendaftar = [
    ['SPMB-2026-001', '2026-01-10 08:15:00', 'Abdullah Azam', 'KB-TK TAHFIDZ', '', 'Laki-laki', 1, 2, 'Lumajang', '2021-05-14', 'Diterima', 'Diterima pada gelombang tahun 2026.', 'Admin KB-TK Tahfidz', '2026-01-11 09:00:00', '2026'],
    ['SPMB-2026-002', '2026-01-12 09:30:00', 'Zahra Kamila Putri', 'TKIT (Taman Kanak-Kanak Islam Terpadu)', '0204589610', 'Perempuan', 1, 2, 'Lumajang', '2020-08-21', 'Diterima', 'Berkas lengkap tahun ajaran 2026.', 'Admin TKIT', '2026-01-13 10:00:00', '2026'],
    ['SPMB-2026-003', '2026-01-14 10:20:00', 'Fajar Rizki Pratama', 'SDIT (Sekolah Dasar Islam Terpadu)', '0188845110', 'Laki-laki', 2, 3, 'Lumajang', '2019-04-12', 'Diterima', 'Lulus observasi tahun 2026.', 'Admin SDIT', '2026-01-15 11:00:00', '2026'],
    ['SPMB-2026-004', '2026-01-15 11:00:00', 'Nadia Safira', 'SDIT (Sekolah Dasar Islam Terpadu)', '0188845111', 'Perempuan', 1, 2, 'Jember', '2019-07-09', 'Diproses', '', '', '', '2026'],
    ['SPMB-2026-005', '2026-01-16 13:45:00', 'Luqman Hakim', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', '0137723400', 'Laki-laki', 1, 2, 'Lumajang', '2013-09-18', 'Diterima', 'Lulus seleksi gelombang 2026.', 'Admin SMPIT', '2026-01-17 09:30:00', '2026'],

    ['SPMB-2027-001', '2027-01-07 08:15:00', 'Muhammad Fatih Al-Ghazali', 'KB-TK TAHFIDZ', '', 'Laki-laki', 1, 2, 'Lumajang', '2022-05-14', 'Diterima', 'Berkas lengkap dan memenuhi syarat usia tahfidz.', 'Admin KB-TK Tahfidz', '2027-01-08 09:00:00', '2027'],
    ['SPMB-2027-002', '2027-01-07 09:20:00', 'Aisyah Humaira Zahra', 'KB-TK TAHFIDZ', '', 'Perempuan', 2, 3, 'Lumajang', '2022-08-21', 'Diterima', 'Lolos observasi kesiapan belajar.', 'Pemimpin Utama Yayasan', '2027-01-08 10:15:00', '2027'],
    ['SPMB-2027-003', '2027-01-08 10:05:00', 'Zayd Abdurrahman', 'KB-TK TAHFIDZ', '', 'Laki-laki', 1, 1, 'Jember', '2023-01-10', 'Diproses', '', '', '', '2027'],

    ['SPMB-2027-004', '2027-01-08 11:30:00', 'Khadijah Azzahra', 'KBIT (Kelompok Bermain Islam Terpadu)', '', 'Perempuan', 1, 2, 'Lumajang', '2023-04-19', 'Diterima', 'Diterima di kelas Kelompok Bermain A.', 'Admin KBIT', '2027-01-09 08:40:00', '2027'],
    ['SPMB-2027-005', '2027-01-09 08:50:00', 'Umar Al-Faruq', 'KBIT (Kelompok Bermain Islam Terpadu)', '', 'Laki-laki', 3, 3, 'Lumajang', '2023-07-02', 'Diproses', '', '', '', '2027'],
    ['SPMB-2027-006', '2027-01-09 13:12:00', 'Nayla Putri Salsabila', 'KBIT (Kelompok Bermain Islam Terpadu)', '', 'Perempuan', 2, 2, 'Probolinggo', '2024-02-11', 'Ditolak', 'Usia calon peserta didik belum mencukupi batas minimal KBIT.', 'Admin KBIT', '2027-01-10 09:10:00', '2027'],

    ['SPMB-2027-007', '2027-01-10 07:45:00', 'Hasan Maulana Malik', 'TKIT (Taman Kanak-Kanak Islam Terpadu)', '0214589631', 'Laki-laki', 1, 2, 'Lumajang', '2021-06-18', 'Diterima', 'Lulus wawancara orang tua dan observasi ananda.', 'Admin TKIT', '2027-01-11 10:00:00', '2027'],
    ['SPMB-2027-008', '2027-01-10 10:30:00', 'Fatimah Az-Zahro', 'TKIT (Taman Kanak-Kanak Islam Terpadu)', '0214589632', 'Perempuan', 2, 4, 'Lumajang', '2021-09-25', 'Diterima', 'Diterima di TKIT Kelompok B.', 'Admin TKIT', '2027-01-11 10:20:00', '2027'],
    ['SPMB-2027-009', '2027-01-11 09:00:00', 'Rayyan Pratama Wijaya', 'TKIT (Taman Kanak-Kanak Islam Terpadu)', '0214589633', 'Laki-laki', 1, 1, 'Malang', '2021-11-03', 'Diproses', '', '', '', '2027'],
    ['SPMB-2027-010', '2027-01-11 14:15:00', 'Salma Qonita Rahma', 'TKIT (Taman Kanak-Kanak Islam Terpadu)', '0214589634', 'Perempuan', 2, 2, 'Lumajang', '2022-01-15', 'Diproses', '', '', '', '2027'],

    ['SPMB-2027-011', '2027-01-12 08:00:00', 'Ahmad Zaki Ramadhan', 'SDIT (Sekolah Dasar Islam Terpadu)', '0198845120', 'Laki-laki', 1, 3, 'Lumajang', '2020-03-12', 'Diterima', 'Lulus tes kesiapan calistung dasar dan tahfidz.', 'Admin SDIT', '2027-01-13 11:00:00', '2027'],
    ['SPMB-2027-012', '2027-01-12 09:45:00', 'Hafshah Nurul Hidayah', 'SDIT (Sekolah Dasar Islam Terpadu)', '0198845121', 'Perempuan', 2, 2, 'Lumajang', '2020-05-27', 'Diterima', 'Berkas administrasi dan tes masuk dinyatakan lolos.', 'Admin SDIT', '2027-01-13 11:15:00', '2027'],
    ['SPMB-2027-013', '2027-01-12 13:20:00', 'Ibrahim Khalilullah', 'SDIT (Sekolah Dasar Islam Terpadu)', '0198845122', 'Laki-laki', 1, 2, 'Jember', '2020-12-08', 'Ditolak', 'Kuota gelombang awal penuh / belum memenuhi syarat usia per Juli 2027.', 'Pemimpin Utama Yayasan', '2027-01-13 14:00:00', '2027'],
    ['SPMB-2027-014', '2027-01-13 10:10:00', 'Maryam Al-Qibtiyah', 'SDIT (Sekolah Dasar Islam Terpadu)', '0198845123', 'Perempuan', 3, 4, 'Lumajang', '2020-07-19', 'Diproses', '', '', '', '2027'],

    ['SPMB-2027-015', '2027-01-14 08:30:00', 'Yusuf Mansur Hakim', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', '0147723401', 'Laki-laki', 1, 2, 'Lumajang', '2014-04-05', 'Diterima', 'Lulus seleksi akademik, baca Al-Qur\'an, dan wawancara.', 'Admin SMPIT', '2027-01-15 09:30:00', '2027'],
    ['SPMB-2027-016', '2027-01-14 11:05:00', 'Shafira Aulia Rahmawati', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', '0147723402', 'Perempuan', 2, 3, 'Probolinggo', '2014-08-17', 'Diterima', 'Nilai tes Al-Qur\'an sangat baik.', 'Admin SMPIT', '2027-01-15 10:00:00', '2027'],
    ['SPMB-2027-017', '2027-01-15 09:40:00', 'Bilal Adz-Dzakwan', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', '0147723403', 'Laki-laki', 1, 2, 'Lumajang', '2014-10-22', 'Diproses', '', '', '', '2027'],
    ['SPMB-2027-018', '2027-01-15 14:25:00', 'Rania Kusuma Wardani', 'SMPIT (Sekolah Menengah Pertama Islam Terpadu)', '0147723404', 'Perempuan', 2, 2, 'Jember', '2015-01-09', 'Ditolak', 'Tidak hadir pada jadwal seleksi wawancara.', 'Admin SMPIT', '2027-01-16 10:45:00', '2027']
  ];

  var existingPendaftar = getRowsAsObjects_(pendaftarSheet, HEADERS_PENDAFTAR);
  var existingIds = {};
  for (var p = 0; p < existingPendaftar.length; p++) {
    existingIds[String(existingPendaftar[p].id)] = true;
  }

  for (var k = 0; k < seedPendaftar.length; k++) {
    var item = seedPendaftar[k];
    if (!existingIds[item[0]]) {
      pendaftarSheet.appendRow([
        asText_(item[0]),
        asText_(item[1]),
        item[2],
        item[3],
        asText_(item[4]),
        item[5],
        item[6],
        item[7],
        item[8],
        asText_(item[9]),
        item[10],
        item[11],
        item[12],
        asText_(item[13]),
        asText_(item[14])
      ]);
      existingIds[item[0]] = true;
    }
  }

  return {
    status: 'success',
    message: 'Seed data berhasil dibuat (Users dan Pendaftar).'
  };
}

/**
 * Handler HTTP GET
 * - ?action=getPublicJenjang
 * - ?action=checkStatus&nama=...&tanggal_lahir=yyyy-MM-dd
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action || 'ping';

    if (action === 'ping') {
      return jsonResponse_({ status: 'ok', message: 'SPMB Yayasan Ar Rahmah API Aktif' });
    }

    if (action === 'getPublicJenjang') {
      return jsonResponse_(handleGetPublicJenjang_(params.tahun || ''));
    }

    if (action === 'checkStatus') {
      return jsonResponse_(handleCheckStatus_(params.nama || '', params.tanggal_lahir || ''));
    }

    return jsonResponse_({ status: 'error', message: 'Action GET tidak dikenal.' });
  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message || String(err) });
  }
}

/**
 * Handler HTTP POST
 * Menerima body JSON (disarankan text/plain;charset=utf-8 untuk menghindari CORS preflight)
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || '';

    if (action === 'register') {
      return jsonResponse_(handleRegister_(body));
    }

    if (action === 'login') {
      return jsonResponse_(handleLogin_(body.username || '', body.password || ''));
    }

    if (action === 'logout') {
      deleteSessionToken_(body.auth && body.auth.token ? body.auth.token : '');
      return jsonResponse_({ status: 'success', message: 'Sesi berhasil diakhiri.' });
    }

    // Semua action dashboard memerlukan autentikasi user yang valid
    var actor = authenticateActor_(body.auth || {});
    if (!actor) {
      return jsonResponse_({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Sesi tidak valid atau akun telah berubah. Silakan login kembali.'
      });
    }

    if (action === 'getDashboardData') {
      return jsonResponse_(handleGetDashboardData_(actor));
    }

    if (action === 'updatePendaftarStatus') {
      return jsonResponse_(handleUpdatePendaftarStatus_(actor, body));
    }

    if (action === 'updateJenjangKuota') {
      return jsonResponse_(handleUpdateJenjangKuota_(actor, body));
    }

    if (action === 'saveUser') {
      return jsonResponse_(handleSaveUser_(actor, body));
    }

    if (action === 'deleteUser') {
      return jsonResponse_(handleDeleteUser_(actor, body));
    }

    if (action === 'updatePemimpinUtama') {
      return jsonResponse_(handleUpdatePemimpinUtama_(actor, body));
    }

    return jsonResponse_({ status: 'error', message: 'Action POST tidak dikenal.' });
  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message || String(err) });
  }
}

/* ==================== HANDLERS ==================== */

function handleGetPublicJenjang_(tahun) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var jenjangList = getRowsAsObjects_(ss.getSheetByName(SHEET_JENJANG), HEADERS_JENJANG);
  var pendaftarList = getRowsAsObjects_(ss.getSheetByName(SHEET_PENDAFTAR), HEADERS_PENDAFTAR);
  var targetTahun = String(tahun || '').trim();

  var result = [];
  for (var i = 0; i < jenjangList.length; i++) {
    var j = jenjangList[i];
    var kuota = Number(j.kuota) || 0;
    var diterima = 0;

    for (var p = 0; p < pendaftarList.length; p++) {
      var row = pendaftarList[p];
      if (targetTahun && getPendaftarYear_(row) !== targetTahun) {
        continue;
      }
      if (row.jenjang === j.nama_jenjang && row.status === 'Diterima') {
        diterima++;
      }
    }

    var sisaKuota = Math.max(0, kuota - diterima);
    result.push({
      kode: j.kode,
      nama_jenjang: j.nama_jenjang,
      penuh: sisaKuota <= 0
    });
  }

  return { status: 'success', tahun: targetTahun || 'ALL', data: result };
}

function handleCheckStatus_(nama, tanggalLahir) {
  var cleanNama = String(nama || '').trim().toLowerCase();
  var cleanTgl = normalizeDateString_(tanggalLahir);

  if (!cleanNama || !cleanTgl) {
    return {
      status: 'error',
      message: 'Nama lengkap dan tanggal lahir wajib diisi.'
    };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rows = getRowsAsObjects_(ss.getSheetByName(SHEET_PENDAFTAR), HEADERS_PENDAFTAR);
  var matches = [];

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var rowNama = String(row.nama || '').trim().toLowerCase();
    var rowTgl = normalizeDateString_(row.tanggal_lahir);
    if (rowNama === cleanNama && rowTgl === cleanTgl) {
      matches.push({
        id: String(row.id),
        tanggal_daftar: formatDateCell_(row.tanggal_daftar, true),
        nama: String(row.nama),
        jenjang: String(row.jenjang),
        nisn: String(row.nisn || ''),
        gender: String(row.gender),
        tempat_lahir: String(row.tempat_lahir),
        tanggal_lahir: rowTgl,
        status: String(row.status || 'Diproses'),
        catatan: String(row.catatan || ''),
        diproses_oleh: String(row.diproses_oleh || ''),
        tanggal_diproses: formatDateCell_(row.tanggal_diproses, true)
      });
    }
  }

  if (matches.length === 0) {
    return {
      status: 'not_found',
      message: 'Data pendaftar dengan nama dan tanggal lahir tersebut tidak ditemukan.'
    };
  }

  // Ambil pendaftaran terbaru jika terdapat lebih dari 1 entri
  var latest = matches[matches.length - 1];
  return {
    status: 'success',
    data: latest
  };
}

function handleRegister_(body) {
  var nama = String(body.nama || '').trim();
  var jenjang = String(body.jenjang || '').trim();
  var nisn = String(body.nisn || '').trim();
  var gender = String(body.gender || '').trim();
  var anakKe = parseInt(body.anak_ke, 10);
  var jumlahSaudara = parseInt(body.jumlah_saudara, 10);
  var tempatLahir = String(body.tempat_lahir || '').trim();
  var tanggalLahir = normalizeDateString_(body.tanggal_lahir);
  var tahunPendaftaran = String(body.tahun_pendaftaran || DEFAULT_TAHUN_PENDAFTARAN).trim();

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
    return { status: 'error', message: 'Tahun pendaftaran harus berupa 4 digit tahun (contoh: 2027).' };
  }

  if (isNaN(anakKe) || isNaN(jumlahSaudara) || anakKe < 1 || jumlahSaudara < 1 || anakKe > jumlahSaudara) {
    return { status: 'error', message: 'Data anak ke / jumlah saudara tidak valid.' };
  }

  var isNoNisn = NO_NISN_JENJANG.indexOf(jenjang) !== -1;
  if (isNoNisn) {
    nisn = '';
  } else if (!/^\d{6,12}$/.test(nisn)) {
    return { status: 'error', message: 'NISN wajib berupa angka (6-12 digit) untuk jenjang ' + jenjang + '.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var jenjangRows = getRowsAsObjects_(ss.getSheetByName(SHEET_JENJANG), HEADERS_JENJANG);
    var selectedJenjang = null;
    for (var i = 0; i < jenjangRows.length; i++) {
      if (jenjangRows[i].nama_jenjang === jenjang) {
        selectedJenjang = jenjangRows[i];
        break;
      }
    }
    if (!selectedJenjang) {
      return { status: 'error', message: 'Jenjang yang dipilih tidak valid.' };
    }

    var sheet = ss.getSheetByName(SHEET_PENDAFTAR);
    ensureSheetHeaders_(sheet, HEADERS_PENDAFTAR);
    var pendaftarRows = getRowsAsObjects_(sheet, HEADERS_PENDAFTAR);

    // Pengecekan kuota jenjang di sisi server (berdasarkan pendaftar berstatus Diterima pada tahun terpilih)
    var kuota = Number(selectedJenjang.kuota) || 0;
    var diterimaCount = 0;
    for (var p = 0; p < pendaftarRows.length; p++) {
      var row = pendaftarRows[p];
      if (
        getPendaftarYear_(row) === tahunPendaftaran &&
        row.jenjang === jenjang &&
        row.status === 'Diterima'
      ) {
        diterimaCount++;
      }
    }
    if (kuota - diterimaCount <= 0) {
      return {
        status: 'error',
        message: 'Maaf, kuota jenjang ' + jenjang + ' pada tahun ' + tahunPendaftaran + ' sudah penuh.'
      };
    }

    var nextNum = Math.max(sheet.getLastRow(), pendaftarRows.length + 1);
    var id = 'SPMB-' + tahunPendaftaran + '-' + ('000' + nextNum).slice(-3);
    var nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    sheet.appendRow([
      asText_(id),
      asText_(nowStr),
      nama,
      jenjang,
      asText_(nisn),
      gender,
      anakKe,
      jumlahSaudara,
      tempatLahir,
      asText_(tanggalLahir),
      'Diproses',
      '',
      '',
      '',
      asText_(tahunPendaftaran)
    ]);

    return {
      status: 'success',
      message: 'Pendaftaran berhasil disimpan.',
      data: {
        id: id,
        nama: nama,
        jenjang: jenjang,
        tahun_pendaftaran: tahunPendaftaran,
        tanggal_daftar: nowStr,
        status: 'Diproses'
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function handleLogin_(username, password) {
  var uname = String(username || '').trim();
  var pwd = String(password || '');
  if (!uname || !pwd) {
    return { status: 'error', message: 'Username dan password wajib diisi.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var users = getRowsAsObjects_(ss.getSheetByName(SHEET_USERS), HEADERS_USERS);

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (String(u.username || '').trim() === uname && verifyPassword_(pwd, String(u.password || ''))) {
      var userObj = {
        id: String(u.id),
        name: String(u.name),
        username: String(u.username),
        role: String(u.role),
        jenjang: String(u.jenjang)
      };
      userObj.token = createSessionToken_(userObj);
      return {
        status: 'success',
        user: userObj
      };
    }
  }

  return { status: 'error', message: 'Username atau password salah.' };
}

function handleGetDashboardData_(actor) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var pendaftarRows = getRowsAsObjects_(ss.getSheetByName(SHEET_PENDAFTAR), HEADERS_PENDAFTAR);
  var jenjangRows = getRowsAsObjects_(ss.getSheetByName(SHEET_JENJANG), HEADERS_JENJANG);

  var pendaftarOut = [];
  for (var i = 0; i < pendaftarRows.length; i++) {
    var p = pendaftarRows[i];
    if (actor.role === 'Admin' && p.jenjang !== actor.jenjang) {
      continue;
    }
    pendaftarOut.push({
      id: String(p.id),
      tanggal_daftar: formatDateCell_(p.tanggal_daftar, true),
      nama: String(p.nama),
      jenjang: String(p.jenjang),
      nisn: String(p.nisn || ''),
      gender: String(p.gender),
      anak_ke: Number(p.anak_ke) || 1,
      jumlah_saudara: Number(p.jumlah_saudara) || 1,
      tempat_lahir: String(p.tempat_lahir),
      tanggal_lahir: normalizeDateString_(p.tanggal_lahir),
      status: String(p.status || 'Diproses'),
      catatan: String(p.catatan || ''),
      diproses_oleh: String(p.diproses_oleh || ''),
      tanggal_diproses: formatDateCell_(p.tanggal_diproses, true),
      tahun_pendaftaran: getPendaftarYear_(p)
    });
  }

  var result = {
    status: 'success',
    pendaftar: pendaftarOut
  };

  if (actor.role === 'Pemimpin Utama' || actor.role === 'Pemimpin') {
    var jenjangOut = [];
    for (var j = 0; j < jenjangRows.length; j++) {
      jenjangOut.push({
        kode: String(jenjangRows[j].kode),
        nama_jenjang: String(jenjangRows[j].nama_jenjang),
        kuota: Number(jenjangRows[j].kuota) || 0
      });
    }
    result.jenjang = jenjangOut;
  }

  if (actor.role === 'Pemimpin Utama') {
    var userRows = getRowsAsObjects_(ss.getSheetByName(SHEET_USERS), HEADERS_USERS);
    var usersOut = [];
    for (var u = 0; u < userRows.length; u++) {
      usersOut.push({
        id: String(userRows[u].id),
        name: String(userRows[u].name),
        username: String(userRows[u].username),
        has_password: Boolean(userRows[u].password),
        role: String(userRows[u].role),
        jenjang: String(userRows[u].jenjang)
      });
    }
    result.users = usersOut;
  }

  return result;
}

function handleUpdatePendaftarStatus_(actor, body) {
  if (actor.role === 'Pemimpin') {
    return { status: 'error', message: 'Role Pemimpin hanya memiliki akses lihat (read-only).' };
  }

  var id = String(body.id || '').trim();
  var status = String(body.status || '').trim();
  var catatan = String(body.catatan || '').trim();

  if (!id || (status !== 'Diterima' && status !== 'Ditolak' && status !== 'Diproses')) {
    return { status: 'error', message: 'ID atau status keputusan tidak valid.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_PENDAFTAR);
  var data = sheet.getDataRange().getValues();

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]) === id) {
      var rowJenjang = String(data[r][3]);
      var currentStatus = String(data[r][10] || 'Diproses').trim();
      if (actor.role === 'Admin' && rowJenjang !== actor.jenjang) {
        return { status: 'error', message: 'Anda tidak berwenang memproses pendaftar dari jenjang lain.' };
      }
      if (actor.role === 'Admin' && currentStatus !== 'Diproses') {
        return {
          status: 'error',
          message: 'Status pendaftar sudah diputuskan (' + currentStatus + '). Hanya Pemimpin Utama yang dapat mengubah status setelah diproses.'
        };
      }
      if (actor.role === 'Admin' && status !== 'Diterima' && status !== 'Ditolak') {
        return { status: 'error', message: 'Admin hanya dapat menetapkan status ke Diterima atau Ditolak.' };
      }

      var nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
      var rowNum = r + 1;
      sheet.getRange(rowNum, 11).setValue(status);
      sheet.getRange(rowNum, 12).setValue(catatan);
      sheet.getRange(rowNum, 13).setValue(actor.name);
      sheet.getRange(rowNum, 14).setValue(asText_(nowStr));

      return {
        status: 'success',
        message: 'Status pendaftar berhasil diperbarui.',
        data: {
          id: id,
          status: status,
          catatan: catatan,
          diproses_oleh: actor.name,
          tanggal_diproses: nowStr
        }
      };
    }
  }

  return { status: 'error', message: 'Data pendaftar tidak ditemukan.' };
}

function handleUpdateJenjangKuota_(actor, body) {
  if (actor.role !== 'Pemimpin Utama') {
    return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat mengubah kuota jenjang.' };
  }

  var kode = String(body.kode || '').trim();
  var kuota = parseInt(body.kuota, 10);

  if (!kode || isNaN(kuota) || kuota < 0) {
    return { status: 'error', message: 'Kode jenjang atau nilai kuota tidak valid.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_JENJANG);
  var data = sheet.getDataRange().getValues();

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]) === kode) {
      sheet.getRange(r + 1, 3).setValue(kuota);
      return { status: 'success', message: 'Kuota jenjang berhasil diperbarui.' };
    }
  }

  return { status: 'error', message: 'Jenjang tidak ditemukan (jenjang bersifat tetap).' };
}

function handleSaveUser_(actor, body) {
  if (actor.role !== 'Pemimpin Utama') {
    return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat mengelola akun.' };
  }

  var id = String(body.id || '').trim();
  var name = String(body.name || '').trim();
  var username = String(body.username || '').trim();
  var password = String(body.password || '').trim();
  var role = String(body.role || '').trim();
  var jenjang = String(body.jenjang || '').trim();

  if (!name || !username || (role !== 'Admin' && role !== 'Pemimpin')) {
    return { status: 'error', message: 'Data akun tidak lengkap atau role tidak valid.' };
  }
  if (!id && !password) {
    return { status: 'error', message: 'Password wajib diisi saat membuat akun baru.' };
  }

  if (role === 'Pemimpin') {
    jenjang = 'ALL';
  } else if (!jenjang) {
    return { status: 'error', message: 'Admin wajib memilih jenjang.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_USERS);
  var data = sheet.getDataRange().getValues();

  // Cek duplikasi username
  for (var c = 1; c < data.length; c++) {
    if (String(data[c][2]).toLowerCase() === username.toLowerCase() && String(data[c][0]) !== id) {
      return { status: 'error', message: 'Username sudah digunakan akun lain.' };
    }
  }

  if (id) {
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][0]) === id) {
        if (String(data[r][4]) === 'Pemimpin Utama') {
          return { status: 'error', message: 'Gunakan menu Pengaturan untuk mengubah akun Pemimpin Utama.' };
        }
        var rowNum = r + 1;
        sheet.getRange(rowNum, 2).setValue(name);
        sheet.getRange(rowNum, 3).setValue(asText_(username));
        if (password) {
          sheet.getRange(rowNum, 4).setValue(asText_(hashPassword_(password)));
        }
        sheet.getRange(rowNum, 5).setValue(role);
        sheet.getRange(rowNum, 6).setValue(jenjang);
        return { status: 'success', message: 'Akun berhasil diperbarui.' };
      }
    }
    return { status: 'error', message: 'Akun tidak ditemukan.' };
  } else {
    var newId = 'USR-' + ('000' + (sheet.getLastRow())).slice(-3);
    sheet.appendRow([asText_(newId), name, asText_(username), asText_(hashPassword_(password)), role, jenjang]);
    return { status: 'success', message: 'Akun baru berhasil ditambahkan.' };
  }
}

function handleDeleteUser_(actor, body) {
  if (actor.role !== 'Pemimpin Utama') {
    return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat menghapus akun.' };
  }

  var id = String(body.id || '').trim();
  if (!id) {
    return { status: 'error', message: 'ID akun wajib diisi.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_USERS);
  var data = sheet.getDataRange().getValues();

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]) === id) {
      if (String(data[r][4]) === 'Pemimpin Utama') {
        return { status: 'error', message: 'Akun Pemimpin Utama tidak dapat dihapus.' };
      }
      sheet.deleteRow(r + 1);
      return { status: 'success', message: 'Akun berhasil dihapus.' };
    }
  }

  return { status: 'error', message: 'Akun tidak ditemukan.' };
}

function handleUpdatePemimpinUtama_(actor, body) {
  if (actor.role !== 'Pemimpin Utama') {
    return { status: 'error', message: 'Hanya Pemimpin Utama yang dapat mengubah pengaturan ini.' };
  }

  var name = String(body.name || '').trim();
  var username = String(body.username || '').trim();
  var password = String(body.password || '').trim();

  if (!name || !username) {
    return { status: 'error', message: 'Nama dan username wajib diisi.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_USERS);
  var data = sheet.getDataRange().getValues();

  // Cek duplikasi username terhadap akun lain
  for (var c = 1; c < data.length; c++) {
    if (String(data[c][2]).toLowerCase() === username.toLowerCase() && String(data[c][0]) !== actor.id) {
      return { status: 'error', message: 'Username sudah dipakai oleh akun lain.' };
    }
  }

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]) === actor.id && String(data[r][4]) === 'Pemimpin Utama') {
      var rowNum = r + 1;
      sheet.getRange(rowNum, 2).setValue(name);
      sheet.getRange(rowNum, 3).setValue(asText_(username));
      if (password) {
        sheet.getRange(rowNum, 4).setValue(asText_(hashPassword_(password)));
      }

      var updatedUser = {
        id: actor.id,
        name: name,
        username: username,
        role: 'Pemimpin Utama',
        jenjang: 'ALL',
        token: actor.token || ''
      };

      return {
        status: 'success',
        message: 'Pengaturan akun Pemimpin Utama berhasil disimpan.',
        user: updatedUser
      };
    }
  }

  return { status: 'error', message: 'Akun Pemimpin Utama tidak ditemukan.' };
}

/* ==================== HELPERS ==================== */

function sha256Hex_(input) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  var hex = [];
  for (var i = 0; i < bytes.length; i++) {
    var v = (bytes[i] + 256) % 256;
    hex.push(('0' + v.toString(16)).slice(-2));
  }
  return hex.join('');
}

function hashPassword_(plainPassword, saltOptional) {
  var salt = saltOptional || Utilities.getUuid().replace(/-/g, '').substring(0, 16);
  var digest = sha256Hex_(salt + ':' + String(plainPassword));
  return 'sha256$' + salt + '$' + digest;
}

function constantTimeEquals_(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  if (sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function verifyPassword_(plainPassword, storedValue) {
  var stored = String(storedValue || '').trim();
  if (!stored) return false;

  if (stored.indexOf('sha256$') === 0) {
    var parts = stored.split('$');
    if (parts.length !== 3) return false;
    var expected = sha256Hex_(parts[1] + ':' + String(plainPassword));
    return constantTimeEquals_(expected, parts[2]);
  }

  return false;
}

function migratePlaintextPasswords_(usersSheet) {
  if (!usersSheet || usersSheet.getLastRow() <= 1) return;
  var data = usersSheet.getDataRange().getValues();
  for (var r = 1; r < data.length; r++) {
    var rawPwd = String(data[r][3] || '').trim();
    if (rawPwd && rawPwd.indexOf('sha256$') !== 0) {
      usersSheet.getRange(r + 1, 4).setValue(asText_(hashPassword_(rawPwd)));
    }
  }
}

function createSessionToken_(userObj) {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SESSION_' + token, JSON.stringify({
    id: userObj.id,
    username: userObj.username,
    role: userObj.role,
    exp: new Date().getTime() + SESSION_TTL_MS
  }));
  return token;
}

function deleteSessionToken_(token) {
  if (!token) return;
  try {
    PropertiesService.getScriptProperties().deleteProperty('SESSION_' + String(token));
  } catch (e) {}
}

function authenticateActor_(auth) {
  if (!auth || !auth.id || !auth.username || !auth.token) {
    return null;
  }

  var props = PropertiesService.getScriptProperties();
  var rawSession = props.getProperty('SESSION_' + String(auth.token));
  if (!rawSession) {
    return null;
  }

  var sess;
  try {
    sess = JSON.parse(rawSession);
  } catch (e) {
    return null;
  }

  if (!sess || !sess.exp || new Date().getTime() > Number(sess.exp)) {
    deleteSessionToken_(auth.token);
    return null;
  }

  if (String(sess.id) !== String(auth.id) || String(sess.username) !== String(auth.username)) {
    return null;
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var users = getRowsAsObjects_(ss.getSheetByName(SHEET_USERS), HEADERS_USERS);
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (String(u.id) === String(auth.id) && String(u.username) === String(auth.username)) {
      return {
        id: String(u.id),
        name: String(u.name),
        username: String(u.username),
        role: String(u.role),
        jenjang: String(u.jenjang),
        token: String(auth.token)
      };
    }
  }
  return null;
}

function getPendaftarYear_(row) {
  var y = String(row.tahun_pendaftaran || '').trim();
  if (/^\d{4}$/.test(y)) {
    return y;
  }
  var tgl = formatDateCell_(row.tanggal_daftar, true);
  var match = String(tgl).match(/^(\d{4})/);
  return match ? match[1] : DEFAULT_TAHUN_PENDAFTARAN;
}

function ensureSheetHeaders_(sheet, expectedHeaders) {
  if (!sheet || sheet.getLastRow() === 0) return;
  var currentCols = sheet.getLastColumn();
  if (currentCols < expectedHeaders.length) {
    var existing = sheet.getRange(1, 1, 1, currentCols).getValues()[0];
    for (var i = currentCols; i < expectedHeaders.length; i++) {
      sheet.getRange(1, i + 1).setValue(expectedHeaders[i]).setFontWeight('bold');
    }
  }
}

function getOrCreateSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function formatTextColumns_(sheet, colIndices) {
  var maxRows = Math.max(sheet.getMaxRows(), 2);
  for (var i = 0; i < colIndices.length; i++) {
    sheet.getRange(1, colIndices[i], maxRows, 1).setNumberFormat('@');
  }
}

function getRowsAsObjects_(sheet, headers) {
  if (!sheet || sheet.getLastRow() <= 1) {
    return [];
  }
  var values = sheet.getDataRange().getValues();
  var list = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.join('').trim() === '') {
      continue;
    }
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    list.push(obj);
  }
  return list;
}

function asText_(val) {
  var str = String(val === null || val === undefined ? '' : val);
  if (str === '') return '';
  return "'" + str;
}

function normalizeDateString_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.substring(0, 10);
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return s;
}

function formatDateCell_(val, includeTime) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    var fmt = includeTime ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd';
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Jakarta', fmt);
  }
  return String(val);
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
