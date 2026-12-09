# Panduan Setup Database Google Spreadsheets & Apps Script (SPMB Yayasan Ar Rahmah Yosowilangun)

Aplikasi ini sudah dilengkapi **Mode Demo Lokal** (`localStorage`) agar dapat langsung diuji coba sebelum dihubungkan ke Google Sheets. Untuk menghubungkan ke Google Sheets & Apps Script secara live, ikuti langkah berikut:

## 1. Buat Google Spreadsheet & Apps Script
1. Buka Google Drive dan buat **Google Sheets** baru (misal: `Database SPMB Yayasan Ar Rahmah 2027`).
2. Di menu atas Google Sheets, klik **Extensions > Apps Script**.
3. Hapus isi bawaan pada editor `Code.gs`, lalu salin seluruh isi file `code.gs` dari proyek ini ke dalamnya dan simpan (**Ctrl + S**).

## 2. Jalankan Setup Database & Seed Data
1. Di toolbar editor Apps Script, pilih fungsi **`setupDatabase`** lalu klik **Run** (izin akses Google akan diminta pada kali pertama, klik *Review Permissions > Allow*).
   - Fungsi ini membuat 3 sheet: `Pendaftar`, `Jenjang` (5 jenjang tetap), dan `Users` (akun default Pemimpin Utama).
2. *(Opsional untuk data contoh)* Pilih fungsi **`generateSeed`** lalu klik **Run**.
   - Fungsi ini mengisi 18 contoh data pendaftar, 5 akun Admin (1 per jenjang), dan 1 akun Pemimpin.

## 3. Deploy sebagai Web App
1. Klik **Deploy > New deployment**.
2. Pada ikon roda gigi (*Select type*), pilih **Web app**.
3. Isi konfigurasi:
   - **Description**: `API SPMB Ar Rahmah v1`
   - **Execute as**: **Me**
   - **Who has access**: **Anyone**
4. Klik **Deploy**, lalu salin **Web app URL** yang muncul (berakhiran `/exec`).

## 4. Hubungkan ke Frontend
1. Buka file `js/config.js`.
2. Tempelkan URL Web App ke properti `API_URL`:
   ```js
   API_URL: 'https://script.google.com/macros/s/XXXXX/exec',
   ```
3. Simpan file. Aplikasi kini membaca dan menyimpan data langsung ke Google Sheets.

## 5. Akses Portal Dashboard & Akun Default
Untuk menjaga keamanan tampilan publik, **tidak ada tombol masuk dashboard di Landing Page**.
Untuk masuk ke dashboard, ketik manual **`/login`** pada akhir URL browser (contoh: `http://localhost:8080/login/` atau `https://domainanda.com/login/`).

### Akun Default (dari `setupDatabase()` / `generateSeed()`):
| Role | Username | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Pemimpin Utama** | `pemimpinutama` | `admin123` | Akses penuh semua menu (Pendaftar, Jenjang, Akun Admin, Akun Pemimpin, Pengaturan) |
| **Pemimpin** | `pemimpin1` | `admin123` | Read-only pada menu Data Pendaftar & Data Jenjang |
| **Admin KB-TK Tahfidz** | `admin_kbtk` | `admin123` | Tanpa sidebar; hanya Data Pendaftar KB-TK TAHFIDZ |
| **Admin KBIT** | `admin_kbit` | `admin123` | Tanpa sidebar; hanya Data Pendaftar KBIT |
| **Admin TKIT** | `admin_tkit` | `admin123` | Tanpa sidebar; hanya Data Pendaftar TKIT |
| **Admin SDIT** | `admin_sdit` | `admin123` | Tanpa sidebar; hanya Data Pendaftar SDIT |
| **Admin SMPIT** | `admin_smpit` | `admin123` | Tanpa sidebar; hanya Data Pendaftar SMPIT |
