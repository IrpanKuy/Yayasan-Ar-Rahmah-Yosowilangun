/**
 * Logika Halaman Cek Status Pendaftaran SPMB Yayasan Ar Rahmah Yosowilangun
 */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('statusCheckForm');
  const alertBox = document.getElementById('statusAlert');
  const resultBox = document.getElementById('statusResult');
  const cekBtn = document.getElementById('cekBtn');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.classList.add('hidden');
    resultBox.classList.add('hidden');

    const nama = document.getElementById('cekNama').value.trim();
    const tanggalLahir = document.getElementById('cekTanggalLahir').value;

    if (!nama || !tanggalLahir) {
      const msg = 'Nama lengkap dan tanggal lahir wajib diisi.';
      alertBox.textContent = msg;
      alertBox.className = 'alert alert-error';
      alertBox.classList.remove('hidden');
      Helpers.swalAlert({ icon: 'warning', title: 'Data Belum Lengkap', text: msg });
      return;
    }

    cekBtn.disabled = true;
    cekBtn.textContent = 'Memeriksa Data...';
    Helpers.swalLoadingToast('Memeriksa status di server...');

    try {
      const res = await ApiClient.request('checkStatus', {
        nama,
        tanggal_lahir: tanggalLahir
      }, 'GET');

      if (res.status === 'not_found') {
        const msg = res.message || 'Data pendaftar tidak ditemukan. Periksa kembali ejaan nama dan tanggal lahir.';
        alertBox.textContent = msg;
        alertBox.className = 'alert alert-error';
        alertBox.classList.remove('hidden');
        Helpers.swalAlert({ icon: 'info', title: 'Data Tidak Ditemukan', text: msg });
        return;
      }

      if (res.status !== 'success' || !res.data) {
        const msg = res.message || 'Gagal memeriksa status pendaftaran.';
        alertBox.textContent = msg;
        alertBox.className = 'alert alert-error';
        alertBox.classList.remove('hidden');
        Helpers.swalAlert({ icon: 'error', title: 'Gagal Memeriksa Status', text: msg });
        return;
      }

      renderStatusResult(res.data);
      Helpers.swalToast({ icon: 'success', title: `Data ditemukan (${res.data.status})` });
    } catch (err) {
      const msg = 'Terjadi gangguan koneksi saat mengambil data status.';
      alertBox.textContent = msg;
      alertBox.className = 'alert alert-error';
      alertBox.classList.remove('hidden');
      Helpers.swalAlert({ icon: 'error', title: 'Gangguan Koneksi', text: msg });
    } finally {
      cekBtn.disabled = false;
      cekBtn.textContent = 'Cek Status Pendaftaran';
    }
  });

  function renderStatusResult(item) {
    const safeNama = Helpers.escapeHtml(item.nama);
    const safeJenjang = Helpers.escapeHtml(item.jenjang);
    const safeCatatan = item.catatan ? Helpers.escapeHtml(item.catatan) : '';
    const safePetugas = item.diproses_oleh ? Helpers.escapeHtml(item.diproses_oleh) : '';

    let boxClass = 'pending';
    let headline = `Sedang Diproses`;
    let message = `Pendaftaran Ananda <strong>${safeNama}</strong> pada jenjang <strong>${safeJenjang}</strong> saat ini <strong>sedang di proses</strong> oleh panitia SPMB Yayasan Ar Rahmah Yosowilangun. Silakan cek kembali secara berkala.`;

    if (item.status === 'Diterima') {
      boxClass = 'accepted';
      headline = 'Selamat, Diterima!';
      message = `Selamat, Ananda <strong>${safeNama}</strong> dinyatakan <strong>Diterima</strong> sebagai calon peserta didik baru pada jenjang <strong>${safeJenjang}</strong> Yayasan Ar Rahmah Yosowilangun Tahun Ajaran 2027/2028.`;
    } else if (item.status === 'Ditolak') {
      boxClass = 'rejected';
      headline = 'Mohon Maaf, Tidak Diterima';
      message = `Mohon Maaf, Ananda <strong>${safeNama}</strong> dinyatakan <strong>Tidak Diterima</strong> pada seleksi jenjang <strong>${safeJenjang}</strong> Tahun Ajaran 2027/2028.`;
    }

    resultBox.className = `status-result-box ${boxClass}`;
    resultBox.innerHTML = `
      <h3>${headline}</h3>
      <p>${message}</p>
      <div class="status-meta-list">
        <div><span>No. Pendaftaran</span><strong>${Helpers.escapeHtml(item.id)}</strong></div>
        <div><span>Jenjang</span><strong>${safeJenjang}</strong></div>
        <div><span>Tanggal Lahir</span><strong>${Helpers.formatTanggalIndo(item.tanggal_lahir)}</strong></div>
        <div><span>Status</span><strong>${Helpers.escapeHtml(item.status)}</strong></div>
        ${safeCatatan ? `<div><span>Catatan Panitia</span><strong>${safeCatatan}</strong></div>` : ''}
        ${safePetugas ? `<div><span>Diproses Oleh</span><strong>${safePetugas}</strong></div>` : ''}
      </div>
    `;
    resultBox.classList.remove('hidden');
  }
});
