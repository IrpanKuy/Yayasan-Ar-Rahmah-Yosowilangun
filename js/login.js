/**
 * Logika Halaman Login Portal Pengelola SPMB
 */
document.addEventListener('DOMContentLoaded', () => {
  if (Helpers.getSession()) {
    window.location.replace('../dashboard/');
    return;
  }

  const flash = Helpers.consumeFlash();
  if (flash) {
    Helpers.swalAlert({
      icon: flash.icon || 'success',
      title: flash.title || 'Informasi',
      text: flash.text || ''
    });
  }

  const form = document.getElementById('loginForm');
  const alertBox = document.getElementById('loginAlert');
  const loginBtn = document.getElementById('loginBtn');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.classList.add('hidden');

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    loginBtn.disabled = true;
    loginBtn.textContent = 'Memeriksa Akun...';
    Helpers.swalLoadingToast('Memverifikasi akun ke server...');

    try {
      const res = await ApiClient.request('login', { username, password }, 'POST');
      if (res.status !== 'success' || !res.user) {
        const msg = res.message || 'Username atau password salah.';
        alertBox.textContent = msg;
        alertBox.className = 'alert alert-error';
        alertBox.classList.remove('hidden');
        await Helpers.swalAlert({
          icon: 'error',
          title: 'Login Gagal',
          text: msg
        });
        return;
      }

      Helpers.setSession(res.user);
      Helpers.setFlash({
        toast: true,
        icon: 'success',
        title: `Selamat datang, ${res.user.name}!`
      });
      await Helpers.swalAlert({
        icon: 'success',
        title: 'Login Berhasil!',
        text: `Selamat datang, ${res.user.name}. Mengalihkan ke dashboard...`,
        timer: 1100,
        showConfirmButton: false
      });
      window.location.replace('../dashboard/');
    } catch (err) {
      const msg = 'Gagal terhubung ke server. Pastikan konfigurasi API sudah benar.';
      alertBox.textContent = msg;
      alertBox.className = 'alert alert-error';
      alertBox.classList.remove('hidden');
      await Helpers.swalAlert({
        icon: 'error',
        title: 'Gangguan Koneksi',
        text: msg
      });
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Masuk ke Dashboard';
    }
  });
});
