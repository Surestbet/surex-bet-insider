package com.surex.betinsider;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class SurexFirebaseMessagingService extends FirebaseMessagingService {
    public static final String CHANNEL_ID = "surex_alerts";
    private static final String REGISTER_URL =
            "https://vqdchidrwbfumprwoljz.supabase.co/functions/v1/surex-push";

    public static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "SUREX Alerts", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Alerts for new free bet codes and daily picks.");
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    public static void registerToken(Context context, String token) {
        if (token == null || token.length() < 20) return;
        Context appContext = context.getApplicationContext();
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                URL url = new URL(REGISTER_URL);
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(15000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                JSONObject payload = new JSONObject();
                payload.put("action", "register_android");
                payload.put("token", token);
                payload.put("notifyFreeBetCodes", true);
                payload.put("notifyDailyPicks", true);
                byte[] bytes = payload.toString().getBytes("UTF-8");
                connection.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(bytes);
                }
                int status = connection.getResponseCode();
                if (status >= 200 && status < 300) {
                    appContext.getSharedPreferences("surex_push", MODE_PRIVATE)
                            .edit().putBoolean("token_registered", true).apply();
                }
            } catch (Exception ignored) {
                // A later token refresh or app launch will retry registration.
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        registerToken(getApplicationContext(), token);
    }

    @Override
    public void onMessageReceived(RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        String title = remoteMessage.getNotification() != null
                ? remoteMessage.getNotification().getTitle() : "SUREX BET INSIDER";
        String message = remoteMessage.getNotification() != null
                ? remoteMessage.getNotification().getBody() : "A new update is available.";
        String path = remoteMessage.getData().get("url");
        if (path == null || !path.startsWith("/") || path.startsWith("//") || path.contains("://")) {
            path = "/surex-bet-insider/";
        }

        createChannel(this);
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setAction("OPEN_SUREX");
        openIntent.putExtra("url", path);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
                this, 7001, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder notification = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_launcher)
                .setContentTitle(title == null ? "SUREX BET INSIDER" : title)
                .setContentText(message == null ? "A new update is available." : message)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(message))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

        if (Build.VERSION.SDK_INT < 33 ||
                ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS)
                        == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            NotificationManagerCompat.from(this).notify((int) (System.currentTimeMillis() & 0x7fffffff), notification.build());
        }
    }
}