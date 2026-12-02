import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEstate } from "@/lib/estate-context";
import {
  formatDate,
  formatMoney,
  getContractBalance,
  today,
  type Contract,
  type EntityKind,
} from "@/lib/estate";
import FormModal from "@/components/estate/forms";
import {
  C,
  T,
  Screen,
  PageHeader,
  IconButton,
  Card,
  Badge,
  Section,
  Empty,
  SearchField,
  Chip,
  Button,
  Loading,
  s,
} from "@/components/estate/ui";

const periods = {
  monthly: "شهري",
  quarterly: "ربع سنوي",
  halfyearly: "نصف سنوي",
  yearly: "سنوي",
};
const methods = {
  bank: "تحويل بنكي",
  cash: "نقدًا",
  transfer: "تحويل إلكتروني",
};
type FormState = {
  kind: EntityKind;
  initial?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
};
export default function ContractsScreen() {
  const { state, ready } = useEstate();
  const params = useLocalSearchParams<{
    contract?: string;
    filter?: string;
    tenant?: string;
  }>();
  const selected = params.contract || null;
  const setSelected = (id: string | null) =>
    router.setParams({ contract: id ?? "" });
  const filter = params.filter || "all";
  const setFilter = (value: string) => router.setParams({ filter: value });
  const tenantFilter = params.tenant || null;
  const setTenantFilter = (id: string | null) =>
    router.setParams({ tenant: id ?? "" });
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [showAll, setShowAll] = useState(false);
  const now = today();
  const contract = state.contracts.find((c) => c.id === selected);
  const info = (c: Contract) => {
    const unit = state.units.find((u) => u.id === c.unitId);
    const property = state.properties.find((p) => p.id === unit?.propertyId);
    const tenant = state.tenants.find((t) => t.id === c.tenantId);
    return {
      unit,
      property,
      tenant,
      balance: getContractBalance(c, state.payments),
    };
  };
  if (!ready) return <Loading />;
  const back = () => {
    setSelected(null);
    setShowAll(false);
    router.setParams({ contract: "" });
  };
  const modal = (
    <FormModal
      visible={form !== null}
      kind={form?.kind ?? "contract"}
      initial={form?.initial}
      defaults={form?.defaults}
      onClose={() => setForm(null)}
    />
  );

  if (contract) {
    const { unit, property, tenant, balance } = info(contract);
    const receipts = state.payments
      .filter((p) => p.contractId === contract.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const installments = showAll
      ? balance.installments
      : balance.installments.slice(0, 12);
    return (
      <Screen>
        <View
          style={[s.row, { marginBottom: 12, justifyContent: "space-between" }]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={back}
            style={[s.row, { minHeight: 44 }]}
          >
            <Ionicons name="arrow-forward" size={20} color={C.teal} />
            <T style={{ fontSize: 12 }}>عقود الإيجار</T>
          </Pressable>
          <IconButton
            name="create-outline"
            label="تعديل عقد الإيجار"
            onPress={() =>
              setForm({ kind: "contract", initial: { ...contract } })
            }
          />
        </View>
        <T bold style={{ fontSize: 27, lineHeight: 43 }}>
          {tenant?.name ?? "عقد إيجار"}
        </T>
        <T style={{ color: C.muted, fontSize: 12, marginBottom: 19 }}>
          {property?.name} · {unit?.name}
        </T>
        <Card style={{ backgroundColor: C.teal, borderColor: C.teal }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <View>
              <T style={{ color: "#C8DDCE", fontSize: 12 }}>
                قيمة دفعة الإيجار
              </T>
              <T bold style={{ color: C.white, fontSize: 32, lineHeight: 52 }}>
                {formatMoney(contract.rent)}
                <T style={{ fontSize: 12, color: C.mint }}> ر.س</T>
              </T>
            </View>
            <View
              style={{
                backgroundColor: "#30574F",
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 5,
              }}
            >
              <T style={{ color: C.mint, fontSize: 11 }}>
                {periods[contract.frequency]}
              </T>
            </View>
          </View>
          <View
            style={{
              backgroundColor: "#38615B",
              height: 1,
              marginVertical: 13,
            }}
          />
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <View>
              <T style={{ color: "#BFD2C5", fontSize: 10 }}>بداية العقد</T>
              <T style={{ color: C.white, fontSize: 11 }}>
                {formatDate(contract.startDate)}
              </T>
            </View>
            <Ionicons name="arrow-back" size={17} color="#9FBAAA" />
            <View>
              <T style={{ color: "#BFD2C5", fontSize: 10 }}>نهاية العقد</T>
              <T style={{ color: C.white, fontSize: 11 }}>
                {formatDate(contract.endDate)}
              </T>
            </View>
          </View>
        </Card>
        <View style={[s.row, { gap: 8, marginTop: 12 }]}>
          {[
            { label: "إجمالي العقد", amount: balance.total, color: C.text },
            { label: "مسدد حتى اليوم", amount: balance.paid, color: C.teal },
            {
              label: "متبقي بالعقد",
              amount: balance.remaining,
              color: C.amber,
            },
          ].map((item) => (
            <Card key={item.label} style={{ flex: 1, padding: 11 }}>
              <T style={{ color: C.muted, fontSize: 9 }}>{item.label}</T>
              <T bold style={{ color: item.color, fontSize: 16, marginTop: 5 }}>
                {formatMoney(item.amount)}
              </T>
              <T style={{ fontSize: 8, color: C.muted, lineHeight: 16 }}>ر.س</T>
            </Card>
          ))}
        </View>
        {balance.due > 0 && (
          <Card
            style={{
              backgroundColor: C.amberBg,
              borderColor: "#F0E4C6",
              marginTop: 12,
            }}
          >
            <View style={[s.row, { gap: 10 }]}>
              <Ionicons name="time-outline" size={24} color={C.amber} />
              <View style={{ flex: 1 }}>
                <T bold style={{ color: C.amber, fontSize: 13 }}>
                  مستحق الآن: {formatMoney(balance.due)} ر.س
                </T>
                <T style={{ color: C.amber, fontSize: 10 }}>
                  منها {formatMoney(balance.overdue)} ر.س متأخر عن موعده
                </T>
              </View>
            </View>
          </Card>
        )}
        {balance.remaining > 0 && (
          <View style={{ marginTop: 16 }}>
            <Button
              label="تسجيل دفعة إيجار"
              icon="wallet-outline"
              onPress={() =>
                setForm({
                  kind: "payment",
                  defaults: {
                    contractId: contract.id,
                    amount:
                      balance.due > 0
                        ? balance.due
                        : Math.min(contract.rent, balance.remaining),
                  },
                })
              }
            />
          </View>
        )}
        <Section title="جدول الاستحقاقات" />
        <Card style={{ paddingVertical: 5, paddingHorizontal: 15 }}>
          {installments.map((installment, i) => {
            const paid = installment.remaining <= 0;
            const late = installment.date < now && !paid;
            const isDue = installment.date <= now && !paid;
            return (
              <View
                key={installment.date}
                style={[
                  s.row,
                  {
                    paddingVertical: 13,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: C.border,
                    gap: 8,
                  },
                ]}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    backgroundColor: paid ? "#EAF4E6" : "#F3F2EC",
                    borderRadius: 10,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={paid ? "checkmark" : "calendar-outline"}
                    size={16}
                    color={paid ? C.teal : C.muted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold style={{ fontSize: 11 }}>
                    {formatDate(installment.date)}
                  </T>
                  <T style={{ fontSize: 9, color: C.muted, lineHeight: 18 }}>
                    {formatMoney(installment.amount)} ر.س
                    {installment.paid > 0 && !paid
                      ? ` · مسدد ${formatMoney(installment.paid)}`
                      : ""}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <Badge
                    tone={
                      paid
                        ? "green"
                        : late
                          ? "red"
                          : isDue
                            ? "amber"
                            : "neutral"
                    }
                  >
                    {paid
                      ? "مسدد"
                      : late
                        ? "متأخر"
                        : isDue
                          ? "مستحق اليوم"
                          : "قادم"}
                  </Badge>
                  {!paid && (
                    <T style={{ fontSize: 9, color: C.muted }}>
                      متبقي {formatMoney(installment.remaining)}
                    </T>
                  )}
                </View>
              </View>
            );
          })}
          {balance.installments.length > 12 && (
            <Pressable
              onPress={() => setShowAll((x) => !x)}
              style={{
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <T style={{ color: C.teal, fontSize: 11 }}>
                {showAll
                  ? "عرض أقل"
                  : `عرض كل الدفعات (${balance.installments.length})`}
              </T>
            </Pressable>
          )}
        </Card>
        <Section title={`سجل السداد (${receipts.length})`} />
        {receipts.length === 0 ? (
          <Empty
            title="لم تُسجّل دفعات لهذا العقد"
            description="يمكنك تسجيل دفعة كاملة أو جزئية."
          />
        ) : (
          <Card style={{ paddingVertical: 5 }}>
            {receipts.map((payment, i) => (
              <Pressable
                key={payment.id}
                accessibilityLabel="تعديل دفعة الإيجار"
                onPress={() =>
                  setForm({ kind: "payment", initial: { ...payment } })
                }
                style={[
                  s.row,
                  {
                    paddingVertical: 13,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: C.border,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  color={C.teal}
                  size={23}
                />
                <View style={{ flex: 1 }}>
                  <T bold style={{ fontSize: 12 }}>
                    {formatMoney(payment.amount)} ر.س
                  </T>
                  <T style={{ color: C.muted, fontSize: 10 }}>
                    {formatDate(payment.date)} · {methods[payment.method]}
                  </T>
                  {payment.note !== "" && (
                    <T style={{ fontSize: 10, color: C.muted }}>
                      {payment.note}
                    </T>
                  )}
                </View>
                <Ionicons name="create-outline" size={16} color={C.muted} />
              </Pressable>
            ))}
          </Card>
        )}
        {contract.notes !== "" && (
          <>
            <Section title="ملاحظات العقد" />
            <Card>
              <T style={{ fontSize: 12, color: C.muted }}>{contract.notes}</T>
            </Card>
          </>
        )}
        <T
          style={{
            color: C.muted,
            fontSize: 9,
            marginTop: 18,
            textAlign: "center",
          }}
        >
          الدفعات توزّع على أقدم استحقاق أولًا. المبالغ بالريال السعودي.
        </T>
        {modal}
      </Screen>
    );
  }

  const filtered = state.contracts
    .filter((c) => {
      const { tenant, property, unit, balance } = info(c);
      const daysToEnd =
        (new Date(c.endDate + "T12:00:00").getTime() -
          new Date(now + "T12:00:00").getTime()) /
        86400000;
      const match =
        filter === "all" ||
        (filter === "active" && c.startDate <= now && c.endDate >= now) ||
        (filter === "due" && balance.due > 0) ||
        (filter === "expiring" && daysToEnd >= 0 && daysToEnd <= 30) ||
        (filter === "ended" && c.endDate < now);
      return (
        match &&
        (!tenantFilter || c.tenantId === tenantFilter) &&
        `${tenant?.name} ${property?.name} ${unit?.name}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      );
    })
    .sort(
      (a, b) =>
        getContractBalance(b, state.payments).due -
        getContractBalance(a, state.payments).due,
    );
  const activeCount = state.contracts.filter(
    (c) => c.startDate <= now && c.endDate >= now,
  ).length;
  const dueCount = state.contracts.filter(
    (c) => getContractBalance(c, state.payments).due > 0,
  ).length;
  return (
    <Screen>
      <PageHeader
        title="عقود الإيجار"
        subtitle="عقود واضحة، وتحصيل تحت السيطرة."
        action={
          <IconButton
            name="add"
            label="إضافة عقد إيجار"
            background={C.teal}
            color={C.white}
            onPress={() => setForm({ kind: "contract" })}
          />
        }
      />
      <View style={[s.row, { gap: 11, marginBottom: 18 }]}>
        <Card style={{ flex: 1, padding: 16 }}>
          <T style={{ color: C.muted, fontSize: 11 }}>عقود سارية</T>
          <T bold style={{ fontSize: 28, lineHeight: 42 }}>
            {activeCount}
          </T>
        </Card>
        <Card
          style={{
            flex: 1,
            padding: 16,
            backgroundColor: "#FBF5E9",
            borderColor: "#EDE4D3",
          }}
        >
          <T style={{ color: C.amber, fontSize: 11 }}>عقود عليها مستحقات</T>
          <T bold style={{ color: C.amber, fontSize: 28, lineHeight: 42 }}>
            {dueCount}
          </T>
        </Card>
      </View>
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="ابحث بالمستأجر أو العقار أو الوحدة…"
      />
      {tenantFilter && (
        <Pressable
          onPress={() => {
            setTenantFilter(null);
            router.setParams({ tenant: "" });
          }}
          style={[
            s.row,
            {
              backgroundColor: "#EBF1E8",
              borderRadius: 10,
              padding: 10,
              marginBottom: 12,
            },
          ]}
        >
          <T style={{ flex: 1, fontSize: 11 }}>
            عقود {state.tenants.find((t) => t.id === tenantFilter)?.name}
          </T>
          <Ionicons name="close" color={C.teal} size={18} />
        </Pressable>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          flexDirection: "row-reverse",
          gap: 8,
          flexGrow: 1,
          marginBottom: 18,
        }}
      >
        {[
          { key: "all", label: "الكل" },
          { key: "active", label: "سارية" },
          { key: "due", label: "مستحقة" },
          { key: "expiring", label: "تنتهي خلال ٣٠ يومًا" },
          { key: "ended", label: "منتهية" },
        ].map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            selected={filter === f.key}
            onPress={() => {
              setFilter(f.key);
            }}
          />
        ))}
      </ScrollView>
      <View style={{ gap: 13 }}>
        {filtered.map((c) => {
          const { tenant, property, unit, balance } = info(c);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => {
                setSelected(c.id);
                setShowAll(false);
              }}
            >
              <Card style={{ padding: 17 }}>
                <View style={[s.row, { gap: 10 }]}>
                  <View
                    style={{
                      width: 43,
                      height: 43,
                      backgroundColor: "#EBF1E8",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 14,
                    }}
                  >
                    <Ionicons
                      name="document-text-outline"
                      color={C.teal}
                      size={23}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T bold style={{ fontSize: 14 }}>
                      {tenant?.name}
                    </T>
                    <T style={{ color: C.muted, fontSize: 10 }}>
                      {property?.name} · {unit?.name}
                    </T>
                  </View>
                  <Badge
                    tone={
                      balance.due > 0
                        ? "amber"
                        : c.endDate < now
                          ? "neutral"
                          : "green"
                    }
                  >
                    {balance.due > 0
                      ? "مستحق"
                      : c.endDate < now
                        ? "منتهي"
                        : c.startDate > now
                          ? "قادم"
                          : "ساري"}
                  </Badge>
                </View>
                <View style={s.divider} />
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <View>
                    <T style={{ color: C.muted, fontSize: 9 }}>
                      دفعة الإيجار · {periods[c.frequency]}
                    </T>
                    <T bold style={{ fontSize: 16 }}>
                      {formatMoney(c.rent)}
                      <T style={s.small}> ر.س</T>
                    </T>
                  </View>
                  <View>
                    <T style={{ color: C.muted, fontSize: 9 }}>
                      {balance.due > 0 ? "مستحق حتى اليوم" : "نهاية العقد"}
                    </T>
                    <T
                      bold
                      style={{
                        color: balance.due > 0 ? C.amber : C.teal,
                        fontSize: 13,
                      }}
                    >
                      {balance.due > 0
                        ? `${formatMoney(balance.due)} ر.س`
                        : formatDate(c.endDate)}
                    </T>
                  </View>
                </View>
                <View
                  style={[
                    s.row,
                    { marginTop: 14, justifyContent: "space-between" },
                  ]}
                >
                  <T style={{ color: C.muted, fontSize: 9 }}>
                    مسدد {formatMoney(balance.paid)} من{" "}
                    {formatMoney(balance.total)} ر.س
                  </T>
                  <Ionicons name="chevron-back" color={C.muted} size={14} />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>
      {filtered.length === 0 && (
        <Empty
          title={
            state.contracts.length ? "لا توجد عقود مطابقة" : "أضف أول عقد إيجار"
          }
          description="أضف العقار والوحدة والمستأجر قبل إنشاء العقد."
          action={
            <Button
              label="إضافة عقد"
              icon="add"
              onPress={() => setForm({ kind: "contract" })}
            />
          }
        />
      )}
      {modal}
    </Screen>
  );
}
