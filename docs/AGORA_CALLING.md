# TrustedEyes calling setup

## Required credentials

1. Create an Agora project with **App Certificate** authentication enabled.
2. Add `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE` to the backend environment. Never add the certificate to the mobile app or an `EXPO_PUBLIC_*` variable.
3. Configure EAS push credentials:
   - iOS: an APNs key for `com.akampereza.trustedeyes`.
   - Android: a Firebase project and FCM v1 service-account key for `com.akampereza.trustedeyes`.
4. If Expo push access-token security is enabled, add `EXPO_ACCESS_TOKEN` to the backend.

## Deploy

Apply the database migration before starting the updated backend:

```sh
npx prisma migrate deploy
npm run build
npm start
```

Create a physical-device development build after changing native packages:

```sh
eas build --profile development-device --platform ios
eas build --profile development-device --platform android
```

The iOS simulator cannot validate remote push delivery or rear-camera calling. Use two physical devices and two accounts for the full call test.

## Call lifecycle

- A support user creates a 35-second assistance request in their saved language.
- The server finds available, non-busy volunteers with that language and registered devices.
- All eligible volunteers receive an assistance-call push notification.
- Acceptance uses a conditional database update; only the first volunteer succeeds.
- The matched pair receive separate short-lived Agora tokens for one opaque channel.
- The support user publishes rear-camera video and microphone audio.
- The volunteer publishes microphone audio and subscribes to the support user's video.
- The app renews Agora tokens before expiration and records terminal request states.

Standard pushes open the TrustedEyes incoming-call screen from the background. A later native calling phase can add iOS PushKit/CallKit and Android Telecom call-style UI if calls must appear exactly like system phone calls while the app is terminated.
