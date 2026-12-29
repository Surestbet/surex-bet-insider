package com.surex.betinsider;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.WebChromeClient;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

import com.google.firebase.messaging.FirebaseMessaging;

// SUREXBET native FCM bridge
public class MainActivity extends Activity {
    private static final String START_URL = "https://surestbet.github.io/surex-bet-insider/";
    private WebView webView;
    private ProgressBar progressBar;
    private boolean bridgeVerified = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        createNotificationChannel();
        requestNotificationPermission();

        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.VISIBLE);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(3));
        root.addView(progressBar, progressParams);
        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.clearCache(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setUserAgentString(settings.getUserAgentString() + " SurexBetInsiderApp/1.0");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                    Toast.makeText(MainActivity.this, "This link cannot be opened on this device.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                CookieManager.getInstance().flush();
                // Re-attach the native bridge after the first navigation and verify it is visible to page JS.
                // Android exposes JavascriptInterface objects to the next document load.
                if (url != null && url.startsWith(START_URL) && !bridgeVerified) {
                    bridgeVerified = true;
                    view.addJavascriptInterface(new NativePushBridge(), "SurexNativePush");
                    view.addJavascriptInterface(new NativePushBridge(), "SurexApp");
                    view.postDelayed(() -> view.evaluateJavascript(
                            "(function(){return !!(window.SurexNativePush && typeof window.SurexNativePush.setAlerts === 'function')})()",
                            value -> {
                                if (!"true".equals(value)) {
                                    view.post(() -> {
                                        view.addJavascriptInterface(new NativePushBridge(), "SurexNativePush");
                                        view.addJavascriptInterface(new NativePushBridge(), "SurexApp");
                                        view.reload();
                                    });
                                } else {
                                    view.evaluateJavascript("window.surexRefreshNotificationStatus && window.surexRefreshNotificationStatus()", null);
                                }
                            }), 250);
                } else {
                    view.evaluateJavascript("window.surexRefreshNotificationStatus && window.surexRefreshNotificationStatus()", null);
                }
            }
        });

        webView.addJavascriptInterface(new NativePushBridge(), "SurexNativePush");
        webView.addJavascriptInterface(new NativePushBridge(), "SurexApp");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimeType, long contentLength) {
                try {
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setTitle("SUREX BET INSIDER download");
                    request.setDescription("Downloading file");
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                            "SUREX-BET-INSIDER.apk");
                    String cookie = CookieManager.getInstance().getCookie(url);
                    if (cookie != null) request.addRequestHeader("Cookie", cookie);
                    request.setAllowedOverMetered(true);
                    request.setAllowedOverRoaming(true);
                    ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(request);
                    Toast.makeText(MainActivity.this, "Download started. Check your Downloads.", Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "Unable to download this file.", Toast.LENGTH_LONG).show();
                    }
                }
            }
        });

        // Always request the live hosted app on launch instead of restoring an old WebView page.
        // Supabase auth and app preferences are persisted in WebView storage.
        String authCallbackUrl = getAuthCallbackUrl(getIntent());
        String notificationPath = getNotificationPath(getIntent());
        webView.loadUrl(authCallbackUrl != null ? authCallbackUrl : (notificationPath == null ? START_URL : notificationPath));
    }

    public class NativePushBridge {
        @JavascriptInterface
        public void setAlerts(boolean dailyPicks, boolean freeBetCodes) {
            if (Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notifyWeb(false, "Allow notifications for SUREX BET INSIDER in Android settings, then try again.");
                return;
            }
            FirebaseMessaging.getInstance().getToken()
                    .addOnSuccessListener(token -> new Thread(() -> {
                        HttpURLConnection connection = null;
                        try {
                            URL url = new URL("https://vqdchidrwbfumprwoljz.supabase.co/functions/v1/surex-push");
                            connection = (HttpURLConnection) url.openConnection();
                            connection.setRequestMethod("POST");
                            connection.setConnectTimeout(15000);
                            connection.setReadTimeout(15000);
                            connection.setDoOutput(true);
                            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                            org.json.JSONObject payload = new org.json.JSONObject();
                            payload.put("action", "register_android");
                            payload.put("token", token);
                            payload.put("notifyDailyPicks", dailyPicks);
                            payload.put("notifyFreeBetCodes", freeBetCodes);
                            byte[] bytes = payload.toString().getBytes("UTF-8");
                            connection.setFixedLengthStreamingMode(bytes.length);
                            try (OutputStream output = connection.getOutputStream()) { output.write(bytes); }
                            int response = connection.getResponseCode();
                            if (response >= 200 && response < 300) {
                                String message = dailyPicks || freeBetCodes
                                        ? "Success! Android alerts are enabled for " +
                                          (dailyPicks && freeBetCodes ? "daily picks and free bet codes." :
                                           dailyPicks ? "daily picks." : "free bet codes.")
                                        : "Android alerts have been turned off on this device.";
                                notifyWeb(true, message);
                            } else {
                                notifyWeb(false, "Could not save your notification settings. Please try again.");
                            }
                        } catch (Exception error) {
                            notifyWeb(false, "Could not connect to the notification service. Check your internet and try again.");
                        } finally {
                            if (connection != null) connection.disconnect();
                        }
                    }).start())
                    .addOnFailureListener(error -> notifyWeb(false, "Could not get this device's notification token. Please try again."));
        }
    }

    private void notifyWeb(boolean success, String message) {
        runOnUiThread(() -> {
            if (webView != null) {
                String safeMessage = org.json.JSONObject.quote(message);
                webView.evaluateJavascript("window.surexNativePushResult && window.surexNativePushResult(" +
                        success + "," + safeMessage + ")", null);
            }
        });
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            SurexFirebaseMessagingService.createChannel(this);
        }
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1001);
        }
    }

    private String getNotificationPath(Intent intent) {
        if (intent == null) return null;
        String path = intent.getStringExtra("url");
        if (path == null || !path.startsWith("/") || path.startsWith("//") || path.contains("://")) return null;
        return "https://surestbet.github.io" + path;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String authCallbackUrl = getAuthCallbackUrl(intent);
        String notificationUrl = getNotificationPath(intent);
        if (webView != null) {
            if (authCallbackUrl != null) webView.loadUrl(authCallbackUrl);
            else if (notificationUrl != null) webView.loadUrl(notificationUrl);
        }
    }

    private String getAuthCallbackUrl(Intent intent) {
        if (intent == null || intent.getData() == null) return null;
        Uri callback = intent.getData();
        if (!"com.surex.betinsider".equals(callback.getScheme()) ||
                !"login-callback".equals(callback.getHost())) return null;
        String fragment = callback.getEncodedFragment();
        return START_URL + "?auth_callback=1" + (fragment == null || fragment.isEmpty() ? "" : "#" + fragment);
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}