package shop.cains.lhmulti;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

// Notifikasi aktif supaya Android tidak mematikan game di latar belakang
public class LayananLatar extends Service {
    private PowerManager.WakeLock kunci;

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("latar", "Game berjalan",
                NotificationManager.IMPORTANCE_LOW));
        PendingIntent buka = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, "latar")
                .setContentTitle("LH Dash")
                .setContentText("Akun tetap berjalan di latar belakang")
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentIntent(buka)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(1, n);
        }
        if (kunci == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            kunci = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lhdash:latar");
            kunci.acquire();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (kunci != null && kunci.isHeld()) kunci.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
