import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEstate } from "@/lib/estate-context";
import { RIYAL, formatDate, formatMoney, today, type EntityKind } from "@/lib/estate";
import FormModal from "@/components/estate/forms";
import { Badge, Button, Card, Chip, Empty, Loading, PageHeader, Screen, SearchField, T, C, s } from "@/components/estate/ui";

type Tab = "maintenance" | "invoices" | "suppliers" | "deposits" | "insurance";
const labels: Record<Tab, string> = { maintenance: "الصيانة", invoices: "الفواتير", suppliers: "الموردون", deposits: "التأمينات", insurance: "وثائق التأمين" };
const statusLabels = { open: "مفتوح", in_progress: "قيد التنفيذ", done: "منجز", cancelled: "ملغى", draft: "مسودة", unpaid: "غير مدفوعة", paid: "مدفوعة", overdue: "متأخرة", held: "محتفظ به", returned: "مُعاد", applied: "مُطبق" } as const;
export default function OperationsScreen() {
  const { state, ready, save } = useEstate();
  const [tab, setTab] = useState<Tab>("maintenance");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ kind: EntityKind; initial?: Record<string, unknown> } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const add = () => setForm({ kind: tab === "invoices" ? "invoice" : tab === "suppliers" ? "supplier" : tab === "deposits" ? "deposit" : tab === "insurance" ? "insurance" : "maintenance" });
  const approveInvoice = async (invoice: (typeof state.invoices)[number]) => {
    try {
      await save("invoice", { ...invoice, status: "unpaid", approvedAt: today(), approvedBy: "المستخدم المحلي" });
      setMessage(`تم اعتماد الفاتورة ${invoice.number} وترحيل الالتزام للمورد إلى الدفتر.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذّر اعتماد الفاتورة.");
    }
  };
  const propertyName = (id: string) => state.properties.find((item) => item.id === id)?.name ?? "عقار غير معروف";
  const supplierName = (id: string) => state.suppliers.find((item) => item.id === id)?.name ?? "بدون مورد";
  const unitName = (id: string) => state.units.find((item) => item.id === id)?.name ?? "كل الوحدات";
  const query = search.trim().toLowerCase();
  const counts = { maintenance: state.maintenances.length, invoices: state.invoices.length, suppliers: state.suppliers.length, deposits: state.deposits.length, insurance: state.insurances.length };
  const filtered = (() => {
    if (tab === "suppliers") return state.suppliers.filter((item) => `${item.name} ${item.category} ${item.phone}`.toLowerCase().includes(query));
    if (tab === "maintenance") return state.maintenances.filter((item) => `${item.title} ${item.description} ${propertyName(item.propertyId)} ${supplierName(item.supplierId)}`.toLowerCase().includes(query));
    if (tab === "invoices") return state.invoices.filter((item) => `${item.number} ${item.description} ${propertyName(item.propertyId)} ${supplierName(item.supplierId)}`.toLowerCase().includes(query));
    if (tab === "insurance") return state.insurances.filter((item) => `${item.provider} ${item.policyNumber} ${propertyName(item.propertyId)}`.toLowerCase().includes(query));
    return state.deposits.filter((item) => `${item.note} ${item.contractId}`.toLowerCase().includes(query));
  })();
  if (!ready) return <Loading />;
  return <Screen>
    <PageHeader title="مركز التشغيل" subtitle="الموردون، الصيانة، الفواتير والتأمينات في دورة عمل واحدة." action={<Button label="إضافة" icon="add" onPress={add} />} />
    {message && <Pressable onPress={() => setMessage(null)}><Card style={{ marginBottom: 12, backgroundColor: "#EAF5E8", borderColor: "#D5E8D1", padding: 12 }}><T style={{ color: C.teal, fontSize: 11 }}>{message}</T></Card></Pressable>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row-reverse", gap: 8, marginBottom: 14 }}>
      {(Object.keys(labels) as Tab[]).map((key) => <Chip key={key} label={`${labels[key]} (${counts[key]})`} selected={tab === key} onPress={() => setTab(key)} />)}
    </ScrollView>
    <SearchField value={search} onChange={setSearch} placeholder={`ابحث في ${labels[tab]}…`} />
    {filtered.length === 0 ? <Empty title={`لا توجد سجلات في ${labels[tab]}`} description="ابدأ بإضافة سجل تشغيلي، وستظهر علاقاته بالعقار والدفتر هنا." action={<Button label={`إضافة ${labels[tab].slice(0, -1)}`} icon="add" onPress={add} />} /> : <View style={{ gap: 10 }}>{filtered.map((item) => {
      if (tab === "suppliers") { const supplier = item as (typeof state.suppliers)[number]; return <Pressable key={supplier.id} onPress={() => setForm({ kind: "supplier", initial: { ...supplier } })}><Card style={{ padding: 15 }}><View style={s.row}><View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: "#EBF1E8", alignItems: "center", justifyContent: "center" }}><Ionicons name="people-outline" size={22} color={C.teal} /></View><View style={{ flex: 1 }}><T bold>{supplier.name}</T><T style={{ color: C.muted, fontSize: 10 }}>{supplier.category} · {supplier.phone || "لا يوجد رقم"}</T></View><Ionicons name="create-outline" size={18} color={C.muted} /></View></Card></Pressable>; }
      if (tab === "maintenance") { const maintenance = item as (typeof state.maintenances)[number]; return <Pressable key={maintenance.id} onPress={() => setForm({ kind: "maintenance", initial: { ...maintenance } })}><Card style={{ padding: 15 }}><View style={s.row}><View style={{ flex: 1 }}><T bold>{maintenance.title}</T><T style={{ color: C.muted, fontSize: 10 }}>{propertyName(maintenance.propertyId)} · {unitName(maintenance.unitId)} · {supplierName(maintenance.supplierId)}</T></View><Badge tone={maintenance.status === "done" ? "green" : maintenance.status === "cancelled" ? "red" : "amber"}>{statusLabels[maintenance.status]}</Badge></View><View style={[s.row, { justifyContent: "space-between", marginTop: 10 }]}><T style={{ color: C.muted, fontSize: 10 }}>{formatDate(maintenance.date)} · أولوية {maintenance.priority === "high" ? "عالية" : maintenance.priority === "medium" ? "متوسطة" : "منخفضة"}</T><T bold style={{ color: C.teal }}>{maintenance.amount ? `${formatMoney(maintenance.amount)} ${RIYAL}` : "غير مقدرة"}</T></View></Card></Pressable>; }
      if (tab === "invoices") { const invoice = item as (typeof state.invoices)[number]; return <Pressable key={invoice.id} onPress={() => setForm({ kind: "invoice", initial: { ...invoice } })}><Card style={{ padding: 15 }}><View style={s.row}><View style={{ flex: 1 }}><T bold>فاتورة {invoice.number}</T><T style={{ color: C.muted, fontSize: 10 }}>{propertyName(invoice.propertyId)} · {supplierName(invoice.supplierId)}</T></View><Badge tone={invoice.status === "paid" ? "green" : invoice.status === "overdue" ? "red" : "amber"}>{statusLabels[invoice.status]}</Badge></View><View style={[s.row, { justifyContent: "space-between", marginTop: 10 }]}><T style={{ color: C.muted, fontSize: 10 }}>تستحق {formatDate(invoice.dueDate)}</T><T bold style={{ color: C.red }}>{formatMoney(invoice.amount)} {RIYAL}</T></View>{invoice.approvedAt && <T style={{ color: C.muted, fontSize: 10, marginTop: 8 }}>اعتمدت في {formatDate(invoice.approvedAt)} بواسطة {invoice.approvedBy ?? "المستخدم المحلي"}</T>}{invoice.status === "draft" && <View style={{ marginTop: 10 }}><Button label="اعتماد وترحيل الالتزام" secondary icon="checkmark-circle-outline" onPress={() => void approveInvoice(invoice)} /></View>}</Card></Pressable>; }
      if (tab === "insurance") { const insurance = item as (typeof state.insurances)[number]; const expired = insurance.expiryDate < today(); const days = Math.ceil((new Date(`${insurance.expiryDate}T12:00:00Z`).getTime() - new Date(`${today()}T12:00:00Z`).getTime()) / 86400000); return <Pressable key={insurance.id} onPress={() => setForm({ kind: "insurance", initial: { ...insurance } })}><Card style={{ padding: 15 }}><View style={s.row}><View style={{ flex: 1 }}><T bold>{insurance.provider}</T><T style={{ color: C.muted, fontSize: 10 }}>{propertyName(insurance.propertyId)} · وثيقة {insurance.policyNumber}</T></View><Badge tone={expired ? "red" : days <= 30 ? "amber" : "green"}>{expired ? "منتهية" : days <= 30 ? "تنتهي قريبًا" : "سارية"}</Badge></View><T style={{ color: C.muted, fontSize: 10, marginTop: 10 }}>تنتهي {formatDate(insurance.expiryDate)} · {formatMoney(insurance.amount)} {RIYAL}</T>{insurance.attachmentName && <T style={{ color: C.teal, fontSize: 10, marginTop: 6 }}>مرفق: {insurance.attachmentName}</T>}</Card></Pressable>; }
      const deposit = item as (typeof state.deposits)[number]; return <Pressable key={deposit.id} onPress={() => setForm({ kind: "deposit", initial: { ...deposit } })}><Card style={{ padding: 15 }}><View style={s.row}><View style={{ flex: 1 }}><T bold>{deposit.kind === "security" ? "تأمين مستأجر" : "دفعة مقدمة"}</T><T style={{ color: C.muted, fontSize: 10 }}>عقد {deposit.contractId} · {formatDate(deposit.date)}</T></View><Badge tone={deposit.status === "held" ? "amber" : "green"}>{statusLabels[deposit.status]}</Badge></View><T bold style={{ color: C.teal, marginTop: 8 }}>{formatMoney(deposit.amount)} {RIYAL}</T></Card></Pressable>;
    })}</View>}
    <Pressable onPress={() => router.push("/(tabs)/finance")} style={{ marginTop: 18, minHeight: 45, alignItems: "center", justifyContent: "center" }}><T style={{ color: C.teal, fontSize: 11 }}>عرض المصروفات والتقارير المالية ←</T></Pressable>
    <FormModal visible={form !== null} kind={form?.kind ?? "supplier"} initial={form?.initial} onClose={() => setForm(null)} />
  </Screen>;
}
