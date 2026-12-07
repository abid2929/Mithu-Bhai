package com.mithuvhai.admin;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.NumberFormat;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/** Checks the shop for new orders and shows a notification with the product photo. */
public class FeedWorker extends Worker {
    static final String PREFS = "mv", K_FEED = "feed", K_LAST = "last", CH = "orders";
    private static final Object LOCK = new Object();

    public FeedWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    /** Called when the admin page hands over its feed link (after login). */
    static void setFeed(Context c, String url) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!url.equals(sp.getString(K_FEED, ""))) sp.edit().putString(K_FEED, url).putInt(K_LAST, 0).apply();
        schedule(c);
    }

    static void schedule(Context c) {
        WorkManager wm = WorkManager.getInstance(c);
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        wm.enqueueUniquePeriodicWork("mv-feed", ExistingPeriodicWorkPolicy.KEEP,
                new PeriodicWorkRequest.Builder(FeedWorker.class, 15, TimeUnit.MINUTES).setConstraints(net).build());
        fast(c, 0);
    }

    /** extra check every ~3 minutes (Android may stretch it when the phone sleeps) */
    static void fast(Context c, long delayMin) {
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        WorkManager.getInstance(c).enqueueUniqueWork("mv-feed-fast", ExistingWorkPolicy.APPEND_OR_REPLACE,
                new OneTimeWorkRequest.Builder(FeedWorker.class).setInitialDelay(delayMin, TimeUnit.MINUTES).setConstraints(net).addTag("fast").build());
    }

    @NonNull @Override
    public Result doWork() {
        Context c = getApplicationContext();
        try { check(c); } catch (Exception ignored) { }
        if (getTags().contains("fast")) fast(c, 3);
        return Result.success();
    }

    static void check(Context c) throws Exception {
        synchronized (LOCK) {
            SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String feed = sp.getString(K_FEED, "");
            if (feed.isEmpty()) return;
            int last = sp.getInt(K_LAST, 0);
            JSONObject j = new JSONObject(new String(get(feed + "&since=" + last), "UTF-8"));
            if (!j.optBoolean("ok")) return;
            int top = j.optInt("last", last);
            if (last > 0) {
                JSONArray a = j.optJSONArray("orders");
                if (a != null) for (int i = a.length() - 1; i >= 0; i--) notifyOrder(c, a.getJSONObject(i));
            }
            if (top != last) sp.edit().putInt(K_LAST, top).apply();
        }
    }

    private static void notifyOrder(Context c, JSONObject o) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        channel(c);
        int id = o.optInt("id");
        String total = "৳" + NumberFormat.getInstance(Locale.US).format(o.optInt("total"));
        String title = "নতুন অর্ডার " + o.optString("code") + " · " + total;
        String item = o.optString("item") + (o.optInt("more") > 0 ? " + আরও " + o.optInt("more") + "টি" : "");
        String text = o.optString("name") + (o.optString("area").isEmpty() ? "" : " · " + o.optString("area")) + "\n" + item;
        Intent open = new Intent(c, MainActivity.class).putExtra("open", o.optString("url")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#1C6B45"))
                .setContentTitle(title)
                .setContentText(o.optString("name") + " · " + item)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setContentIntent(pi);
        String im = o.optString("img");
        if (!im.isEmpty()) {
            try {
                byte[] d = get(im);
                Bitmap bm = BitmapFactory.decodeByteArray(d, 0, d.length);
                if (bm != null) {
                    b.setLargeIcon(bm);
                    b.setStyle(new NotificationCompat.BigPictureStyle().bigPicture(bm).bigLargeIcon((Bitmap) null).setSummaryText(text.replace("\n", " · ")));
                }
            } catch (Exception ignored) { }
        }
        try { NotificationManagerCompat.from(c).notify(id, b.build()); } catch (SecurityException ignored) { }
    }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CH) != null) return;
        NotificationChannel ch = new NotificationChannel(CH, "নতুন অর্ডার", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("নতুন অর্ডার এলে জানাবে");
        ch.enableVibration(true);
        ch.enableLights(true);
        ch.setLightColor(Color.parseColor("#2CCF74"));
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        nm.createNotificationChannel(ch);
    }

    private static byte[] get(String u) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(u).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(20000);
        h.setRequestProperty("User-Agent", "MithuVhaiAdmin/1.1");
        try (InputStream in = h.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        } finally { h.disconnect(); }
    }
}
