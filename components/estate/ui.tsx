import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge as UIBadge } from "@/components/ui/badge";
import { Button as UIButton } from "@/components/ui/button";
import { Card as UICard } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Text as UIText } from "@/components/ui/text";
import { cn } from "@/lib/utils";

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
/** Arabic body text. Built on the react-native-reusables Text component. */
export function T({
  children,
  style,
  bold = false,
  className,
  ...rest
}: TextProps & { bold?: boolean; className?: string }) {
  return (
    <UIText
      {...rest}
      className={cn("text-sm leading-6", bold ? "font-cairo-bold" : "font-cairo", className)}
      style={[{ writingDirection: "rtl" }, style]}
    >
      {children}
    </UIText>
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
    <UIButton
      variant="outline"
      size="icon"
      accessibilityLabel={label}
      onPress={onPress}
      className="border-border"
      style={{ backgroundColor: background }}
    >
      <Ionicons name={name} size={23} color={color} />
    </UIButton>
  );
}
export function Card({
  children,
  style,
  className,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
}) {
  return (
    <UICard className={cn("gap-0 p-[18px]", className)} style={style}>
      {children}
    </UICard>
  );
}
const BADGE_TONES = {
  green: { box: "bg-accent", text: "text-primary" },
  amber: { box: "bg-warning", text: "text-warning-foreground" },
  red: { box: "bg-danger", text: "text-danger-foreground" },
  neutral: { box: "bg-muted", text: "text-muted-foreground" },
} as const;
export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: keyof typeof BADGE_TONES;
}) {
  return (
    <UIBadge className={cn("self-start border-transparent", BADGE_TONES[tone].box)}>
      <UIText className={cn("font-cairo-bold text-[10px] leading-5", BADGE_TONES[tone].text)}>{children}</UIText>
    </UIBadge>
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
        <UIButton variant="ghost" size="sm" onPress={onAction} className="px-2">
          <Ionicons name="chevron-back" size={12} color={C.teal} />
          <UIText className="font-cairo text-xs text-primary">{actionLabel}</UIText>
        </UIButton>
      )}
    </View>
  );
}
/** Primary or secondary action. Built on the react-native-reusables Button. */
export function Button({
  label,
  onPress,
  secondary = false,
  destructive = false,
  disabled = false,
  icon,
  className,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  icon?: IconName;
  className?: string;
}) {
  const variant = destructive ? "destructive" : secondary ? "secondary" : "default";
  const iconColor = secondary ? C.teal : C.white;
  return (
    <UIButton variant={variant} onPress={onPress} disabled={disabled} accessibilityLabel={label} className={className}>
      {icon && <Ionicons name={icon} size={19} color={iconColor} />}
      <UIText className="text-[13px]">{label}</UIText>
    </UIButton>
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
    <Card className="items-center gap-2.5 py-[34px]">
      <View className="h-16 w-16 items-center justify-center rounded-[22px] bg-secondary">
        <Ionicons name="file-tray-outline" color={C.teal} size={30} />
      </View>
      <T bold className="text-center text-[17px]">
        {title}
      </T>
      {description && (
        <T className="text-center text-xs text-muted-foreground">{description}</T>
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
    <UIButton
      variant={selected ? "default" : "outline"}
      size="sm"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn("h-[43px] border", selected ? "border-primary" : "border-border bg-card")}
    >
      <UIText className={cn("text-[11px]", !selected && "text-muted-foreground")}>{label}</UIText>
    </UIButton>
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
    <View className="mb-3.5 justify-center">
      <Input
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={C.muted}
        className="h-[49px] rounded-[15px] border-border bg-card pl-11 pr-11 text-xs"
      />
      <View pointerEvents="none" className="absolute right-3.5">
        <Ionicons name="search-outline" color={C.muted} size={21} />
      </View>
      {value !== "" && (
        <UIButton
          variant="ghost"
          size="icon"
          onPress={() => onChange("")}
          accessibilityLabel="مسح البحث"
          className="absolute left-1 h-10 w-10"
        >
          <Ionicons name="close-circle" size={18} color={C.muted} />
        </UIButton>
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
