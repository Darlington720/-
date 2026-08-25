import { ColorSchemeName, Platform } from "react-native";

export const palette = {
  ink: "#17201B",
  forest: "#153F32",
  forestDeep: "#0C2D24",
  leaf: "#2F6A50",
  mint: "#DCEDE3",
  cream: "#F8F4EA",
  paper: "#FFFEFB",
  clay: "#C45B35",
  claySoft: "#F8E4DA",
  gold: "#E3A934",
  sky: "#DCE9F2",
  white: "#FFFFFF",
  black: "#080B09",
  danger: "#B42318",
  dangerSoft: "#FDE8E5",
  success: "#16734B",
  successSoft: "#DDF3E8",
  warning: "#8A5708",
  warningSoft: "#FFF0C7",
};

export type AppColors = ReturnType<typeof getThemeColors>;

export function getThemeColors(scheme: ColorSchemeName = "light", highContrast = false) {
  const dark = scheme === "dark";
  if (highContrast) {
    return dark
      ? {
          bg: palette.black, canvas: palette.black, surface: "#111511", surfaceRaised: "#1B211C",
          text: palette.white, sub: "#E8EEE9", muted: "#C8D0CA", line: "#FFFFFF",
          primary: "#7CFFB2", primaryDark: "#7CFFB2", primarySoft: "#173D27",
          onPrimary: palette.black, accent: "#FFD35C", accentSoft: "#3D300A",
          danger: "#FF8A80", dangerSoft: "#491711", success: "#7CFFB2", successSoft: "#123824",
          warning: "#FFD35C", warningSoft: "#3D300A", scrim: "rgba(0,0,0,.78)", inverse: palette.white,
        }
      : {
          bg: palette.white, canvas: palette.white, surface: palette.white, surfaceRaised: "#F2F2F2",
          text: palette.black, sub: "#202820", muted: "#424A43", line: palette.black,
          primary: "#005A2B", primaryDark: "#003D1C", primarySoft: "#D8F5E3",
          onPrimary: palette.white, accent: "#9B3B00", accentSoft: "#FFE4D1",
          danger: "#9E130B", dangerSoft: "#FFE4DF", success: "#005A2B", successSoft: "#D8F5E3",
          warning: "#6D4300", warningSoft: "#FFF0B8", scrim: "rgba(0,0,0,.62)", inverse: palette.black,
        };
  }
  return dark
    ? {
        bg: "#101612", canvas: "#0B100D", surface: "#151D18", surfaceRaised: "#1C2821",
        text: "#F7FAF6", sub: "#C6D0C8", muted: "#96A39A", line: "#304038",
        primary: "#79C99B", primaryDark: "#A0DDB8", primarySoft: "#173627",
        onPrimary: "#092116", accent: "#F0A27F", accentSoft: "#44271D",
        danger: "#FF9A8F", dangerSoft: "#481F1B", success: "#79C99B", successSoft: "#173627",
        warning: "#F5C568", warningSoft: "#3E3115", scrim: "rgba(0,0,0,.72)", inverse: palette.white,
      }
    : {
        bg: palette.white, canvas: "#F7F8F4", surface: palette.white, surfaceRaised: "#F0F2EC",
        text: palette.ink, sub: "#455149", muted: "#69746C", line: "#D7D8D0",
        primary: palette.forest, primaryDark: palette.forestDeep, primarySoft: palette.mint,
        onPrimary: palette.white, accent: palette.clay, accentSoft: palette.claySoft,
        danger: palette.danger, dangerSoft: palette.dangerSoft, success: palette.success, successSoft: palette.successSoft,
        warning: palette.warning, warningSoft: palette.warningSoft, scrim: "rgba(9,18,13,.58)", inverse: palette.black,
      };
}

// Compatibility aliases for the existing functional screens.
export const colors = {
  bg: palette.paper,
  canvas: palette.cream,
  text: palette.ink,
  sub: "#455149",
  muted: "#69746C",
  primary: palette.forest,
  primaryDark: palette.forestDeep,
  primarySoft: palette.mint,
  card: "#F0ECE2",
  line: "#D7D8D0",
  success: palette.success,
  successSoft: palette.successSoft,
  warning: palette.warning,
  danger: palette.danger,
  dangerSoft: palette.dangerSoft,
};

export const spacing = (n = 1) => 8 * n;
export const radii = { xs: 8, sm: 12, md: 16, lg: 22, xl: 30, full: 999 };
export const type = {
  display: { fontSize: 36, lineHeight: 42, fontWeight: "800" as const, letterSpacing: -0.9 },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "800" as const, letterSpacing: -0.5 },
  h2: { fontSize: 23, lineHeight: 29, fontWeight: "800" as const, letterSpacing: -0.2 },
  h3: { fontSize: 18, lineHeight: 24, fontWeight: "800" as const },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "500" as const },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: "700" as const },
  small: { fontSize: 14, lineHeight: 20, fontWeight: "500" as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "800" as const, letterSpacing: 0.2 },
};

export const elevation = {
  card: Platform.select({ web: { boxShadow: "0 4px 12px rgba(7,21,13,0.07)" } as any, default: { shadowColor: "#07150D", shadowOpacity: 0.07, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 2 } })!,
  floating: Platform.select({ web: { boxShadow: "0 8px 22px rgba(7,21,13,0.17)" } as any, default: { shadowColor: "#07150D", shadowOpacity: 0.17, shadowOffset: { width: 0, height: 8 }, shadowRadius: 22, elevation: 7 } })!,
};
