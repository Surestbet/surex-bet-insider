# SUREX BET INSIDER Android app

This Android launcher opens the live SUREX BET INSIDER website at:
https://surestbet.github.io/surex-bet-insider/

It uses Chrome Custom Tabs / Trusted Web Activity so the existing site, Supabase-backed content, and browser service-worker push notification setup remain on the same HTTPS origin.

## Build
The GitHub Actions workflow `.github/workflows/build-android-apk.yml` builds a debug APK. Download the artifact named `SUREX-BET-INSIDER-Android-APK` from the successful workflow run.

Package: `com.surex.betinsider`
Version: `1.0.0`

For a fully verified, borderless Trusted Web Activity, publish a Digital Asset Links file at:
`https://surestbet.github.io/.well-known/assetlinks.json`
with the SHA-256 certificate fingerprint of the final signing key. Until that association is configured, Chrome may display its Custom Tab toolbar. Push notifications continue to be handled by the website's service worker in Chrome.
