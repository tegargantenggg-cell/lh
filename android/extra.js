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

  // Isi tas digabung per nama barang (yang sedang dipakai tidak ikut)
  let dimuat = 0;
  const isiTas = () => {
    if (!window.__lhToko) {
      // Data game baru bisa dibaca setelah karakter masuk dunia
      if (window.__lhMuat && satu('button[data-tut="auto"]') && Date.now() - dimuat > 60000) {
        dimuat = Date.now();
        window.__lhMuat().catch(() => {});
      }
      return null;
    }
    const jumlah = {};
    (window.__lhToko.getState().inventory || []).forEach((b) => {
      if (b.equipped >= 0) return;
      const nama = String(b.item).split('-').map((k) => k.charAt(0).toUpperCase() + k.slice(1)).join(' ');
      jumlah[nama] = (jumlah[nama] || 0) + (b.qty || 1);
    });
    return Object.keys(jumlah).sort().map((n) => [n, jumlah[n]]);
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
      status: window.__lhStatus || '',
      tas: isiTas()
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

// Paksa grafik game serendah mungkin (disimpan di setelan game, lalu dimuat ulang sekali)
(() => {
  const paksa = {
    display: { quality: 'low', renderScale: 0.5, animatedScenery: false, monsterArt: 'auto',
      fps: 30, particles: 'off', maxPlayers: 10, ringAuras: 'off', backgroundSaver: true },
    interface: { othersFx: 'off', critShake: false, screenFlash: false }
  };
  try {
    const isi = JSON.parse(localStorage.getItem('lh.settings') || '{}') || {};
    let berubah = false;
    Object.keys(paksa).forEach((grup) => {
      isi[grup] = isi[grup] || {};
      Object.keys(paksa[grup]).forEach((k) => {
        if (isi[grup][k] !== paksa[grup][k]) { isi[grup][k] = paksa[grup][k]; berubah = true; }
      });
    });
    if (!berubah) return;
    // Penanda supaya tidak memuat ulang terus-menerus
    const sudah = Number(sessionStorage.getItem('lhRingan') || 0);
    if (Date.now() - sudah < 60000) return;
    sessionStorage.setItem('lhRingan', String(Date.now()));
    // Cegah game memasang preset otomatisnya sendiri
    localStorage.setItem('lh.autoPreset', '1');
    localStorage.setItem('lh.phoneFps60', '1');
    localStorage.setItem('lh.settings', JSON.stringify(isi));
    location.reload();
  } catch (e) { /* penyimpanan tidak tersedia */ }
})();

// Nambang: gagal 5x berturut-turut -> pindah ke channel paling sepi
(() => {
  if (window.__lhPindah || !window.lhBot.kerja) return;
  window.__lhPindah = true;
  const asli = window.lhBot.kerja;
  const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
  const satu = (q) => document.querySelector(q);
  const bekas = [];
  let kerja = '', sibuk = false, boleh = 0;

  window.lhBot.kerja = (k) => {
    if (k !== kerja) window.__lhGagal = 0;
    kerja = k;
    asli(k);
  };

  function kabar(t) {
    window.__lhStatus = t;
    const d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:fixed;left:10%;right:10%;top:18%;z-index:2147483647;padding:10px;'
      + 'border-radius:10px;background:#000d;color:#fff;font:14px sans-serif;text-align:center;pointer-events:none';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 5000);
  }

  async function pindah() {
    if (!window.__lhBukaCh) return kabar('Tidak bisa membuka daftar channel');
    window.__lhBukaCh();
    let kartu = [];
    for (let i = 0; i < 20 && !kartu.length; i++) {
      await jeda(500);
      kartu = Array.from(document.querySelectorAll('.ch2-card'));
    }
    const nomor = (c) => c.querySelector('.ch2-no b').textContent.trim();
    const isi = (c) => parseInt(c.querySelector('.ch2-count').textContent, 10);
    const sekarang = kartu.find((c) => c.classList.contains('current'));
    if (sekarang) bekas.push(nomor(sekarang));
    while (bekas.length > 2) bekas.shift();
    let pilihan = kartu.filter((c) => !c.disabled && !c.classList.contains('current'));
    // Jangan bolak-balik ke channel yang baru saja ditinggalkan
    const baru = pilihan.filter((c) => !bekas.includes(nomor(c)));
    if (baru.length) pilihan = baru;
    pilihan.sort((a, b) => isi(a) - isi(b));
    const tutup = satu('.ch2-actions .k2-btn:not(.primary)');
    if (!pilihan.length) { if (tutup) tutup.click(); return kabar('Tidak ada channel lain yang bisa dituju'); }
    const tujuan = nomor(pilihan[0]);
    pilihan[0].click();
    await jeda(500);
    const pergi = satu('.ch2-actions .k2-btn.primary');
    if (!pergi || pergi.disabled) { if (tutup) tutup.click(); return; }
    pergi.click();
    kabar('Ore kosong, pindah ke channel ' + tujuan);
    await jeda(8000);
  }

  setInterval(async () => {
    if (sibuk || kerja !== 'nambang' || (window.__lhGagal || 0) < 5 || Date.now() < boleh) return;
    sibuk = true;
    asli('');
    try { await pindah(); } catch (e) { kabar('error pindah channel: ' + e.message); }
    // Kalau gagal pindah (misalnya sedang bertarung), dicoba lagi nanti
    boleh = Date.now() + 45000;
    window.__lhGagal = 0;
    sibuk = false;
    if (kerja === 'nambang') asli('nambang');
  }, 2000);
})();

// Tingkat pickaxe tertinggi di tas (9 = tidak terbaca, semua ore dicoba)
window.__lhTier = () => {
  try {
    const tas = JSON.stringify(window.__lhToko.getState().inventory);
    const urut = ['copper', 'iron', 'silver', 'gold'];
    for (let i = 3; i >= 0; i--) if (tas.includes('"' + urut[i] + '-pickaxe"')) return i + 1;
  } catch (e) { /* data tas tidak terbaca */ }
  return 9;
};

// Ore yang sudah kamu tambang kosong di semua channel sampai tumbuh lagi.
// Waktu tumbuhnya dikirim game: diingat supaya bot hanya mendatangi ore yang siap.
(() => {
  if (window.__lhKosong) return;
  let ingat = {};
  try { ingat = JSON.parse(localStorage.getItem('lhOre') || '{}') || {}; } catch (e) {}

  function catat(dunia) {
    if (!dunia.veinEmpty || !dunia.map) return;
    let baru = false;
    dunia.veinEmpty.forEach((v, id) => {
      const batu = dunia.views.get(id);
      if (!batu) return;
      const k = dunia.map.id + '|' + Math.round(batu.pos.x) + '|' + Math.round(batu.pos.y);
      const sampai = Date.now() + (v.until - performance.now());
      if (Math.abs((ingat[k] || 0) - sampai) > 5000) { ingat[k] = sampai; baru = true; }
    });
    if (!baru) return;
    Object.keys(ingat).forEach((k) => { if (ingat[k] < Date.now()) delete ingat[k]; });
    try { localStorage.setItem('lhOre', JSON.stringify(ingat)); } catch (e) {}
  }

  window.__lhKosong = (dunia, p) => {
    catat(dunia);
    const awal = (dunia.map && dunia.map.id) + '|';
    return Object.keys(ingat).some((k) => {
      if (!k.startsWith(awal) || ingat[k] <= Date.now()) return false;
      const bagian = k.split('|');
      return Math.hypot(Number(bagian[1]) - p.x, Number(bagian[2]) - p.y) < 80;
    });
  };

  // Lama sampai ore tercepat tumbuh lagi di map ini
  window.__lhSisa = (peta) => {
    const sisa = Object.keys(ingat).filter((k) => k.startsWith(peta + '|') && ingat[k] > Date.now())
      .map((k) => ingat[k] - Date.now());
    return sisa.length ? ' (' + Math.ceil(Math.min(...sisa) / 60000) + ' menit lagi)' : '';
  };
})();

// Setelah muat ulang: kalau sedang quest/kerja/AUTO, tekan Play Now di server karakter kita.
// Layar pilih karakter (Enter World) sudah diurus quest.js.
// Saat nambang: makan Weeping Crystal Candy setiap efeknya (60 menit) habis.
(() => {
  if (window.__lhCandy || !window.lhBot.kerja) return;
  window.__lhCandy = true;
  const CANDY = 'dish-weeping-crystal-candy';
  const asliKerja = window.lhBot.kerja, asliQuest = window.lhBot.quest;
  let kerja = '', quest = '', klik = 0, muat = 0, cek = 0;
  window.lhBot.kerja = (k) => { kerja = k; asliKerja(k); };
  window.lhBot.quest = (m) => { quest = m; asliQuest(m); };

  function kabar(t) {
    const d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:fixed;left:10%;right:10%;top:28%;z-index:2147483647;padding:10px;'
      + 'border-radius:10px;background:#000d;color:#fff;font:14px sans-serif;text-align:center;pointer-events:none';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 6000);
  }

  const punya = () => (window.__lhToko.getState().inventory || [])
    .filter((b) => b.item === CANDY && b.equipped < 0);
  const banyak = () => punya().reduce((n, b) => n + (b.qty || 1), 0);
  const baca = () => { try { return Number(localStorage.getItem('lhCandy')) || 0; } catch (e) { return 0; } };
  const catat = (t) => { try { localStorage.setItem('lhCandy', String(t)); } catch (e) {} };
  let sampai = baca();

  function makan() {
    const kini = Date.now();
    if (kini < sampai || kini < cek) return;
    // Hanya kalau karakter sudah di dunia dan masih hidup
    if (!document.querySelector('button[data-tut="auto"]') || document.querySelector('[data-tut="respawn"]')) return;
    if (!window.__lhToko || !window.__lhPakai) {
      if (window.__lhMuat && kini - muat > 60000) { muat = kini; window.__lhMuat().catch(() => {}); }
      return;
    }
    // Efeknya masih terpasang (misalnya dimakan manual)
    if (document.querySelector('.fx-icon img[alt*="Weeping Crystal Candy"]')) return;
    const tas = punya();
    cek = kini + 300000;
    if (!tas.length) return kabar('Weeping Crystal Candy habis');
    const sebelum = banyak();
    window.__lhPakai(tas[0].uid);
    setTimeout(() => {
      if (banyak() < sebelum) {
        sampai = Date.now() + 3600000;
        catat(sampai);
        kabar('Makan Weeping Crystal Candy, sisa ' + banyak());
      } else {
        kabar('Candy gagal dimakan, dicoba lagi 5 menit lagi');
      }
    }, 5000);
  }

  setInterval(() => {
    let auto = false;
    try { auto = sessionStorage.getItem('lhAuto') === '1'; } catch (e) {}
    if (kerja || quest || auto) {
      const main = document.querySelector('.ss-card.home .ss-act.primary:not(.busy)');
      if (main && main.offsetParent !== null && Date.now() - klik > 15000) {
        klik = Date.now();
        kabar('Play Now di server karakter');
        main.click();
      }
    }
    if (kerja === 'nambang') { try { makan(); } catch (e) { kabar('error candy: ' + e.message); } }
  }, 3000);
})();

(() => {
  if (window.__lhLawan) return;
  const penyerang = new Map(); // id monster -> kapan terakhir memukul kita
  let lawan = null;
  let pukulan = 0;      // kapan terakhir kita dipukul
  let diam = null;      // sejak kapan berdiri tanpa bisa menambang
  let terputus = 0;     // berapa kali menambang terputus karena dipukul
  let menambang = false, selesaiLawan = 0;

  setInterval(() => {
    const kini = Date.now();
    const ada = !!document.querySelector('.lm-strike, .lm-pips');
    // Menambang berhenti tepat setelah dipukul
    if (menambang && !ada && kini - pukulan < 1500) terputus++;
    menambang = ada;
    if (ada) diam = null;
  }, 300);

  // true kalau serangan sudah benar-benar menghalangi nambang
  function terhalang(saya, kini) {
    if (kini - pukulan > 4000) { diam = null; terputus = 0; return false; }
    if (!diam || Math.hypot(saya.pos.x - diam.x, saya.pos.y - diam.y) > 25) {
      // Sudah berpindah: anggap masih bisa jalan ke ore
      if (diam) terputus = 0;
      diam = { x: saya.pos.x, y: saya.pos.y, sejak: kini };
    }
    const batas = kini - selesaiLawan < 15000 ? 2500 : 7000;
    return terputus >= 3 || kini - diam.sejak > batas;
  }


  function pasang(dunia) {
    if (dunia.__lhPukul || typeof dunia.onHit !== 'function') return;
    dunia.__lhPukul = true;
    const asli = dunia.onHit;
    dunia.onHit = function (dari, kena, ...lain) {
      const m = this.views.get(dari);
      if (kena === this.selfId && m && m.kind === 2) { pukulan = Date.now(); penyerang.set(dari, pukulan); }
      return asli.call(this, dari, kena, ...lain);
    };
  }

  // Monster yang masih ada dan belum mati (state 4 = mati)
  const hidup = (dunia, id) => {
    const m = dunia.views.get(id);
    return m && m.state !== 4 && m.hpPct !== 0 ? m : null;
  };

  // Mengembalikan nama monster selama sedang melawan, selain itu null
  window.__lhLawan = (dunia, saya) => {
    pasang(dunia);
    const kini = Date.now();
    let m = lawan && hidup(dunia, lawan.id);
    // Lepas kalau mati, kabur, atau 60 detik tidak bisa dilukai
    if (!m || kini - lawan.kena > 60000) {
      if (lawan) { penyerang.delete(lawan.id); selesaiLawan = kini; diam = null; terputus = 0; }
      lawan = null;
      m = null;
      if (!terhalang(saya, kini)) return null;
      let dekat = Infinity;
      penyerang.forEach((kapan, id) => {
        const x = hidup(dunia, id);
        if (!x || kini - kapan > 8000) { penyerang.delete(id); return; }
        const j = Math.hypot(x.pos.x - saya.pos.x, x.pos.y - saya.pos.y);
        if (j < dekat) { dekat = j; m = x; lawan = { id, hp: x.hpPct, kena: kini, serang: 0, maju: 0 }; }
      });
      if (!lawan) return null;
    }
    if (m.hpPct < lawan.hp) { lawan.hp = m.hpPct; lawan.kena = kini; }
    const jauh = Math.hypot(m.pos.x - saya.pos.x, m.pos.y - saya.pos.y);
    // Tidak ada kemajuan dan masih jauh (misalnya penyerang jarak jauh): dekati dulu
    if (jauh > 90 && kini - lawan.kena > 4000 && kini - lawan.maju > 5000) {
      lawan.maju = kini;
      dunia.walkToPoint(m.pos.x + 30, m.pos.y);
    } else if (kini - lawan.maju > 2000 && (dunia.targetId !== lawan.id || kini - lawan.serang > 3000)) {
      lawan.serang = kini;
      dunia.attack(lawan.id);
    }
    return (m.info && m.info.name) || 'monster';
  };
})();

// Kirim ore ke akun utama lewat mail game. Satu surat maksimal 3 tumpuk, ongkos 10 gold.
(() => {
if (window.__lhKenal) return;
window.__lhKenal = (v, t) => {
if (t.includes('.UseItem,uid:') && t.includes('megaphone')) window.__lhPakai = v;
else if (t.includes('.Send,0,JSON.stringify(')) window.__lhKirim = v;
};
const ORE = ['copper-ore', 'iron-ore', 'silver-ore', 'gold-ore', 'amber', 'lantern-quartz'];
let cfg = { ke: '', auto: false, min: 100 }, sibuk = false, tunda = 0, status;
try { Object.assign(cfg, JSON.parse(localStorage.getItem('lhMail') || '{}')); } catch (e) {}

const dunia = () => !!document.querySelector('button[data-tut="auto"]');
const ore = () => (window.__lhToko.getState().inventory || []).filter(
(b) => ORE.includes(b.item) && b.equipped < 0 && !(b.props && b.props.bound));
const total = (d) => d.reduce((n, b) => n + (b.qty || 1), 0);
const lapor = (t) => { if (status) status.textContent = t; };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const siap = async () => {
if (!window.__lhToko || !window.__lhKirim) await window.__lhMuat();
return !!(window.__lhToko && window.__lhKirim);
};

async function kirim(minimal) {
if (sibuk || !cfg.ke || !dunia()) return;
sibuk = true;
try {
if (!(await siap())) { lapor('Belum siap'); return; }
if (String(window.__lhToko.getState().name).toLowerCase() === cfg.ke.toLowerCase()) return lapor('Ini akun utama');
let daftar = ore();
if (total(daftar) < minimal) return;
if (!daftar.length) { lapor('Tas kosong'); return; }
let terkirim = 0;
while (daftar.length) {
const isi = daftar.slice(0, 3).map((b) => ({ uid: b.uid, qty: b.qty || 1 }));
const sebelum = total(ore());
window.__lhKirim({ to: cfg.ke, subject: 'Ore', body: '', items: isi, gold: 0 });
await tidur(6000);
const hilang = sebelum - total(ore());
if (hilang <= 0) {
tunda = Date.now() + 600000;
lapor('Gagal: cek nama, gold, dan mail (Lv.20)');
return;
}
terkirim += hilang;
daftar = ore();
}
lapor(terkirim + ' terkirim ke ' + cfg.ke);
} catch (e) {
lapor('Error: ' + e.message);
} finally {
sibuk = false;
}
}

function pasang() {
const tombol = document.createElement('button'), panel = document.createElement('div');
tombol.textContent = '✉ Ore';
tombol.style.cssText = 'position:fixed;left:4px;top:45%;z-index:2147483646;padding:6px 8px;'
+ 'border:0;border-radius:8px;background:#000b;color:#fff;font:12px sans-serif;display:none';
panel.style.cssText = 'position:fixed;left:10%;right:10%;top:18%;max-width:360px;margin:auto;z-index:2147483646;'
+ 'padding:12px;border-radius:12px;background:#15181f;color:#fff;font:13px sans-serif;display:none';
panel.innerHTML = '<b>Kirim ore</b><br>Penerima<br><input data-a="ke" style="width:95%"><br>'
+ '<label><input data-a="auto" type="checkbox"> Otomatis jika ore</label> '
+ '<input data-a="min" type="number" min="1" style="width:60px"><br><br>'
+ '<button data-a="simpan">Simpan</button> <button data-a="kirim">Kirim sekarang</button> '
+ '<button data-a="tutup">Tutup</button><p data-a="status"></p>';
const el = (a) => panel.querySelector('[data-a="' + a + '"]');
status = el('status');
['keydown', 'keyup', 'keypress'].forEach((j) => panel.addEventListener(j, (e) => e.stopPropagation()));
const simpan = () => {
cfg = { ke: el('ke').value.trim(), auto: el('auto').checked, min: Math.max(1, Number(el('min').value) || 100) };
try { localStorage.setItem('lhMail', JSON.stringify(cfg)); } catch (e) {}
tunda = 0;
};
let yakin = 0;
tombol.onclick = () => {
el('ke').value = cfg.ke; el('auto').checked = cfg.auto; el('min').value = cfg.min;
lapor(''); panel.style.display = 'block';
};
el('tutup').onclick = () => { panel.style.display = 'none'; };
el('simpan').onclick = () => { simpan(); lapor('Disimpan'); };
el('kirim').onclick = () => {
simpan();
if (!cfg.ke) return lapor('Isi penerima');
if (Date.now() - yakin > 5000) { yakin = Date.now(); return lapor('Tekan lagi, kirim ke ' + cfg.ke); }
yakin = 0; tunda = 0; lapor('Mengirim…'); kirim(0);
};
document.body.append(tombol, panel);
setInterval(() => { tombol.style.display = dunia() ? 'block' : 'none'; }, 2000);
setInterval(() => { if (cfg.auto && Date.now() > tunda) kirim(cfg.min); }, 30000);
}
if (document.body) pasang(); else addEventListener('DOMContentLoaded', pasang);
})();
