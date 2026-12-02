import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEstate } from "@/lib/estate-context";
import {
  formatMoney,
  getActiveContract,
  getMetrics,
  today,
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

const propertyTypes: Record<string, string> = {
  residential: "سكني",
  commercial: "تجاري",
  mixed: "متعدد الاستخدام",
};
const unitTypes: Record<string, string> = {
  apartment: "شقة",
  shop: "محل",
  villa: "فيلا",
  office: "مكتب",
};
type FormState = {
  kind: EntityKind;
  initial?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
};
export default function PropertiesScreen() {
  const { state, ready } = useEstate();
  const params = useLocalSearchParams<{ property?: string }>();
  const selected = params.property || null;
  const setSelected = (id: string | null) =>
    router.setParams({ property: id ?? "" });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState<FormState | null>(null);
  const property = state.properties.find((p) => p.id === selected);
  const now = today();
  if (!ready) return <Loading />;
  const back = () => {
    setSelected(null);
    router.setParams({ property: "" });
  };
  const modal = (
    <FormModal
      visible={form !== null}
      kind={form?.kind ?? "property"}
      initial={form?.initial}
      defaults={form?.defaults}
      onClose={() => setForm(null)}
    />
  );

  if (property) {
    const units = state.units.filter((u) => u.propertyId === property.id);
    const metrics = getMetrics(
      state,
      now.slice(0, 7) + "-01",
      now,
      property.id,
    );
    return (
      <Screen>
        <View
          style={[s.row, { marginBottom: 10, justifyContent: "space-between" }]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={back}
            style={[s.row, { minHeight: 44 }]}
          >
            <Ionicons name="arrow-forward" size={20} color={C.teal} />
            <T style={{ fontSize: 12 }}>العقارات</T>
          </Pressable>
          <IconButton
            name="create-outline"
            label="تعديل بيانات العقار"
            onPress={() =>
              setForm({ kind: "property", initial: { ...property } })
            }
          />
        </View>
        <View style={{ alignItems: "flex-end", marginBottom: 18 }}>
          <Badge tone="green">{propertyTypes[property.type]}</Badge>
          <T bold style={{ fontSize: 26, lineHeight: 43, marginTop: 8 }}>
            {property.name}
          </T>
          <View style={s.row}>
            <Ionicons name="location-outline" size={15} color={C.muted} />
            <T style={{ color: C.muted, fontSize: 12 }}>
              {property.city} · {property.district}
            </T>
          </View>
        </View>
        <Card style={{ backgroundColor: C.teal, borderColor: C.teal }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <View>
              <T style={{ fontSize: 12, color: "#C8DDCE" }}>
                صافي الدخل هذا الشهر
              </T>
              <T bold style={{ fontSize: 29, lineHeight: 47, color: C.white }}>
                {formatMoney(metrics.net)}
                <T style={{ fontSize: 12, color: C.mint }}> ر.س</T>
              </T>
            </View>
            <Ionicons name="business-outline" size={39} color={C.mint} />
          </View>
          <View
            style={{
              height: 1,
              backgroundColor: "#38615B",
              marginVertical: 13,
            }}
          />
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <T style={{ color: "#C8DDCE", fontSize: 11 }}>
              الإشغال: {metrics.occupied}/{metrics.totalUnits} وحدات
            </T>
            <T bold style={{ color: C.mint, fontSize: 13 }}>
              {Math.round(metrics.occupancy)}%
            </T>
          </View>
        </Card>
        <View style={[s.row, { gap: 10, marginTop: 12 }]}>
          <Card style={{ flex: 1, padding: 14 }}>
            <T style={s.small}>إيرادات الشهر</T>
            <T bold style={{ color: C.teal, fontSize: 18, marginTop: 5 }}>
              {formatMoney(metrics.income)}
              <T style={s.small}> ر.س</T>
            </T>
          </Card>
          <Card style={{ flex: 1, padding: 14 }}>
            <T style={s.small}>مستحق حتى اليوم</T>
            <T bold style={{ color: C.amber, fontSize: 18, marginTop: 5 }}>
              {formatMoney(metrics.due)}
              <T style={s.small}> ر.س</T>
            </T>
          </Card>
        </View>
        <Section
          title={`الوحدات (${units.length})`}
          actionLabel="إضافة وحدة"
          onAction={() =>
            setForm({ kind: "unit", defaults: { propertyId: property.id } })
          }
        />
        {units.length === 0 ? (
          <Empty
            title="العقار جاهز، أضف وحداته"
            description="اربط كل وحدة بعقد ومستأجر لمتابعة دخلها."
            action={
              <Button
                label="إضافة أول وحدة"
                icon="add"
                onPress={() =>
                  setForm({
                    kind: "unit",
                    defaults: { propertyId: property.id },
                  })
                }
              />
            }
          />
        ) : (
          <View style={{ gap: 12 }}>
            {units.map((unit) => {
              const contract = getActiveContract(unit.id, state);
              const tenant = state.tenants.find(
                (t) => t.id === contract?.tenantId,
              );
              return (
                <Card key={unit.id} style={{ padding: 16 }}>
                  <View style={[s.row, { gap: 10 }]}>
                    <View
                      style={{
                        width: 43,
                        height: 43,
                        backgroundColor: contract ? "#EBF3E8" : "#F2EFE7",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 13,
                      }}
                    >
                      <Ionicons
                        name={
                          unit.type === "shop"
                            ? "storefront-outline"
                            : "home-outline"
                        }
                        size={23}
                        color={contract ? C.teal : C.amber}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T bold style={{ fontSize: 14 }}>
                        {unit.name}
                      </T>
                      <T style={s.small}>
                        {unitTypes[unit.type]}
                        {tenant
                          ? ` · ${tenant.name}`
                          : " · متاحة للتأجير اليوم"}
                      </T>
                    </View>
                    <Badge tone={contract ? "green" : "amber"}>
                      {contract ? "مؤجرة" : "شاغرة"}
                    </Badge>
                  </View>
                  <View style={s.divider} />
                  <View style={[s.row, { justifyContent: "space-between" }]}>
                    {contract ? (
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/(tabs)/contracts",
                            params: { contract: contract.id },
                          })
                        }
                        style={[s.row, { minHeight: 38, gap: 5 }]}
                      >
                        <T bold style={{ color: C.teal, fontSize: 11 }}>
                          عرض عقد الإيجار
                        </T>
                        <Ionicons
                          name="chevron-back"
                          color={C.teal}
                          size={12}
                        />
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() =>
                          setForm({
                            kind: "contract",
                            defaults: { unitId: unit.id },
                          })
                        }
                        style={[s.row, { minHeight: 38, gap: 5 }]}
                      >
                        <Ionicons name="add" color={C.teal} size={17} />
                        <T bold style={{ color: C.teal, fontSize: 11 }}>
                          إضافة عقد
                        </T>
                      </Pressable>
                    )}
                    <Pressable
                      accessibilityLabel={`تعديل ${unit.name}`}
                      onPress={() =>
                        setForm({ kind: "unit", initial: { ...unit } })
                      }
                      style={{ padding: 10 }}
                    >
                      <Ionicons
                        name="create-outline"
                        size={19}
                        color={C.muted}
                      />
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
        {modal}
      </Screen>
    );
  }

  const filtered = state.properties.filter(
    (p) =>
      (filter === "all" || p.type === filter) &&
      `${p.name} ${p.city} ${p.district}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const occupied = state.units.filter((u) =>
    getActiveContract(u.id, state),
  ).length;
  return (
    <Screen>
      <PageHeader
        title="عقاراتك"
        subtitle="كل أملاكك، في مكان واحد."
        action={
          <IconButton
            name="add"
            label="إضافة عقار"
            background={C.teal}
            color={C.white}
            onPress={() => setForm({ kind: "property" })}
          />
        }
      />
      <View style={[s.row, { gap: 10, marginBottom: 20 }]}>
        {[
          {
            value: state.properties.length,
            label: "عقارات",
            icon: "business-outline" as const,
          },
          {
            value: state.units.length,
            label: "وحدات",
            icon: "layers-outline" as const,
          },
          { value: occupied, label: "مؤجرة", icon: "key-outline" as const },
        ].map((item) => (
          <Card
            key={item.label}
            style={{ flex: 1, padding: 13, alignItems: "center" }}
          >
            <Ionicons name={item.icon} size={20} color={C.teal} />
            <T bold style={{ fontSize: 22, lineHeight: 36, marginTop: 3 }}>
              {item.value}
            </T>
            <T style={{ color: C.muted, fontSize: 10 }}>{item.label}</T>
          </Card>
        ))}
      </View>
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="ابحث باسم العقار أو الحي…"
      />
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
          ...Object.entries(propertyTypes).map(([key, label]) => ({
            key,
            label,
          })),
        ].map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            selected={filter === f.key}
            onPress={() => setFilter(f.key)}
          />
        ))}
      </ScrollView>
      <View style={{ gap: 14 }}>
        {filtered.map((p) => {
          const units = state.units.filter((u) => u.propertyId === p.id);
          const rented = units.filter((u) =>
            getActiveContract(u.id, state),
          ).length;
          const metrics = getMetrics(state, now.slice(0, 7) + "-01", now, p.id);
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`عرض ${p.name}`}
              onPress={() => setSelected(p.id)}
            >
              <Card style={{ padding: 18 }}>
                <View style={[s.row, { gap: 12 }]}>
                  <View
                    style={{
                      width: 62,
                      height: 68,
                      borderRadius: 16,
                      backgroundColor:
                        p.type === "commercial" ? "#EFEADF" : "#E8EFDF",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Ionicons
                      name={
                        p.type === "commercial"
                          ? "storefront-outline"
                          : "business-outline"
                      }
                      size={35}
                      color={C.teal}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T bold style={{ fontSize: 17 }}>
                      {p.name}
                    </T>
                    <T style={{ fontSize: 11, color: C.muted }}>
                      {p.city} · {p.district}
                    </T>
                    <View style={{ alignItems: "flex-end", marginTop: 6 }}>
                      <Badge>{propertyTypes[p.type]}</Badge>
                    </View>
                  </View>
                  <Ionicons name="chevron-back" color={C.muted} size={18} />
                </View>
                <View style={s.divider} />
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <View>
                    <T style={s.small}>الوحدات المؤجرة</T>
                    <T bold style={{ fontSize: 13, color: C.teal }}>
                      {rented}{" "}
                      <T style={{ color: C.muted, fontSize: 11 }}>
                        / {units.length} وحدات
                      </T>
                    </T>
                  </View>
                  <View>
                    <T style={s.small}>دخل الشهر المحصّل</T>
                    <T bold style={{ fontSize: 15, color: C.teal }}>
                      {formatMoney(metrics.income)}
                      <T style={s.small}> ر.س</T>
                    </T>
                  </View>
                </View>
                <View
                  style={{
                    height: 4,
                    backgroundColor: "#EEF1E9",
                    borderRadius: 3,
                    flexDirection: "row-reverse",
                    marginTop: 14,
                  }}
                >
                  <View
                    style={{
                      height: 4,
                      borderRadius: 3,
                      backgroundColor: "#94B58B",
                      width: `${units.length ? (100 * rented) / units.length : 0}%`,
                    }}
                  />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>
      {filtered.length === 0 && (
        <Empty
          title={
            search || filter !== "all"
              ? "لا توجد عقارات مطابقة"
              : "ابدأ بإضافة أول عقار"
          }
          description={
            search
              ? "جرّب اسمًا أو حيًا آخر."
              : "سجّل بيانات عقارك، ثم أضف وحداته."
          }
          action={
            <Button
              label="إضافة عقار"
              icon="add"
              onPress={() => setForm({ kind: "property" })}
            />
          }
        />
      )}
      {modal}
    </Screen>
  );
}
