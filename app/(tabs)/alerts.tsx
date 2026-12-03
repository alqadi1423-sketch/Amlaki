import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEstate } from "@/lib/estate-context";
import { today } from "@/lib/estate";
import { getEstateAlerts } from "@/lib/alerts";
import { Badge, Card, Empty, Loading, PageHeader, Screen, T, C, s } from "@/components/estate/ui";

export default function AlertsScreen() {
  const { state, ready } = useEstate();
  const now = today();
  const alerts = useMemo(() => getEstateAlerts(state, now), [state, now]);
  if (!ready) return <Loading />;
  return (
    <Screen>
      <PageHeader title="التنبيهات" subtitle={`${alerts.length} تنبيه يحتاج المتابعة.`} />
      {alerts.length === 0 ? (
        <Empty
          title="لا توجد تنبيهات"
          description="مساحة العمل مستقرة حاليًا؛ ستظهر التنبيهات تلقائيًا عند وجود متأخرات أو استحقاقات أو صيانة أو وثائق تأمين قريبة من الانتهاء."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {alerts.map((alert) => (
            <Pressable
              key={alert.id}
              accessibilityRole="button"
              accessibilityLabel={alert.title}
              onPress={() => router.push(alert.route as never)}
            >
              <Card style={{ padding: 15 }}>
                <View style={s.row}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 13,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: alert.tone === "red" ? "#FAEEEA" : "#FFF5DF",
                    }}
                  >
                    <Ionicons name={alert.icon} size={22} color={alert.tone === "red" ? C.red : C.amber} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T bold style={{ fontSize: 12 }}>{alert.title}</T>
                    <T style={{ color: C.muted, fontSize: 10 }}>{alert.detail}</T>
                  </View>
                  <Badge tone={alert.tone}>{alert.tone === "red" ? "عاجل" : "متابعة"}</Badge>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
