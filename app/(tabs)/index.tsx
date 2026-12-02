import React, { useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEstate } from "@/lib/estate-context";
import {
  formatMoney,
  getActiveContract,
  getContractBalance,
  getMetrics,
  today,
  type EntityKind,
} from "@/lib/estate";
import FormModal from "@/components/estate/forms";
import {
  C,
  T,
  Screen,
  IconButton,
  Card,
  Section,
  Empty,
  Loading,
  s,
  type IconName,
} from "@/components/estate/ui";

export default function HomeScreen() {
  const { state, ready, error } = useEstate();
  const [form, setForm] = useState<{
    kind: EntityKind;
    initial?: Record<string, unknown>;
  } | null>(null);
  const now = today();
  const start = now.slice(0, 7) + "-01";
  const metrics = useMemo(
    () => getMetrics(state, start, now),
    [state, start, now],
  );
  const due = state.contracts
    .map((contract) => ({
      contract,
      balance: getContractBalance(contract, state.payments),
    }))
    .filter((x) => x.balance.due > 0);
  const recent = [
    ...state.payments.map((p) => ({
      id: p.id,
      date: p.date,
      amount: p.amount,
      kind: "payment" as const,
      record: { ...p },
      label:
        state.tenants.find(
          (t) =>
            t.id ===
            state.contracts.find((c) => c.id === p.contractId)?.tenantId,
        )?.name ?? "دفعة إيجار",
      sub: "تحصيل إيجار",
    })),
    ...state.expenses.map((e) => ({
      id: e.id,
      date: e.date,
      amount: e.amount,
      kind: "expense" as const,
      record: { ...e },
      label: e.description,
      sub:
        state.properties.find((p) => p.id === e.propertyId)?.name ??
        "مصروف عقاري",
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  if (!ready) return <Loading />;
  const quick: {
    name: IconName;
    label: string;
    kind: EntityKind;
    bg: string;
  }[] = [
    {
      name: "wallet-outline",
      label: "تحصيل إيجار",
      kind: "payment",
      bg: "#E6F0E2",
    },
    {
      name: "receipt-outline",
      label: "تسجيل مصروف",
      kind: "expense",
      bg: "#F3EDE3",
    },
    {
      name: "document-text-outline",
      label: "عقد جديد",
      kind: "contract",
      bg: "#E6ECF1",
    },
    {
      name: "add-outline",
      label: "إضافة عقار",
      kind: "property",
      bg: "#EAE9F1",
    },
  ];
  const monthLabel = new Date(now + "T12:00:00").toLocaleDateString("ar-SA", {
    month: "long",
    year: "numeric",
    calendar: "gregory",
  });
  return (
    <Screen>
      <View
        style={[s.row, { justifyContent: "space-between", marginBottom: 24 }]}
      >
        <View style={[s.row, { gap: 9 }]}>
          <View style={styles.brandMark}>
            <Image
              source={require("../../assets/images/icon.png")}
              style={{ width: 42, height: 42, borderRadius: 12 }}
            />
          </View>
          <View>
            <T bold style={{ fontSize: 24, lineHeight: 31 }}>
              أملاكي<T style={{ color: "#86A783", fontSize: 25 }}>.</T>
            </T>
            <T style={{ fontSize: 9, color: C.muted, lineHeight: 17 }}>
              إدارة العقارات بثقة
            </T>
          </View>
        </View>
        <View style={[s.row, { gap: 8 }]}>
          <View>
            <IconButton
              name="notifications-outline"
              label="عرض الإيجارات المستحقة"
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/contracts",
                  params: { filter: "due", contract: "", tenant: "" },
                })
              }
            />
            {due.length > 0 && <View style={styles.notificationDot} />}
          </View>
          <Pressable
            accessibilityLabel="إعدادات مساحة العمل"
            onPress={() => router.push("/(tabs)/more")}
            style={styles.avatar}
          >
            <T bold style={{ color: C.teal, fontSize: 16 }}>
              م
            </T>
          </Pressable>
        </View>
      </View>
      <View
        style={[s.row, { justifyContent: "space-between", marginBottom: 17 }]}
      >
        <View>
          <T style={{ fontSize: 12, color: C.muted }}>محفظتك العقارية</T>
          <T bold style={{ fontSize: 26, lineHeight: 40 }}>
            نظرة على أملاكك
          </T>
        </View>
        <View
          style={[
            s.row,
            {
              backgroundColor: C.white,
              borderRadius: 10,
              paddingHorizontal: 10,
              paddingVertical: 6,
              gap: 5,
            },
          ]}
        >
          <Ionicons name="calendar-outline" size={14} color={C.teal} />
          <T style={{ fontSize: 10 }}>{monthLabel}</T>
        </View>
      </View>
      {state.isDemo && (
        <Pressable
          onPress={() => router.push("/(tabs)/more")}
          style={[
            s.row,
            {
              justifyContent: "space-between",
              paddingHorizontal: 12,
              paddingVertical: 7,
              backgroundColor: "#EBF2E6",
              borderRadius: 10,
              marginBottom: 12,
            },
          ]}
        >
          <T style={{ fontSize: 10, color: C.teal }}>
            مساحة تجريبية · بيانات توضيحية
          </T>
          <T bold style={{ fontSize: 10, color: C.teal }}>
            ابدأ ببياناتك
          </T>
        </Pressable>
      )}
      {error && (
        <Pressable
          onPress={() => router.push("/(tabs)/more")}
          style={styles.warning}
        >
          <T style={{ fontSize: 12, color: C.red }}>{error}</T>
          <T style={{ fontSize: 10 }}>افتح الإعدادات لمعالجة الحفظ</T>
        </Pressable>
      )}
      <View style={styles.hero}>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <T style={{ color: "#C9DDD1", fontSize: 13 }}>صافي الدخل</T>
          <View style={styles.heroPill}>
            <View
              style={{
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: C.mint,
              }}
            />
            <T style={{ color: "#DCEBDC", fontSize: 9 }}>هذا الشهر</T>
          </View>
        </View>
        <View
          style={[
            s.row,
            { alignItems: "baseline", gap: 9, marginTop: 8, marginBottom: 6 },
          ]}
        >
          <T
            bold
            style={{
              color: C.white,
              fontSize: 37,
              lineHeight: 58,
              writingDirection: "ltr",
            }}
          >
            {formatMoney(metrics.net)}
          </T>
          <T style={{ color: "#C9DDD1", fontSize: 12 }}>ر.س</T>
        </View>
        <T style={{ color: "#9FBAAA", fontSize: 10, marginBottom: 19 }}>
          الإيرادات المحصّلة ناقص المصروفات المسجّلة
        </T>
        <View
          style={{ height: 1, backgroundColor: "#38615B", marginBottom: 17 }}
        />
        <View style={[s.row, { gap: 20 }]}>
          <View style={{ flex: 1 }}>
            <View style={[s.row, { gap: 5 }]}>
              <View style={styles.heroArrow}>
                <Ionicons name="arrow-down" size={13} color={C.mint} />
              </View>
              <T style={{ color: "#C8DDCF", fontSize: 11 }}>الإيرادات</T>
            </View>
            <T
              bold
              style={{
                color: C.mint,
                fontSize: 19,
                marginTop: 6,
                lineHeight: 31,
              }}
            >
              {formatMoney(metrics.income)}
              <T style={{ fontSize: 10, color: "#C8DDCF" }}> ر.س</T>
            </T>
          </View>
          <View style={{ width: 1, height: 47, backgroundColor: "#38615B" }} />
          <View style={{ flex: 1 }}>
            <View style={[s.row, { gap: 5 }]}>
              <View style={[styles.heroArrow, { backgroundColor: "#4D5345" }]}>
                <Ionicons name="arrow-up" size={13} color="#E9D3AF" />
              </View>
              <T style={{ color: "#C8DDCF", fontSize: 11 }}>المصروفات</T>
            </View>
            <T
              bold
              style={{
                color: "#E9D3AF",
                fontSize: 19,
                marginTop: 6,
                lineHeight: 31,
              }}
            >
              {formatMoney(metrics.expenses)}
              <T style={{ fontSize: 10, color: "#C8DDCF" }}> ر.س</T>
            </T>
          </View>
        </View>
      </View>
      <View style={[s.row, { marginTop: 12, gap: 11 }]}>
        <Card style={{ flex: 1, padding: 14 }}>
          <View style={[s.row, { justifyContent: "space-between", gap: 4 }]}>
            <T style={{ color: C.muted, fontSize: 10 }}>نسبة الإشغال</T>
            <Ionicons name="business-outline" size={17} color={C.teal} />
          </View>
          <View
            style={[s.row, { alignItems: "baseline", gap: 5, marginTop: 5 }]}
          >
            <T bold style={{ fontSize: 24, lineHeight: 38 }}>
              {Math.round(metrics.occupancy)}%
            </T>
            <T style={{ fontSize: 9, color: C.muted }}>
              {metrics.occupied} من {metrics.totalUnits}
            </T>
          </View>
          <View style={styles.progress}>
            <View
              style={{
                width: `${Math.min(100, metrics.occupancy)}%`,
                backgroundColor: "#93B98B",
                height: 4,
                borderRadius: 3,
              }}
            />
          </View>
        </Card>
        <Card style={{ flex: 1, padding: 14 }}>
          <View style={[s.row, { justifyContent: "space-between", gap: 4 }]}>
            <T style={{ color: C.muted, fontSize: 10 }}>إيجارات مستحقة</T>
            <Ionicons name="time-outline" size={17} color={C.amber} />
          </View>
          <T bold style={{ fontSize: 21, lineHeight: 38, marginTop: 5 }}>
            {formatMoney(metrics.due)}
            <T style={{ fontSize: 9, color: C.muted }}> ر.س</T>
          </T>
          <T style={{ fontSize: 9, color: C.muted, lineHeight: 17 }}>
            حتى اليوم · {due.length} عقود
          </T>
        </Card>
      </View>
      {metrics.overdue > 0 && (
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/(tabs)/contracts",
              params: { filter: "due", contract: "", tenant: "" },
            })
          }
          style={[styles.warning, s.row, { marginTop: 12, gap: 10 }]}
        >
          <View
            style={{ backgroundColor: "#F2E6C9", borderRadius: 11, padding: 8 }}
          >
            <Ionicons name="alert-circle-outline" color={C.amber} size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <T bold style={{ color: C.amber, fontSize: 11 }}>
              {formatMoney(metrics.overdue)} ر.س بانتظار التحصيل
            </T>
            <T style={{ color: "#A88A5E", fontSize: 9, lineHeight: 18 }}>
              دفعات تجاوزت تاريخ الاستحقاق
            </T>
          </View>
          <Ionicons name="chevron-back" size={16} color={C.amber} />
        </Pressable>
      )}
      <Section title="إجراءات سريعة" />
      <View style={[s.row, { gap: 7, justifyContent: "space-between" }]}>
        {quick.map((q) => (
          <Pressable
            key={q.kind}
            accessibilityRole="button"
            onPress={() => setForm({ kind: q.kind })}
            style={{
              flex: 1,
              alignItems: "center",
              gap: 8,
              paddingVertical: 4,
            }}
          >
            <View
              style={{
                width: 58,
                height: 58,
                borderRadius: 19,
                backgroundColor: q.bg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={q.name} size={25} color={C.teal} />
            </View>
            <T style={{ fontSize: 9, lineHeight: 19, textAlign: "center" }}>
              {q.label}
            </T>
          </Pressable>
        ))}
      </View>
      <Section
        title="عقاراتك"
        actionLabel="عرض الكل"
        onAction={() => router.push("/(tabs)/properties")}
      />
      {state.properties.length === 0 ? (
        <Empty
          title="أول عقار يبدأ من هنا"
          description="أضف عقارك، ثم وحداته وعقود الإيجار."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {state.properties.slice(0, 2).map((property) => {
            const units = state.units.filter(
              (u) => u.propertyId === property.id,
            );
            const occupied = units.filter((u) =>
              getActiveContract(u.id, state),
            ).length;
            return (
              <Pressable
                key={property.id}
                onPress={() =>
                  router.push({
                    pathname: "/(tabs)/properties",
                    params: { property: property.id },
                  })
                }
              >
                <Card style={{ padding: 15 }}>
                  <View style={[s.row, { gap: 12 }]}>
                    <View style={styles.building}>
                      <Ionicons
                        name={
                          property.type === "commercial"
                            ? "storefront-outline"
                            : "business-outline"
                        }
                        size={32}
                        color={C.teal}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T bold style={{ fontSize: 13 }}>
                        {property.name}
                      </T>
                      <View style={[s.row, { gap: 3 }]}>
                        <Ionicons
                          name="location-outline"
                          size={12}
                          color={C.muted}
                        />
                        <T style={{ color: C.muted, fontSize: 10 }}>
                          {property.city} · {property.district}
                        </T>
                      </View>
                      <T style={{ fontSize: 10, color: C.teal, marginTop: 3 }}>
                        {units.length} وحدات · {occupied} مؤجرة
                      </T>
                    </View>
                    <Ionicons name="chevron-back" color="#ABB7AC" size={17} />
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      )}
      <Section
        title="آخر العمليات"
        actionLabel="السجل المالي"
        onAction={() => router.push("/(tabs)/finance")}
      />
      {recent.length === 0 ? (
        <Empty
          title="لا توجد عمليات بعد"
          description="الدفعات والمصروفات ستظهر هنا بعد تسجيلها."
        />
      ) : (
        <Card style={{ paddingHorizontal: 15, paddingVertical: 5 }}>
          {recent.map((r, i) => (
            <Pressable
              key={r.kind + r.id}
              onPress={() => setForm({ kind: r.kind, initial: r.record })}
              style={[
                s.row,
                {
                  paddingVertical: 13,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: C.border,
                  gap: 10,
                },
              ]}
            >
              <View
                style={{
                  backgroundColor: r.kind === "payment" ? "#EAF4E6" : "#F7EFE7",
                  borderRadius: 13,
                  width: 38,
                  height: 38,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Ionicons
                  name={
                    r.kind === "payment"
                      ? "arrow-down-outline"
                      : "arrow-up-outline"
                  }
                  size={19}
                  color={r.kind === "payment" ? C.teal : C.red}
                />
              </View>
              <View style={{ flex: 1 }}>
                <T bold numberOfLines={1} style={{ fontSize: 11 }}>
                  {r.label}
                </T>
                <T style={{ fontSize: 9, color: C.muted, lineHeight: 18 }}>
                  {r.sub}
                </T>
              </View>
              <View>
                <T
                  bold
                  style={{
                    fontSize: 12,
                    color: r.kind === "payment" ? C.teal : C.red,
                  }}
                >
                  {r.kind === "payment" ? "+" : "−"}
                  {formatMoney(r.amount)}
                </T>
                <T
                  style={{
                    fontSize: 8,
                    color: C.muted,
                    textAlign: "left",
                    lineHeight: 16,
                  }}
                >
                  {r.date} · ر.س
                </T>
              </View>
            </Pressable>
          ))}
        </Card>
      )}
      <Pressable
        onPress={() => router.push("/(tabs)/more")}
        style={{ marginTop: 20, alignItems: "center" }}
      >
        <View style={[s.row, { gap: 5 }]}>
          <Ionicons
            name={state.isDemo ? "flask-outline" : "phone-portrait-outline"}
            size={12}
            color={C.muted}
          />
          <T style={{ fontSize: 9, color: C.muted }}>
            {state.isDemo
              ? "بيانات تجريبية · ابدأ ببياناتك من الإعدادات"
              : "مساحة شخصية · البيانات محفوظة على هذا الجهاز"}
          </T>
        </View>
      </Pressable>
      <FormModal
        visible={form !== null}
        kind={form?.kind ?? "property"}
        initial={form?.initial}
        onClose={() => setForm(null)}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 16,
    backgroundColor: "#E3EADC",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  notificationDot: {
    position: "absolute",
    top: 10,
    right: 12,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.red,
    borderWidth: 1,
    borderColor: C.white,
  },
  hero: { backgroundColor: C.teal, padding: 22, borderRadius: 24 },
  heroPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#2B554F",
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  heroArrow: {
    backgroundColor: "#315B4F",
    borderRadius: 6,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  progress: {
    height: 4,
    backgroundColor: "#EEF1E9",
    borderRadius: 3,
    flexDirection: "row-reverse",
    marginTop: 9,
  },
  warning: { backgroundColor: C.amberBg, padding: 12, borderRadius: 14 },
  building: {
    width: 58,
    height: 65,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EDF1E5",
  },
});
