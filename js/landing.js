/**
 * Logika Landing Page SPMB Yayasan Ar Rahmah Yosowilangun
 */
document.addEventListener('DOMContentLoaded', () => {
  initAOS();
  initMobileNav();
  initBrosurSlider();
  initLightbox();
  initFormPendaftaran();
  loadPublicJenjang();
});

function initAOS() {
  if (typeof AOS !== 'undefined') {
    AOS.init({
      duration: 650,
      easing: 'ease-out-cubic',
      once: true,
      offset: 50
    });
  }
}

let publicJenjangStats = [];

function initMobileNav() {
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if (!toggle || !links) return;

  toggle.addEventListener('click', () => {
    links.classList.toggle('open');
  });

  links.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      links.classList.remove('open');
    });
  });
}

function initBrosurSlider() {
  const track = document.getElementById('brosurTrack');
  const prevBtn = document.getElementById('brosurPrev');
  const nextBtn = document.getElementById('brosurNext');
  const dots = document.querySelectorAll('#brosurDots .slider-dot');
  const viewport = document.getElementById('brosurViewport');
  if (!track) return;

  const total = track.children.length;
  let current = 0;
  let timer = null;

  function goTo(index) {
    current = (index + total) % total;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots.forEach((dot, i) => dot.classList.toggle('active', i === current));
  }

  function startAuto() {
    stopAuto();
    timer = setInterval(() => goTo(current + 1), 5000);
  }

  function stopAuto() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  prevBtn?.addEventListener('click', () => {
    goTo(current - 1);
    startAuto();
  });

  nextBtn?.addEventListener('click', () => {
    goTo(current + 1);
    startAuto();
  });

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.dataset.index || '0', 10);
      goTo(idx);
      startAuto();
    });
  });

  // Dukungan swipe pada layar sentuh
  let touchStartX = 0;
  viewport?.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
    stopAuto();
  }, { passive: true });

  viewport?.addEventListener('touchend', (e) => {
    const diff = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(diff) > 40) {
      goTo(diff < 0 ? current + 1 : current - 1);
    }
    startAuto();
  }, { passive: true });

  viewport?.addEventListener('mouseenter', stopAuto);
  viewport?.addEventListener('mouseleave', startAuto);

  startAuto();
}

function initLightbox() {
  const modal = document.getElementById('lightboxModal');
  const imgEl = document.getElementById('lightboxImg');
  const closeBtn = document.getElementById('closeLightbox');
  if (!modal || !imgEl) return;

  document.querySelectorAll('[data-zoom]').forEach((el) => {
    el.addEventListener('click', () => {
      imgEl.src = el.getAttribute('data-zoom');
      modal.classList.remove('hidden');
    });
  });

  function close() {
    modal.classList.add('hidden');
    imgEl.src = '';
  }

  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
}

function isJenjangFullItem(item) {
  if (!item) return false;
  if (typeof item.penuh === 'boolean') return item.penuh;
  const kuota = Number(item.kuota);
  const diterima = Number(item.diterima) || 0;
  const sisa = item.sisa_kuota !== undefined && item.sisa_kuota !== null
    ? Number(item.sisa_kuota)
    : (Number.isFinite(kuota) ? kuota - diterima : 1);
  return Number.isFinite(sisa) && sisa <= 0;
}

function syncJenjangSelectOptions(items) {
  const jenjangSelect = document.getElementById('jenjang');
  if (!jenjangSelect || !Array.isArray(items)) return;

  Array.from(jenjangSelect.options).forEach((opt) => {
    if (!opt.value) return;
    if (!opt.dataset.baseLabel) {
      opt.dataset.baseLabel = opt.textContent.trim();
    }
    const baseLabel = opt.dataset.baseLabel;
    const found = items.find((j) => j.nama_jenjang === opt.value);
    const full = isJenjangFullItem(found);

    if (full) {
      opt.disabled = true;
      opt.textContent = `${baseLabel} (kuota jenjang ini penuh)`;
      if (jenjangSelect.value === opt.value) {
        jenjangSelect.value = '';
      }
    } else {
      opt.disabled = false;
      opt.textContent = baseLabel;
    }
  });
}

function getSelectedTahunPendaftaran() {
  const input = document.getElementById('tahun_pendaftaran');
  const val = String(input?.value || '').trim();
  return /^\d{4}$/.test(val) ? val : CONFIG.DEFAULT_TAHUN_PENDAFTARAN;
}

async function loadPublicJenjang() {
  const jenjangSelect = document.getElementById('jenjang');
  if (!jenjangSelect) return;

  const tahun = getSelectedTahunPendaftaran();

  try {
    const res = await ApiClient.request('getPublicJenjang', { tahun }, 'GET');
    if (res.status === 'success' && Array.isArray(res.data)) {
      publicJenjangStats = res.data;
      syncJenjangSelectOptions(res.data);
      updateSelectedJenjangInfo();
    }
  } catch (err) {
    // Abaikan error latar belakang saat memeriksa ketersediaan jenjang
  }
}

function updateSelectedJenjangInfo() {
  const jenjangSelect = document.getElementById('jenjang');
  const nisnGroup = document.getElementById('nisnGroup');
  const nisnInput = document.getElementById('nisn');
  if (!jenjangSelect) return;

  const val = jenjangSelect.value;
  const needNisn = Helpers.requiresNisn(val);

  if (nisnGroup && nisnInput) {
    if (needNisn) {
      nisnGroup.classList.remove('hidden');
      nisnInput.required = true;
    } else {
      nisnGroup.classList.add('hidden');
      nisnInput.required = false;
      nisnInput.value = '';
    }
  }
}

function initFormPendaftaran() {
  const form = document.getElementById('spmbForm');
  const jenjangSelect = document.getElementById('jenjang');
  const alertBox = document.getElementById('daftarAlert');
  const submitBtn = document.getElementById('submitDaftarBtn');
  const successModal = document.getElementById('successModal');
  const successSummary = document.getElementById('successSummary');
  const closeSuccess = document.getElementById('closeSuccessModal');

  if (!form) return;

  jenjangSelect?.addEventListener('change', updateSelectedJenjangInfo);
  const tahunInput = document.getElementById('tahun_pendaftaran');
  tahunInput?.addEventListener('input', () => {
    const v = String(tahunInput.value || '').trim();
    if (/^\d{4}$/.test(v)) loadPublicJenjang();
  });
  tahunInput?.addEventListener('change', loadPublicJenjang);

  closeSuccess?.addEventListener('click', () => {
    successModal?.classList.add('hidden');
  });

  function showAlert(msg, type = 'error') {
    if (alertBox) {
      alertBox.textContent = msg;
      alertBox.className = `alert ${type === 'success' ? 'alert-success' : 'alert-error'}`;
      alertBox.classList.remove('hidden');
    }
    Helpers.swalAlert({
      icon: type === 'success' ? 'success' : 'warning',
      title: type === 'success' ? 'Berhasil' : 'Periksa Data Pendaftaran',
      text: msg
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox?.classList.add('hidden');

    const nama = document.getElementById('nama').value.trim();
    const jenjang = document.getElementById('jenjang').value;
    const nisn = document.getElementById('nisn').value.trim();
    const gender = document.getElementById('gender').value;
    const tempatLahir = document.getElementById('tempat_lahir').value.trim();
    const anakKe = parseInt(document.getElementById('anak_ke').value, 10);
    const jumlahSaudara = parseInt(document.getElementById('jumlah_saudara').value, 10);
    const tahunPendaftaran = String(document.getElementById('tahun_pendaftaran')?.value || CONFIG.DEFAULT_TAHUN_PENDAFTARAN).trim();
    const tanggalLahir = document.getElementById('tanggal_lahir').value;

    if (!/^\d{4}$/.test(tahunPendaftaran)) {
      showAlert('Tahun Pendaftaran harus berupa 4 digit angka (contoh: 2027).');
      return;
    }

    const selectedStats = publicJenjangStats.find((j) => j.nama_jenjang === jenjang);
    if (isJenjangFullItem(selectedStats)) {
      showAlert('Maaf, kuota jenjang ini penuh. Silakan pilih jenjang lain yang masih tersedia.');
      return;
    }

    if (anakKe > jumlahSaudara) {
      showAlert('Nomor "Anak ke" tidak boleh lebih besar dari "Dari berapa bersaudara".');
      return;
    }

    if (Helpers.requiresNisn(jenjang) && !/^\d{6,12}$/.test(nisn)) {
      showAlert('NISN harus berupa angka (6–12 digit).');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Mengirim Pendaftaran...';
    Helpers.swalLoadingToast('Mengirim pendaftaran ke server...');

    try {
      const res = await ApiClient.request('register', {
        nama,
        jenjang,
        nisn: Helpers.requiresNisn(jenjang) ? nisn : '',
        gender,
        anak_ke: anakKe,
        jumlah_saudara: jumlahSaudara,
        tempat_lahir: tempatLahir,
        tanggal_lahir: tanggalLahir,
        tahun_pendaftaran: tahunPendaftaran
      }, 'POST');

      if (res.status !== 'success') {
        showAlert(res.message || 'Pendaftaran gagal dikirim.');
        return;
      }

      form.reset();
      if (tahunInput) tahunInput.value = tahunPendaftaran;
      updateSelectedJenjangInfo();
      loadPublicJenjang();

      if (typeof Swal !== 'undefined' && res.data) {
        const result = await Swal.fire({
          icon: 'success',
          title: 'Pendaftaran Berhasil!',
          html: `
            <p style="margin-bottom:12px;color:#4b5563;font-size:0.92rem;">Data calon peserta didik telah tersimpan.</p>
            <div class="modal-summary" style="margin-bottom:0;">
              <div><span>No. Pendaftaran</span><strong>${Helpers.escapeHtml(res.data.id)}</strong></div>
              <div><span>Tahun Pendaftaran</span><strong>${Helpers.escapeHtml(res.data.tahun_pendaftaran || tahunPendaftaran)}</strong></div>
              <div><span>Nama Lengkap</span><strong>${Helpers.escapeHtml(res.data.nama)}</strong></div>
              <div><span>Jenjang</span><strong>${Helpers.escapeHtml(res.data.jenjang)}</strong></div>
              <div><span>Status Awal</span><strong>${Helpers.escapeHtml(res.data.status)}</strong></div>
            </div>
          `,
          showCancelButton: true,
          confirmButtonColor: '#059669',
          cancelButtonColor: '#6b7280',
          confirmButtonText: 'Cek Status Sekarang',
          cancelButtonText: 'Tutup'
        });
        if (result.isConfirmed) {
          window.location.href = 'status.html';
        }
      } else {
        if (successSummary && res.data) {
          successSummary.innerHTML = `
            <div><span>No. Pendaftaran</span><strong>${Helpers.escapeHtml(res.data.id)}</strong></div>
            <div><span>Tahun Pendaftaran</span><strong>${Helpers.escapeHtml(res.data.tahun_pendaftaran || tahunPendaftaran)}</strong></div>
            <div><span>Nama Lengkap</span><strong>${Helpers.escapeHtml(res.data.nama)}</strong></div>
            <div><span>Jenjang</span><strong>${Helpers.escapeHtml(res.data.jenjang)}</strong></div>
            <div><span>Status Awal</span><strong>${Helpers.escapeHtml(res.data.status)}</strong></div>
          `;
        }
        successModal?.classList.remove('hidden');
      }
    } catch (err) {
      showAlert('Terjadi kesalahan koneksi saat mengirim pendaftaran. Silakan coba lagi.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Kirim Pendaftaran';
    }
  });
}
