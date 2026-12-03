import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDemoState,
  deleteRecord,
  emptyState,
  formatDate,
  formatMoney,
  getActiveContract,
  getContractBalance,
  getMetrics,
  getMonthlySeries,
  isISODate,
  parseEstateState,
  saveRecord,
  today,
  type Contract,
  type EstateState,
  type Payment,
} from "../lib/estate";
import {
  createEstateStore,
  ESTATE_STORAGE_KEY,
  ESTATE_PRE_RESTORE_BACKUP_KEY,
  MAX_ACTIVITIES,
  type LocalEstateStorage,
} from "../lib/estate-context";
import { buildJournal, createBackup, getTrialBalance, isBalanced, verifyBackup } from "../lib/accounting";
import { getEstateAlerts } from "../lib/alerts";

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

describe("دفتر الحسابات والنسخ الاحتياطية", () => {
  it("يشتق قيوداً متوازنة وميزان مراجعة من العمليات", () => {
    const state = createDemoState();
    const entries = buildJournal(state);
    expect(entries.length).toBe(state.payments.length + state.expenses.length);
    expect(entries.every((entry) => isBalanced(entry.lines))).toBe(true);
    const trial = getTrialBalance(state);
    expect(trial.find((account) => account.code === "4100")?.credit).toBeGreaterThan(0);
  });

  it("يتحقق من بصمة النسخة الاحتياطية ويرفض العبث بها", () => {
    const state = emptyState();
    const backup = createBackup(state, "2026-12-02T00:00:00.000Z");
    expect(verifyBackup(backup)).toEqual(state);
    expect(() => verifyBackup({ ...backup, data: { ...state, isDemo: true } })).toThrow(
      "فشل التحقق",
    );
  });
  it("يرحل الفاتورة غير المسودة إلى الالتزام ثم السداد دون قيد للمسودة", () => {
    const state = emptyState();
    state.invoices = [{
      id: "invoice-1", propertyId: "p1", supplierId: "s1", number: "INV-1",
      issueDate: "2026-12-01", dueDate: "2026-12-10", amount: 500,
      description: "صيانة", paymentDate: "2026-12-11", paymentMethod: "cash", status: "paid",
    }];
    const paidEntries = buildJournal(state);
    expect(paidEntries).toHaveLength(2);
    expect(paidEntries.every((entry) => isBalanced(entry.lines))).toBe(true);
    state.invoices[0].status = "draft";
    expect(buildJournal(state)).toHaveLength(0);
  });
});

describe("مركز التشغيل", () => {
  it("ينبه عن الصيانة المفتوحة والمتأخرة ولا ينبه عن الطلبات المنجزة", () => {
    const state = {
      ...emptyState(),
      properties: [{ id: "p1", name: "النخيل", city: "الرياض", district: "النخيل", type: "residential" as const }],
      maintenances: [
        { id: "m1", propertyId: "p1", unitId: "", supplierId: "", invoiceId: "", title: "تسرب", description: "", date: "2026-12-01", amount: 0, priority: "high" as const, status: "open" as const },
        { id: "m2", propertyId: "p1", unitId: "", supplierId: "", invoiceId: "", title: "دهان", description: "", date: "2026-12-03", amount: 0, priority: "low" as const, status: "in_progress" as const },
        { id: "m3", propertyId: "p1", unitId: "", supplierId: "", invoiceId: "", title: "منجز", description: "", date: "2026-12-01", amount: 0, priority: "high" as const, status: "done" as const },
      ],
    };
    const alerts = getEstateAlerts(state, "2026-12-03").filter((item) => item.icon === "construct-outline");
    expect(alerts).toHaveLength(2);
    expect(alerts[0].title).toContain("متأخرة");
    expect(alerts.map((item) => item.id)).toEqual(["maintenance-m1", "maintenance-m2"]);
  });

  it("يتحقق من وثيقة التأمين وينبه قبل انتهائها وبعده", () => {
    const source = {
      ...emptyState(),
      properties: [{ id: "p1", name: "النخيل", city: "الرياض", district: "النخيل", type: "residential" as const }],
    };
    const state = saveRecord(source, "insurance", {
      propertyId: "p1", provider: "شركة التعاونية", policyNumber: "POL-1",
      issueDate: "2026-01-01", expiryDate: "2026-12-20", amount: 1200, notes: "",
      attachmentName: "وثيقة.pdf", attachmentUri: "file:///documents/policy.pdf",
    });
    expect(state.insurances[0]).toMatchObject({ attachmentName: "وثيقة.pdf", attachmentUri: "file:///documents/policy.pdf" });
    expect(getEstateAlerts(state, "2026-11-25").find((item) => item.id === "insurance-" + state.insurances[0].id)?.tone).toBe("amber");
    expect(getEstateAlerts(state, "2026-12-21").find((item) => item.id === "insurance-" + state.insurances[0].id)?.tone).toBe("red");
    expect(() => saveRecord(source, "insurance", {
      propertyId: "p1", provider: "شركة", policyNumber: "POL-2",
      issueDate: "2026-12-20", expiryDate: "2026-12-19", amount: 100, notes: "",
    })).toThrow(/انتهاء وثيقة/);
  });

  it("يحفظ سجل اعتماد الفاتورة مع التاريخ والهوية ويقبل الفواتير القديمة", () => {
    const source = {
      ...emptyState(),
      properties: [{ id: "p1", name: "النخيل", city: "الرياض", district: "النخيل", type: "residential" as const }],
      suppliers: [{ id: "s1", name: "مورد", phone: "", email: "", category: "صيانة", notes: "" }],
    };
    const approved = saveRecord(source, "invoice", {
      propertyId: "p1", supplierId: "s1", number: "INV-2", issueDate: "2026-12-01",
      dueDate: "2026-12-10", amount: 500, description: "صيانة", paymentDate: "2026-12-10",
      paymentMethod: "bank", status: "unpaid", approvedAt: "2026-12-02", approvedBy: "المستخدم المحلي",
    });
    expect(approved.invoices[0]).toMatchObject({ approvedAt: "2026-12-02", approvedBy: "المستخدم المحلي" });
    expect(() => saveRecord(source, "invoice", {
      propertyId: "p1", supplierId: "s1", number: "INV-3", issueDate: "2026-12-01",
      dueDate: "2026-12-10", amount: 500, description: "قديمة", paymentMethod: "bank", status: "unpaid",
    })).not.toThrow();
  });

  it("يقرأ الحالة القديمة دون مصفوفات التشغيل ويقبل سجل مورد صالح", () => {
    const legacy = emptyState() as Record<string, unknown>;
    delete legacy.suppliers;
    delete legacy.maintenances;
    delete legacy.invoices;
    delete legacy.deposits;
    const parsed = parseEstateState(legacy);
    expect(parsed.suppliers).toEqual([]);
    const withSupplier = saveRecord(parsed, "supplier", {
      name: "مؤسسة الاختبار",
      phone: "0500000000",
      email: "",
      category: "كهرباء",
      notes: "",
    });
    expect(withSupplier.suppliers[0].category).toBe("كهرباء");
  });
});

const contract = (overrides: Partial<Contract> = {}): Contract => ({
  id: "c1",
  unitId: "u1",
  tenantId: "t1",
  startDate: "2026-01-31",
  endDate: "2026-04-30",
  rent: 1000,
  frequency: "monthly",
  notes: "",
  ...overrides,
});
const receipt = (
  amount: number,
  date = "2026-02-28",
  overrides: Partial<Payment> = {},
): Payment => ({
  id: "payment-1",
  contractId: "c1",
  amount,
  date,
  method: "bank",
  note: "",
  ...overrides,
});
function baseState(): EstateState {
  return {
    ...emptyState(),
    properties: [
      {
        id: "p1",
        name: "النخيل",
        city: "الرياض",
        district: "النخيل",
        type: "residential",
      },
      {
        id: "p2",
        name: "الروضة",
        city: "جدة",
        district: "الروضة",
        type: "commercial",
      },
    ],
    units: [
      { id: "u1", propertyId: "p1", name: "101", type: "apartment" },
      { id: "u2", propertyId: "p1", name: "102", type: "apartment" },
      { id: "u3", propertyId: "p2", name: "مكتب", type: "office" },
    ],
    tenants: [{ id: "t1", name: "أحمد", phone: "0501234567", email: "" }],
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 20, 0));
});
afterEach(() => {
  vi.useRealTimers();
});

describe("local Gregorian dates and presentation", () => {
  it("returns today's local calendar date, not a UTC date", () => {
    const now = new Date(2026, 0, 1, 0, 5);
    vi.setSystemTime(now);
    expect(today()).toBe("2026-01-01");
  });
  it("validates actual dates and leap years", () => {
    expect(isISODate("2024-02-29")).toBe(true);
    expect(isISODate("2000-02-29")).toBe(true);
    for (const date of [
      "2026-02-29",
      "1900-02-29",
      "2026-04-31",
      "2026-13-01",
      "2026-00-01",
      "0000-01-01",
      "2026-1-1",
      "2026-01-01T00:00:00Z",
    ]) {
      expect(isISODate(date), date).toBe(false);
    }
  });
  it("formats money in grouped western digits, with no currency suffix", () => {
    expect(formatMoney(12345.5)).toBe("12,345.5");
    expect(formatMoney(12345)).toBe("12,345");
    expect(formatDate("2026-12-02")).toMatch(/2026/);
    expect(formatDate("2026-12-02")).toMatch(/[\u0600-\u06ff]/);
    expect(formatDate("2026-02-30")).toBe("تاريخ غير صالح");
  });
});

describe("contract installment accounting", () => {
  it("clamps month ends without drifting, and includes an exact end date", () => {
    const balance = getContractBalance(contract(), [], "2026-01-31");
    expect(balance.installments.map((item) => item.date)).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
    expect(balance.total).toBe(4000);
    expect(balance.due).toBe(1000);
    expect(balance.overdue).toBe(0);
    expect(balance.nextDate).toBe("2026-02-28");
  });
  it("handles leap-year month ends and quarterly/half-yearly/yearly anniversaries", () => {
    expect(
      getContractBalance(
        contract({ startDate: "2024-01-31", endDate: "2024-03-31" }),
        [],
        "2024-01-01",
      ).installments.map((item) => item.date),
    ).toEqual(["2024-01-31", "2024-02-29", "2024-03-31"]);
    expect(
      getContractBalance(
        contract({ frequency: "quarterly", endDate: "2026-10-31" }),
        [],
      ).installments.map((item) => item.date),
    ).toEqual(["2026-01-31", "2026-04-30", "2026-07-31", "2026-10-31"]);
    expect(
      getContractBalance(
        contract({
          startDate: "2026-08-31",
          endDate: "2027-08-31",
          frequency: "halfyearly",
        }),
        [],
      ).installments.map((item) => item.date),
    ).toEqual(["2026-08-31", "2027-02-28", "2027-08-31"]);
    expect(
      getContractBalance(
        contract({
          startDate: "2024-02-29",
          endDate: "2028-02-29",
          frequency: "yearly",
        }),
        [],
      ).installments.map((item) => item.date),
    ).toEqual([
      "2024-02-29",
      "2025-02-28",
      "2026-02-28",
      "2027-02-28",
      "2028-02-29",
    ]);
  });
  it("does not schedule beyond the end, including year 9999", () => {
    expect(
      getContractBalance(contract({ endDate: "2026-03-30" }), []).installments,
    ).toHaveLength(2);
    expect(
      getContractBalance(
        contract({ startDate: "9999-12-31", endDate: "9999-12-31" }),
        [],
        "9999-12-31",
      ).total,
    ).toBe(1000);
  });
  it("allocates partial receipts FIFO; today is due but not overdue", () => {
    const balance = getContractBalance(
      contract(),
      [receipt(1500)],
      "2026-02-28",
    );
    expect(balance).toMatchObject({
      total: 4000,
      paid: 1500,
      remaining: 2500,
      due: 500,
      overdue: 0,
      nextDate: "2026-03-31",
    });
    expect(
      balance.installments.map(({ paid, remaining }) => ({ paid, remaining })),
    ).toEqual([
      { paid: 1000, remaining: 0 },
      { paid: 500, remaining: 500 },
      { paid: 0, remaining: 1000 },
      { paid: 0, remaining: 1000 },
    ]);
    expect(
      getContractBalance(contract(), [receipt(1500)], "2026-03-01").overdue,
    ).toBe(500);
  });
  it("excludes future receipts and unrelated contracts from an as-of balance", () => {
    const balance = getContractBalance(
      contract(),
      [
        receipt(500),
        receipt(999, "2026-04-01", { id: "future" }),
        receipt(1000, "2026-02-01", { id: "other", contractId: "c2" }),
      ],
      "2026-02-28",
    );
    expect(balance.paid).toBe(500);
    expect(balance.due).toBe(1500);
    expect(balance.overdue).toBe(500);
  });
  it("supports advance full payment and exact decimal amounts", () => {
    const item = contract({ rent: 0.1, endDate: "2026-03-31" });
    expect(
      getContractBalance(item, [receipt(0.3, "2026-01-01")], "2026-01-02"),
    ).toMatchObject({
      total: 0.3,
      paid: 0.3,
      remaining: 0,
      due: 0,
      nextDate: null,
    });
  });
});

describe("reporting and occupancy", () => {
  function reportingState(): EstateState {
    return {
      ...baseState(),
      contracts: [
        contract({ startDate: "2026-01-01", endDate: "2026-03-31" }),
        contract({
          id: "c2",
          unitId: "u3",
          rent: 2000,
          startDate: "2026-01-01",
          endDate: "2026-12-31",
        }),
      ],
      payments: [
        receipt(500, "2026-01-15"),
        receipt(750, "2026-02-10", { id: "r2" }),
        receipt(2000, "2026-02-01", { id: "r3", contractId: "c2" }),
      ],
      expenses: [
        {
          id: "e1",
          propertyId: "p1",
          amount: 100,
          date: "2026-02-01",
          category: "maintenance",
          description: "صيانة",
          method: "cash",
        },
        {
          id: "e2",
          propertyId: "p2",
          amount: 200,
          date: "2026-02-28",
          category: "management",
          description: "إدارة",
          method: "cash",
        },
        {
          id: "e3",
          propertyId: "p1",
          amount: 999,
          date: "2026-01-31",
          category: "other",
          description: "سابق",
          method: "cash",
        },
      ],
    };
  }
  it("filters inclusive cash dates and related property without tying arrears to the reporting period", () => {
    const state = reportingState();
    const metrics = getMetrics(
      state,
      "2026-02-01",
      "2026-02-28",
      "p1",
      "2026-03-01",
    );
    expect(metrics).toMatchObject({
      income: 750,
      expenses: 100,
      net: 650,
      due: 1750,
      overdue: 750,
      occupied: 1,
      totalUnits: 2,
      occupancy: 50,
    });
    expect(metrics.collectionRate).toBeCloseTo((1250 / 3000) * 100);
    expect(
      getMetrics(state, "2026-01-01", "2026-01-31", "p1", "2026-03-01").due,
    ).toBe(metrics.due);
    expect(
      getMetrics(state, "2026-02-01", "2026-02-28", "all", "2026-03-01"),
    ).toMatchObject({
      income: 2750,
      expenses: 300,
      net: 2450,
      totalUnits: 3,
      occupied: 2,
    });
  });
  it("retains expired-contract arrears while occupancy uses inclusive active dates", () => {
    const state = reportingState();
    expect(getActiveContract("u1", state, "2026-03-31")?.id).toBe("c1");
    expect(getActiveContract("u1", state, "2026-04-01")).toBeUndefined();
    expect(getActiveContract("u1", state, "2025-12-31")).toBeUndefined();
    expect(
      getMetrics(state, "2026-04-01", "2026-04-30", "p1", "2026-04-01"),
    ).toMatchObject({
      income: 0,
      expenses: 0,
      due: 1750,
      overdue: 1750,
      occupied: 0,
    });
  });
  it("does not inflate collection rate with prepayments for future installments", () => {
    const state = {
      ...baseState(),
      contracts: [contract({ startDate: "2026-01-01", endDate: "2026-03-31" })],
      payments: [receipt(2000, "2025-12-31")],
    };
    expect(
      getMetrics(state, "2026-01-01", "2026-01-31", "all", "2026-01-01")
        .collectionRate,
    ).toBe(100);
  });
  it("returns zero-safe metrics and rejects reversed reporting dates", () => {
    expect(getMetrics(emptyState(), "2026-01-01", "2026-12-31")).toEqual({
      income: 0,
      expenses: 0,
      net: 0,
      due: 0,
      overdue: 0,
      occupied: 0,
      totalUnits: 0,
      occupancy: 0,
      collectionRate: 0,
    });
    expect(() => getMetrics(emptyState(), "2026-02-01", "2026-01-31")).toThrow(
      /نهاية الفترة/,
    );
  });
  it("builds real cash monthly series ending in the current local month", () => {
    vi.setSystemTime(new Date(2026, 1, 15));
    const series = getMonthlySeries(reportingState(), 3, "p1");
    expect(series.map((item) => item.month)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
    expect(series.map((item) => item.income)).toEqual([0, 500, 750]);
    expect(series.map((item) => item.expenses)).toEqual([0, 999, 100]);
    expect(() => getMonthlySeries(emptyState(), 0)).toThrow();
  });
});

describe("validated immutable upserts", () => {
  it("generates safe IDs, trims relevant strings, ignores extra fields and preserves demo flag", () => {
    const source = { ...emptyState(), isDemo: true };
    const state = saveRecord(source, "property", {
      name: "  عقار جديد  ",
      city: " الرياض ",
      district: " النخيل ",
      type: " residential ",
      payments: ["untrusted"],
      isDemo: false,
    });
    expect(state.properties[0]).toMatchObject({
      name: "عقار جديد",
      city: "الرياض",
      district: "النخيل",
      type: "residential",
    });
    expect(state.properties[0].id).toMatch(/^property-/);
    expect(state.properties[0]).not.toHaveProperty("payments");
    expect(state.isDemo).toBe(true);
    expect(source.properties).toHaveLength(0);
    const edited = saveRecord(state, "property", {
      ...state.properties[0],
      name: "الاسم المعدّل",
    });
    expect(edited.properties).toHaveLength(1);
    expect(edited.properties[0].name).toBe("الاسم المعدّل");
    expect(state.properties[0].name).toBe("عقار جديد");
  });
  it("does not trust malformed or object-valued identifiers", () => {
    for (const id of [{ id: "p1" }, null, 3, "", "../p1", "a b"]) {
      expect(() =>
        saveRecord(baseState(), "property", {
          id,
          name: "اسم",
          city: "الرياض",
          district: "حي",
          type: "mixed",
        }),
      ).toThrow();
    }
  });
  it("requires referenced property/unit/tenant/contract records", () => {
    expect(() =>
      saveRecord(baseState(), "unit", {
        name: "1",
        propertyId: "missing",
        type: "apartment",
      }),
    ).toThrow(/العقار/);
    expect(() =>
      saveRecord(baseState(), "contract", { ...contract(), unitId: "missing" }),
    ).toThrow(/الوحدة/);
    expect(() =>
      saveRecord(baseState(), "contract", {
        ...contract(),
        tenantId: "missing",
      }),
    ).toThrow(/المستأجر/);
    expect(() =>
      saveRecord(baseState(), "payment", {
        ...receipt(10),
        contractId: "missing",
      }),
    ).toThrow(/العقد/);
    expect(() =>
      saveRecord(baseState(), "expense", {
        propertyId: "missing",
        amount: 10,
        date: "2026-01-01",
        category: "other",
        description: "اختبار",
      }),
    ).toThrow(/العقار/);
  });
  it("validates finite positive amounts and at most two decimals", () => {
    const state = { ...baseState(), contracts: [contract()] };
    for (const amount of [
      0,
      -1,
      NaN,
      Infinity,
      1_000_000_001,
      1.001,
      1.000000001,
      999_999_999.9999999,
      0.1 + 0.2,
      0.00000000000000001,
      "100",
    ]) {
      expect(() =>
        saveRecord(state, "payment", { ...receipt(1), amount }),
      ).toThrow();
    }
    expect(
      saveRecord(state, "payment", { ...receipt(1250.5) }).payments[0].amount,
    ).toBe(1250.5);
    expect(
      saveRecord(state, "payment", { ...receipt(0.29) }).payments[0].amount,
    ).toBe(0.29);
    expect(
      saveRecord(baseState(), "expense", {
        propertyId: "p1",
        amount: 1_000_000_000,
        date: "2026-12-01",
        category: "other",
        description: "اختبار الحد الأعلى",
      }).expenses[0].amount,
    ).toBe(1_000_000_000);
  });
  it("checks names, simple email and phone, allows a blank optional email", () => {
    expect(() =>
      saveRecord(baseState(), "tenant", {
        name: " ",
        phone: "0501234567",
        email: "",
      }),
    ).toThrow(/اسم المستأجر/);
    expect(() =>
      saveRecord(baseState(), "tenant", {
        name: "أحمد",
        phone: "abc123",
        email: "",
      }),
    ).toThrow(/رقم جوال/);
    expect(() =>
      saveRecord(baseState(), "tenant", {
        name: "أحمد",
        phone: "0501234567",
        email: "bad@domain",
      }),
    ).toThrow(/بريداً/);
    expect(
      saveRecord(baseState(), "tenant", {
        name: " أحمد ",
        phone: " +966 50 123 4567 ",
        email: " user@example.com ",
      }).tenants[1],
    ).toMatchObject({
      name: "أحمد",
      phone: "+966 50 123 4567",
      email: "user@example.com",
    });
  });
  it("rejects impossible dates and reversed contract ranges", () => {
    expect(() =>
      saveRecord(baseState(), "contract", {
        ...contract(),
        startDate: "2026-02-30",
      }),
    ).toThrow(/بداية العقد/);
    expect(() =>
      saveRecord(baseState(), "contract", {
        ...contract(),
        endDate: "2025-12-31",
      }),
    ).toThrow(/نهاية العقد/);
    const state = { ...baseState(), contracts: [contract()] };
    expect(() =>
      saveRecord(state, "payment", { ...receipt(10), date: "2026-04-31" }),
    ).toThrow(/الإيصال/);
  });
  it("rejects inclusive overlaps with expired/future contracts but permits adjacent nonoverlap and same-ID edits", () => {
    const state = { ...baseState(), contracts: [contract()] };
    expect(() =>
      saveRecord(state, "contract", {
        ...contract(),
        id: "c2",
        startDate: "2026-04-30",
        endDate: "2026-05-31",
      }),
    ).toThrow(/تتداخل/);
    expect(() =>
      saveRecord(state, "contract", {
        ...contract(),
        id: "c2",
        startDate: "2025-12-01",
        endDate: "2026-01-31",
      }),
    ).toThrow(/تتداخل/);
    expect(
      saveRecord(state, "contract", {
        ...contract(),
        id: "c2",
        startDate: "2026-05-01",
        endDate: "2027-04-30",
      }).contracts,
    ).toHaveLength(2);
    expect(
      saveRecord(state, "contract", { ...contract(), notes: "تعديل" })
        .contracts,
    ).toHaveLength(1);
  });
  it("prevents overpayment across the whole contract, excluding the edited receipt", () => {
    const state = {
      ...baseState(),
      contracts: [contract()],
      payments: [receipt(3000, "2027-01-01")],
    };
    expect(() =>
      saveRecord(state, "payment", { ...receipt(1000.01), id: "r2" }),
    ).toThrow(/المتبقي/);
    expect(
      saveRecord(state, "payment", { ...receipt(4000), date: "2027-01-01" })
        .payments[0].amount,
    ).toBe(4000);
    expect(
      saveRecord(state, "payment", { ...receipt(1000), id: "r2" }).payments,
    ).toHaveLength(2);
    expect(() =>
      saveRecord(state, "contract", { ...contract(), rent: 500 }),
    ).toThrow(/قيمة العقد الجديدة/);
  });
  it("revalidates overpayment when moving a receipt to another contract", () => {
    const state = {
      ...baseState(),
      contracts: [contract(), contract({ id: "c2", unitId: "u2", rent: 100 })],
      payments: [receipt(300)],
    };
    expect(() =>
      saveRecord(state, "payment", { ...receipt(401), contractId: "c2" }),
    ).toThrow(/المتبقي/);
    expect(
      saveRecord(state, "payment", { ...receipt(400), contractId: "c2" })
        .payments[0].contractId,
    ).toBe("c2");
  });
});

describe("demo and storage validation", () => {
  it("creates a coherent marked demo relative to this month, with nine occupied units", () => {
    const demo = createDemoState();
    expect(demo.isDemo).toBe(true);
    expect(demo.properties).toHaveLength(4);
    expect(demo.units).toHaveLength(12);
    expect(demo.contracts).toHaveLength(9);
    expect(parseEstateState(JSON.parse(JSON.stringify(demo)))).toEqual(demo);
    const metrics = getMetrics(demo, "2026-12-01", "2026-12-31");
    expect(metrics).toMatchObject({
      occupied: 9,
      totalUnits: 12,
      occupancy: 75,
    });
    expect(metrics.income).toBeGreaterThan(0);
    expect(metrics.expenses).toBeGreaterThan(0);
    expect(metrics.due).toBeGreaterThan(0);
    expect(metrics.overdue).toBeGreaterThan(0);
    expect(metrics.collectionRate).toBeGreaterThan(0);
    expect(metrics.collectionRate).toBeLessThan(100);
    expect(getMonthlySeries(demo).map((item) => item.month)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(demo.payments.every((item) => item.date <= today())).toBe(true);
  });
  it("preserves explicit empty state and rejects malformed graphs/duplicates/overpayments", () => {
    expect(parseEstateState(emptyState())).toEqual(emptyState());
    for (const corrupt of [
      null,
      [],
      {},
      { ...emptyState(), isDemo: "true" },
      { ...emptyState(), properties: null },
    ]) {
      expect(() => parseEstateState(corrupt)).toThrow();
    }
    const state = { ...baseState(), contracts: [contract()] };
    expect(() =>
      parseEstateState({ ...state, units: [...state.units, state.units[0]] }),
    ).toThrow(/مكررة/);
    expect(() => parseEstateState({ ...state, tenants: [] })).toThrow(
      /المستأجر/,
    );
    expect(() =>
      parseEstateState({ ...state, payments: [receipt(5000)] }),
    ).toThrow(/المتبقي/);
  });
});

function memoryStorage(initial: string | null = JSON.stringify(emptyState())) {
  let value = initial;
  const storage = {
    getItem: vi.fn(async (_key: string) => value),
    setItem: vi.fn(async (_key: string, next: string) => {
      value = next;
    }),
  } satisfies LocalEstateStorage;
  return { storage, read: () => value };
}
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const newProperty = (name: string) => ({
  name,
  city: "الرياض",
  district: "النخيل",
  type: "residential",
});

describe("local persistence store used by EstateProvider", () => {
  it("saves a verified pre-restore safety copy before replacing the state", async () => {
    const { storage, read } = memoryStorage();
    const store = createEstateStore(storage);
    await store.initialize();
    const current = store.getSnapshot().state;
    const replacement = emptyState();
    await store.restore(replacement);
    expect(store.getSnapshot().state).toMatchObject({
      ...replacement,
      activities: expect.arrayContaining([
        expect.objectContaining({ action: "restore", entity: "backup" }),
      ]),
    });
    const safety = JSON.parse(
      storage.setItem.mock.calls.find(([key]) => key === ESTATE_PRE_RESTORE_BACKUP_KEY)![1],
    );
    expect(safety.format).toBe("amlaki-backup");
    expect(safety.data).toEqual(current);
    expect(JSON.parse(read()!).isDemo).toBe(false);
  });
  it("starts empty/not ready and persists first-launch demo once even when initialized twice", async () => {
    const { storage, read } = memoryStorage(null);
    const gate = deferred();
    storage.setItem.mockImplementationOnce(async (_key, _next) => {
      await gate.promise;
    });
    const store = createEstateStore(storage);
    expect(store.getSnapshot()).toEqual({
      state: emptyState(),
      ready: false,
      error: null,
    });
    const first = store.initialize();
    const second = store.initialize();
    expect(first).toBe(second);
    await Promise.resolve();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().ready).toBe(false);
    expect(store.getSnapshot().state.isDemo).toBe(false);
    gate.resolve();
    await first;
    expect(store.getSnapshot().ready).toBe(true);
    expect(store.getSnapshot().state.isDemo).toBe(true);
    expect(storage.getItem).toHaveBeenCalledWith(ESTATE_STORAGE_KEY);
    // The custom gate above intercepted the write; the payload still proves it.
    expect(JSON.parse(storage.setItem.mock.calls[0][1]).isDemo).toBe(true);
    expect(read()).toBeNull();
  });
  it("loads a persisted empty state without reseeding or writing", async () => {
    const { storage } = memoryStorage();
    const store = createEstateStore(storage);
    await store.initialize();
    expect(store.getSnapshot()).toEqual({
      state: emptyState(),
      ready: true,
      error: null,
    });
    expect(storage.setItem).not.toHaveBeenCalled();
  });
  it("commits state only after storage and serializes concurrent writes using the latest state", async () => {
    const { storage, read } = memoryStorage();
    const store = createEstateStore(storage);
    await store.initialize();
    const gate = deferred();
    storage.setItem.mockImplementationOnce(async () => {
      await gate.promise;
    });
    const mutableForm = newProperty("الأول");
    const first = store.save("property", mutableForm);
    const second = store.save("property", newProperty("الثاني"));
    mutableForm.name = "تغيير لاحق لا يُحفظ";
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(store.getSnapshot().state.properties).toHaveLength(0);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    gate.resolve();
    await Promise.all([first, second]);
    expect(
      store.getSnapshot().state.properties.map((property) => property.name),
    ).toEqual(["الأول", "الثاني"]);
    expect(JSON.parse(read()!).properties).toHaveLength(2);
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });
  it("rejects an invalid tenant phone without publishing or changing persisted data, then recovers", async () => {
    const { storage, read } = memoryStorage(JSON.stringify(baseState()));
    const store = createEstateStore(storage);
    await store.initialize();
    const snapshot = store.getSnapshot();
    const persisted = read();
    const listener = vi.fn();
    store.subscribe(listener);
    await expect(
      store.save("tenant", { name: "مستأجر جديد", phone: "abc123", email: "" }),
    ).rejects.toThrow(/رقم جوال/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(store.getSnapshot().error).toBeNull();
    expect(read()).toBe(persisted);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    await store.save("tenant", {
      name: "مستأجر جديد",
      phone: "0507654321",
      email: "",
    });
    expect(store.getSnapshot().state.tenants).toHaveLength(2);
    expect(store.getSnapshot().error).toBeNull();
    expect(JSON.parse(read()!).tenants).toHaveLength(2);
  });
  it("rejects overpayment without poisoning the shared error or snapshot, then accepts a valid receipt", async () => {
    const state = {
      ...baseState(),
      contracts: [contract()],
      payments: [receipt(3000)],
    };
    const { storage, read } = memoryStorage(JSON.stringify(state));
    const store = createEstateStore(storage);
    await store.initialize();
    const snapshot = store.getSnapshot();
    const persisted = read();
    await expect(
      store.save("payment", { ...receipt(1000.01), id: "r2" }),
    ).rejects.toThrow(/المتبقي/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(store.getSnapshot().error).toBeNull();
    expect(read()).toBe(persisted);
    expect(storage.setItem).not.toHaveBeenCalled();
    await store.save("payment", { ...receipt(1000), id: "r2" });
    expect(store.getSnapshot().state.payments).toHaveLength(2);
    expect(store.getSnapshot().error).toBeNull();
    expect(JSON.parse(read()!).payments).toHaveLength(2);
  });
  it("keeps the snapshot and shared error on failed save/reset persistence, rejects actionably and recovers", async () => {
    const { storage, read } = memoryStorage(JSON.stringify(baseState()));
    const store = createEstateStore(storage);
    await store.initialize();
    const snapshot = store.getSnapshot();
    const persisted = read();
    const listener = vi.fn();
    store.subscribe(listener);
    storage.setItem.mockRejectedValueOnce(new Error("disk full"));
    await expect(
      store.save("property", newProperty("لم يُحفظ")),
    ).rejects.toThrow(/لم تُطبّق التغييرات/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(store.getSnapshot().error).toBeNull();
    expect(read()).toBe(persisted);
    storage.setItem.mockRejectedValueOnce(new Error("disk full"));
    await expect(store.reset("empty")).rejects.toThrow(/المساحة/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(store.getSnapshot().error).toBeNull();
    expect(read()).toBe(persisted);
    expect(listener).not.toHaveBeenCalled();
    await store.save("property", newProperty("تم الحفظ"));
    expect(store.getSnapshot().state.properties).toHaveLength(3);
    expect(store.getSnapshot().error).toBeNull();
    expect(JSON.parse(read()!).properties).toHaveLength(3);
  });
  it("does not overwrite corrupt storage and blocks save until an explicit successful reset", async () => {
    const { storage, read } = memoryStorage("{broken-json");
    const store = createEstateStore(storage);
    await store.initialize();
    const snapshot = store.getSnapshot();
    expect(store.getSnapshot().ready).toBe(true);
    expect(store.getSnapshot().error).toMatch(/لم يتم استبدالها/);
    expect(storage.setItem).not.toHaveBeenCalled();
    await expect(
      store.save("property", newProperty("لا يُحفظ")),
    ).rejects.toThrow(/أعد التهيئة/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(read()).toBe("{broken-json");
    storage.setItem.mockRejectedValueOnce(new Error("storage unavailable"));
    await expect(store.reset("empty")).rejects.toThrow(/تعذّر حفظ/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(read()).toBe("{broken-json");
    await expect(
      store.save("property", newProperty("ما زال محظوراً")),
    ).rejects.toThrow(/أعد التهيئة/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(read()).toBe("{broken-json");
    await store.reset("empty");
    expect(store.getSnapshot()).toMatchObject({
      state: expect.objectContaining({
        ...emptyState(),
        activities: expect.arrayContaining([
          expect.objectContaining({ action: "reset", entity: "workspace" }),
        ]),
      }),
      ready: true,
      error: null,
    });
    await store.save("property", newProperty("مسموح الآن"));
    expect(JSON.parse(read()!).properties).toHaveLength(1);
  });
  it("does not overwrite unreadable storage", async () => {
    const { storage, read } = memoryStorage(JSON.stringify(baseState()));
    const persisted = read();
    storage.getItem.mockRejectedValueOnce(new Error("read failure"));
    const store = createEstateStore(storage);
    await store.initialize();
    const snapshot = store.getSnapshot();
    expect(store.getSnapshot().error).toMatch(/تعذّر قراءة/);
    expect(storage.setItem).not.toHaveBeenCalled();
    await expect(
      store.save("property", newProperty("لا يُحفظ")),
    ).rejects.toThrow(/أعد التهيئة/);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(read()).toBe(persisted);
    await store.reset("demo");
    expect(store.getSnapshot().state.isDemo).toBe(true);
    expect(store.getSnapshot().error).toBeNull();
  });
  it("waits for initialization before queued reset/save and keeps demo mode until empty reset", async () => {
    const { storage, read } = memoryStorage(null);
    const gate = deferred();
    storage.getItem.mockImplementationOnce(async () => {
      await gate.promise;
      return null;
    });
    const store = createEstateStore(storage);
    const initialize = store.initialize();
    const reset = store.reset("empty");
    const save = store.save("property", newProperty("بياناتي"));
    gate.resolve();
    await Promise.all([initialize, reset, save]);
    expect(store.getSnapshot().state.isDemo).toBe(false);
    expect(store.getSnapshot().state.properties).toHaveLength(1);
    expect(JSON.parse(read()!).isDemo).toBe(false);
    await store.reset("demo");
    await store.save("property", newProperty("إضافة في الوضع التجريبي"));
    expect(store.getSnapshot().state.isDemo).toBe(true);
    await store.reset("empty");
    expect(store.getSnapshot().state.isDemo).toBe(false);
  });
  it("serializes validation too, so concurrent payments cannot overpay", async () => {
    const state = { ...baseState(), contracts: [contract()] };
    const { storage } = memoryStorage(JSON.stringify(state));
    const store = createEstateStore(storage);
    await store.initialize();
    const results = await Promise.allSettled([
      store.save("payment", { ...receipt(3000), id: "r1" }),
      store.save("payment", { ...receipt(2000), id: "r2" }),
    ]);
    expect(results[0].status).toBe("fulfilled");
    expect(results[1].status).toBe("rejected");
    expect(store.getSnapshot().state.payments).toHaveLength(1);
    expect(store.getSnapshot().state.payments[0].amount).toBe(3000);
    expect(store.getSnapshot().error).toBeNull();
  });
});

describe("مراجعة ديسمبر: الحذف وتوحيد الأرقام والتأمينات", () => {
  const withContract = (): EstateState => ({
    ...baseState(),
    contracts: [contract()],
    payments: [receipt(500, "2026-02-01")],
  });

  it("refuses to delete a record that other records still reference", () => {
    const state = withContract();
    expect(() => deleteRecord(state, "contract", "c1")).toThrow("مرتبط بـ 1 دفعات");
    expect(() => deleteRecord(state, "property", "p1")).toThrow("وحدات");
    expect(() => deleteRecord(state, "tenant", "t1")).toThrow("عقود");
  });

  it("deletes a free record immutably and then allows deleting its parent", () => {
    const state = withContract();
    const withoutPayment = deleteRecord(state, "payment", "payment-1");
    expect(withoutPayment.payments).toHaveLength(0);
    expect(state.payments).toHaveLength(1);
    expect(deleteRecord(withoutPayment, "contract", "c1").contracts).toHaveLength(0);
    expect(() => deleteRecord(state, "payment", "missing")).toThrow("غير موجود");
  });

  it("store.remove persists the deletion and logs it in Arabic", async () => {
    const { storage, read } = memoryStorage(JSON.stringify(withContract()));
    const store = createEstateStore(storage);
    await store.initialize();
    await store.remove("payment", "payment-1");
    const saved = JSON.parse(read()!) as EstateState;
    expect(saved.payments).toHaveLength(0);
    expect(saved.activities.at(-1)).toMatchObject({ action: "delete", entityId: "payment-1", summary: "حذف دفعة" });
    await expect(store.remove("property", "p1")).rejects.toThrow("مرتبط");
  });

  it("logs the generated id of a created record with an Arabic summary", async () => {
    const { storage } = memoryStorage();
    const store = createEstateStore(storage);
    await store.initialize();
    await store.save("property", { name: "الملقا", city: "الرياض", district: "الملقا", type: "residential" });
    const { properties, activities } = store.getSnapshot().state;
    expect(activities.at(-1)).toMatchObject({ action: "create", entityId: properties[0].id, summary: "إضافة عقار" });
  });

  it("caps the activity log so the single storage value stays readable on Android", async () => {
    const old = Array.from({ length: MAX_ACTIVITIES + 50 }, (_, index) => ({
      id: `a${index}`, at: "2026-01-01T00:00:00.000Z", action: "create", entity: "property", entityId: "p1", summary: "قديم",
    }));
    const { storage } = memoryStorage(JSON.stringify({ ...baseState(), activities: old }));
    const store = createEstateStore(storage);
    await store.initialize();
    await store.save("tenant", { name: "سالم", phone: "0500000000", email: "" });
    const { activities } = store.getSnapshot().state;
    expect(activities).toHaveLength(MAX_ACTIVITIES);
    expect(activities.at(-1)?.summary).toBe("إضافة مستأجر");
  });

  it("counts approved invoices as expenses so the dashboard matches the ledger", () => {
    const state: EstateState = {
      ...withContract(),
      invoices: [
        { id: "i1", propertyId: "p1", supplierId: "", number: "1", issueDate: "2026-02-10", dueDate: "2026-02-20", amount: 300, description: "سباكة", paymentDate: "2026-02-20", paymentMethod: "bank", status: "unpaid" },
        { id: "i2", propertyId: "p1", supplierId: "", number: "2", issueDate: "2026-02-11", dueDate: "2026-02-20", amount: 999, description: "مسودة", paymentDate: "2026-02-20", paymentMethod: "bank", status: "draft" },
      ],
    };
    const metrics = getMetrics(state, "2026-01-01", "2026-12-31", "all", "2026-03-01");
    expect(metrics.expenses).toBe(300);
    const trial = getTrialBalance(state);
    const ledgerExpenses = trial.filter((row) => row.type === "expense").reduce((sum, row) => sum + row.balance, 0);
    const ledgerIncome = -trial.filter((row) => row.type === "income").reduce((sum, row) => sum + row.balance, 0);
    expect(metrics.net).toBe(ledgerIncome - ledgerExpenses);
  });

  it("posts maintenance invoices to the maintenance account and expenses by payment method", () => {
    const state: EstateState = {
      ...baseState(),
      expenses: [{ id: "e1", propertyId: "p1", amount: 80, date: "2026-02-01", category: "utilities", description: "كهرباء", method: "bank" }],
      invoices: [{ id: "i1", propertyId: "p1", supplierId: "", number: "1", issueDate: "2026-02-10", dueDate: "2026-02-20", amount: 300, description: "سباكة", paymentDate: "2026-02-20", paymentMethod: "bank", status: "unpaid" }],
      maintenances: [{ id: "m1", propertyId: "p1", unitId: "", supplierId: "", invoiceId: "i1", title: "تسرب", description: "تسرب", date: "2026-02-09", amount: 0, priority: "high", status: "done" }],
    };
    const journal = buildJournal(state);
    expect(journal.find((entry) => entry.id === "expense-e1")?.lines[1].accountCode).toBe("1110");
    expect(journal.find((entry) => entry.id === "invoice-i1-approval")?.lines[0].accountCode).toBe("5100");
  });

  it("reads legacy expenses without a method as cash", () => {
    const legacy = { ...baseState(), expenses: [{ id: "e1", propertyId: "p1", amount: 50, date: "2026-02-01", category: "other", description: "قديم" }] };
    expect(parseEstateState(JSON.parse(JSON.stringify(legacy))).expenses[0].method).toBe("cash");
  });

  it("records tenant deposits as a liability and settles them on their settlement date", () => {
    let state = withContract();
    state = saveRecord(state, "deposit", { id: "d1", contractId: "c1", amount: 1000, date: "2026-01-31", kind: "security", status: "held", note: "" });
    state = saveRecord(state, "deposit", { id: "d2", contractId: "c1", amount: 400, date: "2026-01-31", kind: "security", status: "returned", settledDate: "2026-05-01", note: "" });
    state = saveRecord(state, "deposit", { id: "d3", contractId: "c1", amount: 200, date: "2026-01-31", kind: "advance", status: "applied", settledDate: "2026-03-01", note: "" });
    const liability = getTrialBalance(state).find((row) => row.code === "2200")!;
    expect(liability.balance).toBe(-1000);
    expect(buildJournal(state).find((entry) => entry.id === "deposit-d2-returned")?.date).toBe("2026-05-01");
    expect(buildJournal(state).every((entry) => isBalanced(entry.lines))).toBe(true);
    expect(getMetrics(state, "2026-03-01", "2026-03-31", "all", "2026-03-01").income).toBe(200);
    expect(() => saveRecord(state, "deposit", { id: "d4", contractId: "c1", amount: 1, date: "2026-02-01", kind: "security", status: "returned", settledDate: "2026-01-01", note: "" })).toThrow("بعد تاريخ استلام");
  });

  it("orders alerts red first while keeping each tone in insertion order", () => {
    const state: EstateState = {
      ...baseState(),
      invoices: [
        { id: "i1", propertyId: "p1", supplierId: "", number: "A", issueDate: "2026-02-10", dueDate: "2026-02-20", amount: 1, description: "x", paymentDate: "2026-02-20", paymentMethod: "bank", status: "unpaid" },
        { id: "i2", propertyId: "p1", supplierId: "", number: "B", issueDate: "2026-02-10", dueDate: "2026-02-20", amount: 1, description: "x", paymentDate: "2026-02-20", paymentMethod: "bank", status: "overdue" },
        { id: "i3", propertyId: "p1", supplierId: "", number: "C", issueDate: "2026-02-10", dueDate: "2026-02-20", amount: 1, description: "x", paymentDate: "2026-02-20", paymentMethod: "bank", status: "overdue" },
      ],
    };
    expect(getEstateAlerts(state, "2026-03-01").map((row) => row.id)).toEqual(["invoice-i2", "invoice-i3", "invoice-i1"]);
  });
});
