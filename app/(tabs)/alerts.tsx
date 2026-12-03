import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEstate } from "@/lib/estate-context";
import { formatDate, formatMoney, getContractBalance, today } from "@/lib/estate";
import { Badge, Card, Empty, Loading, PageHeader, Screen, T, C, s } from "@/components/estate/ui";

type AlertRow = { id: string; title: string; detail: string; tone: "red" | "amber" | "green"; icon: "alert-circle-outline" | "time-outline" | "document-text-outline"; route: string };
export default function AlertsScreen() {
  const { state, ready } = useEstate();
  const now = today();
  const alerts = useMemo<AlertRow[]>(() => {
    const rows: AlertRow[] = [];
    for (const contract of state.contracts) {
      const balance = getContractBalance(contract, state.payments, now);
      const tenant = state.tenants.find((item) => item.id === contract.tenantId)?.name ?? "مستأجر";
      if (balance.overdue > 0) rows.push({ id: `overdue-${contract.id}`, title: `متأخرات ${tenant}`, detail: `${formatMoney(balance.overdue)} ر.س · حتى ${formatDate(now)}`, tone: "red", icon: "alert-circle-outline", route: `/(tabs)/contracts?contract=${contract.id}` });
      const end = new Date(`${contract.endDate}T12:00:00Z`).getTime();
      const days = Math.ceil((end - new Date(`${now}T12:00:00Z`).getTime()) / 86400000);
      if (days >= 0 && days <= 30) rows.push({ id: `contract-${contract.id}`, title: `العقد يقترب من الانتهاء: ${tenant}`, detail: `ينتهي في ${formatDate(contract.endDate)} · خلال ${days} يومًا`, tone: "amber", icon: "time-outline", route: `/(tabs)/contracts?contract=${contract.id}` });
    }
    for (const invoice of state.invoices.filter((item) => item.status === "unpaid" || item.status === "overdue")) rows.push({ id: `invoice-${invoice.id}`, title: `فاتورة غير مسددة ${invoice.number}`, detail: `${formatMoney(invoice.amount)} ر.س · تستحق ${formatDate(invoice.dueDate)}`, tone: invoice.status === "overdue" ? "red" : "amber", icon: "document-text-outline", route: "/(tabs)/operations" });
    return rows.sort((a, b) => (a.tone === "red" ? -1 : b.tone === "red" ? 1 : 0));
  }, [state, now]);
  if (!ready) return <Loading />;
  return <Screen><PageHeader title="التنبيهات" subtitle={`${alerts.length} تنبيه يحتاج المتابعة.`} />{alerts.length === 0 ? <Empty title="لا توجد تنبيهات" description="مساحة العمل مستقرة حاليًا؛ ستظهر التنبيهات تلقائيًا عند وجود متأخرات أو استحقاقات قريبة." /> : <View style={{ gap: 10 }}>{alerts.map((alert) => <Pressable key={alert.id} onPress={() => router.push(alert.route as never)}><Card style={{ padding: 15 }}><View style={s.row}><View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: alert.tone === "red" ? "#FAEEEA" : "#FFF5DF" }}><Ionicons name={alert.icon} size={22} color={alert.tone === "red" ? C.red : C.amber} /></View><View style={{ flex: 1 }}><T bold style={{ fontSize: 12 }}>{alert.title}</T><T style={{ color: C.muted, fontSize: 10 }}>{alert.detail}</T></View><Badge tone={alert.tone}>{alert.tone === "red" ? "عاجل" : "متابعة"}</Badge></View></Card></Pressable>)}</View>}</Screen>;
}
