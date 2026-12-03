import React, { useState } from "react";
import { Linking, Modal, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import * as DocumentPicker from "expo-document-picker";
import { useEstate } from "@/lib/estate-context";
import { RIYAL, formatMoney, getContractBalance, type EntityKind } from "@/lib/estate";
import { serializeBackup, verifyBackup } from "@/lib/accounting";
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

export default function MoreScreen() {
  const { state, ready, error, reset, restore } = useEstate();
  const [tab, setTab] = useState<"tenants" | "settings">("settings");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [form, setForm] = useState<{
    kind: EntityKind;
    initial?: Record<string, unknown>;
  } | null>(null);
  const [resetMode, setResetMode] = useState<"empty" | "demo" | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  if (!ready) return <Loading />;
  const doReset = async () => {
    if (!resetMode || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      await reset(resetMode);
      setResetMode(null);
      setExpanded(null);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "تعذّر بدء مساحة العمل. حاول مجددًا.",
      );
    } finally {
      setSaving(false);
    }
  };
  const createLocalBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    setMessage(null);
    try {
      const directory = FileSystem.documentDirectory;
      if (!directory) throw new Error("لا يتوفر مجلد مستندات على هذا الجهاز.");
      const path = `${directory}amlaki-backup-${new Date().toISOString().slice(0, 10)}.json`;
      await FileSystem.writeAsStringAsync(path, serializeBackup(state));
      setMessage("تم إنشاء نسخة احتياطية متحقق من سلامتها داخل مستندات التطبيق. انقلها إلى مكان آمن قبل حذف التطبيق.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "تعذّر إنشاء النسخة الاحتياطية.");
    } finally {
      setBackupBusy(false);
    }
  };
  const restoreLocalBackup = async () => {
    if (restoreBusy) return;
    setRestoreBusy(true);
    setMessage(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      const raw = await FileSystem.readAsStringAsync(file.uri);
      const restored = verifyBackup(JSON.parse(raw));
      await restore(restored);
      setMessage("تم التحقق من النسخة واستعادتها. حُفظت نسخة أمان تلقائية من البيانات السابقة قبل الاستبدال.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "تعذّرت استعادة النسخة. لم تتغير البيانات الحالية.");
    } finally {
      setRestoreBusy(false);
    }
  };
  const filtered = state.tenants.filter((t) =>
    `${t.name} ${t.phone} ${t.email}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <Screen>
      <PageHeader
        title="مساحة العمل"
        subtitle="بيانات منظّمة، وإدارة أبسط."
        action={
          tab === "tenants" ? (
            <IconButton
              name="add"
              label="إضافة مستأجر"
              color={C.white}
              background={C.teal}
              onPress={() => setForm({ kind: "tenant" })}
            />
          ) : (
            <View
              style={{
                width: 45,
                height: 45,
                backgroundColor: "#E4ECDF",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 16,
              }}
            >
              <Ionicons name="options-outline" size={23} color={C.teal} />
            </View>
          )
        }
      />
      <View style={[s.row, { marginBottom: 20, gap: 9 }]}>
        <Chip
          label={`المستأجرون (${state.tenants.length})`}
          selected={tab === "tenants"}
          onPress={() => setTab("tenants")}
        />
        <Chip
          label="الإعدادات"
          selected={tab === "settings"}
          onPress={() => setTab("settings")}
        />
      </View>
      {tab === "tenants" ? (
        <>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="ابحث باسم المستأجر أو رقم الجوال…"
          />
          <View style={{ gap: 12 }}>
            {filtered.map((tenant) => {
              const contracts = state.contracts.filter(
                (c) => c.tenantId === tenant.id,
              );
              const due = contracts.reduce(
                (sum, c) => sum + getContractBalance(c, state.payments).due,
                0,
              );
              const open = expanded === tenant.id;
              const initials = tenant.name
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((n) => n[0])
                .join("");
              return (
                <Card key={tenant.id} style={{ padding: 15 }}>
                  <Pressable
                    onPress={() => setExpanded(open ? null : tenant.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`تفاصيل ${tenant.name}`}
                    style={[s.row, { gap: 12 }]}
                  >
                    <View
                      style={{
                        width: 45,
                        height: 45,
                        borderRadius: 15,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: "#E7EEDF",
                      }}
                    >
                      <T bold style={{ fontSize: 15, color: C.teal }}>
                        {initials}
                      </T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T bold style={{ fontSize: 14 }}>
                        {tenant.name}
                      </T>
                      <T
                        style={{
                          fontSize: 10,
                          color: C.muted,
                          writingDirection: "ltr",
                        }}
                      >
                        {tenant.phone}
                      </T>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 5 }}>
                      <Badge tone={due > 0 ? "amber" : "green"}>
                        {due > 0 ? "مستحقات" : `${contracts.length} عقود`}
                      </Badge>
                      <Ionicons
                        name={open ? "chevron-up" : "chevron-down"}
                        color={C.muted}
                        size={15}
                      />
                    </View>
                  </Pressable>
                  {open && (
                    <>
                      <View style={s.divider} />
                      {tenant.email !== "" && (
                        <T
                          style={{
                            color: C.muted,
                            fontSize: 11,
                            writingDirection: "ltr",
                          }}
                        >
                          {tenant.email}
                        </T>
                      )}
                      <T
                        style={{
                          color: due > 0 ? C.amber : C.teal,
                          fontSize: 12,
                          marginVertical: 7,
                        }}
                      >
                        مستحق حتى اليوم: {formatMoney(due)} {RIYAL}
                      </T>
                      <View style={[s.row, { gap: 8 }]}>
                        <View style={{ flex: 1 }}>
                          <Button
                            label="عرض العقود"
                            secondary
                            icon="document-text-outline"
                            onPress={() =>
                              router.push({
                                pathname: "/(tabs)/contracts",
                                params: {
                                  tenant: tenant.id,
                                  contract: "",
                                  filter: "",
                                },
                              })
                            }
                          />
                        </View>
                        <IconButton
                          name="create-outline"
                          label="تعديل المستأجر"
                          background="#F1F3ED"
                          onPress={() =>
                            setForm({ kind: "tenant", initial: { ...tenant } })
                          }
                        />
                        <IconButton
                          name="call-outline"
                          label={`الاتصال بـ${tenant.name}`}
                          background="#F1F3ED"
                          onPress={() => {
                            Linking.openURL(
                              `tel:${tenant.phone.replace(/[^+0-9]/g, "")}`,
                            ).catch(() =>
                              setMessage(
                                "لا يمكن فتح تطبيق الاتصال على هذا الجهاز.",
                              ),
                            );
                          }}
                        />
                      </View>
                    </>
                  )}
                </Card>
              );
            })}
          </View>
          {filtered.length === 0 && (
            <Empty
              title={
                state.tenants.length ? "لا توجد نتائج مطابقة" : "أضف أول مستأجر"
              }
              description="احفظ بيانات التواصل لتربط المستأجر بعقده."
              action={
                <Button
                  label="إضافة مستأجر"
                  icon="add"
                  onPress={() => setForm({ kind: "tenant" })}
                />
              }
            />
          )}
        </>
      ) : (
        <>
          <Card
            style={{
              backgroundColor: C.teal,
              borderColor: C.teal,
              padding: 22,
            }}
          >
            <View style={[s.row, { gap: 13 }]}>
              <View
                style={{
                  backgroundColor: "#315A4F",
                  width: 49,
                  height: 49,
                  borderRadius: 16,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Ionicons name="business" size={27} color={C.mint} />
              </View>
              <View style={{ flex: 1 }}>
                <T bold style={{ color: C.white, fontSize: 21 }}>
                  أملاكي
                </T>
                <T style={{ color: "#BFD4C4", fontSize: 11 }}>
                  مساحة إدارة العقارات الشخصية
                </T>
              </View>
            </View>
            <View
              style={{
                height: 1,
                backgroundColor: "#38615B",
                marginVertical: 17,
              }}
            />
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <T style={{ fontSize: 11, color: "#BFD4C4" }}>حالة مساحة العمل</T>
              <T bold style={{ fontSize: 11, color: C.mint }}>
                {state.isDemo ? "بيانات تجريبية" : "بياناتك الشخصية"}
              </T>
            </View>
          </Card>
          <Section title="تفضيلات التطبيق" />
          <Card style={{ paddingVertical: 5 }}>
            {[
              {
                icon: "language-outline" as const,
                title: "لغة الواجهة",
                value: "العربية",
              },
              {
                icon: "cash-outline" as const,
                title: "العملة الافتراضية",
                value: "الريال السعودي · SAR",
              },
              {
                icon: "calendar-outline" as const,
                title: "التقويم",
                value: "ميلادي",
              },
            ].map((item, i) => (
              <View
                key={item.title}
                style={[
                  s.row,
                  {
                    minHeight: 64,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: C.border,
                  },
                ]}
              >
                <Ionicons name={item.icon} size={20} color={C.teal} />
                <T style={{ flex: 1, fontSize: 12 }}>{item.title}</T>
                <T style={{ color: C.muted, fontSize: 10 }}>{item.value}</T>
              </View>
            ))}
          </Card>
          <View style={{ marginTop: 13 }}>
            <Button
              label="فتح الدفتر المحاسبي وميزان المراجعة"
              icon="calculator-outline"
              onPress={() => router.push("/(tabs)/ledger")}
            />
          </View>
          <View style={{ marginTop: 9 }}>
            <Button
              label="فتح مركز التشغيل"
              secondary
              icon="construct-outline"
              onPress={() => router.push("/(tabs)/operations")}
            />
          </View>
          <View style={{ marginTop: 9 }}>
            <Button
              label="عرض التنبيهات"
              secondary
              icon="notifications-outline"
              onPress={() => router.push("/(tabs)/alerts")}
            />
          </View>
          <View style={{ marginTop: 9 }}>
            <Button
              label="عرض سجل العمليات"
              secondary
              icon="list-outline"
              onPress={() => router.push("/(tabs)/activity")}
            />
          </View>
          <Section title="بيانات مساحة العمل" />
          <Card>
            <View style={[s.row, { alignItems: "flex-start" }]}>
              <Ionicons
                name="phone-portrait-outline"
                color={C.teal}
                size={24}
              />
              <View style={{ flex: 1 }}>
                <T bold style={{ fontSize: 13 }}>
                  البيانات محفوظة على هذا الجهاز
                </T>
                <T style={{ fontSize: 11, color: C.muted, marginTop: 5 }}>
                  هذه نسخة محلية بحفظ متسلسل، دون مزامنة سحابية أو حسابات موظفين.
                  حذف بيانات التطبيق أو إزالته قد يفقدك السجلات. لا تستخدمها
                  وحدها لحفظ سجلات مالية حساسة.
                </T>
              </View>
            </View>
          </Card>
          <View style={{ marginTop: 13 }}>
            <Button
              label={backupBusy ? "جاري إنشاء النسخة…" : "إنشاء نسخة احتياطية الآن"}
              secondary
              icon="download-outline"
              onPress={() => void createLocalBackup()}
            />
          </View>
          <View style={{ marginTop: 9 }}>
            <Button
              label={restoreBusy ? "جاري التحقق والاستعادة…" : "استعادة نسخة احتياطية"}
              secondary
              icon="cloud-upload-outline"
              onPress={() => void restoreLocalBackup()}
            />
          </View>
          {state.isDemo && (
            <View style={{ marginTop: 13 }}>
              <Card
                style={{ backgroundColor: "#EDF4E8", borderColor: "#DDE8D6" }}
              >
                <T bold style={{ fontSize: 13 }}>
                  جرّبت التطبيق؟ ابدأ بأملاكك.
                </T>
                <T
                  style={{
                    color: C.muted,
                    fontSize: 11,
                    marginTop: 4,
                    marginBottom: 13,
                  }}
                >
                  العقارات والأسماء الحالية أمثلة توضيحية. ابدأ مساحة فارغة قبل
                  إدخال سجلاتك الحقيقية.
                </T>
                <Button
                  label="بدء مساحة عمل فارغة"
                  icon="add-circle-outline"
                  onPress={() => {
                    setMessage(null);
                    setResetMode("empty");
                  }}
                />
              </Card>
            </View>
          )}
          {!state.isDemo && (
            <View style={{ marginTop: 13 }}>
              <Button
                label="إعادة تعيين مساحة العمل"
                secondary
                icon="refresh-outline"
                onPress={() => {
                  setMessage(null);
                  setResetMode("empty");
                }}
              />
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMessage(null);
              setResetMode("demo");
            }}
            style={{
              minHeight: 50,
              justifyContent: "center",
              alignItems: "center",
              marginTop: 9,
            }}
          >
            <T style={{ color: C.muted, fontSize: 11 }}>
              تحميل البيانات التجريبية من جديد
            </T>
          </Pressable>
          <Section title="عن الحسابات" />
          <Card>
            <T style={{ color: C.muted, fontSize: 11 }}>
              التقارير مبنية على الأساس النقدي: الإيرادات بتاريخ تسجيل الدفعة،
              والمصروفات بتاريخ تسجيلها. الدفتر المحاسبي يشتق قيودًا متوازنة من
              نفس العمليات، والاستحقاقات توزع الدفعات على الأقدم أولًا. لا تشمل
              هذه المرحلة بعد المزامنة السحابية أو ضريبة القيمة المضافة.
            </T>
          </Card>
          <T
            style={{
              textAlign: "center",
              color: C.muted,
              fontSize: 10,
              marginTop: 22,
            }}
          >
            أملاكي · النسخة الأولية 1.0
          </T>
        </>
      )}
      {(error || message) && (
        <T
          accessibilityRole="alert"
          style={{ color: C.red, fontSize: 12, marginTop: 15 }}
        >
          {message ?? error}
        </T>
      )}
      <FormModal
        visible={form !== null}
        kind={form?.kind ?? "tenant"}
        initial={form?.initial}
        onClose={() => setForm(null)}
      />
      <Modal
        visible={resetMode !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) setResetMode(null);
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(10,31,27,0.5)",
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 420,
              backgroundColor: C.white,
              borderRadius: 24,
              padding: 24,
            }}
          >
            <View style={{ alignItems: "flex-end", marginBottom: 14 }}>
              <Ionicons name="warning-outline" size={31} color={C.amber} />
            </View>
            <T bold style={{ fontSize: 20, lineHeight: 34 }}>
              {resetMode === "empty"
                ? "بدء مساحة فارغة؟"
                : "استبدال البيانات بالأمثلة؟"}
            </T>
            <T
              style={{
                color: C.muted,
                fontSize: 12,
                marginTop: 8,
                marginBottom: 22,
              }}
            >
              سيتم حذف جميع العقارات والوحدات والمستأجرين والعقود والدفعات
              والمصروفات الحالية من هذا الجهاز واستبدالها{" "}
              {resetMode === "empty" ? "بمساحة فارغة" : "ببيانات تجريبية"}. هذا
              الإجراء لا يمكن التراجع عنه.
            </T>
            {message && (
              <T style={{ color: C.red, marginBottom: 12, fontSize: 12 }}>
                {message}
              </T>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={doReset}
              style={{
                backgroundColor: C.teal,
                minHeight: 49,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                opacity: saving ? 0.6 : 1,
              }}
            >
              <T bold style={{ color: C.white, fontSize: 12 }}>
                {saving ? "جاري الحفظ…" : "نعم، استبدال البيانات الحالية"}
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => setResetMode(null)}
              style={{
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                marginTop: 5,
              }}
            >
              <T style={{ color: C.muted, fontSize: 12 }}>
                إلغاء، الاحتفاظ ببياناتي
              </T>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
