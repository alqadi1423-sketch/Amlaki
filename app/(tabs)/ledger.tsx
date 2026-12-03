import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useEstate } from "@/lib/estate-context";
import { buildJournal, getTrialBalance, isBalanced, type AccountType } from "@/lib/accounting";
import { RIYAL, formatDate, formatMoney } from "@/lib/estate";
import { Badge, Card, Chip, Empty, Loading, PageHeader, Screen, Section, T, C, s } from "@/components/estate/ui";

const typeNames: Record<AccountType, string> = { asset: "أصول", liability: "التزامات", equity: "حقوق ملكية", income: "إيرادات", expense: "مصروفات" };
export default function LedgerScreen() {
  const { state, ready } = useEstate();
  const [view, setView] = useState<"entries" | "trial">("entries");
  const entries = useMemo(() => buildJournal(state), [state]);
  const trial = useMemo(() => getTrialBalance(state), [state]);
  if (!ready) return <Loading />;
  return <Screen>
    <PageHeader title="الدفتر المحاسبي" subtitle="الأرصدة مشتقة من قيود متوازنة؛ لا توجد أرقام مخزنة قابلة للتعارض." />
    <Card style={{ backgroundColor: C.teal, borderColor: C.teal, marginBottom: 14 }}><View style={[s.row, { justifyContent: "space-between" }]}><View><T style={{ color: "#C8DDCE", fontSize: 11 }}>إجمالي القيود</T><T bold style={{ color: C.white, fontSize: 28, lineHeight: 42 }}>{entries.length}</T></View><View style={{ alignItems: "flex-end" }}><Badge tone="green">نظام قيد مزدوج</Badge><T style={{ color: "#C8DDCE", fontSize: 10, marginTop: 6 }}>كل قيد متوازن مدين = دائن</T></View></View></Card>
    <View style={{ flexDirection: "row-reverse", gap: 8, marginBottom: 12 }}><Chip label="دفتر اليومية" selected={view === "entries"} onPress={() => setView("entries")} /><Chip label="ميزان المراجعة" selected={view === "trial"} onPress={() => setView("trial")} /></View>
    {view === "entries" ? entries.length === 0 ? <Empty title="لا توجد قيود بعد" description="سجّل دفعة أو مصروفًا لتظهر الحركة المحاسبية تلقائيًا." /> : <View style={{ gap: 10 }}>{entries.map((entry) => <Card key={entry.id} style={{ padding: 15 }}><View style={[s.row, { justifyContent: "space-between" }]}><View style={{ flex: 1 }}><T bold style={{ fontSize: 12 }}>{entry.description}</T><T style={{ color: C.muted, fontSize: 10 }}>{formatDate(entry.date)} · {entry.source === "payment" ? "إيصال" : entry.source === "deposit" ? "تأمين" : "مصروف"}</T></View><Badge tone={isBalanced(entry.lines) ? "green" : "red"}>{isBalanced(entry.lines) ? "متوازن" : "مراجعته مطلوبة"}</Badge></View><View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: C.border }}>{entry.lines.map((line) => <View key={`${entry.id}-${line.accountCode}`} style={[s.row, { paddingTop: 8, justifyContent: "space-between" }]}><T style={{ flex: 1, fontSize: 10 }}>{line.accountCode} · {line.memo}</T><T bold style={{ fontSize: 10, color: line.debit ? C.teal : C.amber }}>{line.debit ? `مدين ${formatMoney(line.debit)}` : `دائن ${formatMoney(line.credit)}`} {RIYAL}</T></View>)}</View></Card>)}</View> : <View style={{ gap: 8 }}>{(["asset", "liability", "equity", "income", "expense"] as AccountType[]).map((type) => { const accounts = trial.filter((account) => account.type === type); return <View key={type}><Section title={typeNames[type]} /><Card style={{ padding: 8 }}>{accounts.map((account) => <View key={account.code} style={[s.row, { justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border }]}><T style={{ flex: 1, fontSize: 11 }}>{account.code} · {account.name}</T><T bold style={{ fontSize: 11, color: account.balance >= 0 ? C.teal : C.red }}>{formatMoney(Math.abs(account.balance))} {RIYAL} {account.balance >= 0 ? "مدين" : "دائن"}</T></View>)}</Card></View>; })}</View>}
    <View style={{ flexDirection: "row-reverse", gap: 7, alignItems: "center", marginTop: 22 }}><Ionicons name="information-circle-outline" size={17} color={C.muted} /><T style={{ flex: 1, color: C.muted, fontSize: 10 }}>الإصدار الحالي يشتق القيود من الدفعات والمصروفات الموجودة، ويمنع عرض رصيد يدوي منفصل عنها.</T></View>
  </Screen>;
}
