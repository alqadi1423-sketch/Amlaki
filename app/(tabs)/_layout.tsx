import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/components/estate/ui";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottom = Platform.OS === "web" ? 12 : Math.max(insets.bottom, 8);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.teal,
        tabBarInactiveTintColor: "#94A097",
        tabBarLabelStyle: {
          fontFamily: "CairoBold",
          fontSize: 10,
          marginTop: 3,
        },
        tabBarStyle: {
          height: 65 + bottom,
          paddingTop: 10,
          paddingBottom: bottom,
          backgroundColor: C.white,
          borderTopColor: C.border,
          borderTopWidth: 1,
          flexDirection: "row-reverse",
          width: "100%",
          maxWidth: 520,
          alignSelf: "center",
        },
        tabBarItemStyle: { borderRadius: 16 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "الرئيسية",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "grid" : "grid-outline"}
              size={22}
              color={typeof color === "string" ? color : C.teal}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="properties"
        options={{
          title: "العقارات",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "business" : "business-outline"}
              size={23}
              color={typeof color === "string" ? color : C.teal}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="contracts"
        options={{
          title: "العقود",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "document-text" : "document-text-outline"}
              size={23}
              color={typeof color === "string" ? color : C.teal}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="finance"
        options={{
          title: "المالية",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "pie-chart" : "pie-chart-outline"}
              size={23}
              color={typeof color === "string" ? color : C.teal}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="collections"
        options={{
          title: "التحصيل",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "wallet" : "wallet-outline"}
              size={23}
              color={typeof color === "string" ? color : C.teal}
            />
          ),
        }}
      />
      <Tabs.Screen name="ledger" options={{ href: null }} />
      <Tabs.Screen name="operations" options={{ href: null }} />
      <Tabs.Screen name="alerts" options={{ href: null }} />
      <Tabs.Screen name="activity" options={{ href: null }} />
      <Tabs.Screen
        name="more"
        options={{
          title: "المزيد",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={
                focused
                  ? "ellipsis-horizontal-circle"
                  : "ellipsis-horizontal-circle-outline"
              }
              size={25}
              color={typeof color === "string" ? color : C.teal}
            />
          ),
        }}
      />
    </Tabs>
  );
}
