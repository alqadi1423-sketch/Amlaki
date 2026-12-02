import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const C = {
  teal: "#123F3C",
  mint: "#BDE6C4",
  bg: "#F5F6F2",
  text: "#182F2C",
  muted: "#7A8580",
  border: "#E6EAE4",
  white: "#FFFFFF",
  amber: "#9A6925",
  amberBg: "#FFF5DF",
  red: "#BB5E4A",
};
export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function T({
  children,
  style,
  bold = false,
  ...rest
}: TextProps & { bold?: boolean }) {
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: bold ? "CairoBold" : "Cairo",
          fontSize: 14,
          color: C.text,
          textAlign: "right",
          lineHeight: 24,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Screen({
  children,
  scroll = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: "#EAF0E9", alignItems: "center" }}>
      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 520,
          backgroundColor: C.bg,
          paddingTop: Math.max(insets.top, 12),
        }}
      >
        {scroll ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 22,
              paddingTop: 12,
              paddingBottom: 32,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </View>
    </View>
  );
}
export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        <T bold style={{ fontSize: 27, lineHeight: 42 }}>
          {title}
        </T>
        {subtitle && <T style={{ color: C.muted, fontSize: 12 }}>{subtitle}</T>}
      </View>
      {action}
    </View>
  );
}
export function IconButton({
  name,
  onPress,
  label,
  color = C.teal,
  background = C.white,
}: {
  name: IconName;
  onPress: () => void;
  label?: string;
  color?: string;
  background?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: 46,
          height: 46,
          borderRadius: 16,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: background,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      <Ionicons name={name} size={23} color={color} />
    </Pressable>
  );
}
export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: C.white,
          borderRadius: 20,
          padding: 18,
          borderWidth: 1,
          borderColor: C.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "green" | "amber" | "red" | "neutral";
}) {
  const color =
    tone === "green"
      ? C.teal
      : tone === "amber"
        ? C.amber
        : tone === "red"
          ? C.red
          : C.muted;
  const bg =
    tone === "green"
      ? "#EAF5E8"
      : tone === "amber"
        ? C.amberBg
        : tone === "red"
          ? "#FAEEEA"
          : "#F0F2EE";
  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 8,
        backgroundColor: bg,
      }}
    >
      <T bold style={{ color, fontSize: 10, lineHeight: 20 }}>
        {children}
      </T>
    </View>
  );
}
export function Section({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={[
        s.row,
        { justifyContent: "space-between", marginTop: 25, marginBottom: 12 },
      ]}
    >
      <T bold style={{ fontSize: 17 }}>
        {title}
      </T>
      {actionLabel && (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={{ minHeight: 40, justifyContent: "center" }}
        >
          <T style={{ color: C.teal, fontSize: 12 }}>
            {actionLabel} <Ionicons name="chevron-back" size={12} />
          </T>
        </Pressable>
      )}
    </View>
  );
}
export function Button({
  label,
  onPress,
  secondary = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 48,
          borderRadius: 14,
          paddingHorizontal: 18,
          backgroundColor: secondary ? "#EBF1E8" : C.teal,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row-reverse",
          gap: 8,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon && (
        <Ionicons name={icon} size={19} color={secondary ? C.teal : C.white} />
      )}
      <T bold style={{ color: secondary ? C.teal : C.white, fontSize: 13 }}>
        {label}
      </T>
    </Pressable>
  );
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card style={{ paddingVertical: 34, alignItems: "center", gap: 10 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 22,
          backgroundColor: "#EBF1E8",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Ionicons name="file-tray-outline" color={C.teal} size={30} />
      </View>
      <T bold style={{ textAlign: "center", fontSize: 17 }}>
        {title}
      </T>
      {description && (
        <T style={{ textAlign: "center", color: C.muted, fontSize: 12 }}>
          {description}
        </T>
      )}
      {action}
    </Card>
  );
}
export function Chip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 43,
        paddingHorizontal: 17,
        borderRadius: 12,
        justifyContent: "center",
        borderWidth: 1,
        borderColor: selected ? C.teal : C.border,
        backgroundColor: selected ? C.teal : C.white,
      }}
    >
      <T bold style={{ fontSize: 11, color: selected ? C.white : C.muted }}>
        {label}
      </T>
    </Pressable>
  );
}
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row-reverse",
        gap: 10,
        backgroundColor: C.white,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: C.border,
        paddingHorizontal: 14,
        alignItems: "center",
        marginBottom: 14,
      }}
    >
      <Ionicons name="search-outline" color={C.muted} size={21} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={C.muted}
        style={{
          flex: 1,
          height: 49,
          fontFamily: "Cairo",
          fontSize: 12,
          textAlign: "right",
          color: C.text,
        }}
      />
      {value !== "" && (
        <Pressable
          onPress={() => onChange("")}
          accessibilityLabel="مسح البحث"
          style={{ padding: 8 }}
        >
          <Ionicons name="close-circle" size={18} color={C.muted} />
        </Pressable>
      )}
    </View>
  );
}
export function Loading() {
  return (
    <Screen>
      <View style={{ paddingTop: 90, alignItems: "center", gap: 15 }}>
        <ActivityIndicator color={C.teal} size="large" />
        <T>جاري تحميل أملاكك…</T>
      </View>
    </Screen>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    marginBottom: 22,
  },
  small: { fontSize: 11, color: C.muted },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 14 },
});
