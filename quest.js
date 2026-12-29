// Auto quest Lantern Hearth (dipakai versi PC dan Android)
// Alur: pilih quest -> jalan -> terima -> kerjakan -> setor -> lanjut
(() => {
  if (window.lhSetQuest) return;
  let mode = '', nama = '', tanda = '', dipilih = '', teksSkip = '';
  let klikTerakhir = 0, progresTerakhir = 0, progres = '', autoDariBot = false;
  const dikenal = new Set();
  const lewati = new Map(); // nama quest macet -> waktu boleh dicoba lagi
  const satu = (q) => document.querySelector(q);
  const semua = (q) => Array.from(document.querySelectorAll(q));
  const teks = (el) => (el ? el.textContent.trim() : '');
  const judul = (el) => teks(el.querySelector('.tq-title b') || el.querySelector('b'));
  const lapor = (t) => { window.__lhStatus = t ? 'v2 ' + t : ''; };
  const baruDiklik = () => Date.now() - klikTerakhir < 90000;

  function aturAuto(nyala) {
    const b = satu('button[data-tut="auto"]');
    if (!b) return;
    const on = b.classList.contains('on') || b.classList.contains('lit');
    if (on === nyala) return;
    b.click();
    autoDariBot = nyala;
  }

  function cerita() {
    if (teksSkip) {
      const ya = semua('button').find((b) => teks(b) === teksSkip && !b.closest('.story-controls'));
      if (ya) { teksSkip = ''; ya.click(); return true; }
    }
    const lompat = semua('.story-controls button').pop();
    if (lompat) {
      if (!lompat.disabled) { teksSkip = teks(lompat); lompat.click(); }
      else lapor('pilih jawaban cerita sendiri');
      return true;
    }
    const potong = satu('button.gcut-skip');
    if (potong) { potong.click(); return true; }
    return false;
  }

  function jendelaQuest() {
    const jendela = satu('.lh-window.qw');
    if (!jendela) return false;
    const h = teks(jendela.querySelector('.qw-title h3'));
    const tombol = jendela.querySelector('.qw-actions .btn.primary');
    if (tombol && !tombol.disabled && (baruDiklik() || h === dipilih || dikenal.has(h))) {
      tombol.click(); // Terima atau Setor
      progresTerakhir = Date.now();
      tanda = '';
      return true;
    }
    if (baruDiklik()) {
      if (tombol && tombol.disabled) lewati.set(h, Date.now() + 600000);
      const tutup = jendela.querySelector('button.esc');
      if (tutup) tutup.click();
    }
    return true;
  }

  function obrolanNpc() {
    if (!satu('.dlg .dlg-choices')) return false;
    const pilihan = semua('.dlg-choices button');
    const tanya = (b) => teks(b.querySelector('.mark'));
    const label = (b) => teks(b.querySelector('.label'));
    const tulisan = (b) => teks(b.querySelector('em')); // "New Quest" / "Complete"
    const quest = (b) => /^(new quest|complete)$/i.test(tulisan(b))
      || tanya(b) === '!' || tanya(b) === '?';
    // Daftar dibaca dari atas, jadi quest nomor 1 selalu didahulukan
    const ambil = pilihan.find((b) => quest(b) && !lewati.has(label(b)))
      || pilihan.find((b) => (b.dataset.tut || '').startsWith('npc-talk:'));
    if (ambil) {
      dipilih = label(ambil);
      lapor('pilih: ' + dipilih);
      klikTerakhir = Date.now();
      ambil.click();
      return true;
    }
    const pamit = satu('.dlg-choices button.bye');
    if (pamit && baruDiklik()) pamit.click();
    return true;
  }

  function pilihQuest() {
    const lipat = semua('.quest-tracker .tq-fold, .quest-tracker .pt-fold')
      .find((b) => b.getAttribute('aria-expanded') === 'false');
    if (lipat) { lipat.click(); return; }
    let daftar = semua('.quest-tracker .tq-group.tq-' + mode + ' .tracked');
    let tawaran = semua('.quest-tracker .tq-offer.tq-' + mode);
    if (mode === 'main' && !daftar.length && !tawaran.length) {
      daftar = semua('.quest-tracker .tq-group.tq-hunt .tracked');
      tawaran = semua('.quest-tracker .tq-offer.tq-hunt');
    }
    daftar.concat(tawaran).forEach((el) => dikenal.add(judul(el)));
    lewati.forEach((sampai, n) => { if (Date.now() > sampai) lewati.delete(n); });
    const boleh = (el) => !lewati.has(judul(el));
    const aktif = daftar.filter(boleh);
    const target = aktif.find((el) => el.classList.contains('ready'))
      || aktif.find((el) => judul(el) === nama)
      || aktif[0] || tawaran.filter(boleh)[0];
    if (!target) { lapor('quest ' + mode + ' tidak ada di layar'); return; }

    const kini = Date.now();
    nama = judul(target);
    lapor(mode + ': ' + nama);
    const isi = mode + '|' + target.className + '|' + target.textContent;
    if (isi !== progres) { progres = isi; progresTerakhir = kini; }
    const siap = target.classList.contains('ready');
    const hitung = !siap && Array.from(target.querySelectorAll('.tq-obj:not(.done) span'))
      .some((s) => s.textContent.includes('/'));

    // Quest baru, berubah jadi siap setor, atau diam 60 detik: klik untuk jalan
    const kunci = mode + '|' + nama + '|' + siap;
    if (kunci !== tanda || (kini - progresTerakhir > 60000 && kini - klikTerakhir > 60000)) {
      tanda = kunci;
      if (autoDariBot) aturAuto(false);
      klikTerakhir = kini;
      target.click();
      return;
    }
    // Sudah lama di tujuan tapi progres tidak naik: nyalakan AUTO
    if (hitung && kini - progresTerakhir > 25000 && kini - klikTerakhir > 25000) aturAuto(true);
    // Macet 8 menit (misalnya quest mancing): coba quest lain dulu
    if (kini - progresTerakhir > 480000 && aktif.length + tawaran.length > 1) {
      lewati.set(nama, kini + 900000);
      progresTerakhir = kini;
    }
  }

  // Auto hidup lagi: berlaku walau quest sedang mati
  let mati = 0;
  function hidupLagi() {
    const b = satu('[data-tut="respawn"]');
    if (!b) { mati = 0; return false; }
    if (!mati) mati = Date.now();
    lapor('karakter mati, kembali ke waypoint');
    if (Date.now() - mati > 4000 && !b.disabled) {
      mati = Date.now();
      aturAuto(false);
      tanda = ''; // quest diklik ulang supaya karakter jalan balik
      b.click();
    }
    return true;
  }

  function langkah() {
    if (hidupLagi() || !mode) return;
    if (cerita() || jendelaQuest() || obrolanNpc()) return;
    pilihQuest();
  }

  window.lhSetQuest = (baru) => {
    if (baru === mode) return;
    if (autoDariBot) aturAuto(false);
    mode = baru;
    nama = tanda = progres = dipilih = '';
    lewati.clear();
    lapor('');
  };
  window.lhBot = window.lhBot || {};
  window.lhBot.quest = window.lhSetQuest;
  setInterval(() => { try { langkah(); } catch (e) { lapor('error: ' + e.message); } }, 1500);
})();

// Auto Nambang dan Auto Mancing: karakter harus sudah berada di dekat batu atau air
(() => {
  if (window.lhSetKerja) return;
  let mode = '', klik = 0, aktif = 0;
  const satu = (q) => document.querySelector(q);
  const lapor = (t) => { window.__lhStatus = t; };

  function matikanAuto() {
    const b = satu('button[data-tut="auto"]');
    if (b && (b.classList.contains('on') || b.classList.contains('lit'))) b.click();
  }

  function mancing(kini) {
    const oto = satu('.lf-auto');
    if (oto && !oto.classList.contains('on')) { oto.click(); aktif = kini; return; }
    if (oto || satu('.lf-hint')) { aktif = kini; lapor('mancing: menunggu ikan'); return; }
    if (kini - klik > 5000) {
      klik = kini;
      ['keydown', 'keyup'].forEach((jenis) => window.dispatchEvent(
        new KeyboardEvent(jenis, { code: 'KeyF', key: 'f', bubbles: true })));
    }
    lapor(kini - aktif > 20000
      ? 'mancing: dekati air, cek pancing dan umpan'
      : 'mancing: melempar kail');
  }

  function nambang(kini) {
    if (satu('.lm-strike, .lm-pips')) { aktif = kini; lapor('nambang: memukul batu'); return; }
    // Tombol Interact tidak sengaja membuka obrolan NPC: tutup lagi
    const pamit = satu('.dlg .dlg-choices button.bye');
    if (pamit) { pamit.click(); lapor('nambang: menjauhlah dari NPC'); return; }
    if (kini - klik > 4000) {
      // Ikon tangan (Interact) sama di semua bahasa
      const ikon = satu('button.tc-small path[d^="M8 12.5V5.5"]');
      if (!ikon) { lapor('nambang: tombol Interact tidak ditemukan'); return; }
      klik = kini;
      ikon.closest('button').click();
    }
    lapor(kini - aktif > 30000
      ? 'nambang: tidak ada batu di dekat sini, pindah mendekati batu'
      : 'nambang: mencari batu');
  }

  window.lhSetKerja = (baru) => {
    if (baru === mode) return;
    const oto = satu('.lf-auto.on');
    if (mode === 'mancing' && oto) oto.click();
    mode = baru;
    klik = 0;
    aktif = Date.now();
    lapor('');
  };
  window.lhBot = window.lhBot || {};
  window.lhBot.kerja = window.lhSetKerja;
  setInterval(() => {
    if (!mode) return;
    try {
      matikanAuto();
      (mode === 'mancing' ? mancing : nambang)(Date.now());
    } catch (e) { lapor('error: ' + e.message); }
  }, 1500);
})();

// Auto sambung ulang: koneksi putus, layar pilih karakter, dan AUTO setelah dimuat ulang
(() => {
  if (window.__lhSambung) return;
  window.__lhSambung = true;
  let putus = 0, klik = 0, pulihkan = true;
  const satu = (q) => document.querySelector(q);
  const lapor = (t) => { window.__lhStatus = t; };
  const simpanan = {
    baca: () => { try { return sessionStorage.getItem('lhAuto'); } catch (e) { return null; } },
    tulis: (v) => { try { sessionStorage.setItem('lhAuto', v); } catch (e) {} }
  };

  setInterval(() => {
    const kini = Date.now();
    const tirai = satu('.reconnect-veil');
    if (tirai) {
      if (!putus) { putus = klik = kini; }
      pulihkan = true;
      lapor('koneksi putus, menyambung ulang');
      const tombol = tirai.querySelector('.k2-btn.primary');
      if (tombol && !tombol.disabled && kini - klik > 15000) { klik = kini; tombol.click(); }
      // Selama masih mencoba (lentera bergoyang) jangan dimuat ulang: bisa sedang antre
      if (!tirai.querySelector('.k2-sway') && kini - putus > 90000) location.reload();
      return;
    }
    putus = 0;
    const masuk = Array.from(document.querySelectorAll('.cs-enter'))
      .find((b) => b.offsetParent !== null);
    if (masuk) {
      pulihkan = true;
      if (kini - klik > 10000) { klik = kini; lapor('masuk lagi ke dunia'); masuk.click(); }
      return;
    }
    const auto = satu('button[data-tut="auto"]');
    if (!auto || satu('[data-tut="respawn"]')) return;
    const nyala = auto.classList.contains('on') || auto.classList.contains('lit');
    if (pulihkan) {
      pulihkan = false;
      if (simpanan.baca() === '1' && !nyala) auto.click();
      return;
    }
    simpanan.tulis(nyala ? '1' : '0');
  }, 2000);
})();
