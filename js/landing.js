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

function splitJenjangLabel(namaJenjang) {
  const raw = String(namaJenjang || '').trim();
  const match = raw.match(/^([^(]+)\(([^)]+)\)$/);
  if (match) {
    return {
      title: match[1].trim(),
      subtitle: match[2].trim()
    };
  }
  if (raw === 'KB-TK TAHFIDZ') {
    return {
      title: 'KB-TK TAHFIDZ',
      subtitle: 'Program Tahfidz Usia Dini'
    };
  }
  return { title: raw, subtitle: '' };
}

function renderJenjangQuotaList(items) {
  const miniList = document.getElementById('jenjangMiniList');
  const totalBadge = document.getElementById('kuotaTotalBadge');
  if (!miniList) return;

  const totalKuota = items.reduce((sum, item) => sum + (Number(item.kuota) || 0), 0);
  const totalSisa = items.reduce((sum, item) => sum + Math.max(0, Number(item.sisa_kuota) || 0), 0);

  if (totalBadge) {
    totalBadge.textContent = `Sisa ${totalSisa} / ${totalKuota} kursi`;
  }

  miniList.innerHTML = items
    .map((j) => {
      const label = splitJenjangLabel(j.nama_jenjang);
      const kuota = Number(j.kuota) || 0;
      const diterima = Number(j.diterima) || 0;
      const sisaRaw = j.sisa_kuota !== undefined && j.sisa_kuota !== null ? Number(j.sisa_kuota) : kuota - diterima;
      const sisa = Math.max(0, Number.isFinite(sisaRaw) ? sisaRaw : 0);
      const isFull = sisa === 0 && kuota > 0;

      return `
        <li class="kuota-item">
          <div class="kuota-row-top">
            <div class="kuota-label">
              <span class="kuota-title">${Helpers.escapeHtml(label.title)}</span>
              ${label.subtitle ? `<span class="kuota-sub">${Helpers.escapeHtml(label.subtitle)}</span>` : ''}
            </div>
            <span class="kuota-badge${isFull ? ' is-full' : ''}">${isFull ? 'Penuh' : `Sisa ${sisa} / ${kuota}`}</span>
          </div>
        </li>
      `;
    })
    .join('');
}

function getSelectedTahunPendaftaran() {
  const input = document.getElementById('tahun_pendaftaran');
  const val = String(input?.value || '').trim();
  return /^\d{4}$/.test(val) ? val : CONFIG.DEFAULT_TAHUN_PENDAFTARAN;
}

async function loadPublicJenjang(showNotif = true) {
  const miniList = document.getElementById('jenjangMiniList');
  const titleEl = document.getElementById('kuotaBoxTitle');
  if (!miniList && !document.getElementById('jenjang')) return;

  const tahun = getSelectedTahunPendaftaran();
  if (titleEl) {
    titleEl.textContent = `Kuota Jenjang ${tahun}`;
  }

  if (showNotif) {
    Helpers.swalLoadingToast('Mengambil data kuota jenjang...');
  }

  try {
    const res = await ApiClient.request('getPublicJenjang', { tahun }, 'GET');
    if (res.status === 'success' && Array.isArray(res.data)) {
      publicJenjangStats = res.data;
      renderJenjangQuotaList(res.data);
      updateSelectedJenjangInfo();
      if (showNotif) {
        Helpers.swalToast({ icon: 'success', title: 'Data kuota jenjang berhasil dimuat', timer: 2000 });
      }
    } else if (showNotif) {
      Helpers.swalToast({ icon: 'error', title: res.message || 'Gagal memuat data kuota', timer: 2600 });
    }
  } catch (err) {
    if (miniList) {
      miniList.innerHTML = '<li class="kuota-loading"><span>Informasi kuota akan tampil setelah terhubung.</span></li>';
    }
    if (showNotif) {
      Helpers.swalToast({ icon: 'error', title: 'Gagal terhubung saat memuat data kuota', timer: 2600 });
    }
  }
}

function updateSelectedJenjangInfo() {
  const jenjangSelect = document.getElementById('jenjang');
  const nisnGroup = document.getElementById('nisnGroup');
  const nisnInput = document.getElementById('nisn');
  const kuotaInfo = document.getElementById('kuotaInlineInfo');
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

  if (kuotaInfo) {
    const found = publicJenjangStats.find((j) => j.nama_jenjang === val);
    if (found) {
      kuotaInfo.textContent = `Kuota tersedia: ${found.sisa_kuota} kursi dari total ${found.kuota} kursi (${found.total_pendaftar} pendaftar masuk).`;
      kuotaInfo.classList.remove('hidden');
    } else {
      kuotaInfo.classList.add('hidden');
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
  tahunInput?.addEventListener('change', () => loadPublicJenjang(true));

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
      loadPublicJenjang(false);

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
