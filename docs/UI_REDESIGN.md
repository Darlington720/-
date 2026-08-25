# TrustedEyes UI redesign

## Product direction

TrustedEyes is designed as a calm, warm, locally grounded assistance tool—not a generic dashboard. The default experience is light, with white surfaces, forest green for trust and clarity, and clay orange for human assistance. Dark and high-contrast appearances remain available as user choices.

The memorable interaction is a single oversized clay volunteer-call action. Get Support contains no competing AI or emergency actions: Trusted AI has its own dedicated second tab. Tapping the call action opens the rear camera immediately and displays matching status in place. The permanent navigation contains only Get Support, Trusted AI, and Profile.

Account setup is intentionally short: choose a role on Welcome → basic details or Google → language → home. Assistance users choose one preferred call language; volunteers may choose several so requests can be routed by any language they comfortably speak. OTP, accessibility setup, and extended profile questions are not part of the primary first-run journey.

## Audit summary

The previous interface included registration, language selection, a basic assistance home, helper availability, incoming calls, live video, review, and settings. Useful signaling and WebRTC hooks were preserved as later integration points.

Key gaps addressed in this redesign:

- Mixed palettes, spacing, radii, and button patterns across route groups.
- No complete AI camera journey.
- One thin calling experience without differentiated caller and volunteer needs.
- Missing history detail, emergency, contacts, notifications, privacy, offline, appearance, and support journeys.
- Native alerts used where accessible in-context feedback was needed.
- Incomplete loading, empty, success, error, permission, reconnecting, matching, and offline states.
- No persistent, app-wide accessibility preference model.
- Limited localization coverage and no handling policy for unverified translations.
- Legacy native call imports blocked the web prototype from rendering.

## Architecture

- `context/ExperienceContext.tsx`: prototype preferences and accessible announcements.
- `lib/theme.ts`: light, dark, and high-contrast semantic tokens.
- `components/design-system.tsx`: reusable screens, buttons, cards, rows, fields, banners, pills, navigation, and progress.
- `components/prototype/OnboardingScreens.tsx`: shared three-step account setup with optional email, simulated Google authentication, and role-aware language selection.
- `components/prototype/HomeScreens.tsx`: blind-user and volunteer homes.
- `components/prototype/AiScreens.tsx`: one-screen camera capture, in-place analysis, an overlaid description, and automatic spoken feedback without moving the user between screens.
- `components/prototype/CallScreens.tsx`: camera-first matching, lightweight icon-only incoming calls, full-screen camera call canvases for both roles, and connection/feedback states.
- `components/prototype/UtilityScreens.tsx`: activity, emergency, profile, settings, privacy, data, and support.
- `services/experience.ts`: mock service contracts ready for API-backed replacements.
- `app/demo/[view].tsx`: explicit prototype route registry.

## Accessibility baseline

- Important actions use 54–72 dp controls; icon controls are 50×50 dp.
- Text can scale without fixed-height copy containers.
- Long language labels wrap instead of clipping.
- Buttons, tabs, switches, radio groups, alerts, headings, and live regions expose semantic roles.
- Matching, analysis, call connection, and completion changes use accessibility announcements.
- Focus order follows visual order; no essential action requires colour or gesture alone.
- High contrast, large text, reduced motion, voice guidance, captions, translation, haptics, and speech rate are visible settings.
- Both active-call views expose the blind user’s rear-camera feed as the full canvas. Status and guidance float over the video, and one circular End call button is the only control. Incoming volunteer calls use large icon-only actions with descriptive accessibility labels.

## Mocked integration boundaries

AI analysis, matching, calls, transcripts, translation, notifications, history, feedback, and reports are deterministic UI simulations. Replace `MockExperienceService` and connect existing WebRTC/signaling hooks when backend work begins.
