import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type KeyboardTypeOptions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useEstate } from "@/lib/estate-context";
import { RIYAL, getContractBalance, today, type EntityKind } from "@/lib/estate";

export interface FormModalProps {
  visible: boolean;
  kind: EntityKind;
  initial?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
  onClose: () => void;
}

type Values = Record<string, string>;
type Option = { value: string; label: string; detail?: string };
type FieldDefinition = {
  key: string;
  label: string;
  required?: boolean;
  select?: string;
  placeholder?: string;
  helper?: string;
  ltr?: boolean;
  keyboard?: KeyboardTypeOptions;
  multiline?: boolean;
  numeric?: boolean;
  date?: boolean;
};

const COLORS = {
  teal: "#123F3C",
  mint: "#BDE6C4",
  background: "#F5F6F2",
  text: "#182F2C",
  muted: "#7A8580",
  border: "#E6EAE4",
  error: "#AD3E35",
};

const NAMES: Record<
  EntityKind,
  { title: string; save: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  property: { title: "عقار", save: "العقار", icon: "business-outline" },
  unit: { title: "وحدة", save: "الوحدة", icon: "home-outline" },
  tenant: { title: "مستأجر", save: "المستأجر", icon: "person-outline" },
  contract: {
    title: "عقد إيجار",
    save: "العقد",
    icon: "document-text-outline",
  },
  payment: { title: "دفعة", save: "الدفعة", icon: "wallet-outline" },
  expense: { title: "مصروف", save: "المصروف", icon: "receipt-outline" },
  supplier: { title: "مورد", save: "المورد", icon: "people-outline" },
  maintenance: { title: "طلب صيانة", save: "طلب الصيانة", icon: "construct-outline" },
  invoice: { title: "فاتورة", save: "الفاتورة", icon: "receipt-outline" },
  deposit: { title: "تأمين", save: "التأمين", icon: "shield-checkmark-outline" },
  insurance: { title: "وثيقة تأمين", save: "وثيقة التأمين", icon: "shield-checkmark-outline" },
};

const STATIC_OPTIONS: Record<string, Option[]> = {
  propertyType: [
    { value: "residential", label: "سكني" },
    { value: "commercial", label: "تجاري" },
    { value: "mixed", label: "سكني وتجاري" },
  ],
  unitType: [
    { value: "apartment", label: "شقة" },
    { value: "shop", label: "محل" },
    { value: "villa", label: "فيلا" },
    { value: "office", label: "مكتب" },
  ],
  frequency: [
    { value: "monthly", label: "شهري — كل شهر" },
    { value: "quarterly", label: "ربع سنوي — كل ٣ أشهر" },
    { value: "halfyearly", label: "نصف سنوي — كل ٦ أشهر" },
    { value: "yearly", label: "سنوي — كل ١٢ شهرًا" },
  ],
  method: [
    { value: "bank", label: "حوالة بنكية" },
    { value: "cash", label: "نقدًا" },
    { value: "transfer", label: "تحويل إلكتروني" },
  ],
  category: [
    { value: "maintenance", label: "صيانة" },
    { value: "utilities", label: "خدمات وفواتير" },
    { value: "management", label: "إدارة" },
    { value: "other", label: "أخرى" },
  ],
  priority: [
    { value: "low", label: "منخفضة" },
    { value: "medium", label: "متوسطة" },
    { value: "high", label: "عالية" },
  ],
  maintenanceStatus: [
    { value: "open", label: "مفتوح" },
    { value: "in_progress", label: "قيد التنفيذ" },
    { value: "done", label: "منجز" },
    { value: "cancelled", label: "ملغى" },
  ],
  invoiceStatus: [
    { value: "draft", label: "مسودة" },
    { value: "unpaid", label: "غير مدفوعة" },
    { value: "paid", label: "مدفوعة" },
    { value: "overdue", label: "متأخرة" },
  ],
  depositKind: [
    { value: "security", label: "تأمين مستأجر" },
    { value: "advance", label: "دفعة مقدمة" },
  ],
  depositStatus: [
    { value: "held", label: "محتفظ به" },
    { value: "returned", label: "مُعاد" },
    { value: "applied", label: "مُطبق" },
  ],
};

const DATE_HELPER = "صيغة التاريخ: YYYY-MM-DD، مثال: 2026-12-02";
const FIELDS: Record<EntityKind, FieldDefinition[]> = {
  property: [
    {
      key: "name",
      label: "اسم العقار",
      required: true,
      placeholder: "مثال: عمارة النخيل",
    },
    {
      key: "city",
      label: "المدينة",
      required: true,
      placeholder: "مثال: الرياض",
    },
    {
      key: "district",
      label: "الحي",
      required: true,
      placeholder: "مثال: حي الياسمين",
    },
    {
      key: "type",
      label: "نوع العقار",
      required: true,
      select: "propertyType",
    },
  ],
  unit: [
    {
      key: "propertyId",
      label: "العقار",
      required: true,
      select: "properties",
    },
    {
      key: "name",
      label: "اسم أو رقم الوحدة",
      required: true,
      placeholder: "مثال: شقة ١٠١",
    },
    { key: "type", label: "نوع الوحدة", required: true, select: "unitType" },
  ],
  tenant: [
    {
      key: "name",
      label: "اسم المستأجر",
      required: true,
      placeholder: "الاسم الكامل",
    },
    {
      key: "phone",
      label: "رقم الجوال",
      required: true,
      placeholder: "05xxxxxxxx",
      ltr: true,
      keyboard: "phone-pad",
    },
    {
      key: "email",
      label: "البريد الإلكتروني",
      placeholder: "name@example.com",
      ltr: true,
      keyboard: "email-address",
    },
  ],
  contract: [
    {
      key: "unitId",
      label: "الوحدة",
      required: true,
      select: "units",
      helper:
        "يمكن اختيار أي وحدة؛ تُراجع فترات العقود عند الحفظ لمنع التداخل.",
    },
    { key: "tenantId", label: "المستأجر", required: true, select: "tenants" },
    {
      key: "startDate",
      label: "تاريخ بداية العقد",
      required: true,
      date: true,
      ltr: true,
      helper: DATE_HELPER,
    },
    {
      key: "endDate",
      label: "تاريخ نهاية العقد",
      required: true,
      date: true,
      ltr: true,
      helper: DATE_HELPER,
    },
    {
      key: "rent",
      label: `الإيجار لكل دفعة (${RIYAL})`,
      required: true,
      numeric: true,
      ltr: true,
      keyboard: "decimal-pad",
      helper: "قيمة الدفعة الواحدة بالريال السعودي، وليست إجمالي العقد.",
    },
    {
      key: "frequency",
      label: "دورية سداد الإيجار",
      required: true,
      select: "frequency",
    },
    {
      key: "notes",
      label: "ملاحظات العقد",
      multiline: true,
      placeholder: "شروط أو ملاحظات إضافية (اختياري)",
    },
  ],
  payment: [
    {
      key: "contractId",
      label: "عقد الإيجار",
      required: true,
      select: "contracts",
    },
    {
      key: "amount",
      label: `مبلغ الدفعة (${RIYAL})`,
      required: true,
      numeric: true,
      ltr: true,
      keyboard: "decimal-pad",
      placeholder: "0.00",
    },
    {
      key: "date",
      label: "تاريخ الدفع",
      required: true,
      date: true,
      ltr: true,
      helper: DATE_HELPER,
    },
    { key: "method", label: "طريقة الدفع", required: true, select: "method" },
    {
      key: "note",
      label: "ملاحظات الدفعة",
      multiline: true,
      placeholder: "رقم الحوالة أو ملاحظة (اختياري)",
    },
  ],
  expense: [
    {
      key: "propertyId",
      label: "العقار",
      required: true,
      select: "properties",
    },
    {
      key: "amount",
      label: `مبلغ المصروف (${RIYAL})`,
      required: true,
      numeric: true,
      ltr: true,
      keyboard: "decimal-pad",
      placeholder: "0.00",
    },
    {
      key: "date",
      label: "تاريخ المصروف",
      required: true,
      date: true,
      ltr: true,
      helper: DATE_HELPER,
    },
    {
      key: "category",
      label: "تصنيف المصروف",
      required: true,
      select: "category",
    },
    {
      key: "description",
      label: "وصف المصروف",
      required: true,
      multiline: true,
      placeholder: "مثال: صيانة المكيفات",
    },
    { key: "method", label: "طريقة الدفع", required: true, select: "method" },
  ],
  supplier: [
    { key: "name", label: "اسم المورد", required: true, placeholder: "مثال: مؤسسة الصيانة الحديثة" },
    { key: "phone", label: "رقم الجوال", ltr: true, keyboard: "phone-pad" },
    { key: "email", label: "البريد الإلكتروني", ltr: true, keyboard: "email-address" },
    { key: "category", label: "تخصص المورد", required: true, placeholder: "تكييف، كهرباء، سباكة…" },
    { key: "notes", label: "ملاحظات المورد", multiline: true },
  ],
  maintenance: [
    { key: "propertyId", label: "العقار", required: true, select: "properties" },
    { key: "unitId", label: "الوحدة", select: "units" },
    { key: "supplierId", label: "المورد", select: "suppliers" },
    { key: "invoiceId", label: "الفاتورة المرتبطة", select: "invoices" },
    { key: "title", label: "عنوان الطلب", required: true, placeholder: "مثال: إصلاح تسرب المياه" },
    { key: "description", label: "وصف العطل", required: true, multiline: true },
    { key: "date", label: "تاريخ الطلب", required: true, date: true, ltr: true, helper: DATE_HELPER },
    { key: "amount", label: `التكلفة التقديرية (${RIYAL})`, numeric: true, ltr: true, keyboard: "decimal-pad" },
    { key: "priority", label: "الأولوية", required: true, select: "priority" },
    { key: "status", label: "الحالة", required: true, select: "maintenanceStatus" },
  ],
  invoice: [
    { key: "propertyId", label: "العقار", required: true, select: "properties" },
    { key: "supplierId", label: "المورد", select: "suppliers" },
    { key: "number", label: "رقم الفاتورة", required: true, ltr: true },
    { key: "issueDate", label: "تاريخ الفاتورة", required: true, date: true, ltr: true },
    { key: "dueDate", label: "تاريخ الاستحقاق", required: true, date: true, ltr: true },
    { key: "amount", label: `مبلغ الفاتورة (${RIYAL})`, required: true, numeric: true, ltr: true, keyboard: "decimal-pad" },
    { key: "description", label: "وصف الفاتورة", required: true, multiline: true },
    { key: "paymentDate", label: "تاريخ السداد", date: true, ltr: true },
    { key: "paymentMethod", label: "طريقة السداد", select: "method" },
    { key: "status", label: "حالة الفاتورة", required: true, select: "invoiceStatus" },
  ],
  deposit: [
    { key: "contractId", label: "عقد الإيجار", required: true, select: "contracts" },
    { key: "amount", label: `المبلغ (${RIYAL})`, required: true, numeric: true, ltr: true, keyboard: "decimal-pad" },
    { key: "date", label: "التاريخ", required: true, date: true, ltr: true },
    { key: "kind", label: "النوع", required: true, select: "depositKind" },
    { key: "status", label: "الحالة", required: true, select: "depositStatus" },
    { key: "settledDate", label: "تاريخ الإعادة أو التطبيق", date: true, ltr: true, helper: "يُملأ عند إعادة التأمين أو تطبيقه على الإيجار. إذا تُرك فارغًا يُعتمد تاريخ الاستلام." },
    { key: "note", label: "ملاحظة", multiline: true },
  ],
  insurance: [
    { key: "propertyId", label: "العقار", required: true, select: "properties" },
    { key: "provider", label: "شركة التأمين", required: true, placeholder: "مثال: شركة التعاونية" },
    { key: "policyNumber", label: "رقم الوثيقة", required: true, ltr: true },
    { key: "issueDate", label: "تاريخ الإصدار", required: true, date: true, ltr: true, helper: DATE_HELPER },
    { key: "expiryDate", label: "تاريخ الانتهاء", required: true, date: true, ltr: true, helper: DATE_HELPER },
    { key: "amount", label: `قيمة الوثيقة (${RIYAL})`, required: true, numeric: true, ltr: true, keyboard: "decimal-pad" },
    { key: "notes", label: "ملاحظات الوثيقة", multiline: true },
  ],
};

const EMPTY_MESSAGES: Record<string, string> = {
  properties: "أضف عقارًا أولًا من صفحة العقارات، ثم ارجع لإكمال النموذج.",
  units: "أضف عقارًا ووحدة أولًا من صفحة العقارات، ثم ارجع لإنشاء العقد.",
  tenants: "أضف مستأجرًا أولًا من صفحة المستأجرين، ثم ارجع لإنشاء العقد.",
  contracts: "أضف عقد إيجار أولًا من صفحة العقود، ثم ارجع لتسجيل الدفعة.",
};

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

function parseAmount(value: string): number {
  return Number(
    normalizeDigits(value)
      .replace(/[\s,٬]/g, "")
      .replace(/٫/g, "."),
  );
}

function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function anniversaryEnd(start: string): string {
  const normalized = normalizeDigits(start).trim();
  const date = new Date(
    `${isISODate(normalized) ? normalized : today()}T00:00:00Z`,
  );
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function initialValues(
  kind: EntityKind,
  defaults?: Record<string, unknown>,
  initial?: Record<string, unknown>,
): Values {
  const base: Values = {
    property: { type: "residential" },
    unit: { type: "apartment" },
    tenant: {},
    contract: { startDate: today(), rent: "2500", frequency: "monthly" },
    payment: { date: today(), amount: "", method: "bank" },
    expense: { date: today(), amount: "", category: "maintenance", method: "cash" },
    supplier: { category: "" },
    maintenance: { date: today(), amount: "0", priority: "medium", status: "open" },
    invoice: { issueDate: today(), dueDate: today(), paymentDate: today(), paymentMethod: "bank", status: "unpaid" },
    deposit: { date: today(), kind: "security", status: "held" },
    insurance: { issueDate: today(), expiryDate: today(), amount: "" },
  }[kind];
  for (const field of FIELDS[kind]) {
    const value =
      initial?.[field.key] ?? defaults?.[field.key] ?? base[field.key] ?? "";
    base[field.key] = value == null ? "" : String(value);
  }
  if (kind === "contract" && !base.endDate)
    base.endDate = anniversaryEnd(base.startDate);
  return base;
}

function currency(amount: number): string {
  return `${new Intl.NumberFormat("ar-SA", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount)} ${RIYAL}`;
}

function FieldLabel({
  label,
  required,
}: {
  label: string;
  required?: boolean;
}) {
  return (
    <Text style={styles.label}>
      {label}
      {required ? (
        <Text style={styles.required}> *</Text>
      ) : (
        <Text style={styles.optional}> (اختياري)</Text>
      )}
    </Text>
  );
}

function SelectField({
  field,
  value,
  options,
  onChange,
  disabled,
  emptyMessage,
}: {
  field: FieldDefinition;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled: boolean;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((option) => option.value === value);
  const filtered = options.filter((option) =>
    `${option.label} ${option.detail ?? ""}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );

  return (
    <View style={styles.field}>
      <FieldLabel label={field.label} required={field.required} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${field.label}: ${selected?.label ?? "اختر من القائمة"}`}
        accessibilityState={{
          disabled: disabled || !options.length,
          expanded: open && !disabled,
        }}
        disabled={disabled || !options.length}
        onPress={() => {
          Keyboard.dismiss();
          setQuery("");
          setOpen(true);
        }}
        style={({ pressed }) => [
          styles.select,
          !options.length && styles.disabledInput,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="chevron-down" size={18} color={COLORS.muted} />
        <View style={styles.selectedCopy}>
          <Text
            numberOfLines={1}
            style={[styles.inputText, !selected && styles.placeholder]}
          >
            {selected?.label ?? `اختر ${field.label}`}
          </Text>
          {!!selected?.detail && (
            <Text numberOfLines={1} style={styles.selectedDetail}>
              {selected.detail}
            </Text>
          )}
        </View>
      </Pressable>
      {!options.length && !!emptyMessage && (
        <Text style={styles.emptyHint}>{emptyMessage}</Text>
      )}
      {!!field.helper && <Text style={styles.helper}>{field.helper}</Text>}
      <Modal
        visible={open && !disabled}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.selectorOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            accessibilityLabel="إغلاق قائمة الاختيار"
            accessibilityRole="button"
          />
          <View style={styles.selectorCard} accessibilityViewIsModal>
            <View style={styles.selectorHeader}>
              <Pressable
                accessibilityLabel="إغلاق قائمة الاختيار"
                accessibilityRole="button"
                onPress={() => setOpen(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={22} color={COLORS.teal} />
              </Pressable>
              <Text style={styles.selectorTitle}>اختر {field.label}</Text>
            </View>
            {options.length > 5 && (
              <View style={styles.searchBox}>
                <Ionicons
                  name="search-outline"
                  size={20}
                  color={COLORS.muted}
                />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  accessibilityLabel={`البحث عن ${field.label}`}
                  placeholder="ابحث بالاسم..."
                  placeholderTextColor={COLORS.muted}
                  style={styles.searchInput}
                  autoCorrect={false}
                />
              </View>
            )}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.optionsList}
            >
              {filtered.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label}${option.detail ? `، ${option.detail}` : ""}`}
                  accessibilityState={{ selected: value === option.value }}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    value === option.value && styles.optionSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name={
                      value === option.value
                        ? "checkmark-circle"
                        : "ellipse-outline"
                    }
                    size={22}
                    color={value === option.value ? COLORS.teal : COLORS.border}
                  />
                  <View style={styles.selectedCopy}>
                    <Text style={styles.optionLabel}>{option.label}</Text>
                    {!!option.detail && (
                      <Text style={styles.selectedDetail}>{option.detail}</Text>
                    )}
                  </View>
                </Pressable>
              ))}
              {!filtered.length && (
                <Text style={styles.noResults}>
                  لا توجد نتائج مطابقة. جرّب اسمًا آخر.
                </Text>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

export default function FormModal(props: FormModalProps) {
  if (!props.visible) return null;
  // Remount for a fresh form session, without resetting on equivalent inline props.
  const key = `${props.kind}:${JSON.stringify(props.initial ?? {})}:${JSON.stringify(props.defaults ?? {})}`;
  return <EstateFormModal key={key} {...props} />;
}

function EstateFormModal({
  visible,
  kind,
  initial,
  defaults,
  onClose,
}: FormModalProps) {
  const { state, ready, save, remove } = useEstate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { width } = useWindowDimensions();
  const [values, setValues] = useState<Values>(() =>
    initialValues(kind, defaults, initial),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [attachment, setAttachment] = useState<{ name: string; uri: string } | null>(() =>
    initial?.attachmentName && initial?.attachmentUri
      ? { name: String(initial.attachmentName), uri: String(initial.attachmentUri) }
      : null,
  );
  const bodyRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const savingRef = useRef(false);
  const sessionRef = useRef(0);
  const editing = Boolean(initial?.id);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (error) bodyRef.current?.scrollToEnd({ animated: true });
  }, [error]);

  const options = useMemo<Record<string, Option[]>>(() => {
    const propertyName = (id: string) =>
      state.properties.find((property) => property.id === id)?.name ??
      "عقار غير موجود";
    const unitName = (id: string) => {
      const unit = state.units.find((item) => item.id === id);
      return unit
        ? `${propertyName(unit.propertyId)} / ${unit.name}`
        : "وحدة غير موجودة";
    };
    return {
      ...STATIC_OPTIONS,
      properties: state.properties.map((property) => ({
        value: property.id,
        label: property.name,
        detail: [property.city, property.district].filter(Boolean).join(" · "),
      })),
      units: state.units.map((unit) => {
        const occupied = state.contracts.some(
          (contract) =>
            contract.unitId === unit.id &&
            contract.id !== initial?.id &&
            contract.startDate <= today() &&
            contract.endDate >= today(),
        );
        return {
          value: unit.id,
          label: `${propertyName(unit.propertyId)} / ${unit.name}`,
          detail: occupied
            ? "مرتبط بعقد حالي — يمكن اختيار فترة أخرى"
            : "متاحة حاليًا — تُراجع الفترة عند الحفظ",
        };
      }),
      tenants: state.tenants.map((tenant) => ({
        value: tenant.id,
        label: tenant.name,
        detail: tenant.phone,
      })),
      contracts: state.contracts.map((contract) => ({
        value: contract.id,
        label: `${state.tenants.find((tenant) => tenant.id === contract.tenantId)?.name ?? "مستأجر غير موجود"} — ${unitName(contract.unitId)}`,
        detail: `${contract.startDate} ← ${contract.endDate}`,
      })),
      suppliers: state.suppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.name,
        detail: supplier.category,
      })),
      invoices: state.invoices.map((invoice) => ({
        value: invoice.id,
        label: invoice.number,
        detail: `${invoice.amount} ${RIYAL} · ${invoice.status}`,
      })),
    };
  }, [state, initial?.id]);

  const selectedContract =
    kind === "payment"
      ? state.contracts.find((contract) => contract.id === values.contractId)
      : undefined;
  const balance = selectedContract
    ? getContractBalance(selectedContract, state.payments)
    : undefined;
  const due = balance ? Math.max(0, Number(balance.due) || 0) : 0;

  // Derive an untouched new payment's preset so late data hydration cannot use
  // the previous contract's balance. Editing always retains the entered amount.
  const displayedValues =
    kind === "payment" &&
    !editing &&
    !amountTouched &&
    !values.amount &&
    due > 0
      ? { ...values, amount: String(due) }
      : values;

  const missingReferences = ready
    ? FIELDS[kind].filter(
        (field) =>
          field.required &&
          field.select &&
          EMPTY_MESSAGES[field.select] &&
          !options[field.select]?.length,
      )
    : [];

  function changeField(key: string, value: string) {
    setError("");
    if (key === "amount") setAmountTouched(true);
    if (
      kind === "payment" &&
      key === "contractId" &&
      !editing &&
      values.contractId !== value
    ) {
      setAmountTouched(false);
      setValues((previous) => ({ ...previous, contractId: value, amount: "" }));
    } else {
      setValues((previous) => ({ ...previous, [key]: value }));
    }
  }

  async function handleSave() {
    if (savingRef.current || !ready || missingReferences.length) return;
    setError("");
    const record: Record<string, unknown> = { ...defaults, ...initial };
    for (const field of FIELDS[kind]) {
      let value = (displayedValues[field.key] ?? "").trim();
      if (field.date || field.key === "phone") value = normalizeDigits(value);
      if (field.required && !value) {
        setError(`يرجى إدخال ${field.label}.`);
        return;
      }
      // Optional fields may stay empty (an optional cost of 0 counts as empty).
      if (!field.required && (!value || (field.numeric && parseAmount(value) === 0))) {
        record[field.key] = "";
        continue;
      }
      if (field.numeric) {
        const amount = parseAmount(value);
        if (!Number.isFinite(amount) || amount <= 0) {
          setError(`يرجى إدخال مبلغ صحيح أكبر من صفر في ${field.label}.`);
          return;
        }
        record[field.key] = amount;
      } else {
        if (field.date && !isISODate(value)) {
          setError(`يرجى إدخال ${field.label} كتاريخ صحيح بالصيغة YYYY-MM-DD.`);
          return;
        }
        record[field.key] = value;
      }
    }
    if (kind === "insurance") {
      if (attachment) {
        record.attachmentName = attachment.name;
        record.attachmentUri = attachment.uri;
      } else {
        delete record.attachmentName;
        delete record.attachmentUri;
      }
    }
    savingRef.current = true;
    setSaving(true);
    Keyboard.dismiss();
    const currentSession = sessionRef.current;
    try {
      await save(kind, record);
      if (sessionRef.current === currentSession) onClose();
    } catch (cause: unknown) {
      if (sessionRef.current === currentSession)
        setError(
          cause instanceof Error
            ? cause.message
            : typeof cause === "string"
              ? cause
              : "تعذّر حفظ البيانات. يرجى المحاولة مرة أخرى.",
        );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (savingRef.current || !ready || !editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setError("");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const currentSession = sessionRef.current;
    try {
      await remove(kind, String(initial?.id));
      if (sessionRef.current === currentSession) onClose();
    } catch (cause: unknown) {
      if (sessionRef.current === currentSession) {
        setConfirmDelete(false);
        setError(cause instanceof Error ? cause.message : "تعذّر حذف السجل. حاول مجددًا.");
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  /** Copies the picked file out of the OS cache, which Android may clear at any time. */
  async function keepAttachment(asset: { name: string; uri: string }) {
    const directory = FileSystem.documentDirectory;
    if (!directory) return asset; // Web preview: no app documents folder.
    const folder = `${directory}attachments/`;
    await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
    const safeName = asset.name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(-120);
    const target = `${folder}${Date.now().toString(36)}-${safeName}`;
    await FileSystem.copyAsync({ from: asset.uri, to: target });
    return { name: asset.name, uri: target };
  }

  function close() {
    if (!savingRef.current) onClose();
  }

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={[styles.overlay, { padding: width >= 700 ? 24 : 12 }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="إغلاق النموذج"
          disabled={saving}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إغلاق النموذج"
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={close}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={23} color={COLORS.teal} />
            </Pressable>
            <View style={styles.headingCopy}>
              <Text style={styles.title} accessibilityRole="header">
                {editing ? "تعديل" : "إضافة"} {NAMES[kind].title}
              </Text>
              <Text style={styles.subtitle}>
                أكمل البيانات أدناه لحفظها في سجلاتك
              </Text>
            </View>
            <View style={styles.headingIcon}>
              <Ionicons name={NAMES[kind].icon} size={24} color={COLORS.teal} />
            </View>
          </View>
          <ScrollView
            ref={bodyRef}
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === "ios" ? "interactive" : "on-drag"
            }
          >
            <Text style={styles.requiredHint}>
              الحقول المميزة بـ <Text style={styles.required}>*</Text> مطلوبة
            </Text>
            {!ready && (
              <View style={styles.loading}>
                <ActivityIndicator color={COLORS.teal} />
                <Text style={styles.helper}>جارٍ تحميل السجلات...</Text>
              </View>
            )}
            {FIELDS[kind].map((field) => (
              <React.Fragment key={`${kind}-${field.key}`}>
                {field.select ? (
                  <SelectField
                    field={field}
                    value={values[field.key] ?? ""}
                    options={options[field.select] ?? []}
                    onChange={(value) => changeField(field.key, value)}
                    disabled={saving || !ready}
                    emptyMessage={
                      ready ? EMPTY_MESSAGES[field.select] : undefined
                    }
                  />
                ) : (
                  <View style={styles.field}>
                    <FieldLabel label={field.label} required={field.required} />
                    <TextInput
                      accessibilityLabel={field.label}
                      accessibilityState={{ disabled: saving || !ready }}
                      value={displayedValues[field.key] ?? ""}
                      onChangeText={(value) => changeField(field.key, value)}
                      editable={ready && !saving}
                      placeholder={
                        field.date ? "YYYY-MM-DD" : field.placeholder
                      }
                      placeholderTextColor={COLORS.muted}
                      keyboardType={field.keyboard ?? "default"}
                      autoCapitalize={field.ltr ? "none" : "sentences"}
                      autoCorrect={!field.ltr && !field.select}
                      multiline={field.multiline}
                      textAlign={field.ltr ? "left" : "right"}
                      style={[
                        styles.input,
                        field.ltr && styles.ltrInput,
                        field.multiline && styles.multilineInput,
                        (saving || !ready) && styles.disabledInput,
                      ]}
                    />
                    {!!field.helper && (
                      <Text style={styles.helper}>{field.helper}</Text>
                    )}
                  </View>
                )}
                {kind === "payment" &&
                  field.key === "contractId" &&
                  balance && (
                    <View style={styles.balanceCard}>
                      <View style={styles.balanceRow}>
                        <Text style={styles.balanceValue}>
                          {currency(
                            Math.max(0, Number(balance.remaining) || 0),
                          )}
                        </Text>
                        <Text style={styles.balanceLabel}>
                          المتبقي من كامل العقد
                        </Text>
                      </View>
                      <View style={styles.balanceDivider} />
                      <View style={styles.balanceRow}>
                        <Text style={[styles.balanceValue, styles.dueValue]}>
                          {currency(due)}
                        </Text>
                        <Text style={styles.balanceLabel}>
                          المستحق غير المدفوع حتى اليوم
                        </Text>
                      </View>
                      <Text style={styles.balanceHint}>
                        {due > 0
                          ? "يمكن تعديل المبلغ لتسجيل دفعة جزئية أو دفعة مقدمة."
                          : "لا توجد مبالغ مستحقة غير مدفوعة اليوم. يمكنك تسجيل دفعة مقدمة."}
                      </Text>
                    </View>
                  )}
              </React.Fragment>
            ))}
            {kind === "insurance" && (
              <View style={styles.field}>
                <FieldLabel label="مرفق الوثيقة" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="اختيار مرفق وثيقة التأمين"
                  disabled={saving || !ready}
                  onPress={async () => {
                    const result = await DocumentPicker.getDocumentAsync({
                      type: ["application/pdf", "image/*"],
                      copyToCacheDirectory: true,
                      multiple: false,
                    });
                    if (result.canceled || !result.assets[0]) return;
                    try {
                      setAttachment(await keepAttachment({ name: result.assets[0].name, uri: result.assets[0].uri }));
                    } catch {
                      setError("تعذّر نسخ المرفق إلى مستندات التطبيق. حاول مجددًا أو اختر ملفًا آخر.");
                    }
                  }}
                  style={[styles.select, (saving || !ready) && styles.disabledInput]}
                >
                  <Ionicons name="attach-outline" size={20} color={COLORS.teal} />
                  <Text style={styles.inputText}>{attachment?.name ?? "اختر PDF أو صورة"}</Text>
                </Pressable>
                {!!attachment && <Pressable onPress={() => setAttachment(null)}><Text style={styles.helper}>إزالة المرفق</Text></Pressable>}
                <Text style={styles.helper}>يُنسخ الملف إلى مستندات التطبيق على هذا الجهاز ولا يُرفع إلى خادم. النسخة الاحتياطية تحفظ اسمه ومساره فقط، لا الملف نفسه.</Text>
              </View>
            )}
            {!!error && (
              <View
                style={styles.errorBox}
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={21}
                  color={COLORS.error}
                />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </ScrollView>
          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`حفظ ${NAMES[kind].save}`}
              accessibilityState={{
                disabled: saving || !ready || missingReferences.length > 0,
                busy: saving,
              }}
              disabled={saving || !ready || missingReferences.length > 0}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveButton,
                (saving || !ready || missingReferences.length > 0) &&
                  styles.disabledButton,
                pressed && styles.pressed,
              ]}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Ionicons name="checkmark-outline" size={22} color="#FFFFFF" />
              )}
              <Text style={styles.saveText}>
                {saving ? "جارٍ الحفظ..." : `حفظ ${NAMES[kind].save}`}
              </Text>
            </Pressable>
            {editing && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={confirmDelete ? `تأكيد حذف ${NAMES[kind].save}` : `حذف ${NAMES[kind].save}`}
                disabled={saving || !ready}
                onPress={handleDelete}
                style={({ pressed }) => [
                  styles.cancelButton,
                  confirmDelete && styles.deleteConfirm,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.cancelText, styles.deleteText, confirmDelete && styles.deleteConfirmText]}>
                  {confirmDelete ? "اضغط للتأكيد" : "حذف"}
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إلغاء وإغلاق النموذج"
              disabled={saving}
              onPress={close}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.cancelText}>إلغاء</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  deleteText: { color: "#B42318" },
  deleteConfirm: { backgroundColor: "#B42318", borderColor: "#B42318" },
  deleteConfirmText: { color: "#FFFFFF" },
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(12, 35, 32, 0.46)",
  },
  card: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "94%",
    flexShrink: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: "#FCFDF9",
  },
  headingCopy: { flex: 1 },
  title: {
    fontFamily: "CairoBold",
    fontSize: 21,
    lineHeight: 34,
    color: COLORS.teal,
    textAlign: "right",
    writingDirection: "rtl",
  },
  subtitle: {
    fontFamily: "Cairo",
    fontSize: 11,
    lineHeight: 21,
    color: COLORS.muted,
    textAlign: "right",
    writingDirection: "rtl",
  },
  headingIcon: {
    height: 48,
    width: 48,
    borderRadius: 15,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: COLORS.background,
  },
  body: { flexShrink: 1 },
  bodyContent: { padding: 22, paddingBottom: 26 },
  requiredHint: {
    fontFamily: "Cairo",
    fontSize: 11,
    color: COLORS.muted,
    textAlign: "right",
    writingDirection: "rtl",
    marginBottom: 18,
  },
  field: { marginBottom: 19 },
  label: {
    fontFamily: "CairoBold",
    fontSize: 13,
    lineHeight: 24,
    color: COLORS.text,
    textAlign: "right",
    writingDirection: "rtl",
    marginBottom: 8,
  },
  required: { color: COLORS.error },
  optional: { fontFamily: "Cairo", color: COLORS.muted, fontSize: 11 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 15,
    paddingVertical: 11,
    fontFamily: "Cairo",
    fontSize: 14,
    color: COLORS.text,
    textAlign: "right",
    writingDirection: "rtl",
  },
  ltrInput: { writingDirection: "ltr", textAlign: "left" },
  multilineInput: { minHeight: 104, textAlignVertical: "top" },
  disabledInput: { backgroundColor: COLORS.background, opacity: 0.7 },
  inputText: {
    fontFamily: "Cairo",
    fontSize: 14,
    color: COLORS.text,
    textAlign: "right",
    writingDirection: "rtl",
  },
  placeholder: { color: COLORS.muted },
  helper: {
    fontFamily: "Cairo",
    fontSize: 11,
    lineHeight: 21,
    color: COLORS.muted,
    marginTop: 5,
    textAlign: "right",
    writingDirection: "rtl",
  },
  emptyHint: {
    fontFamily: "Cairo",
    fontSize: 12,
    lineHeight: 23,
    color: COLORS.error,
    marginTop: 7,
    textAlign: "right",
    writingDirection: "rtl",
  },
  select: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  selectedCopy: { flex: 1 },
  selectedDetail: {
    fontFamily: "Cairo",
    fontSize: 11,
    lineHeight: 21,
    color: COLORS.muted,
    textAlign: "right",
    writingDirection: "rtl",
  },
  selectorOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(12, 35, 32, 0.55)",
  },
  selectorCard: {
    width: "100%",
    maxWidth: 540,
    maxHeight: "80%",
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  selectorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  selectorTitle: {
    flex: 1,
    fontFamily: "CairoBold",
    fontSize: 18,
    color: COLORS.teal,
    textAlign: "right",
    writingDirection: "rtl",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    margin: 16,
    paddingHorizontal: 13,
    backgroundColor: COLORS.background,
  },
  searchInput: {
    flex: 1,
    minHeight: 50,
    paddingVertical: 10,
    fontFamily: "Cairo",
    fontSize: 13,
    textAlign: "right",
    writingDirection: "rtl",
    color: COLORS.text,
  },
  optionsList: { padding: 12, gap: 7 },
  option: {
    minHeight: 54,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  optionSelected: { backgroundColor: "#EDF7EF", borderColor: COLORS.mint },
  optionLabel: {
    fontFamily: "Cairo",
    fontSize: 14,
    color: COLORS.text,
    textAlign: "right",
    writingDirection: "rtl",
  },
  noResults: {
    fontFamily: "Cairo",
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: 24,
  },
  balanceCard: {
    backgroundColor: "#EFF7F0",
    borderWidth: 1,
    borderColor: "#D7EBDD",
    borderRadius: 14,
    padding: 16,
    marginTop: -3,
    marginBottom: 21,
  },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  balanceLabel: {
    flex: 1,
    fontFamily: "Cairo",
    fontSize: 12,
    color: COLORS.teal,
    textAlign: "right",
    writingDirection: "rtl",
  },
  balanceValue: { fontFamily: "CairoBold", fontSize: 16, color: COLORS.teal },
  dueValue: { fontSize: 18 },
  balanceDivider: { height: 1, backgroundColor: "#D7EBDD", marginVertical: 10 },
  balanceHint: {
    fontFamily: "Cairo",
    fontSize: 10,
    lineHeight: 20,
    color: COLORS.muted,
    textAlign: "right",
    writingDirection: "rtl",
    marginTop: 9,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
    paddingBottom: 18,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFF3F0",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F3DCD7",
    marginTop: 3,
  },
  errorText: {
    flex: 1,
    fontFamily: "Cairo",
    fontSize: 12,
    lineHeight: 24,
    color: COLORS.error,
    textAlign: "right",
    writingDirection: "rtl",
  },
  footer: {
    padding: 18,
    paddingHorizontal: 22,
    gap: 10,
    flexDirection: "row-reverse",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: "#FCFDF9",
  },
  saveButton: {
    flex: 1,
    minHeight: 52,
    flexDirection: "row-reverse",
    gap: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.teal,
    borderRadius: 13,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  saveText: {
    fontFamily: "CairoBold",
    fontSize: 14,
    color: "#FFFFFF",
    writingDirection: "rtl",
  },
  cancelButton: {
    minWidth: 80,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 16,
  },
  cancelText: { fontFamily: "CairoBold", fontSize: 13, color: COLORS.muted },
  disabledButton: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
});
