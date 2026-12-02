import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import {
  formatDate,
  formatMoney,
  getMetrics,
  getMonthlySeries,
  today,
  type EntityKind,
  type Expense,
  type Payment,
} from "@/lib/estate";
import { useEstate } from "@/lib/estate-context";
import FormModal from "@/components/estate/forms";
import { Badge, Button, C, Card, Empty, PageHeader, Screen, T } from "@/components/estate/ui";

type Segment = "reports" | "payments" | "expenses";
type Period = "month" | "previous" | "year" | "custom";
type DateRange = { start: string; end: string };
type FormState = {
  kind: EntityKind;
  initial?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
};
type IconName = React.ComponentProps<typeof Ionicons>["name"];
type MonthlySeries = ReturnType<typeof getMonthlySeries>;

const SEGMENTS: { id: Segment; label: string }[] = [
  { id: "reports", label: "التقارير" },
  { id: "payments", label: "الدفعات" },
  { id: "expenses", label: "المصروفات" },
];
const PERIODS: { id: Period; label: string }[] = [
  { id: "month", label: "هذا الشهر" },
  { id: "previous", label: "الشهر الماضي" },
  { id: "year", label: "هذا العام" },
  { id: "custom", label: "فترة مخصصة" },
];
const PAYMENT_METHODS: Record<Payment["method"], string> = {
  bank: "إيداع بنكي",
  cash: "نقدًا",
  transfer: "تحويل",
};
const EXPENSE_CATEGORIES: Record<Expense["category"], { label: string; icon: IconName }> = {
  maintenance: { label: "صيانة", icon: "construct-outline" },
  utilities: { label: "خدمات وفواتير", icon: "flash-outline" },
  management: { label: "إدارة", icon: "briefcase-outline" },
  other: { label: "أخرى", icon: "receipt-outline" },
};
const TERRACOTTA_BG = "#F4E5DE";
const TERRACOTTA = "#B87760";

/** Check the actual Gregorian calendar, including leap years, without date rollover. */
function validISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || year > 9999 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = month === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
  return day >= 1 && day <= days;
}

function presetRange(period: Exclude<Period, "custom">, asOf: string): DateRange {
  const [year, month] = asOf.split("-").map(Number);
  if (period === "year") return { start: `${year}-01-01`, end: asOf };
  if (period === "month") return { start: `${asOf.slice(0, 7)}-01`, end: asOf };
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;
  const prefix = `${previousYear}-${String(previousMonth).padStart(2, "0")}`;
  const lastDay = new Date(year, month - 1, 0).getDate();
  return { start: `${prefix}-01`, end: `${prefix}-${String(lastDay).padStart(2, "0")}` };
}

function FilterChip({ label, selected, onPress }: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
    >
      <T bold style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</T>
    </Pressable>
  );
}

function Amount({ value, color = C.text, large = false }: {
  value: number;
  color?: string;
  large?: boolean;
}) {
  return (
    <T
      bold
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.65}
      accessibilityLabel={`${formatMoney(value)} ريال سعودي`}
      style={[styles.amount, large && styles.largeAmount, { color }]}
    >
      {formatMoney(value)} <T style={[styles.currency, { color }]}>ر.س</T>
    </T>
  );
}

function RecordRow({ icon, title, subtitle, detail, amount, date, expense = false, tag, onPress }: {
  icon: IconName;
  title: string;
  subtitle: string;
  detail?: string;
  amount: number;
  date: string;
  expense?: boolean;
  tag: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`تعديل ${expense ? "مصروف" : "دفعة"}: ${title}، ${formatMoney(amount)} ريال سعودي، ${formatDate(date)}، ${subtitle}`}
      accessibilityHint="يفتح نموذج تعديل السجل"
      onPress={onPress}
      style={({ pressed }) => [styles.record, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <View style={[styles.recordIcon, { backgroundColor: expense ? TERRACOTTA_BG : "#EAF5E8" }]}>
          <Ionicons name={icon} size={22} color={expense ? TERRACOTTA : C.teal} />
        </View>
        <View style={styles.flex}>
          <T bold numberOfLines={1}>{title}</T>
          <T style={styles.small} numberOfLines={2}>{subtitle}</T>
        </View>
        <Ionicons name="create-outline" size={19} color={C.muted} />
      </View>
      <View style={[styles.row, styles.recordBottom]}>
        <View style={styles.flex}>
          <Amount value={amount} color={expense ? C.red : C.teal} />
          <T style={styles.small}>{formatDate(date)}</T>
        </View>
        <Badge tone={expense ? "neutral" : "green"}>{tag}</Badge>
      </View>
      {detail ? <T numberOfLines={2} style={styles.recordNote}>{detail}</T> : null}
    </Pressable>
  );
}

function niceStep(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  const normalized = value / power;
  return (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * power;
}

function axisLabel(value: number): string {
  if (value >= 1_000_000) return `${formatMoney(value / 1_000_000)}م`;
  if (value >= 1_000) return `${formatMoney(value / 1_000)}ألف`;
  return formatMoney(value);
}

function MonthlyChart({ series, propertyName }: { series: MonthlySeries; propertyName: string }) {
  const hasActivity = series.some((point) => point.income > 0 || point.expenses > 0);
  const maximum = Math.max(1, ...series.flatMap((point) => [point.income, point.expenses]));
  const step = niceStep(maximum / 4);
  const ceiling = step * 4;
  const width = 420;
  const height = 224;
  const left = 52;
  const right = 10;
  const top = 16;
  const bottom = 42;
  const plotHeight = height - top - bottom;
  const groupWidth = (width - left - right) / Math.max(1, series.length);
  const barWidth = Math.min(14, groupWidth * 0.23);
  const baseline = height - bottom;
  const chartDescription = series.map((point) => (
    `${point.month}: إيرادات ${formatMoney(point.income)} ريال سعودي، مصروفات ${formatMoney(point.expenses)} ريال سعودي`
  )).join("؛ ");

  return (
    <Card style={styles.chartCard}>
      <T bold style={styles.cardTitle}>حركة السيولة</T>
      <T style={styles.small}>آخر ٦ أشهر · جميع الفترات</T>
      <T style={styles.chartScope}>{propertyName} · لا يتأثر بفلتر التاريخ</T>
      <View style={[styles.row, styles.legend]}>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: C.mint }]} /><T style={styles.small}>الإيرادات</T></View>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: TERRACOTTA }]} /><T style={styles.small}>المصروفات</T></View>
        <T style={[styles.small, styles.legendUnit]}>ر.س</T>
      </View>
      {hasActivity ? (
        <View accessible accessibilityRole="image" accessibilityLabel={`مخطط شهري للعقار: ${propertyName}. ${chartDescription}`}>
          <Svg width="100%" height={224} viewBox={`0 0 ${width} ${height}`} accessible={false}>
            {Array.from({ length: 5 }, (_, index) => {
              const value = step * index;
              const y = baseline - (value / ceiling) * plotHeight;
              return (
                <React.Fragment key={`tick-${index}`}>
                  <Line x1={left} x2={width - right} y1={y} y2={y} stroke={C.border} strokeWidth={1} strokeDasharray={index === 0 ? undefined : "3 5"} />
                  <SvgText x={left - 8} y={y + 4} textAnchor="end" fill={C.muted} fontSize={10} fontFamily="Cairo">{axisLabel(value)}</SvgText>
                </React.Fragment>
              );
            })}
            {series.map((point, index) => {
              const x = left + groupWidth * index + groupWidth / 2;
              const incomeHeight = (point.income / ceiling) * plotHeight;
              const expenseHeight = (point.expenses / ceiling) * plotHeight;
              return (
                <React.Fragment key={point.month}>
                  <Rect x={x - barWidth - 2} y={baseline - incomeHeight} width={barWidth} height={incomeHeight} rx={3} fill={C.mint} />
                  <Rect x={x + 2} y={baseline - expenseHeight} width={barWidth} height={expenseHeight} rx={3} fill={TERRACOTTA} />
                  <SvgText x={x} y={baseline + 24} textAnchor="middle" fill={C.muted} fontSize={9} fontFamily="Cairo">{point.label}</SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
      ) : (
        <View style={styles.chartEmpty}>
          <Ionicons name="bar-chart-outline" size={32} color={C.muted} />
          <T bold>لا توجد حركة خلال آخر ٦ أشهر</T>
          <T style={styles.small}>تظهر الأعمدة عند تسجيل دفعات أو مصروفات لهذا العقار.</T>
        </View>
      )}
      <T style={styles.chartFootnote}>الأشهر من الأقدم إلى الأحدث · المبالغ بالريال السعودي</T>
    </Card>
  );
}

export default function FinanceScreen() {
  const { state, ready, error } = useEstate();
  const [segment, setSegment] = useState<Segment>("reports");
  const [period, setPeriod] = useState<Period>("month");
  const [selectedPropertyId, setPropertyId] = useState("all");
  const [asOf, setAsOf] = useState(today);
  const [customStart, setCustomStart] = useState(() => `${today().slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);
  const [form, setForm] = useState<FormState | null>(null);

  // Refresh a long-open screen after midnight and when the app returns to the foreground.
  useEffect(() => {
    const refresh = () => setAsOf(today());
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") refresh();
    });
    const timer = setInterval(refresh, 60_000);
    return () => { subscription.remove(); clearInterval(timer); };
  }, []);

  // A removed or unavailable selection behaves as "all" without a state-reset effect.
  const selectedProperty = state.properties.find((property) => property.id === selectedPropertyId);
  const propertyId = selectedProperty?.id ?? "all";

  const startError = period === "custom" && !validISODate(customStart)
    ? "أدخل تاريخ بداية حقيقيًا بصيغة YYYY-MM-DD."
    : "";
  const endError = period === "custom" && !validISODate(customEnd)
    ? "أدخل تاريخ نهاية حقيقيًا بصيغة YYYY-MM-DD."
    : "";
  const orderError = period === "custom" && !startError && !endError && customStart > customEnd
    ? "يجب أن تكون النهاية بعد البداية أو في اليوم نفسه."
    : "";
  const range: DateRange | null = period === "custom"
    ? (startError || endError || orderError ? null : { start: customStart, end: customEnd })
    : presetRange(period, asOf);
  const start = range?.start;
  const end = range?.end;
  const propertyName = selectedProperty?.name ?? "جميع العقارات";

  const metrics = ready && !error && start && end
    ? getMetrics(state, start, end, propertyId, asOf)
    : null;
  // Overdue rent and occupancy are today's snapshot, never the selected cash-flow period.
  const snapshot = ready && !error
    ? getMetrics(state, asOf, asOf, propertyId, asOf)
    : null;
  // Re-evaluate on the midnight refresh too; this chart deliberately ignores the period filter.
  const series = ready && !error ? getMonthlySeries(state, 6, propertyId) : [];
  const lookup = {
    contracts: new Map(state.contracts.map((contract) => [contract.id, contract])),
    units: new Map(state.units.map((unit) => [unit.id, unit])),
    tenants: new Map(state.tenants.map((tenant) => [tenant.id, tenant])),
    properties: new Map(state.properties.map((property) => [property.id, property])),
  };

  const payments = !start || !end ? [] : state.payments
    .filter((payment) => {
      const contract = lookup.contracts.get(payment.contractId);
      const unit = contract ? lookup.units.get(contract.unitId) : undefined;
      return !!unit && (propertyId === "all" || unit.propertyId === propertyId)
        && payment.date >= start && payment.date <= end;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const expenses = !start || !end ? [] : state.expenses
    .filter((expense) => (propertyId === "all" || expense.propertyId === propertyId)
      && expense.date >= start && expense.date <= end)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const propertyReports = !ready || error || !start || !end ? [] : state.properties
    .filter((property) => propertyId === "all" || property.id === propertyId)
    .map((property) => ({ property, metrics: getMetrics(state, start, end, property.id, asOf) }));

  const openAdd = (kind: "payment" | "expense" = segment === "expenses" ? "expense" : "payment") => {
    const defaults: Record<string, unknown> = { date: asOf };
    if (propertyId !== "all") {
      // The shared form can scope its contract choices to the selected property.
      defaults.propertyId = propertyId;
      if (kind === "payment") {
        const candidates = state.contracts.filter((contract) => lookup.units.get(contract.unitId)?.propertyId === propertyId);
        if (candidates.length === 1) defaults.contractId = candidates[0].id;
      }
    }
    setForm({ kind, defaults });
  };
  const editPayment = (payment: Payment) => setForm({ kind: "payment", initial: payment as unknown as Record<string, unknown> });
  const editExpense = (expense: Expense) => setForm({ kind: "expense", initial: expense as unknown as Record<string, unknown> });

  const reportContent = metrics && snapshot ? (
    <>
      <View style={styles.netCard}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <T style={styles.netLabel}>صافي التدفق النقدي</T>
            <Amount value={metrics.net} color={C.white} large />
          </View>
          <View style={styles.netIcon}>
            <Ionicons name="wallet-outline" size={27} color={C.mint} />
          </View>
        </View>
        <View style={styles.netDivider} />
        <T style={styles.netFootnote}>إيرادات محصّلة − مصروفات مسجلة</T>
      </View>
      <View style={[styles.row, styles.summaryRow]}>
        <View style={[styles.metricCard, styles.incomeCard]}>
          <Ionicons name="arrow-down-outline" size={20} color={C.teal} />
          <T style={styles.metricLabel}>الإيرادات المحصّلة</T>
          <Amount value={metrics.income} color={C.teal} />
          <T style={styles.metricNote}>{payments.length} دفعة في الفترة</T>
        </View>
        <View style={[styles.metricCard, styles.expenseCard]}>
          <Ionicons name="arrow-up-outline" size={20} color={C.red} />
          <T style={styles.metricLabel}>المصروفات</T>
          <Amount value={metrics.expenses} color={C.red} />
          <T style={styles.metricNote}>{expenses.length} مصروف في الفترة</T>
        </View>
      </View>
      <Card style={styles.snapshotCard}>
        <View style={styles.row}>
          <View style={styles.arrearsIcon}><Ionicons name="time-outline" size={22} color={C.amber} /></View>
          <View style={styles.flex}>
            <T bold>المتأخرات الإيجارية</T>
            <T style={styles.small}>حتى {formatDate(asOf)}</T>
          </View>
        </View>
        <Amount value={snapshot.overdue} color={C.amber} />
        <T style={styles.snapshotNote}>أقساط فات موعدها ولم تُحصّل · مستقلة عن فترة التقرير</T>
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={styles.flex}>
            <T bold style={styles.occupancyTitle}>الإشغال اليوم</T>
            <T style={styles.small}>{snapshot.occupied} من {snapshot.totalUnits} وحدة</T>
          </View>
          <T bold style={styles.occupancyValue}>{snapshot.totalUnits ? `${Math.round(snapshot.occupancy)}٪` : "—"}</T>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="نسبة إشغال الوحدات اليوم"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(snapshot.occupancy), text: `${snapshot.occupied} من ${snapshot.totalUnits} وحدة` }}
          style={styles.progressTrack}
        >
          <View style={[styles.progressFill, { width: `${Math.max(0, Math.min(100, snapshot.occupancy))}%` }]} />
        </View>
      </Card>
      <MonthlyChart series={series} propertyName={propertyName} />
      <View style={styles.sectionHeader}>
        <T bold style={styles.sectionTitle}>التقرير حسب العقار</T>
        <T style={styles.small}>اضغط على العقار لتصفية النتائج</T>
      </View>
      {propertyReports.length ? propertyReports.map(({ property, metrics: item }) => (
        <Pressable
          key={property.id}
          accessibilityRole="button"
          accessibilityLabel={`تصفية التقرير حسب ${property.name}، صافي ${formatMoney(item.net)} ريال سعودي`}
          accessibilityState={{ selected: propertyId === property.id }}
          onPress={() => setPropertyId(property.id)}
          style={({ pressed }) => [styles.propertyReport, pressed && styles.pressed]}
        >
          <View style={styles.row}>
            <View style={styles.propertyIcon}><Ionicons name="business-outline" size={21} color={C.teal} /></View>
            <View style={styles.flex}>
              <T bold numberOfLines={1}>{property.name}</T>
              <T style={styles.small}>{property.city} · {property.district}</T>
            </View>
            <Ionicons name="filter-outline" size={19} color={C.muted} />
          </View>
          <View style={[styles.row, styles.propertyBreakdown]}>
            <View style={styles.breakdownCell}><T style={styles.small}>الإيرادات</T><T bold style={styles.breakdownIncome}>{formatMoney(item.income)} ر.س</T></View>
            <View style={styles.breakdownCell}><T style={styles.small}>المصروفات</T><T bold style={styles.breakdownExpense}>{formatMoney(item.expenses)} ر.س</T></View>
          </View>
          <View style={[styles.row, styles.propertyNet]}>
            <T style={styles.small}>الصافي</T>
            <T bold style={[styles.propertyNetAmount, { color: item.net < 0 ? C.red : C.teal }]}>{formatMoney(item.net)} ر.س</T>
          </View>
        </Pressable>
      )) : (
        <Empty title="تبدأ الصورة المالية بعقارك الأول" description="أضف عقارًا من شاشة العقارات، ثم سجّل دفعاته ومصروفاته هنا." />
      )}
    </>
  ) : null;

  return (
    <Screen scroll={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <PageHeader
          title="المالية"
          subtitle="كل ريال، في مكانه."
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={segment === "expenses" ? "إضافة مصروف" : "إضافة دفعة"}
              accessibilityState={{ disabled: !ready || !!error }}
              disabled={!ready || !!error}
              onPress={() => openAdd()}
              style={({ pressed }) => [styles.addButton, (!ready || !!error) && styles.disabled, pressed && styles.pressed]}
            >
              <Ionicons name="add" size={26} color={C.white} />
            </Pressable>
          }
        />
        <View style={styles.segments}>
          {SEGMENTS.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: segment === item.id }}
              onPress={() => setSegment(item.id)}
              style={({ pressed }) => [styles.segment, segment === item.id && styles.segmentSelected, pressed && styles.pressed]}
            >
              <T bold style={[styles.segmentText, segment === item.id && styles.segmentTextSelected]}>{item.label}</T>
            </Pressable>
          ))}
        </View>
        {!ready ? (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={C.teal} />
            <T style={styles.small}>جارٍ تحميل السجلات المالية…</T>
          </View>
        ) : error ? (
          <Card style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={30} color={C.red} />
            <T bold>تعذّر تحميل البيانات المالية</T>
            <T style={styles.errorText}>{String(error)}</T>
            <T style={styles.small}>لم تُعرض أرقام بديلة. راجع حالة البيانات في الإعدادات.</T>
          </Card>
        ) : (
          <>
            <Card style={styles.filters}>
              <View style={styles.filterHeading}>
                <Ionicons name="options-outline" size={18} color={C.teal} />
                <T bold style={styles.filterTitle}>الفترة والعقار</T>
              </View>
              <View style={styles.periods}>
                {PERIODS.map((item) => (
                  <FilterChip key={item.id} label={item.label} selected={period === item.id} onPress={() => setPeriod(item.id)} />
                ))}
              </View>
              {period === "custom" ? (
                <View style={styles.customDates}>
                  <T style={styles.dateHint}>تواريخ ميلادية بصيغة YYYY-MM-DD</T>
                  <View style={[styles.row, styles.dateFields]}>
                    <View style={styles.flex}>
                      <T style={styles.dateLabel}>من تاريخ</T>
                      <TextInput
                        value={customStart}
                        onChangeText={setCustomStart}
                        accessibilityLabel="بداية الفترة، بصيغة YYYY-MM-DD"
                        placeholder={`${asOf.slice(0, 7)}-01`}
                        placeholderTextColor={C.muted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={10}
                        style={[styles.dateInput, !!startError && styles.invalidInput]}
                      />
                      {!!startError && <T accessibilityLiveRegion="polite" style={styles.inlineError}>{startError}</T>}
                    </View>
                    <View style={styles.flex}>
                      <T style={styles.dateLabel}>إلى تاريخ</T>
                      <TextInput
                        value={customEnd}
                        onChangeText={setCustomEnd}
                        accessibilityLabel="نهاية الفترة، بصيغة YYYY-MM-DD"
                        placeholder={asOf}
                        placeholderTextColor={C.muted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={10}
                        style={[styles.dateInput, (!!endError || !!orderError) && styles.invalidInput]}
                      />
                      {!!endError && <T accessibilityLiveRegion="polite" style={styles.inlineError}>{endError}</T>}
                    </View>
                  </View>
                  {!!orderError && <T accessibilityLiveRegion="polite" style={styles.inlineError}>{orderError}</T>}
                </View>
              ) : null}
              <View style={styles.filterDivider} />
              <T style={styles.dateLabel}>العقار</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.propertyChips}>
                <FilterChip label="جميع العقارات" selected={propertyId === "all"} onPress={() => setPropertyId("all")} />
                {state.properties.map((property) => (
                  <FilterChip key={property.id} label={property.name} selected={propertyId === property.id} onPress={() => setPropertyId(property.id)} />
                ))}
              </ScrollView>
            </Card>
            {range ? (
              <View style={styles.periodCaption}>
                <T style={styles.periodCaptionText}>{formatDate(range.start)} — {formatDate(range.end)}</T>
                <T style={styles.cashNote}>أساس نقدي · حسب تاريخ الدفعة أو المصروف · يشمل يومَي البداية والنهاية</T>
              </View>
            ) : (
              <Card style={styles.validationCard}>
                <T bold style={styles.errorText}>راجع تواريخ الفترة</T>
                <T style={styles.small}>التقرير والقوائم متوقفة حتى تُدخل فترة صحيحة؛ لم يُستخدم نطاق بديل.</T>
              </Card>
            )}
            {range && segment === "reports" ? reportContent : null}
            {range && segment === "payments" ? (
              <>
                <View style={styles.listHeading}>
                  <View style={styles.flex}><T bold style={styles.sectionTitle}>الدفعات المحصّلة</T><T style={styles.small}>{payments.length} دفعة · {propertyName}</T></View>
                  <Button label="إضافة دفعة" onPress={() => openAdd("payment")} />
                </View>
                {metrics && <Card style={styles.listTotal}><T style={styles.small}>إجمالي الدفعات في الفترة</T><Amount value={metrics.income} color={C.teal} /></Card>}
                {payments.length ? payments.map((payment) => {
                  const contract = lookup.contracts.get(payment.contractId);
                  const unit = contract ? lookup.units.get(contract.unitId) : undefined;
                  const tenant = contract ? lookup.tenants.get(contract.tenantId) : undefined;
                  const property = unit ? lookup.properties.get(unit.propertyId) : undefined;
                  return <RecordRow key={payment.id} icon="arrow-down-outline" title={tenant?.name ?? "دفعة إيجارية"} subtitle={[property?.name, unit?.name].filter(Boolean).join(" · ")} detail={payment.note} amount={payment.amount} date={payment.date} tag={PAYMENT_METHODS[payment.method]} onPress={() => editPayment(payment)} />;
                }) : <Empty title="لا توجد دفعات في هذه الفترة" description="جرّب تغيير الفترة أو العقار، أو سجّل دفعة جديدة." action={<Button label="تسجيل دفعة" onPress={() => openAdd("payment")} />} />}
              </>
            ) : null}
            {range && segment === "expenses" ? (
              <>
                <View style={styles.listHeading}>
                  <View style={styles.flex}><T bold style={styles.sectionTitle}>المصروفات المسجلة</T><T style={styles.small}>{expenses.length} مصروف · {propertyName}</T></View>
                  <Button label="إضافة مصروف" onPress={() => openAdd("expense")} />
                </View>
                {metrics && <Card style={styles.listTotal}><T style={styles.small}>إجمالي المصروفات في الفترة</T><Amount value={metrics.expenses} color={C.red} /></Card>}
                {expenses.length ? expenses.map((expense) => {
                  const category = EXPENSE_CATEGORIES[expense.category];
                  return <RecordRow key={expense.id} icon={category.icon} title={expense.description || category.label} subtitle={lookup.properties.get(expense.propertyId)?.name ?? "عقار غير متاح"} amount={expense.amount} date={expense.date} tag={category.label} expense onPress={() => editExpense(expense)} />;
                }) : <Empty title="لا توجد مصروفات في هذه الفترة" description="كل تكلفة تستحق أن تُسجّل. أضف مصروفًا أو غيّر الفلاتر." action={<Button label="تسجيل مصروف" onPress={() => openAdd("expense")} />} />}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
      {form && <FormModal visible kind={form.kind} initial={form.initial} defaults={form.defaults} onClose={() => setForm(null)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 120 },
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.68 },
  disabled: { opacity: 0.35 },
  small: { fontSize: 11, lineHeight: 20, color: C.muted, textAlign: "right" },
  addButton: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.teal, alignItems: "center", justifyContent: "center" },
  segments: { flexDirection: "row-reverse", backgroundColor: "#E9EDE6", borderRadius: 16, padding: 5, gap: 4, marginBottom: 18 },
  segment: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  segmentSelected: { backgroundColor: C.white, shadowColor: C.teal, shadowOpacity: 0.06, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segmentText: { fontSize: 13, color: C.muted },
  segmentTextSelected: { color: C.teal },
  filters: { padding: 14, borderRadius: 18 },
  filterHeading: { flexDirection: "row-reverse", alignItems: "center", gap: 7, marginBottom: 10 },
  filterTitle: { fontSize: 12 },
  periods: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 7 },
  chip: { minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: C.border, borderRadius: 11, backgroundColor: C.white },
  chipSelected: { backgroundColor: C.teal, borderColor: C.teal },
  chipText: { fontSize: 11, lineHeight: 21, color: C.muted },
  chipTextSelected: { color: C.white },
  filterDivider: { height: 1, backgroundColor: C.border, marginVertical: 12 },
  propertyChips: { flexDirection: "row-reverse", gap: 7, flexGrow: 1, paddingVertical: 4 },
  customDates: { marginTop: 12 },
  dateHint: { fontSize: 10, color: C.muted, marginBottom: 5 },
  dateFields: { alignItems: "flex-start", gap: 10 },
  dateLabel: { fontSize: 11, marginBottom: 4, color: C.muted },
  dateInput: { minHeight: 48, borderWidth: 1, borderColor: C.border, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 10, backgroundColor: C.bg, color: C.text, fontFamily: "Cairo", fontSize: 12, textAlign: "left", writingDirection: "ltr" },
  invalidInput: { borderColor: C.red, backgroundColor: "#FFF8F5" },
  inlineError: { fontSize: 10, lineHeight: 18, color: C.red, marginTop: 5 },
  periodCaption: { marginTop: 13, marginBottom: 17, gap: 2 },
  periodCaptionText: { color: C.text, fontSize: 11, lineHeight: 21 },
  cashNote: { fontSize: 10, lineHeight: 19, color: C.muted },
  amount: { fontSize: 23, lineHeight: 37, textAlign: "right", writingDirection: "rtl" },
  largeAmount: { fontSize: 34, lineHeight: 54 },
  currency: { fontSize: 11, lineHeight: 22 },
  netCard: { backgroundColor: C.teal, borderRadius: 22, padding: 20 },
  netLabel: { fontSize: 12, color: "#DDECE0" },
  netIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: "#29524B", justifyContent: "center", alignItems: "center" },
  netDivider: { height: 1, backgroundColor: "#39615A", marginTop: 12, marginBottom: 9 },
  netFootnote: { fontSize: 10, color: "#D0E3D4", lineHeight: 20 },
  summaryRow: { marginTop: 12, alignItems: "stretch", gap: 12 },
  metricCard: { flex: 1, minWidth: 0, borderRadius: 18, padding: 15, alignItems: "flex-end" },
  incomeCard: { backgroundColor: C.mint },
  expenseCard: { backgroundColor: TERRACOTTA_BG },
  metricLabel: { fontSize: 11, color: C.text, marginTop: 8 },
  metricNote: { fontSize: 10, color: "#5E6F65", lineHeight: 20 },
  snapshotCard: { marginTop: 14, padding: 17 },
  arrearsIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: C.amberBg, alignItems: "center", justifyContent: "center" },
  snapshotNote: { fontSize: 10, lineHeight: 20, color: C.amber },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 14 },
  occupancyTitle: { fontSize: 12 },
  occupancyValue: { color: C.teal, fontSize: 20 },
  progressTrack: { height: 6, borderRadius: 4, backgroundColor: "#EDF1E9", marginTop: 10, overflow: "hidden", alignItems: "flex-end" },
  progressFill: { height: 6, borderRadius: 4, backgroundColor: C.mint },
  chartCard: { marginTop: 17, padding: 16 },
  cardTitle: { fontSize: 16 },
  chartScope: { fontSize: 10, lineHeight: 19, color: C.muted },
  legend: { marginTop: 13, marginBottom: 3, flexWrap: "wrap" },
  legendItem: { flexDirection: "row-reverse", gap: 5, alignItems: "center" },
  legendDot: { width: 9, height: 9, borderRadius: 3 },
  legendUnit: { marginRight: "auto" },
  chartFootnote: { fontSize: 9, lineHeight: 18, color: C.muted },
  chartEmpty: { minHeight: 180, justifyContent: "center", alignItems: "center", gap: 8 },
  sectionHeader: { marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 16, lineHeight: 28 },
  propertyReport: { padding: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 18, marginBottom: 10 },
  propertyIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: "#EDF3E9", alignItems: "center", justifyContent: "center" },
  propertyBreakdown: { marginTop: 14, alignItems: "flex-start" },
  breakdownCell: { flex: 1, minWidth: 0 },
  breakdownIncome: { color: C.teal, fontSize: 12 },
  breakdownExpense: { color: C.red, fontSize: 12 },
  propertyNet: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10, marginTop: 10, justifyContent: "space-between" },
  propertyNetAmount: { fontSize: 14 },
  listHeading: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 13 },
  listTotal: { padding: 15, marginBottom: 13 },
  record: { padding: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 18, marginBottom: 11, minHeight: 48 },
  recordIcon: { width: 43, height: 43, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  recordBottom: { marginTop: 11, alignItems: "center" },
  recordNote: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8, marginTop: 10, fontSize: 11, lineHeight: 20, color: C.muted },
  loading: { minHeight: 230, alignItems: "center", justifyContent: "center", gap: 14 },
  errorCard: { gap: 8, alignItems: "flex-end" },
  errorText: { color: C.red, fontSize: 12 },
  validationCard: { marginTop: 14, backgroundColor: "#FFF8F5", borderColor: "#EDD2C8", gap: 5 },
});
