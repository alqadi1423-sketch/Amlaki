export type Property = {
  id: string;
  name: string;
  city: string;
  district: string;
  type: "residential" | "commercial" | "mixed";
};
export type Unit = {
  id: string;
  propertyId: string;
  name: string;
  type: "apartment" | "shop" | "villa" | "office";
};
export type Tenant = { id: string; name: string; phone: string; email: string };
export type Contract = {
  id: string;
  unitId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  rent: number;
  frequency: "monthly" | "quarterly" | "halfyearly" | "yearly";
  notes: string;
};
export type Payment = {
  id: string;
  contractId: string;
  amount: number;
  date: string;
  method: "bank" | "cash" | "transfer";
  note: string;
};
export type Expense = {
  id: string;
  propertyId: string;
  amount: number;
  date: string;
  category: "maintenance" | "utilities" | "management" | "other";
  description: string;
  method: "bank" | "cash" | "transfer";
};
export type Supplier = { id: string; name: string; phone: string; email: string; category: string; notes: string };
export type Maintenance = {
  id: string; propertyId: string; unitId: string; supplierId: string; invoiceId: string; title: string;
  description: string; date: string; amount: number;
  priority: "low" | "medium" | "high";
  status: "open" | "in_progress" | "done" | "cancelled";
};
export type Invoice = {
  id: string; propertyId: string; supplierId: string; number: string;
  issueDate: string; dueDate: string; amount: number; description: string;
  paymentDate: string; paymentMethod: "bank" | "cash" | "transfer";
  status: "draft" | "unpaid" | "paid" | "overdue";
  approvedAt?: string;
  approvedBy?: string;
};
export type Deposit = {
  id: string; contractId: string; amount: number; date: string;
  kind: "security" | "advance"; status: "held" | "returned" | "applied"; note: string;
  /** Date the deposit was returned or applied; required unless status is held. */
  settledDate?: string;
};
export type InsuranceDocument = {
  id: string; propertyId: string; provider: string; policyNumber: string;
  issueDate: string; expiryDate: string; amount: number; notes: string;
  attachmentName?: string; attachmentUri?: string;
};
export type Activity = {
  id: string;
  at: string;
  action: "create" | "update" | "delete" | "reset" | "restore";
  entity: string;
  entityId: string;
  summary: string;
};
export type EstateState = {
  properties: Property[];
  units: Unit[];
  tenants: Tenant[];
  contracts: Contract[];
  payments: Payment[];
  expenses: Expense[];
  suppliers: Supplier[];
  maintenances: Maintenance[];
  invoices: Invoice[];
  deposits: Deposit[];
  insurances: InsuranceDocument[];
  activities: Activity[];
  isDemo: boolean;
};
export type EntityKind =
  | "property"
  | "unit"
  | "tenant"
  | "contract"
  | "payment"
  | "expense"
  | "supplier"
  | "maintenance"
  | "invoice"
  | "deposit"
  | "insurance";
export type OperationsKind = "supplier" | "maintenance" | "invoice" | "deposit" | "insurance";
export type AnyEntityKind = EntityKind;
export type EstateRecord =
  | Property
  | Unit
  | Tenant
  | Contract
  | Payment
  | Expense;
export type OperationsRecord = Supplier | Maintenance | Invoice | Deposit | InsuranceDocument;
export type Installment = {
  date: string;
  amount: number;
  paid: number;
  remaining: number;
};
export type ContractBalance = {
  total: number;
  paid: number;
  remaining: number;
  due: number;
  overdue: number;
  nextDate: string | null;
  installments: Installment[];
};
export type EstateMetrics = {
  income: number;
  expenses: number;
  net: number;
  due: number;
  overdue: number;
  occupied: number;
  totalUnits: number;
  occupancy: number;
  collectionRate: number;
};

const FREQUENCY_MONTHS: Record<Contract["frequency"], number> = {
  monthly: 1,
  quarterly: 3,
  halfyearly: 6,
  yearly: 12,
};
const COLLECTIONS = {
  property: "properties",
  unit: "units",
  tenant: "tenants",
  contract: "contracts",
  payment: "payments",
  expense: "expenses",
  supplier: "suppliers",
  maintenance: "maintenances",
  invoice: "invoices",
  deposit: "deposits",
  insurance: "insurances",
} as const;
const cents = (amount: number) => Math.round(amount * 100);
const money = (amountInCents: number) => amountInCents / 100;
const pad = (value: number, width = 2) => String(value).padStart(width, "0");
const iso = (year: number, month: number, day: number) =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
const daysInMonth = (year: number, month: number) => {
  if (month === 2)
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
};

/** ISO Gregorian calendar dates, not UTC timestamps. */
export function today(): string {
  const now = new Date();
  return iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const [year, month, day] = value.split("-").map(Number);
  return (
    year >= 1 &&
    year <= 9999 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

function requireDate(value: unknown, label: string): string {
  const trimmed = typeof value === "string" ? value.trim() : value;
  if (!isISODate(trimmed))
    throw new Error(`أدخل ${label} صحيحاً بصيغة YYYY-MM-DD، مثل 2026-12-01.`);
  return trimmed;
}

/** Offset from the ORIGINAL date, so Jan 31 -> Feb 28 -> Mar 31 (no drift). */
function addMonths(date: string, offset: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const index = year * 12 + month - 1 + offset;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (((index % 12) + 12) % 12) + 1;
  return iso(
    targetYear,
    targetMonth,
    Math.min(day, daysInMonth(targetYear, targetMonth)),
  );
}

/**
 * Saudi riyal sign (Unicode U+20C1). The bundled Cairo fonts carry the
 * official SAMA glyph for it (see scripts/add-riyal-glyph.py). Write it
 * after the number with a space, e.g. `${formatMoney(x)} ${RIYAL}`, so it
 * shows to the left of the numeral as SAMA's usage rules require.
 */
export const RIYAL = "\u20C1";

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(
    value,
  );
}

export function formatDate(value: string): string {
  if (!isISODate(value)) return "تاريخ غير صالح";
  // UTC rendering avoids moving a calendar date in a negative local time zone.
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function emptyState(): EstateState {
  return {
    properties: [],
    units: [],
    tenants: [],
    contracts: [],
    payments: [],
    expenses: [],
    suppliers: [],
    maintenances: [],
    invoices: [],
    deposits: [],
    insurances: [],
    activities: [],
    isDemo: false,
  };
}

/**
 * Allocates receipts dated on/before asOf FIFO to the entire contract schedule.
 * Due includes today; overdue excludes today. Remaining includes future rent.
 * nextDate is the earliest unpaid installment strictly after asOf (or null).
 * All accounting uses integer halalas internally.
 */
export function getContractBalance(
  contract: Contract,
  payments: Payment[],
  asOf = today(),
): ContractBalance {
  requireDate(asOf, "تاريخ الحساب");
  requireDate(contract.startDate, "بداية العقد");
  requireDate(contract.endDate, "نهاية العقد");
  const interval = FREQUENCY_MONTHS[contract.frequency];
  if (!interval || contract.endDate < contract.startDate)
    throw new Error("راجع مدة العقد ودورية الإيجار.");
  const installmentCents = cents(contract.rent);
  let available = payments
    .filter(
      (payment) => payment.contractId === contract.id && payment.date <= asOf,
    )
    .reduce((sum, payment) => sum + cents(payment.amount), 0);
  const installments: Installment[] = [];
  let totalCents = 0;
  let paidCents = 0;
  let dueCents = 0;
  let overdueCents = 0;
  let nextDate: string | null = null;
  const [startYear, startMonth] = contract.startDate.split("-").map(Number);
  const [endYear, endMonth] = contract.endDate.split("-").map(Number);
  const maximumIndex = Math.floor(
    ((endYear - startYear) * 12 + endMonth - startMonth) / interval,
  );
  for (let index = 0; index <= maximumIndex; index += 1) {
    const date = addMonths(contract.startDate, index * interval);
    if (date > contract.endDate) break;
    const allocated = Math.min(installmentCents, Math.max(0, available));
    const remaining = installmentCents - allocated;
    available -= allocated;
    totalCents += installmentCents;
    paidCents += allocated;
    if (date <= asOf) dueCents += remaining;
    if (date < asOf) overdueCents += remaining;
    if (date > asOf && remaining > 0 && nextDate === null) nextDate = date;
    installments.push({
      date,
      amount: money(installmentCents),
      paid: money(allocated),
      remaining: money(remaining),
    });
  }
  return {
    total: money(totalCents),
    paid: money(paidCents),
    remaining: money(totalCents - paidCents),
    due: money(dueCents),
    overdue: money(overdueCents),
    nextDate,
    installments,
  };
}

export function getActiveContract(
  unitId: string,
  state: EstateState,
  asOf = today(),
): Contract | undefined {
  requireDate(asOf, "تاريخ الإشغال");
  return state.contracts.find(
    (contract) =>
      contract.unitId === unitId &&
      contract.startDate <= asOf &&
      contract.endDate >= asOf,
  );
}

/**
 * Cash income/expenses follow the inclusive reporting period, by receipt/expense
 * date. Due, overdue, occupancy and collectionRate are an independent snapshot
 * through asOf, including expired contracts with arrears. Percentages are 0–100.
 * collectionRate = allocated paid on installments due through asOf / scheduled
 * rent due through asOf; prepayments for future installments do not inflate it.
 */
export function getMetrics(
  state: EstateState,
  start: string,
  end: string,
  propertyId = "all",
  asOf = today(),
): EstateMetrics {
  requireDate(start, "بداية الفترة");
  requireDate(end, "نهاية الفترة");
  requireDate(asOf, "تاريخ الحساب");
  if (end < start)
    throw new Error("يجب أن تكون نهاية الفترة بعد بدايتها أو في اليوم نفسه.");
  const units = state.units.filter(
    (unit) => propertyId === "all" || unit.propertyId === propertyId,
  );
  const unitIds = new Set(units.map((unit) => unit.id));
  const contracts = state.contracts.filter((contract) =>
    unitIds.has(contract.unitId),
  );
  const contractIds = new Set(contracts.map((contract) => contract.id));
  const incomeCents = state.payments
    .filter(
      (payment) =>
        contractIds.has(payment.contractId) &&
        payment.date >= start &&
        payment.date <= end,
    )
    .reduce((sum, payment) => sum + cents(payment.amount), 0);
  const expenseCents = state.expenses
    .filter(
      (expense) =>
        (propertyId === "all" || expense.propertyId === propertyId) &&
        expense.date >= start &&
        expense.date <= end,
    )
    .reduce((sum, expense) => sum + cents(expense.amount), 0);
  // Approved (non-draft) supplier invoices are expensed on their issue date,
  // matching the ledger, so the dashboard and trial balance agree.
  const invoiceCents = state.invoices
    .filter(
      (invoice) =>
        invoice.status !== "draft" &&
        (propertyId === "all" || invoice.propertyId === propertyId) &&
        invoice.issueDate >= start &&
        invoice.issueDate <= end,
    )
    .reduce((sum, invoice) => sum + cents(invoice.amount), 0);
  // Deposits applied to rent become rental income on their settlement date.
  const appliedDepositCents = state.deposits
    .filter(
      (deposit) =>
        deposit.status === "applied" &&
        contractIds.has(deposit.contractId) &&
        (deposit.settledDate ?? deposit.date) >= start &&
        (deposit.settledDate ?? deposit.date) <= end,
    )
    .reduce((sum, deposit) => sum + cents(deposit.amount), 0);
  const totalIncomeCents = incomeCents + appliedDepositCents;
  const totalExpenseCents = expenseCents + invoiceCents;
  let dueCents = 0;
  let overdueCents = 0;
  let scheduledCents = 0;
  let collectedCents = 0;
  for (const contract of contracts) {
    const balance = getContractBalance(contract, state.payments, asOf);
    dueCents += cents(balance.due);
    overdueCents += cents(balance.overdue);
    for (const installment of balance.installments) {
      if (installment.date <= asOf) {
        scheduledCents += cents(installment.amount);
        collectedCents += cents(installment.paid);
      }
    }
  }
  const occupied = units.filter((unit) =>
    getActiveContract(unit.id, state, asOf),
  ).length;
  return {
    income: money(totalIncomeCents),
    expenses: money(totalExpenseCents),
    net: money(totalIncomeCents - totalExpenseCents),
    due: money(dueCents),
    overdue: money(overdueCents),
    occupied,
    totalUnits: units.length,
    occupancy: units.length ? (occupied / units.length) * 100 : 0,
    collectionRate: scheduledCents
      ? (collectedCents / scheduledCents) * 100
      : 0,
  };
}

export function getMonthlySeries(
  state: EstateState,
  months = 6,
  propertyId = "all",
): { label: string; income: number; expenses: number; month: string }[] {
  if (!Number.isInteger(months) || months < 1 || months > 120)
    throw new Error("اختر عدداً من الأشهر بين 1 و120.");
  const current = `${today().slice(0, 7)}-01`;
  return Array.from({ length: months }, (_, index) => {
    const start = addMonths(current, index - months + 1);
    const [year, month] = start.split("-").map(Number);
    const end = iso(year, month, daysInMonth(year, month));
    const { income, expenses } = getMetrics(state, start, end, propertyId);
    const label = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${start}T12:00:00Z`));
    return { label, income, expenses, month: start.slice(0, 7) };
  });
}

/** Fictional, explicitly marked demo data; dates move with the local month. */
export function createDemoState(): EstateState {
  const currentMonth = `${today().slice(0, 7)}-01`;
  const month = (offset: number, day = 1) => {
    const first = addMonths(currentMonth, offset);
    const [year, value] = first.split("-").map(Number);
    return iso(year, value, Math.min(day, daysInMonth(year, value)));
  };
  const state = emptyState();
  state.isDemo = true;
  state.properties = [
    {
      id: "p1",
      name: "عمارة النخيل",
      city: "الرياض",
      district: "النخيل",
      type: "residential",
    },
    {
      id: "p2",
      name: "مجمع الياسمين",
      city: "الرياض",
      district: "الياسمين",
      type: "mixed",
    },
    {
      id: "p3",
      name: "مركز الروضة",
      city: "جدة",
      district: "الروضة",
      type: "commercial",
    },
    {
      id: "p4",
      name: "فلل الشاطئ",
      city: "الدمام",
      district: "الشاطئ",
      type: "residential",
    },
  ];
  state.units = [
    { id: "u1", propertyId: "p1", name: "شقة 101", type: "apartment" },
    { id: "u2", propertyId: "p1", name: "شقة 102", type: "apartment" },
    { id: "u3", propertyId: "p1", name: "شقة 201", type: "apartment" },
    { id: "u4", propertyId: "p2", name: "شقة 11", type: "apartment" },
    { id: "u5", propertyId: "p2", name: "شقة 12", type: "apartment" },
    { id: "u6", propertyId: "p2", name: "محل 1", type: "shop" },
    { id: "u7", propertyId: "p3", name: "مكتب 301", type: "office" },
    { id: "u8", propertyId: "p3", name: "محل 2", type: "shop" },
    { id: "u9", propertyId: "p3", name: "مكتب 302", type: "office" },
    { id: "u10", propertyId: "p4", name: "فيلا أ", type: "villa" },
    { id: "u11", propertyId: "p4", name: "فيلا ب", type: "villa" },
    { id: "u12", propertyId: "p4", name: "فيلا ج", type: "villa" },
  ];
  const names = [
    "أحمد العتيبي",
    "سارة القحطاني",
    "خالد الدوسري",
    "نورة السبيعي",
    "محمد الشهري",
    "عبدالله الغامدي",
    "مؤسسة المدار",
    "شركة آفاق",
    "فهد الحربي",
  ];
  state.tenants = names.map((name, index) => ({
    id: `t${index + 1}`,
    name,
    phone: `05010000${pad(index + 1)}`,
    email: `tenant${index + 1}@example.com`,
  }));
  const occupiedUnits = [
    "u1",
    "u2",
    "u3",
    "u4",
    "u6",
    "u10",
    "u7",
    "u8",
    "u11",
  ];
  const rents = [2300, 2700, 3200, 2100, 3600, 4800, 9000, 10500, 22000];
  state.contracts = occupiedUnits.map((unitId, index) => ({
    id: `c${index + 1}`,
    unitId,
    tenantId: `t${index + 1}`,
    startDate: month(-5),
    endDate: month(6, 31),
    rent: rents[index],
    frequency: index < 6 ? "monthly" : index < 8 ? "quarterly" : "halfyearly",
    notes: "عقد تجريبي للتعرّف على التطبيق — بيانات غير حقيقية",
  }));
  for (const [index, contract] of state.contracts.entries()) {
    const balance = getContractBalance(contract, [], today());
    for (const installment of balance.installments.filter(
      (item) => item.date <= today(),
    )) {
      const isCurrent =
        installment.date.slice(0, 7) === currentMonth.slice(0, 7);
      const isPrevious = installment.date.slice(0, 7) === month(-1).slice(0, 7);
      let amount = installment.amount;
      if (isCurrent)
        amount =
          index === 0 || index === 3 ? amount : index === 1 ? amount / 2 : 0;
      if (isPrevious && index === 2) amount = 0;
      if (isPrevious && index === 5) amount /= 2;
      if (index === 7 && installment.date === month(-2)) amount /= 2;
      if (!amount) continue;
      state.payments.push({
        id: `receipt-${state.payments.length + 1}`,
        contractId: contract.id,
        amount,
        date: isCurrent ? month(0) : `${installment.date.slice(0, 7)}-05`,
        method: index % 3 === 0 ? "transfer" : "bank",
        note: "إيصال تجريبي",
      });
    }
  }
  for (let offset = -5; offset <= 0; offset += 1) {
    for (const [index, property] of state.properties.entries()) {
      state.expenses.push({
        id: `expense-${state.expenses.length + 1}`,
        propertyId: property.id,
        amount: [450, 650, 850, 500][index],
        date: month(offset, offset === 0 ? 1 : 10),
        category: index % 2 === 0 ? "utilities" : "management",
        description: "مصروف تشغيلي تجريبي",
        method: "bank",
      });
    }
  }
  state.expenses.push({
    id: "expense-repair",
    propertyId: "p1",
    amount: 1650,
    date: month(0),
    category: "maintenance",
    description: "صيانة مضخة المياه — مثال تجريبي",
    method: "cash",
  });
  return state;
}

function text(
  value: unknown,
  label: string,
  max = 120,
  optional = false,
): string {
  if (optional && (value === undefined || value === "")) return "";
  if (typeof value !== "string") throw new Error(`أدخل ${label} كنص صحيح.`);
  const result = value.trim();
  if ((!optional && !result) || result.length > max)
    throw new Error(
      `أدخل ${label}${optional ? "" : " غير فارغ"} بحد أقصى ${max} حرفاً.`,
    );
  return result;
}
function identifier(value: unknown, label = "معرّف السجل"): string {
  const result = text(value, label, 128);
  if (!/^[A-Za-z0-9_-]+$/.test(result))
    throw new Error(
      `${label} غير صالح. استخدم السجل من القائمة أو أنشئ سجلاً جديداً.`,
    );
  return result;
}
function positiveAmount(value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > 1_000_000_000
  ) {
    throw new Error(`أدخل ${label} موجباً لا يتجاوز 1,000,000,000 ريال.`);
  }
  const rounded = money(cents(value));
  if (rounded <= 0 || value !== rounded)
    throw new Error(`${label} يقبل منزلتين عشريتين فقط. مثال: 1250.50.`);
  return rounded;
}
function choice<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): T {
  if (typeof value !== "string" || !allowed.includes(value.trim() as T))
    throw new Error(`اختر ${label} من الخيارات المتاحة.`);
  return value.trim() as T;
}
function reference<T extends { id: string }>(
  value: unknown,
  records: T[],
  label: string,
): string {
  const id = identifier(value, `معرّف ${label}`);
  if (!records.some((record) => record.id === id))
    throw new Error(`اختر ${label} موجوداً أولاً، أو أضفه قبل حفظ هذا السجل.`);
  return id;
}
function newId(kind: AnyEntityKind, state: EstateState): string {
  const records: { id: string }[] = state[COLLECTIONS[kind]];
  let id: string;
  do {
    id = `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
  } while (records.some((record) => record.id === id));
  return id;
}

/** Pure validated upsert; whitelists fields, never mutates the supplied state. */
export function saveRecord(
  state: EstateState,
  kind: AnyEntityKind,
  record: Record<string, unknown>,
): EstateState {
  if (!Object.prototype.hasOwnProperty.call(COLLECTIONS, kind))
    throw new Error("نوع السجل غير صالح. أعد فتح نموذج الإضافة.");
  if (!record || typeof record !== "object" || Array.isArray(record))
    throw new Error("بيانات السجل غير صالحة. راجع النموذج ثم حاول مجدداً.");
  const id =
    record.id === undefined ? newId(kind, state) : identifier(record.id);
  let normalized: EstateRecord | OperationsRecord;
  switch (kind) {
    case "property":
      normalized = {
        id,
        name: text(record.name, "اسم العقار"),
        city: text(record.city, "المدينة"),
        district: text(record.district, "الحي"),
        type: choice(
          record.type,
          ["residential", "commercial", "mixed"],
          "نوع العقار",
        ),
      };
      break;
    case "unit":
      normalized = {
        id,
        propertyId: reference(record.propertyId, state.properties, "العقار"),
        name: text(record.name, "اسم الوحدة"),
        type: choice(
          record.type,
          ["apartment", "shop", "villa", "office"],
          "نوع الوحدة",
        ),
      };
      break;
    case "tenant": {
      const phone = text(record.phone, "رقم الجوال", 30);
      const digits = phone.replace(/[\s()-]/g, "");
      if (!/^\+?\d{7,15}$/.test(digits))
        throw new Error(
          "أدخل رقم جوال صحيحاً من 7 إلى 15 رقماً، ويمكن إضافة رمز الدولة +966.",
        );
      const email = text(record.email, "البريد الإلكتروني", 254, true);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        throw new Error(
          "أدخل بريداً صحيحاً مثل name@example.com أو اتركه فارغاً.",
        );
      normalized = {
        id,
        name: text(record.name, "اسم المستأجر"),
        phone,
        email,
      };
      break;
    }
    case "contract": {
      const unitId = reference(record.unitId, state.units, "الوحدة");
      const startDate = requireDate(record.startDate, "بداية العقد");
      const endDate = requireDate(record.endDate, "نهاية العقد");
      if (endDate < startDate)
        throw new Error("يجب أن تكون نهاية العقد بعد بدايته أو في اليوم نفسه.");
      if (
        state.contracts.some(
          (contract) =>
            contract.id !== id &&
            contract.unitId === unitId &&
            contract.startDate <= endDate &&
            contract.endDate >= startDate,
        )
      ) {
        throw new Error(
          "يوجد عقد آخر لهذه الوحدة خلال المدة المختارة. عدّل تواريخ العقد حتى لا تتداخل، بما فيها يوم البداية والنهاية.",
        );
      }
      const contract: Contract = {
        id,
        unitId,
        tenantId: reference(record.tenantId, state.tenants, "المستأجر"),
        startDate,
        endDate,
        rent: positiveAmount(record.rent, "قيمة الدفعة"),
        frequency: choice(
          record.frequency,
          ["monthly", "quarterly", "halfyearly", "yearly"],
          "دورية الإيجار",
        ),
        notes: text(record.notes, "ملاحظات العقد", 2000, true),
      };
      const totalPaid = state.payments
        .filter((payment) => payment.contractId === id)
        .reduce((sum, payment) => sum + cents(payment.amount), 0);
      if (
        totalPaid > cents(getContractBalance(contract, [], "9999-12-31").total)
      )
        throw new Error(
          "إجمالي الإيصالات المسجلة يتجاوز قيمة العقد الجديدة. راجع قيمة الدفعة والمدة أو عدّل الإيصالات أولاً.",
        );
      normalized = contract;
      break;
    }
    case "payment": {
      const contractId = reference(record.contractId, state.contracts, "العقد");
      const amount = positiveAmount(record.amount, "مبلغ الإيصال");
      const contract = state.contracts.find((item) => item.id === contractId)!;
      const existing = state.payments.filter(
        (payment) => payment.id !== id && payment.contractId === contractId,
      );
      const remaining = getContractBalance(
        contract,
        existing,
        "9999-12-31",
      ).remaining;
      if (cents(amount) > cents(remaining))
        throw new Error(
          `مبلغ الإيصال يتجاوز المتبقي من كامل العقد (${formatMoney(remaining)} ريال). أدخل مبلغاً لا يتجاوز المتبقي.`,
        );
      normalized = {
        id,
        contractId,
        amount,
        date: requireDate(record.date, "الإيصال"),
        method: choice(
          record.method,
          ["bank", "cash", "transfer"],
          "طريقة الدفع",
        ),
        note: text(record.note, "ملاحظة الإيصال", 2000, true),
      };
      break;
    }
    case "expense":
      normalized = {
        id,
        propertyId: reference(record.propertyId, state.properties, "العقار"),
        amount: positiveAmount(record.amount, "مبلغ المصروف"),
        date: requireDate(record.date, "المصروف"),
        category: choice(
          record.category,
          ["maintenance", "utilities", "management", "other"],
          "تصنيف المصروف",
        ),
        description: text(record.description, "وصف المصروف", 1000),
        // Legacy expenses had no method and were always posted to cash.
        method: choice(record.method ?? "cash", ["bank", "cash", "transfer"], "طريقة الدفع"),
      };
      break;
    case "supplier":
      normalized = {
        id,
        name: text(record.name, "اسم المورد"),
        phone: text(record.phone, "رقم الجوال", 30, true),
        email: text(record.email, "البريد الإلكتروني", 254, true),
        category: text(record.category, "تخصص المورد", 100),
        notes: text(record.notes, "ملاحظات المورد", 2000, true),
      };
      break;
    case "maintenance":
      normalized = {
        id,
        propertyId: reference(record.propertyId, state.properties, "العقار"),
        unitId: record.unitId ? reference(record.unitId, state.units, "الوحدة") : "",
        supplierId: record.supplierId ? reference(record.supplierId, state.suppliers, "المورد") : "",
        invoiceId: record.invoiceId ? reference(record.invoiceId, state.invoices, "الفاتورة") : "",
        title: text(record.title, "عنوان طلب الصيانة"),
        description: text(record.description, "وصف العطل", 1000),
        date: requireDate(record.date, "تاريخ طلب الصيانة"),
        amount: record.amount === undefined || record.amount === "" ? 0 : positiveAmount(record.amount, "التكلفة التقديرية"),
        priority: choice(record.priority, ["low", "medium", "high"], "الأولوية"),
        status: choice(record.status, ["open", "in_progress", "done", "cancelled"], "حالة الطلب"),
      };
      break;
    case "invoice":
      {
      const approvedAt = record.approvedAt ? requireDate(record.approvedAt, "تاريخ اعتماد الفاتورة") : undefined;
      const approvedBy = record.approvedBy ? text(record.approvedBy, "اسم معتمد الفاتورة", 120) : undefined;
      const status = choice(record.status, ["draft", "unpaid", "paid", "overdue"], "حالة الفاتورة");
      normalized = {
        id,
        propertyId: reference(record.propertyId, state.properties, "العقار"),
        supplierId: record.supplierId ? reference(record.supplierId, state.suppliers, "المورد") : "",
        number: text(record.number, "رقم الفاتورة"),
        issueDate: requireDate(record.issueDate, "تاريخ الفاتورة"),
        dueDate: requireDate(record.dueDate, "تاريخ الاستحقاق"),
        amount: positiveAmount(record.amount, "مبلغ الفاتورة"),
        description: text(record.description, "وصف الفاتورة", 1000),
        paymentDate: record.paymentDate ? requireDate(record.paymentDate, "تاريخ السداد") : requireDate(record.dueDate, "تاريخ الاستحقاق"),
        paymentMethod: choice(record.paymentMethod ?? "bank", ["bank", "cash", "transfer"], "طريقة السداد"),
        status,
        ...(approvedAt ? { approvedAt } : {}),
        ...(approvedBy ? { approvedBy } : {}),
      };
      break;
      }
    case "deposit": {
      const date = requireDate(record.date, "تاريخ التأمين");
      const status = choice(record.status, ["held", "returned", "applied"], "حالة التأمين");
      // Legacy settled deposits without a settlement date fall back to the receipt date.
      const settledDate =
        status === "held"
          ? undefined
          : record.settledDate
            ? requireDate(record.settledDate, "تاريخ الإعادة أو التطبيق")
            : date;
      if (settledDate && settledDate < date)
        throw new Error("يجب أن يكون تاريخ الإعادة أو التطبيق بعد تاريخ استلام التأمين أو في اليوم نفسه.");
      normalized = {
        id,
        contractId: reference(record.contractId, state.contracts, "العقد"),
        amount: positiveAmount(record.amount, "مبلغ التأمين"),
        date,
        kind: choice(record.kind, ["security", "advance"], "نوع التأمين"),
        status,
        note: text(record.note, "ملاحظة التأمين", 2000, true),
        ...(settledDate ? { settledDate } : {}),
      };
      break;
    }
    case "insurance": {
      const issueDate = requireDate(record.issueDate, "تاريخ إصدار الوثيقة");
      const expiryDate = requireDate(record.expiryDate, "تاريخ انتهاء الوثيقة");
      if (expiryDate < issueDate)
        throw new Error("يجب أن يكون انتهاء وثيقة التأمين بعد إصدارها أو في اليوم نفسه.");
      normalized = {
        id,
        propertyId: reference(record.propertyId, state.properties, "العقار"),
        provider: text(record.provider, "شركة التأمين"),
        policyNumber: text(record.policyNumber, "رقم الوثيقة"),
        issueDate,
        expiryDate,
        amount: positiveAmount(record.amount, "قيمة الوثيقة"),
        notes: text(record.notes, "ملاحظات الوثيقة", 2000, true),
        ...(record.attachmentName ? { attachmentName: text(record.attachmentName, "اسم مرفق الوثيقة", 255) } : {}),
        ...(record.attachmentUri ? { attachmentUri: text(record.attachmentUri, "مرجع مرفق الوثيقة", 2048) } : {}),
      };
      break;
    }
  }
  const key = COLLECTIONS[kind];
  const records = state[key] as Array<{ id: string }>;
  const exists = records.some((item) => item.id === id);
  const next = exists
    ? records.map((item) => (item.id === id ? normalized : item))
    : [...records, normalized];
  return { ...state, [key]: next };
}

/** Records that still point at a record and block its deletion. */
const DEPENDENTS: Partial<Record<EntityKind, { kind: EntityKind; field: string; label: string }[]>> = {
  property: [
    { kind: "unit", field: "propertyId", label: "وحدات" },
    { kind: "expense", field: "propertyId", label: "مصروفات" },
    { kind: "maintenance", field: "propertyId", label: "طلبات صيانة" },
    { kind: "invoice", field: "propertyId", label: "فواتير" },
    { kind: "insurance", field: "propertyId", label: "وثائق تأمين" },
  ],
  unit: [
    { kind: "contract", field: "unitId", label: "عقود" },
    { kind: "maintenance", field: "unitId", label: "طلبات صيانة" },
  ],
  tenant: [{ kind: "contract", field: "tenantId", label: "عقود" }],
  contract: [
    { kind: "payment", field: "contractId", label: "دفعات" },
    { kind: "deposit", field: "contractId", label: "تأمينات" },
  ],
  supplier: [
    { kind: "maintenance", field: "supplierId", label: "طلبات صيانة" },
    { kind: "invoice", field: "supplierId", label: "فواتير" },
  ],
  invoice: [{ kind: "maintenance", field: "invoiceId", label: "طلبات صيانة" }],
};

/** Pure delete; refuses while other records still reference the target. */
export function deleteRecord(
  state: EstateState,
  kind: EntityKind,
  id: string,
): EstateState {
  if (!Object.prototype.hasOwnProperty.call(COLLECTIONS, kind))
    throw new Error("نوع السجل غير صالح.");
  const key = COLLECTIONS[kind];
  const records = state[key] as Array<{ id: string }>;
  if (!records.some((record) => record.id === id))
    throw new Error("السجل غير موجود، ربما حُذف مسبقًا.");
  const blockers = (DEPENDENTS[kind] ?? [])
    .map((dependent) => {
      const count = (state[COLLECTIONS[dependent.kind]] as unknown as Record<string, unknown>[]).filter(
        (record) => record[dependent.field] === id,
      ).length;
      return count ? `${count} ${dependent.label}` : "";
    })
    .filter(Boolean);
  if (blockers.length)
    throw new Error(
      `لا يمكن حذف هذا السجل لأنه مرتبط بـ ${blockers.join("، ")}. احذف السجلات المرتبطة أو عدّلها أولًا.`,
    );
  return { ...state, [key]: records.filter((record) => record.id !== id) };
}

/** Fail closed on malformed/corrupt stored data, without replacing it with demo. */
export function parseEstateState(value: unknown): EstateState {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("صيغة البيانات المحفوظة غير صالحة.");
  const raw = value as Record<string, unknown>;
  if (typeof raw.isDemo !== "boolean")
    throw new Error("علامة البيانات التجريبية غير صالحة.");
  let state = { ...emptyState(), isDemo: raw.isDemo };
  // Dependency order is important: validate references before accepting payments.
  for (const kind of [
    "property",
    "unit",
    "tenant",
    "contract",
    "payment",
    "expense",
    "supplier",
    "maintenance",
    "invoice",
    "deposit",
    "insurance",
  ] as const) {
    const rawRecords = raw[COLLECTIONS[kind]];
    const legacyOptional = ["supplier", "maintenance", "invoice", "deposit", "insurance"].includes(kind);
    const records = rawRecords === undefined && legacyOptional ? [] : rawRecords;
    if (!Array.isArray(records))
      throw new Error("إحدى قوائم البيانات المحفوظة مفقودة أو غير صالحة.");
    const seen = new Set<string>();
    for (const record of records) {
      if (!record || typeof record !== "object" || Array.isArray(record))
        throw new Error("أحد السجلات المحفوظة غير صالح.");
      const id = identifier((record as Record<string, unknown>).id);
      if (seen.has(id))
        throw new Error("توجد معرّفات مكررة في البيانات المحفوظة.");
      seen.add(id);
      state = saveRecord(state, kind, record as Record<string, unknown>);
    }
  }
  const rawActivities = raw.activities;
  if (rawActivities !== undefined && !Array.isArray(rawActivities))
    throw new Error("سجل العمليات المحفوظ غير صالح.");
  state.activities = (rawActivities ?? []).map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new Error("أحد عناصر سجل العمليات غير صالح.");
    const activity = item as Record<string, unknown>;
    if (typeof activity.id !== "string" || typeof activity.at !== "string" || typeof activity.action !== "string" || typeof activity.entity !== "string" || typeof activity.entityId !== "string" || typeof activity.summary !== "string")
      throw new Error("بيانات سجل العمليات ناقصة.");
    return activity as unknown as Activity;
  });
  return state;
}
