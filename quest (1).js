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

  function langkah() {
    if (!mode) return;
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
