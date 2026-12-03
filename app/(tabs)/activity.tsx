import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useEstate } from "@/lib/estate-context";
import { Badge, Card, Empty, Loading, PageHeader, Screen, SearchField, T, C, s } from "@/components/estate/ui";

const actionLabels = { create: "إضافة", update: "تعديل", delete: "حذف", reset: "تهيئة", restore: "استعادة" } as const;
export default function ActivityScreen() {
  const { state, ready } = useEstate();
  const [search, setSearch] = useState("");
  const rows = useMemo(() => state.activities.filter((item) => item.summary.toLowerCase().includes(search.trim().toLowerCase())).slice().reverse(), [state.activities, search]);
  if (!ready) return <Loading />;
  return <Screen>
    <PageHeader title="سجل العمليات" subtitle="أثر واضح لكل تغيير في مساحة العمل." />
    <SearchField value={search} onChange={setSearch} placeholder="ابحث في سجل العمليات…" />
    {rows.length === 0 ? <Empty title="لا توجد عمليات مسجلة" description="ستظهر هنا عمليات الإضافة والتعديل والاستعادة والتهيئة." /> : <View style={{ gap: 10 }}>{rows.map((item) => <Card key={item.id} style={{ padding: 15 }}><View style={s.row}><View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: "#EBF1E8", alignItems: "center", justifyContent: "center" }}><T bold style={{ color: C.teal }}>{item.action === "restore" ? "↶" : item.action === "create" ? "+" : item.action === "update" ? "✎" : item.action === "delete" ? "−" : "↻"}</T></View><View style={{ flex: 1 }}><T bold style={{ fontSize: 12 }}>{item.summary}</T><T style={{ color: C.muted, fontSize: 10 }}>{new Date(item.at).toLocaleString("ar-SA-u-ca-gregory-nu-latn")}</T></View><Badge tone={item.action === "restore" ? "amber" : item.action === "delete" ? "red" : "green"}>{actionLabels[item.action]}</Badge></View></Card>)}</View>}
  </Screen>;
}
