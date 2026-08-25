# Google Play release

The Android production profile produces an Android App Bundle (`.aab`), increments the remote EAS version code, and targets Google Play's internal testing track as a draft release. This is the safest first-store submission configuration.

## Release commands

From the `trusted-eyes` directory:

```sh
npm run doctor
npm run lint
npm run build:android:production
npm run submit:android
```

The production build uses `com.akampereza.trustedeyes` and EAS project `1853a739-28aa-4fad-9c30-2ee444d9ee21`, which is the connected project containing the app's existing Android build history.

## One-time Play Console setup

1. Create the Google Play app with package name `com.akampereza.trustedeyes`.
2. Upload a Google Play service-account key to the Android service credentials for this EAS project. Do not commit that key to the repository.
3. Complete the app-content forms, including Data safety, content rating, ads, target audience, and the full-screen intent declaration used for incoming assistance calls.
4. Provide public privacy-policy and account-deletion URLs before production rollout.
5. Upload the store listing artwork from `store-assets/android` and add phone screenshots captured from a production or preview build.
6. Submit the draft to internal testing, verify calling, notifications, Google sign-in, camera, microphone, and account deletion, then promote it in Play Console.

## Brand assets

- Store icon: `store-assets/android/icon-512.png`
- Feature graphic: `store-assets/android/feature-graphic-1024x500.png`
- Source logo kit: `assets/brand-kit`

The app icon is opaque and square; Android adaptive and monochrome layers use transparent PNGs and keep the mark inside the adaptive safe zone. Test the splash screen in a preview or production build, because Expo Go and development builds do not show the final native launch experience reliably.

## Release blockers outside the repository

- Google Play Developer account and app record
- Google Play service-account key connected to EAS
- Deploy the included public privacy policy at `https://8techpay.com/pwd_api/privacy`
- Deploy the included public deletion form at `https://8techpay.com/pwd_api/account-deletion`
- Completed Data safety and app-content declarations
- Final phone screenshots and store copy
- VPS credentials or a deployment operator to deploy the current backend: `https://8techpay.com/pwd_api/health` is healthy, but the live GraphQL and legal routes still run the older backend until this release is deployed

## Accepted technical warning

Incoming-call full-screen and heads-up notifications use `react-native-notify-kit`, the maintained New-Architecture-compatible successor to the archived `@notifee/react-native` package. Device-test incoming call delivery, answer, decline, timeout, and locked-screen behavior before release.
