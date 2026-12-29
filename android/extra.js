// Data karakter untuk dashboard + tetap berjalan di latar belakang
(() => {
  const satu = (q) => document.querySelector(q);
  const teks = (q) => { const e = satu(q); return e ? e.textContent.trim() : ''; };
  // "12.345" / "12,345" = dua belas ribu; "1.2K" / "1,2K" = seribu dua ratus
  const angka = (s) => {
    const m = String(s).match(/(\d[\d.,\s]*)([kKmMbB]?)/);
    if (!m) return null;
    const kali = { k: 1e3, m: 1e6, b: 1e9 }[m[2].toLowerCase()];
    if (!kali) return Number(m[1].replace(/\D/g, ''));
    return Math.round(parseFloat(m[1].replace(',', '.')) * kali);
  };

  window.lhBot.info = () => {
    const emas = document.querySelectorAll('.tc-money > b');
    const bilahExp = satu('.pt-exp, .tc-exp');
    let exp = teks('.pf22-exp.base small');
    if (!exp && bilahExp) exp = (bilahExp.getAttribute('aria-label') || '').replace(/[^\d.%]/g, '');
    let gold = null;
    if (satu('.pt-money b')) gold = angka(teks('.pt-money b'));
    else if (emas.length) gold = angka(emas[emas.length - 1].textContent);
    const auto = satu('button[data-tut="auto"]');
    return {
      nama: teks('.pf22-name') || teks('.pt-name'),
      level: angka(teks('.pf22-lv') || teks('.pt-level')),
      kelas: teks('.pf22-class'),
      hp: teks('.pf22-bar.hp em') || teks('.pt-bar.hp em'),
      exp: exp ? parseFloat(exp.replace(',', '.')) : null,
      gold: gold,
      auto: !!auto && (auto.classList.contains('on') || auto.classList.contains('lit')),
      hemat: !!satu('.psv:not(.leaving)'),
      status: window.__lhStatus || ''
    };
  };

  // Saat aplikasi di latar belakang, layar tidak memberi frame: pakai timer
  const asli = window.requestAnimationFrame.bind(window);
  const batal = window.cancelAnimationFrame.bind(window);
  const antre = new Map();
  let nomor = 0, latar = false;
  const jadwal = (id) => {
    const t = antre.get(id);
    const jalan = () => { antre.delete(id); t.cb(performance.now()); };
    t.pakaiTimer = latar;
    t.h = latar ? setTimeout(jalan, 250) : asli(jalan);
  };
  window.requestAnimationFrame = (cb) => {
    const id = 2000000000 + (++nomor);
    antre.set(id, { cb });
    jadwal(id);
    return id;
  };
  const hentikan = (t) => (t.pakaiTimer ? clearTimeout(t.h) : batal(t.h));
  window.cancelAnimationFrame = (id) => {
    const t = antre.get(id);
    if (!t) return batal(id);
    hentikan(t);
    antre.delete(id);
  };
  window.lhBot.latar = (nyala) => {
    if (latar === nyala) return;
    latar = nyala;
    antre.forEach((t, id) => { hentikan(t); jadwal(id); });
  };
})();
