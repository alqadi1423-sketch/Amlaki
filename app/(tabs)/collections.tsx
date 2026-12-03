import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEstate } from "@/lib/estate-context";
import { RIYAL, formatDate, formatMoney, getContractBalance, today } from "@/lib/estate";
import FormModal from "@/components/estate/forms";
import { Badge, Button, Card, Chip, Empty, Loading, PageHeader, Screen, SearchField, T, C, s } from "@/components/estate/ui";

type Bucket = "all" | "overdue" | "today" | "upcoming";
export default function CollectionsScreen() {
  const { state, ready } = useEstate();
  const [bucket, setBucket] = useState<Bucket>("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ contractId: string; amount: number } | null>(null);
  const now = today();
  const rows = useMemo(() => state.contracts.flatMap((contract) => {
    const balance = getContractBalance(contract, state.payments, now);
    const unit = state.units.find((item) => item.id === contract.unitId);
    const property = state.properties.find((item) => item.id === unit?.propertyId);
    const tenant = state.tenants.find((item) => item.id === contract.tenantId);
    return balance.installments.filter((item) => item.remaining > 0).map((installment) => ({ contract, balance, unit, property, tenant, installment }));
  }).filter((row) => {
    const { installment, tenant, property, unit } = row;
    const matchBucket = bucket === "all" || (bucket === "overdue" && installment.date < now) || (bucket === "today" && installment.date === now) || (bucket === "upcoming" && installment.date > now);
    const haystack = `${tenant?.name} ${property?.name} ${unit?.name}`.toLowerCase();
    return matchBucket && haystack.includes(search.trim().toLowerCase());
  }).sort((a, b) => a.installment.date.localeCompare(b.installment.date)), [state, now, bucket, search]);
  const overdue = rows.filter((row) => row.installment.date < now);
  const dueToday = rows.filter((row) => row.installment.date === now);
  const upcoming = rows.filter((row) => row.installment.date > now);
  if (!ready) return <Loading />;
  return <Screen>
    <PageHeader title="التحصيل" subtitle="اعرف من عليه مستحقات، وتابع التحصيل من شاشة واحدة." />
    <View style={[s.row, { gap: 9, marginBottom: 14 }]}>
      {[{ label: "متأخر", count: overdue.length, amount: overdue.reduce((a, r) => a + r.installment.remaining, 0), tone: "red" }, { label: "اليوم", count: dueToday.length, amount: dueToday.reduce((a, r) => a + r.installment.remaining, 0), tone: "amber" }, { label: "قادم", count: upcoming.length, amount: upcoming.reduce((a, r) => a + r.installment.remaining, 0), tone: "green" }].map((item) => <Card key={item.label} style={{ flex: 1, padding: 12, backgroundColor: item.tone === "red" ? "#FAEEEA" : item.tone === "amber" ? C.amberBg : "#EAF5E8" }}><T style={{ color: C.muted, fontSize: 10 }}>{item.label}</T><T bold style={{ fontSize: 19, color: item.tone === "red" ? C.red : item.tone === "amber" ? C.amber : C.teal }}>{item.count}</T><T style={{ fontSize: 9, color: C.muted }}>{formatMoney(item.amount)} {RIYAL}</T></Card>)}
    </View>
    <SearchField value={search} onChange={setSearch} placeholder="ابحث بالمستأجر أو العقار أو الوحدة…" />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row-reverse", gap: 8, marginBottom: 16 }}>
      {[{ key: "all", label: "كل الاستحقاقات" }, { key: "overdue", label: "متأخر" }, { key: "today", label: "اليوم" }, { key: "upcoming", label: "القادم" }].map((item) => <Chip key={item.key} label={item.label} selected={bucket === item.key} onPress={() => setBucket(item.key as Bucket)} />)}
    </ScrollView>
    {rows.length === 0 ? <Empty title="لا توجد استحقاقات مطابقة" description="عند إنشاء العقود ستظهر هنا قائمة التحصيل مرتبة حسب الأولوية." action={<Button label="عرض العقود" icon="document-text-outline" onPress={() => router.push("/(tabs)/contracts")} />} /> : <View style={{ gap: 10 }}>{rows.map((row) => {
      const late = row.installment.date < now;
      return <Card key={`${row.contract.id}-${row.installment.date}`} style={{ padding: 15 }}><View style={[s.row, { gap: 10 }]}><View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: late ? "#FAEEEA" : "#EBF1E8" }}><Ionicons name={late ? "alert-circle-outline" : "calendar-outline"} size={22} color={late ? C.red : C.teal} /></View><View style={{ flex: 1 }}><T bold style={{ fontSize: 13 }}>{row.tenant?.name ?? "مستأجر غير معروف"}</T><T style={{ color: C.muted, fontSize: 10 }}>{row.property?.name} · {row.unit?.name}</T><T style={{ color: C.muted, fontSize: 10 }}>{late ? "متأخر منذ " : "موعد الاستحقاق "}{formatDate(row.installment.date)}</T></View><View style={{ alignItems: "flex-end", gap: 5 }}><Badge tone={late ? "red" : row.installment.date === now ? "amber" : "green"}>{late ? "متأخر" : row.installment.date === now ? "اليوم" : "قادم"}</Badge><T bold style={{ color: late ? C.red : C.text, fontSize: 14 }}>{formatMoney(row.installment.remaining)} {RIYAL}</T></View></View><View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 12 }}><Button label="تحصيل سريع" icon="wallet-outline" onPress={() => setForm({ contractId: row.contract.id, amount: row.installment.remaining })} /><Pressable style={{ flex: 1, minHeight: 48, borderRadius: 14, backgroundColor: "#EBF1E8", alignItems: "center", justifyContent: "center" }} onPress={() => router.push({ pathname: "/(tabs)/contracts", params: { contract: row.contract.id } })}><T bold style={{ color: C.teal, fontSize: 12 }}>تفاصيل العقد</T></Pressable></View></Card>;
    })}</View>}
    <FormModal visible={form !== null} kind="payment" defaults={form ?? undefined} onClose={() => setForm(null)} />
  </Screen>;
}
