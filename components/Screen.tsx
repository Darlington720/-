import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { View, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { colors, spacing } from "@/lib/theme";

type ScreenProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  safeAreaStyle?: StyleProp<ViewStyle>;
};

export default function Screen({
  children,
  style,
  safeAreaStyle,
}: ScreenProps) {
  return (
    <SafeAreaView style={[styles.sa, safeAreaStyle]}>
      <View style={[styles.wrap, style]}>{children}</View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  sa: { flex: 1, backgroundColor: colors.canvas },
  wrap: {
    flex: 1,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: spacing(2.5),
    paddingTop: spacing(1),
  },
});
