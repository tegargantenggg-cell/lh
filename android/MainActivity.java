package shop.cains.lhmulti;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import androidx.webkit.Profile;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Collections;
import java.util.Scanner;

public class MainActivity extends Activity {
    private static final String URL_GAME = "https://lanternhearth.mendoka.com/play/";
    private static final int MAKS = 5;

    private final WebView[] game = new WebView[MAKS + 1];
    private final String[] info = new String[MAKS + 1];
    private final boolean[] ada = new boolean[MAKS + 1];
    private SharedPreferences simpan;
    private FrameLayout area;
    private LinearLayout layar;
    private WebView dash;
    private LinearLayout bilah;
    private Button tombolQuest, tombolKerja;
    private String skrip;
    private boolean bisaProfil, diLatar;
    private int dilihat, fps;
    private float zoom;
    private volatile boolean bisu;
    private volatile String data = "{\"bisa\":true,\"akun\":[]}";

    // Dipasang sebelum game mulai: resolusi di bawah batas setelan game, tanpa
    // anti-aliasing, tanpa efek bayangan/blur, animasi tampilan dibuat instan
    private static final String RINGAN = "(()=>{"
            + "Object.defineProperty(window,'devicePixelRatio',{configurable:true,get:()=>0.8});"
            + "const g=HTMLCanvasElement.prototype.getContext;"
            + "HTMLCanvasElement.prototype.getContext=function(t,o){"
            + "if(String(t).startsWith('webgl'))o=Object.assign({},o,{antialias:false,powerPreference:'low-power'});"
            + "return g.call(this,t,o)};"
            + "const c=()=>{const s=document.createElement('style');s.textContent="
            + "'*,*::before,*::after{animation-duration:.001s!important;animation-iteration-count:1!important;"
            + "transition:none!important;backdrop-filter:none!important;box-shadow:none!important;text-shadow:none!important}';"
            + "document.documentElement.appendChild(s)};"
            + "document.documentElement?c():addEventListener('DOMContentLoaded',c)})()";

    // WebView yang selalu menganggap dirinya terlihat, supaya tidak dijeda
    static class WebGame extends WebView {
        WebGame(Context c) {
            super(c);
        }

        @Override
        protected void onWindowVisibilityChanged(int v) {
            super.onWindowVisibilityChanged(View.VISIBLE);
        }
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        simpan = getSharedPreferences("cfg", MODE_PRIVATE);
        bisaProfil = WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE);
        skrip = baca("bot.js");
        fps = simpan.getInt("fps", 20);
        zoom = simpan.getFloat("zoom", 1f);
        bisu = simpan.getBoolean("bisu", true);
        // Pengguna versi lama: akun yang dulu dipakai langsung masuk daftar
        String daftar = simpan.getString("daftar", null);
        if (daftar == null) {
            for (int i = 1; i <= simpan.getInt("jumlah", bisaProfil ? 2 : 1); i++) ada[i] = true;
        } else {
            for (String s : daftar.split(",")) if (!s.isEmpty()) ada[Integer.parseInt(s)] = true;
        }

        layar = new LinearLayout(this);
        layar.setOrientation(LinearLayout.VERTICAL);
        layar.setBackgroundColor(Color.BLACK);
        // Bilah di atas layar game
        bilah = new LinearLayout(this);
        Button kembali = new Button(this);
        kembali.setText("‹ Menu");
        kembali.setOnClickListener(v -> lihat(0));
        tombolQuest = new Button(this);
        tombolQuest.setOnClickListener(v -> {
            String mode = simpan.getString("quest" + (dilihat - 1), "");
            aturQuest(dilihat, mode.equals("") ? "main" : mode.equals("main") ? "side" : "");
            susunData();
        });
        tombolKerja = new Button(this);
        tombolKerja.setOnClickListener(v -> {
            String k = simpan.getString("kerja" + dilihat, "");
            aturKerja(dilihat, k.equals("") ? "nambang" : k.equals("nambang") ? "mancing" : "");
            susunData();
        });
        Button jauh = new Button(this);
        jauh.setText("−");
        jauh.setOnClickListener(v -> geserZoom(150));
        Button dekat = new Button(this);
        dekat.setText("+");
        dekat.setOnClickListener(v -> geserZoom(-150));
        Button jual = new Button(this);
        jual.setText("Jual");
        jual.setOnClickListener(v -> jalankan(dilihat, "lhBot.jual()"));
        for (Button t : new Button[]{kembali, tombolQuest, tombolKerja, jual, jauh, dekat}) {
            t.setMinWidth(0);
            t.setMinimumWidth(0);
            t.setPadding(0, 0, 0, 0);
        }
        jual.setAllCaps(false);
        kembali.setAllCaps(false);
        tombolQuest.setAllCaps(false);
        tombolKerja.setAllCaps(false);
        bilah.addView(kembali, new LinearLayout.LayoutParams(0, -2, 1));
        bilah.addView(tombolQuest, new LinearLayout.LayoutParams(0, -2, 1));
        bilah.addView(tombolKerja, new LinearLayout.LayoutParams(0, -2, 1));
        bilah.addView(jual, new LinearLayout.LayoutParams(0, -2, 0.7f));
        bilah.addView(jauh, new LinearLayout.LayoutParams(0, -2, 0.5f));
        bilah.addView(dekat, new LinearLayout.LayoutParams(0, -2, 0.5f));
        area = new FrameLayout(this);
        dash = new WebView(this);
        dash.getSettings().setJavaScriptEnabled(true);
        dash.setWebChromeClient(new WebChromeClient());
        dash.addJavascriptInterface(new Jembatan(), "App");
        area.addView(dash);
        layar.addView(bilah);
        layar.addView(area, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layar);
        lihat(0);
        susunData();
        dash.loadUrl("file:///android_asset/dash.html");
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        }
        area.postDelayed(this::pantau, 2000);
    }

    class Jembatan {
        @JavascriptInterface
        public String data() {
            return data;
        }

        @JavascriptInterface
        public void aksi(String a, int i) {
            runOnUiThread(() -> lakukan(a, i));
        }
    }

    private void lakukan(String a, int i) {
        if (a.equals("tambah")) {
            for (int n = 1; n <= (bisaProfil ? MAKS : 1); n++) {
                if (!ada[n]) {
                    ada[n] = true;
                    break;
                }
            }
            simpanDaftar();
        } else if (a.equals("baterai")) {
            startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:" + getPackageName())));
        } else if (a.equals("fps")) {
            fps = fps == 10 ? 20 : fps == 20 ? 30 : fps == 30 ? 0 : 10;
            simpan.edit().putInt("fps", fps).apply();
            lihat(dilihat);
        } else if (a.equals("zoom")) {
            zoom = zoom > 0.9f ? 0.6f : zoom > 0.7f ? 1f : 0.75f;
            simpan.edit().putFloat("zoom", zoom).apply();
            for (int n = 1; n <= MAKS; n++) zoomkan(n);
        } else if (a.equals("suara")) {
            bisu = !bisu;
            simpan.edit().putBoolean("bisu", bisu).apply();
            for (WebView w : game) if (w != null) w.reload();
        } else if (a.equals("semuaOn") || a.equals("semuaOff")) {
            for (int n = 1; n <= MAKS; n++) jalankan(n, "lhBot.auto(" + a.equals("semuaOn") + ")");
        } else if (a.equals("hematSemua") || a.equals("bangunSemua")) {
            for (int n = 1; n <= MAKS; n++) jalankan(n, "lhBot.hemat(" + a.equals("hematSemua") + ")");
        } else if (i >= 1 && i <= MAKS) {
            if (a.equals("buka")) buka(i);
            else if (a.equals("lihat")) lihat(i);
            else if (a.equals("tutup")) tutup(i);
            else if (a.equals("hapus")) hapus(i);
            else if (a.equals("autoOn")) jalankan(i, "lhBot.auto(true)");
            else if (a.equals("autoOff")) jalankan(i, "lhBot.auto(false)");
            else if (a.equals("hematOn")) jalankan(i, "lhBot.hemat(true)");
            else if (a.equals("hematOff")) jalankan(i, "lhBot.hemat(false)");
            else if (a.equals("main") || a.equals("side")) aturQuest(i, a);
            else if (a.equals("stop")) aturQuest(i, "");
            else if (a.equals("muat") && game[i] != null) game[i].reload();
        }
        susunData();
    }

    // Sama seperti memutar roda mouse di game: memperkecil atau memperbesar kamera
    private void geserZoom(int arah) {
        if (game[dilihat] != null) game[dilihat].evaluateJavascript(
                "document.querySelectorAll('canvas').forEach(c=>c.dispatchEvent(new WheelEvent('wheel',{deltaY:"
                        + arah + ",bubbles:true,cancelable:true})))", null);
    }

    private void aturKerja(int i, String kerja) {
        // Nambang/mancing tidak bisa bersamaan dengan quest
        if (!kerja.equals("") && !simpan.getString("quest" + (i - 1), "").equals("")) aturQuest(i, "");
        simpan.edit().putString("kerja" + i, kerja).apply();
        jalankan(i, "lhBot.kerja('" + kerja + "')");
        tulisQuest();
    }

    private void aturQuest(int i, String mode) {
        if (!mode.equals("")) aturKerja(i, "");
        simpan.edit().putString("quest" + (i - 1), mode).apply();
        jalankan(i, "lhBot.quest('" + mode + "')");
        // Quest dimatikan: AUTO ikut mati supaya karakter berhenti
        if (mode.equals("")) jalankan(i, "lhBot.auto(false)");
        tulisQuest();
    }

    private void tulisQuest() {
        if (dilihat == 0) return;
        String mode = simpan.getString("quest" + (dilihat - 1), "");
        tombolQuest.setText("Quest: " + (mode.equals("") ? "MATI" : mode.toUpperCase()));
        String k = simpan.getString("kerja" + dilihat, "");
        tombolKerja.setText(k.equals("") ? "Kerja: MATI" : k.equals("nambang") ? "Nambang" : "Mancing");
    }

    private void simpanDaftar() {
        StringBuilder s = new StringBuilder();
        for (int i = 1; i <= MAKS; i++) if (ada[i]) s.append(i).append(',');
        simpan.edit().putString("daftar", s.toString()).apply();
    }

    private String baca(String nama) {
        try (InputStream in = getAssets().open(nama);
             Scanner s = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
            return s.next();
        } catch (Exception e) {
            return "";
        }
    }

    private void buka(int i) {
        if (game[i] != null) return;
        WebView w = new WebGame(this);
        // Profil terpisah: login tiap akun tidak saling menimpa
        if (bisaProfil) WebViewCompat.setProfile(w, "akun" + i);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setUserAgentString(s.getUserAgentString().replace("; wv", ""));
        w.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        w.setWebChromeClient(new WebChromeClient());
        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                if (!url.startsWith("https://lanternhearth.mendoka.com/")) return;
                v.evaluateJavascript(skrip, null);
                jalankan(i, "lhBot.quest('" + simpan.getString("quest" + (i - 1), "") + "')");
                jalankan(i, "lhBot.fps(" + (dilihat == i ? fps : 5) + ")");
                zoomkan(i);
                jalankan(i, "lhBot.kerja('" + simpan.getString("kerja" + i, "") + "')");
                jalankan(i, "lhBot.latar(" + diLatar + ")");
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                // Halaman gagal dimuat (internet putus): coba lagi 15 detik kemudian
                if (r.isForMainFrame()) v.postDelayed(() -> {
                    if (game[i] == v) v.loadUrl(URL_GAME);
                }, 15000);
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
                if (game[i] == v) {
                    buang(i);
                    buka(i);
                }
                return true;
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(w, RINGAN,
                    Collections.singleton("https://lanternhearth.mendoka.com"));
        }
        game[i] = w;
        area.addView(w, 0); // di belakang dashboard
        w.loadUrl(URL_GAME);
        try {
            startForegroundService(new Intent(this, LayananLatar.class));
        } catch (Exception e) {
            // Android menolak memulai layanan dari latar belakang: layanan lama tetap dipakai
        }
    }

    private void buang(int i) {
        area.removeView(game[i]);
        game[i].destroy();
        game[i] = null;
        info[i] = null;
    }

    private void tutup(int i) {
        if (game[i] == null) return;
        if (dilihat == i) lihat(0);
        buang(i);
        for (WebView w : game) if (w != null) return;
        stopService(new Intent(this, LayananLatar.class));
    }

    private void hapus(int i) {
        tutup(i);
        if (bisaProfil) {
            Profile p = ProfileStore.getInstance().getOrCreateProfile("akun" + i);
            p.getCookieManager().removeAllCookies(null);
            p.getWebStorage().deleteAllData();
        }
        ada[i] = false;
        simpan.edit().remove("quest" + (i - 1)).remove("kerja" + i).apply();
        simpanDaftar();
    }

    private void lihat(int i) {
        dilihat = i;
        if (i == 0) {
            dash.setVisibility(View.VISIBLE);
            dash.bringToFront();
            bilah.setVisibility(View.GONE);
        } else if (game[i] != null) {
            dash.setVisibility(View.GONE);
            bilah.setVisibility(View.VISIBLE);
            tulisQuest();
            game[i].bringToFront();
        }
        // Akun yang tidak dilihat digambar lebih jarang supaya ringan
        for (int n = 1; n <= MAKS; n++) jalankan(n, "lhBot.fps(" + (n == i ? fps : 5) + ")");
    }

    private void zoomkan(int i) {
        if (area.getWidth() == 0) return;
        int css = Math.round(area.getWidth() / getResources().getDisplayMetrics().density / zoom);
        jalankan(i, "lhBot.zoom(" + css + ")");
    }

    private void jalankan(int i, String kode) {
        if (game[i] != null) game[i].evaluateJavascript("window.lhBot && " + kode, null);
    }

    private void pantau() {
        for (int i = 1; i <= MAKS; i++) {
            final int n = i;
            if (game[i] == null) continue;
            game[i].evaluateJavascript("window.lhBot && lhBot.info ? lhBot.info() : null",
                    r -> info[n] = game[n] == null ? null : r);
        }
        susunData();
        area.postDelayed(this::pantau, 2000);
    }

    private void susunData() {
        StringBuilder s = new StringBuilder("{\"bisa\":" + bisaProfil + ",\"fps\":" + fps
                + ",\"zoom\":" + zoom + ",\"bisu\":" + bisu + ",\"akun\":[");
        String koma = "";
        for (int i = 1; i <= MAKS; i++) {
            if (!ada[i]) continue;
            s.append(koma).append("{\"id\":").append(i)
                    .append(",\"buka\":").append(game[i] != null)
                    .append(",\"quest\":\"").append(simpan.getString("quest" + (i - 1), ""))
                    .append("\",\"info\":").append(info[i] == null ? "null" : info[i])
                    .append('}');
            koma = ",";
        }
        data = s.append("]}").toString();
    }

    @Override
    protected void onStart() {
        super.onStart();
        aturLatar(false);
    }

    @Override
    protected void onStop() {
        aturLatar(true);
        super.onStop();
    }

    private void aturLatar(boolean nyala) {
        diLatar = nyala;
        for (int i = 1; i <= MAKS; i++) jalankan(i, "lhBot.latar(" + nyala + ")");
    }

    @Override
    protected void onDestroy() {
        stopService(new Intent(this, LayananLatar.class));
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        // Dari game kembali ke dashboard; dari dashboard aplikasi hanya diperkecil
        if (dilihat != 0) lihat(0);
        else moveTaskToBack(true);
    }
}
