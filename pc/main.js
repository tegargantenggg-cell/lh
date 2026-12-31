// LH Multi PC: fitur sama dengan versi Android (dashboard, quest, nambang/mancing, jual, zoom)
const { app, BaseWindow, WebContentsView, ipcMain, session } = require('electron');
const fs = require('fs');
const path = require('path');

const URL_GAME = 'https://lanternhearth.mendoka.com/play/';
const TINGGI_BAR = 44;
const MAKS = 8;
const GRID = -1;

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

let win, bar, dash, fileCfg;
let dilihat = 0; // 0 = dashboard, -1 = grid, 1..8 = satu akun
const game = [];
const info = [];
let cfg = { akun: null, jumlah: 2, fps: 20, zoom: 0.6, mute: true, quest: [], kerja: [] };

const simpan = () => {
  try { fs.writeFileSync(fileCfg, JSON.stringify(cfg)); } catch (e) {}
};
const baca = (nama) => fs.readFileSync(path.join(__dirname, nama), 'utf8');

// Fungsi dasar di dalam halaman game (fps, AUTO, hemat)
function dasar() {
  window.lhBot = {
    fps(fps) {
      window.__lhFps = fps;
      if (window.__lhPasang) return;
      window.__lhPasang = true;
      const asli = window.requestAnimationFrame.bind(window);
      const batal = window.cancelAnimationFrame.bind(window);
      const peta = new Map();
      let nomor = 0, slot = 0, jadwal = 0;
      window.requestAnimationFrame = (cb) => {
        if (!window.__lhFps) return asli(cb);
        const id = 1000000000 + (++nomor);
        const jeda = 1000 / window.__lhFps;
        const kini = performance.now();
        if (jadwal <= kini) { slot = Math.max(slot + jeda, kini); jadwal = slot; }
        peta.set(id, setTimeout(() => {
          peta.set(id, asli((t) => { peta.delete(id); cb(t); }));
        }, Math.max(0, jadwal - kini)));
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        if (!peta.has(id)) return batal(id);
        const h = peta.get(id);
        clearTimeout(h); batal(h); peta.delete(id);
      };
    },
    auto(nyala) {
      const b = document.querySelector('button[data-tut="auto"]');
      if (!b) return false;
      const on = b.classList.contains('on') || b.classList.contains('lit');
      if (on !== nyala) b.click();
      return true;
    },
    hemat(nyala) {
      const aktif = !!document.querySelector('.psv:not(.leaving)');
      if (aktif === nyala) return true;
      if (nyala) {
        const b = document.querySelector('[data-tut="sc-saver"], button.pt-saver, [aria-label="Power Saver"]');
        if (b) b.click();
        return !!b;
      }
      const tekan = (jenis) => window.dispatchEvent(
        new KeyboardEvent(jenis, { code: 'Space', key: ' ', bubbles: true }));
      tekan('keydown');
      setTimeout(() => tekan('keyup'), 3000);
      return true;
    }
  };
}

const nomorBuka = () => cfg.akun.filter((i) => game[i]);

function jalankan(i, kode) {
  if (!game[i]) return Promise.resolve(null);
  return game[i].webContents.executeJavaScript('window.lhBot && ' + kode, true).catch(() => null);
}

const aturFps = () => nomorBuka().forEach((i) =>
  jalankan(i, 'lhBot.fps(' + (dilihat === i || dilihat === GRID ? cfg.fps : 5) + ')'));

function pasang(i) {
  const wc = game[i].webContents;
  if (!wc.getURL().startsWith('https://lanternhearth.mendoka.com/')) return;
  const isi = '(' + dasar.toString().replace(/^function dasar/, 'function') + ')();\n'
    + baca('quest.js') + '\n;' + baca('extra.js')
    + '\n;lhBot.quest(' + JSON.stringify(cfg.quest[i] || '') + ');'
    + 'lhBot.kerja(' + JSON.stringify(cfg.kerja[i] || '') + ');';
  wc.executeJavaScript(isi, true).then(aturFps).catch((e) => console.log(e.message));
}

function buka(i) {
  if (game[i]) return;
  const ses = session.fromPartition('persist:akun' + i);
  ses.setUserAgent(ses.getUserAgent().replace(/ (lh-multi|LH Multi|LHMulti|Electron)\/\S+/g, ''));
  // Saat suara OFF, musik tidak ikut diunduh
  ses.webRequest.onBeforeRequest((d, lanjut) => {
    lanjut({ cancel: cfg.mute && d.resourceType === 'media' });
  });
  const v = new WebContentsView({
    webPreferences: { session: ses, backgroundThrottling: false, preload: path.join(__dirname, 'ringan.js') }
  });
  const wc = v.webContents;
  wc.on('dom-ready', () => {
    wc.setZoomFactor(cfg.zoom);
    wc.setAudioMuted(cfg.mute);
    pasang(i);
  });
  // Jendela login (Google dll) dibuka dengan sesi akun yang sama
  wc.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true }
  }));
  wc.on('render-process-gone', () => setTimeout(() => {
    if (!wc.isDestroyed()) wc.reload();
  }, 3000));
  // Internet putus: coba lagi 15 detik kemudian
  wc.on('did-fail-load', (e, kode, ket, url, utama) => {
    if (utama && kode !== -3) setTimeout(() => {
      if (!wc.isDestroyed()) wc.loadURL(URL_GAME);
    }, 15000);
  });
  game[i] = v;
  win.contentView.addChildView(v);
  wc.loadURL(URL_GAME);
  tataLetak();
}

function tutup(i) {
  if (!game[i]) return;
  win.contentView.removeChildView(game[i]);
  game[i].webContents.close();
  game[i] = null;
  info[i] = null;
  if (dilihat === i) dilihat = 0;
}

function tataLetak() {
  const [w, h] = win.getContentSize();
  const tinggi = Math.max(0, h - TINGGI_BAR);
  const penuh = { x: 0, y: TINGGI_BAR, width: w, height: tinggi };
  bar.setBounds({ x: 0, y: 0, width: w, height: TINGGI_BAR });
  dash.setBounds(penuh);
  dash.setVisible(dilihat === 0);
  const daftar = nomorBuka();
  const n = daftar.length;
  const kolom = n <= 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const baris = n <= 2 ? 1 : 2;
  const lw = Math.floor(w / kolom);
  const lh = Math.floor(tinggi / baris);
  daftar.forEach((i, k) => {
    game[i].setVisible(dilihat === GRID || dilihat === i);
    game[i].setBounds(dilihat === GRID
      ? { x: (k % kolom) * lw, y: TINGGI_BAR + Math.floor(k / kolom) * lh, width: lw - 2, height: lh - 2 }
      : penuh);
  });
}

function lihat(i) {
  dilihat = i > 0 && !game[i] ? 0 : i;
  tataLetak();
  aturFps();
}

function aturKerja(i, k) {
  // Nambang/mancing tidak bisa bersamaan dengan quest
  if (k && cfg.quest[i]) aturQuest(i, '');
  cfg.kerja[i] = k;
  jalankan(i, 'lhBot.kerja(' + JSON.stringify(k) + ')');
}

function aturQuest(i, mode) {
  if (mode) aturKerja(i, '');
  cfg.quest[i] = mode;
  jalankan(i, 'lhBot.quest(' + JSON.stringify(mode) + ')');
  // Quest dimatikan: AUTO ikut mati supaya karakter berhenti
  if (!mode) jalankan(i, 'lhBot.auto(false)');
}

// Akun yang dikenai tombol bilah: yang sedang dilihat, atau semua kalau bukan satu akun
const sasaran = () => (dilihat > 0 ? [dilihat] : nomorBuka());

function lakukan(a, i) {
  if (a.startsWith('bot:')) {
    [cfg.bt, cfg.bc, cfg.bu] = a.slice(4).split(' ');
    botVersi++;
    botTerakhir = null;
    botStatus = cfg.bt ? 'Menghubungkan…' : '';
  } else if (a.startsWith('wh:')) cfg.wh = a.slice(3);
  else if (a === 'wm') cfg.wm = { 15: 30, 30: 60, 60: 180 }[cfg.wm || 30] || 15;
  else if (a === 'menu') lihat(0);
  else if (a === 'grid') lihat(GRID);
  else if (a === 'tambah') {
    for (let n = 1; n <= MAKS; n++) {
      if (!cfg.akun.includes(n)) { cfg.akun.push(n); cfg.akun.sort((x, y) => x - y); break; }
    }
  } else if (a === 'fps') {
    cfg.fps = { 10: 20, 20: 30, 30: 0 }[cfg.fps] ?? 10;
    aturFps();
  } else if (a === 'zoom') {
    cfg.zoom = cfg.zoom > 0.9 ? 0.6 : cfg.zoom > 0.7 ? 1 : 0.75;
    nomorBuka().forEach((n) => game[n].webContents.setZoomFactor(cfg.zoom));
  } else if (a === 'suara') {
    cfg.mute = !cfg.mute;
    nomorBuka().forEach((n) => game[n].webContents.reload());
  } else if (a === 'semuaOn' || a === 'semuaOff') {
    nomorBuka().forEach((n) => jalankan(n, 'lhBot.auto(' + (a === 'semuaOn') + ')'));
  } else if (a === 'hematSemua' || a === 'bangunSemua') {
    nomorBuka().forEach((n) => jalankan(n, 'lhBot.hemat(' + (a === 'hematSemua') + ')'));
  } else if (a === 'bquest' || a === 'bkerja') {
    const daftar = sasaran();
    if (!daftar.length) return;
    if (a === 'bquest') {
      const lama = cfg.quest[daftar[0]] || '';
      daftar.forEach((n) => aturQuest(n, { '': 'main', main: 'side' }[lama] || ''));
    } else {
      const lama = cfg.kerja[daftar[0]] || '';
      daftar.forEach((n) => aturKerja(n, { '': 'nambang', nambang: 'mancing' }[lama] || ''));
    }
  } else if (a === 'jual') {
    sasaran().forEach((n) => jalankan(n, 'lhBot.jual()'));
  } else if (a === 'jauh' || a === 'dekat') {
    // Sama seperti memutar roda mouse di game
    const arah = a === 'jauh' ? 150 : -150;
    sasaran().forEach((n) => game[n] && game[n].webContents.executeJavaScript(
      "document.querySelectorAll('canvas').forEach(c=>c.dispatchEvent(new WheelEvent('wheel',{deltaY:"
      + arah + ',bubbles:true,cancelable:true})))', true).catch(() => {}));
  } else if (a === 'bmuat') {
    sasaran().forEach((n) => game[n] && game[n].webContents.reload());
  } else if (i >= 1 && i <= MAKS) {
    if (a === 'buka') buka(i);
    else if (a === 'lihat') lihat(i);
    else if (a === 'tutup') tutup(i);
    else if (a === 'hapus') {
      tutup(i);
      session.fromPartition('persist:akun' + i).clearStorageData();
      cfg.akun = cfg.akun.filter((n) => n !== i);
      delete cfg.quest[i];
      delete cfg.kerja[i];
    } else if (a === 'autoOn' || a === 'autoOff') jalankan(i, 'lhBot.auto(' + (a === 'autoOn') + ')');
    else if (a === 'hematOn' || a === 'hematOff') jalankan(i, 'lhBot.hemat(' + (a === 'hematOn') + ')');
    else if (a === 'main' || a === 'side') aturQuest(i, a);
    else if (a === 'stop') aturQuest(i, '');
    else if (a === 'muat' && game[i]) game[i].webContents.reload();
  }
  tataLetak();
  simpan();
}

ipcMain.on('aksi', (e, a, i) => lakukan(a, i));

ipcMain.on('data', (e) => {
  e.returnValue = JSON.stringify({
    bisa: true, wh: cfg.wh || '', wm: cfg.wm || 30, bot: botStatus || 'Bot belum dipasang', fps: cfg.fps, zoom: cfg.zoom, bisu: cfg.mute,
    akun: cfg.akun.map((i) => ({ id: i, buka: !!game[i], quest: cfg.quest[i] || '', info: info[i] || null }))
  });
});

ipcMain.on('bilah', (e) => {
  const i = sasaran()[0];
  e.returnValue = { quest: cfg.quest[i] || '', kerja: cfg.kerja[i] || '', dilihat };
});

// ---- Bot Discord: membaca perintah dari satu channel, hanya dari pemiliknya ----
let botStatus = '';
let botTerakhir = null; // id pesan terakhir yang sudah dilihat
let botVersi = 0;

async function discord(jalur, isi) {
  const r = await fetch('https://discord.com/api/v10' + jalur, {
    method: isi ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bot ' + cfg.bt,
      'Content-Type': 'application/json',
      'User-Agent': 'DiscordBot (https://lanternhearth.mendoka.com, 1.0)'
    },
    body: isi ? JSON.stringify(isi) : undefined
  });
  if (r.ok) return r.json();
  const salah = new Error({ 401: 'Token bot salah', 403: 'Bot tidak punya akses ke channel',
    404: 'ID channel salah' }[r.status] || 'Discord error ' + r.status);
  if (r.status === 429) salah.tunggu = ((await r.json()).retry_after || 5) * 1000;
  throw salah;
}

const BANTUAN = ['**Perintah**',
  '`!status` semua akun',
  '`!tas` isi tas semua akun (`!tas 2` akun 2 saja)',
  '`!nambang 1` / `!mancing 1`',
  '`!quest 1 main` / `!quest 1 side`',
  '`!stop 1` matikan quest dan kerja',
  '`!muat 1` muat ulang game',
  'Ganti nomor dengan `semua` untuk semua akun'].join('\n');

function ringkas(i, denganTas) {
  const d = info[i];
  if (!d) return '**Akun ' + i + '**: data belum terbaca';
  const mode = cfg.quest[i] ? 'quest ' + cfg.quest[i] : cfg.kerja[i] || 'tidak ada';
  let t = '**' + i + '. ' + (d.nama || 'Akun ' + i) + '** · Lv.' + (d.level ?? '-')
    + ' · Gold ' + (d.gold === null || d.gold === undefined ? '-' : d.gold.toLocaleString('id-ID'))
    + '\nMode: ' + mode + (d.status ? ' · ' + d.status : '');
  if (denganTas) {
    t += '\n' + (d.tas ? d.tas.map((b) => b[0] + ' ×' + b[1]).join('\n') || 'Tas kosong' : 'Tas belum terbaca');
  }
  return t.slice(0, 1900);
}

// Mengembalikan daftar balasan untuk satu perintah
function perintah(teks) {
  const [kata, siapa, mode] = teks.trim().toLowerCase().split(/\s+/);
  if (kata === '!bantu' || kata === '!help') return [BANTUAN];
  if (!['!status', '!tas', '!nambang', '!mancing', '!quest', '!stop', '!muat'].includes(kata)) return [];
  const baca = kata === '!status' || kata === '!tas';
  let daftar = nomorBuka();
  if (siapa && siapa !== 'semua') daftar = daftar.filter((i) => i === Number(siapa));
  else if (!siapa && !baca) return ['Sebutkan nomor akun atau `semua`. Contoh: `' + kata + ' 1`'];
  if (!daftar.length) return ['Akun itu tidak terbuka'];
  if (baca) return daftar.map((i) => ringkas(i, kata === '!tas'));
  if (kata === '!quest' && mode !== 'main' && mode !== 'side') return ['Contoh: `!quest 1 main`'];
  daftar.forEach((i) => {
    if (kata === '!quest') aturQuest(i, mode);
    else if (kata === '!muat') game[i].webContents.reload();
    else if (kata === '!stop') { aturQuest(i, ''); aturKerja(i, ''); }
    else aturKerja(i, kata.slice(1));
  });
  simpan();
  return ['OK: ' + kata.slice(1) + (mode ? ' ' + mode : '') + ' untuk akun ' + daftar.join(', ')];
}

async function cekDiscord() {
  let jeda = 5000;
  const versi = botVersi;
  if (cfg.bt && cfg.bc && cfg.bu) {
    try {
      const jalur = '/channels/' + cfg.bc + '/messages';
      // Saat baru menyala, pesan lama tidak dijalankan
      const pesan = await discord(jalur + (botTerakhir === null ? '?limit=1' : '?limit=20&after=' + botTerakhir));
      if (versi === botVersi) {
        const baru = botTerakhir !== null;
        if (botTerakhir === null) botTerakhir = '0';
        // Discord mengirim yang terbaru lebih dulu
        for (const p of pesan.reverse()) {
          botTerakhir = p.id;
          if (!baru || p.author.id !== cfg.bu) continue;
          for (const balas of perintah(p.content || '')) {
            await discord(jalur, { content: balas, allowed_mentions: { parse: [] } });
          }
        }
        botStatus = 'Bot aktif (ketik !bantu di Discord)';
      }
    } catch (e) {
      botStatus = e.message;
      jeda = e.tunggu || 20000;
    }
  }
  setTimeout(cekDiscord, jeda);
}

async function pantau() {
  for (const i of nomorBuka()) info[i] = await jalankan(i, 'lhBot.info && lhBot.info()');
  setTimeout(pantau, 2000);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    fileCfg = path.join(app.getPath('userData'), 'config.json');
    try { cfg = Object.assign(cfg, JSON.parse(fs.readFileSync(fileCfg, 'utf8'))); } catch (e) {}
    // Pengguna versi lama: akun yang dulu dipakai langsung masuk daftar
    if (!cfg.akun) cfg.akun = Array.from({ length: cfg.jumlah }, (x, k) => k + 1);
    // Versi lama menyimpan quest mulai dari indeks 0
    if (!cfg.versi) { cfg.quest = [null].concat(cfg.quest || []); cfg.versi = 2; }
    cfg.kerja = cfg.kerja || [];
    win = new BaseWindow({ width: 1280, height: 760, title: 'LH Multi', backgroundColor: '#0b0d12' });
    const alat = (ekstra) => new WebContentsView({
      webPreferences: Object.assign({ nodeIntegration: true, contextIsolation: false, sandbox: false }, ekstra)
    });
    bar = alat();
    dash = alat({ preload: path.join(__dirname, 'jembatan.js') });
    win.contentView.addChildView(bar);
    win.contentView.addChildView(dash);
    bar.webContents.loadFile(path.join(__dirname, 'bar.html'));
    // dash.html dari versi Android: "App" disambungkan ke aplikasi PC
    dash.webContents.on('dom-ready', () => {
      dash.webContents.insertCSS('.k:has(> [data-a="baterai"]) { display:none }');
    });
    dash.webContents.loadFile(path.join(__dirname, 'dash.html'));
    cfg.akun.forEach(buka);
    tataLetak();
    pantau();
    cekDiscord();
    win.on('resize', tataLetak);
    win.maximize();
    setTimeout(tataLetak, 500);
    win.on('closed', () => app.quit());
  });
}
