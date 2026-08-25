# Android incoming assistance calls

TrustedEyes uses two notification transports during the native-call migration:

- Native FCM data messages are the primary Android call path. Expo Task Manager receives them and Notifee presents the full-screen or heads-up call notification.
- Expo push tokens remain registered as a delivery fallback when native FCM fails or has not yet been registered.

Agora starts only after a volunteer answers. It is not responsible for ringing or call notification delivery.

## Backend configuration

Set these values in the backend environment. Never place the service account in the mobile bundle or commit it to source control.

```env
FIREBASE_PROJECT_ID="trusted-eyes"
FIREBASE_SERVICE_ACCOUNT_FILE="/secure/path/firebase-service-account.json"
```

The service account must be allowed to send Firebase Cloud Messaging messages. Apply database migrations before starting the updated server.

## Android permissions

The build declares notification and full-screen intent permissions. Android 13+ asks the user for notification permission. Android 14+ can additionally restrict full-screen intents; when access is unavailable, Android falls back to an expanded heads-up call notification.

## Required test matrix

Use physical Android devices and test every state:

1. Volunteer app in the foreground.
2. Volunteer app in the background.
3. Device locked.
4. App removed from recents, but not force-stopped.
5. Answer, decline, caller cancellation, expiry, and another volunteer answering first.
6. Notification permission denied and restored through Settings.
7. Wi-Fi and mobile-data transitions.

Force-stopping an Android app blocks push delivery until the user opens it again; this is operating-system behavior.
