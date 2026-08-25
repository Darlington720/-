import React from "react";
import { Redirect, Href } from "expo-router";

/** Keeps older deep links working while the redesigned experience is phased in. */
export function LegacyRedirect({ href }: { href: Href }) {
  return <Redirect href={href} />;
}
