package com.surex.betinsider;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.browser.customtabs.CustomTabsIntent;

public class MainActivity extends Activity {
    private static final String START_URL = "https://surestbet.github.io/surex-bet-insider/";
    private static final String CHROME_PACKAGE = "com.android.chrome";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        openSite();
    }

    private void openSite() {
        Uri uri = Uri.parse(START_URL);
        try {
            CustomTabsIntent customTabs = new CustomTabsIntent.Builder().build();
            customTabs.intent.setPackage(CHROME_PACKAGE);
            customTabs.launchUrl(this, uri);
        } catch (Exception e) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) {
                // No compatible browser is installed.
            }
        }
        finish();
    }
}
