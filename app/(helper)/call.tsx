import { Redirect } from "expo-router";

/** Legacy deep link retained for compatibility with the existing signaling flow. */
export default function LegacyVolunteerCallRoute() {
  return <Redirect href="/volunteer-call" />;
}
