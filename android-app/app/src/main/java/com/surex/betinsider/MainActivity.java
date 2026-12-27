package com.surex.betinsider;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.content.Intent;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

public class MainActivity extends Activity {
    private static final String START_URL = "https://surestbet.github.io/surex-bet-insider/";
    private static final String CHROME_PACKAGE = "com.android.chrome";
    private boolean launched = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        launchBrowserExperience();
    }

    private void launchBrowserExperience() {
        CustomTabsServiceConnection connection = new CustomTabsServiceConnection() {
            @Override
            public void onCustomTabsServiceConnected(android.content.ComponentName name, CustomTabsClient client) {
                client.warmup(0L);
                CustomTabsSession session = client.newSession(null);
                if (session != null) {
                    try {
                        new TrustedWebActivityIntentBuilder(Uri.parse(START_URL))
                            .build(session)
                            .launchActivity(MainActivity.this, 1001);
                        launched = true;
                        finish();
                        return;
                    } catch (Exception ignored) { }
                }
                openCustomTab();
            }

            @Override
            public void onServiceDisconnected(android.content.ComponentName name) { }
        };

        boolean bound = CustomTabsClient.bindCustomTabsService(this, CHROME_PACKAGE, connection);
        if (!bound) openCustomTab();
    }

    private void openCustomTab() {
        if (launched || isFinishing()) return;
        try {
            CustomTabsIntent intent = new CustomTabsIntent.Builder().build();
            intent.intent.setPackage(CHROME_PACKAGE);
            intent.launchUrl(this, Uri.parse(START_URL));
        } catch (Exception e) {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(START_URL)));
        }
        launched = true;
        finish();
    }
}
