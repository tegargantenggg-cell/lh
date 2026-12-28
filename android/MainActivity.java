package shop.cains.lhmulti;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Scanner;
import java.util.function.IntConsumer;

public class MainActivity extends Activity {
    private static final String URL_GAME = "https://lanternhearth.mendoka.com/play/";
    private static final int MAKS = 5;
    private static final String[] NILAI_FPS = {"10", "20", "30", "0"};
    private static final String[] NILAI_ZOOM = {"0.5", "0.6", "0.75", "1"};

    private final ArrayList<WebView> daftar = new ArrayList<>();
    private final String[] quest = {"", "", "", "", ""};
    private SharedPreferences simpan;
    private FrameLayout area;
    private LinearLayout bar;
    private Spinner pilihFokus;
    private TextView info, status;
    private String skrip;
    private boolean bisaProfil;
    private int jumlah, fokus, fps;
    private float zoom;
    private volatile boolean bisu;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        simpan = getSharedPreferences("cfg", MODE_PRIVATE);
        bisaProfil = WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE);
        jumlah = bisaProfil ? simpan.getInt("jumlah", 2) : 1;
        fps = simpan.getInt("fps", 20);
        zoom = simpan.getFloat("zoom", 0.6f);
        bisu = simpan.getBoolean("bisu", true);
        for (int i = 0; i < MAKS; i++) quest[i] = simpan.getString("quest" + i, "");
        skrip = bacaSkrip();

        LinearLayout akar = new LinearLayout(this);
        akar.setOrientation(LinearLayout.VERTICAL);
        akar.setBackgroundColor(Color.BLACK);
        bar = new LinearLayout(this);
        HorizontalScrollView geser = new HorizontalScrollView(this);
        geser.setBackgroundColor(Color.rgb(230, 230, 230));
        geser.addView(bar);
        area = new FrameLayout(this);
        akar.addView(geser);
        akar.addView(area, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(akar);
        buatBar();
        if (!bisaProfil) info.setText("Update Android System WebView untuk multi akun");

        area.addOnLayoutChangeListener((v, l, t, r, bw, ol, ot, or, ob) -> {
            if (r - l != or - ol || bw - t != ob - ot) area.post(this::tataLetak);
        });
        aturJumlah();
        area.postDelayed(this::pantau, 2000);
    }

    private void buatBar() {
        String[] akun = bisaProfil ? new String[]{"1 akun", "2 akun", "3 akun", "4 akun", "5 akun"}
                : new String[]{"1 akun"};
        pilihan(akun, jumlah - 1, p -> {
            jumlah = p + 1;
            simpan.edit().putInt("jumlah", jumlah).apply();
            isiFokus();
            aturJumlah();
        });
        pilihFokus = new Spinner(this);
        pilihFokus.setBackgroundColor(Color.WHITE);
        bar.addView(pilihFokus);
        isiFokus();
        pilihan(new String[]{"FPS 10", "FPS 20", "FPS 30", "FPS normal"}, cari(NILAI_FPS, fps), p -> {
            fps = Integer.parseInt(NILAI_FPS[p]);
            simpan.edit().putInt("fps", fps).apply();
            for (WebView w : daftar) jalankan(w, "lhBot.fps(" + fps + ")");
        });
        pilihan(new String[]{"Zoom 50%", "Zoom 60%", "Zoom 75%", "Zoom 100%"}, cari(NILAI_ZOOM, zoom), p -> {
            zoom = Float.parseFloat(NILAI_ZOOM[p]);
            simpan.edit().putFloat("zoom", zoom).apply();
            tataLetak();
        });
        CheckBox c = new CheckBox(this);
        c.setText("Bisu");
        c.setTextColor(Color.BLACK);
        c.setChecked(bisu);
        c.setOnCheckedChangeListener((v, on) -> {
            bisu = on;
            simpan.edit().putBoolean("bisu", on).apply();
            for (WebView w : daftar) w.reload();
        });
        bar.addView(c);
        tombol("AUTO ON", () -> semua("lhBot.auto(true)"));
        tombol("AUTO OFF", () -> semua("lhBot.auto(false)"));
        tombol("Hemat ON", () -> semua("lhBot.hemat(true)"));
        tombol("Hemat OFF", () -> semua("lhBot.hemat(false)"));
        tombol("Quest MAIN", () -> aturQuest("main"));
        tombol("Quest SIDE", () -> aturQuest("side"));
        tombol("Quest STOP", () -> aturQuest(""));
        tombol("Muat ulang", () -> {
            for (int i = 0; i < daftar.size(); i++) if (kena(i)) daftar.get(i).reload();
        });
        info = new TextView(this);
        status = new TextView(this);
        info.setTextColor(Color.BLACK);
        status.setTextColor(Color.BLACK);
        bar.addView(info);
        bar.addView(status);
    }

    private static int cari(String[] isi, float nilai) {
        for (int i = 0; i < isi.length; i++) if (Float.parseFloat(isi[i]) == nilai) return i;
        return 1;
    }

    private Spinner pilihan(String[] isi, int awal, IntConsumer aksi) {
        Spinner s = new Spinner(this);
        s.setBackgroundColor(Color.WHITE);
        s.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, isi));
        s.setSelection(awal);
        final int[] lama = {awal};
        s.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> a, View v, int p, long id) {
                if (p == lama[0]) return;
                lama[0] = p;
                aksi.accept(p);
            }

            @Override
            public void onNothingSelected(AdapterView<?> a) { }
        });
        bar.addView(s);
        return s;
    }

    private void isiFokus() {
        String[] isi = new String[jumlah + 1];
        isi[0] = "Semua";
        for (int i = 1; i <= jumlah; i++) isi[i] = "Akun " + i;
        pilihFokus.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, isi));
        if (fokus > jumlah) fokus = 0;
        pilihFokus.setSelection(fokus);
        // Selaraskan catatan pilihan lama setelah daftar diganti
        final int[] lama = {fokus};
        pilihFokus.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> a, View v, int p, long id) {
                if (p == lama[0]) return;
                lama[0] = p;
                fokus = p;
                tataLetak();
            }

            @Override
            public void onNothingSelected(AdapterView<?> a) { }
        });
    }

    private void tombol(String teks, Runnable aksi) {
        Button t = new Button(this);
        t.setText(teks);
        t.setAllCaps(false);
        t.setOnClickListener(v -> aksi.run());
        bar.addView(t);
    }

    private boolean kena(int i) {
        return fokus == 0 || fokus == i + 1;
    }

    private void semua(String kode) {
        for (int i = 0; i < daftar.size(); i++) if (kena(i)) jalankan(daftar.get(i), kode);
        info.setText(" Terkirim ");
    }

    private void aturQuest(String mode) {
        for (int i = 0; i < daftar.size(); i++) {
            if (!kena(i)) continue;
            quest[i] = mode;
            simpan.edit().putString("quest" + i, mode).apply();
            jalankan(daftar.get(i), "lhBot.quest('" + mode + "')");
        }
    }

    private void jalankan(WebView w, String kode) {
        w.evaluateJavascript("window.lhBot && " + kode, null);
    }

    private void pantau() {
        final String[] hasil = new String[daftar.size()];
        for (int i = 0; i < daftar.size(); i++) {
            final int n = i;
            daftar.get(i).evaluateJavascript("window.__lhStatus || ''", r -> {
                String t = r == null ? "" : r.replace("\"", "");
                hasil[n] = t.isEmpty() || t.equals("null") ? "" : "A" + (n + 1) + " " + t + "  ";
                StringBuilder s = new StringBuilder();
                for (String h : hasil) if (h != null) s.append(h);
                status.setText(s.toString());
            });
        }
        area.postDelayed(this::pantau, 2000);
    }

    private String bacaSkrip() {
        try (InputStream in = getAssets().open("bot.js");
             Scanner s = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
            return s.next();
        } catch (Exception e) {
            return "";
        }
    }

    private WebView buat(final int i) {
        WebView w = new WebView(this);
        // Profil terpisah: login tiap akun tidak saling menimpa
        if (bisaProfil) WebViewCompat.setProfile(w, "akun" + (i + 1));
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUserAgentString(s.getUserAgentString().replace("; wv", ""));
        w.setWebChromeClient(new WebChromeClient());
        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                if (!url.startsWith("https://lanternhearth.mendoka.com/")) return;
                v.evaluateJavascript(skrip, null);
                jalankan(v, "lhBot.fps(" + fps + ")");
                jalankan(v, "lhBot.quest('" + quest[i] + "')");
                zoomkan(v);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if (bisu && p != null && (p.endsWith(".mp3") || p.endsWith(".ogg") || p.endsWith(".m4a"))) {
                    return new WebResourceResponse("audio/mpeg", null, new ByteArrayInputStream(new byte[0]));
                }
                return null;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Buat ulang tampilan yang mati supaya aplikasi tidak ikut tertutup
                int n = daftar.indexOf(v);
                if (n >= 0) {
                    area.removeView(v);
                    v.destroy();
                    WebView baru = buat(n);
                    daftar.set(n, baru);
                    area.addView(baru);
                    tataLetak();
                }
                return true;
            }
        });
        w.loadUrl(URL_GAME);
        return w;
    }

    private void aturJumlah() {
        while (daftar.size() < jumlah) {
            WebView w = buat(daftar.size());
            daftar.add(w);
            area.addView(w);
        }
        while (daftar.size() > jumlah) {
            WebView w = daftar.remove(daftar.size() - 1);
            area.removeView(w);
            w.destroy();
        }
        tataLetak();
    }

    private void zoomkan(WebView w) {
        int lebar = w.getLayoutParams() == null ? 0 : w.getLayoutParams().width;
        if (lebar <= 0) return;
        int css = Math.round(lebar / getResources().getDisplayMetrics().density / zoom);
        jalankan(w, "lhBot.zoom(" + css + ")");
    }

    private void tataLetak() {
        int lebar = area.getWidth(), tinggi = area.getHeight(), n = daftar.size();
        if (lebar == 0 || tinggi == 0) return;
        boolean tegak = tinggi > lebar;
        int kolom = n <= 1 ? 1 : n <= 4 ? 2 : 3;
        int baris = n <= 2 ? 1 : 2;
        if (tegak) {
            kolom = n <= 3 ? 1 : 2;
            baris = n <= 3 ? Math.max(1, n) : (n + 1) / 2;
        }
        int lw = lebar / kolom, lh = tinggi / baris;
        for (int i = 0; i < n; i++) {
            WebView w = daftar.get(i);
            FrameLayout.LayoutParams p = fokus == 0
                    ? new FrameLayout.LayoutParams(lw - 2, lh - 2)
                    : new FrameLayout.LayoutParams(lebar, tinggi);
            if (fokus == 0) {
                p.leftMargin = (i % kolom) * lw;
                p.topMargin = (i / kolom) * lh;
            }
            w.setLayoutParams(p);
            w.setVisibility(kena(i) ? View.VISIBLE : View.INVISIBLE);
            zoomkan(w);
        }
    }

    @Override
    public void onBackPressed() {
        // Tombol kembali tidak menutup aplikasi
        moveTaskToBack(true);
    }
}
