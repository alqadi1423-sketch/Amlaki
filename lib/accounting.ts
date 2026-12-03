import type { EstateState, Expense, Payment } from "./estate";

const cashAccount = (method: Payment["method"]) => (method === "cash" ? "1100" : "1110");

export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";
export type Account = { code: string; name: string; type: AccountType };
export type JournalLine = {
  accountCode: string;
  debit: number;
  credit: number;
  memo: string;
};
export type JournalEntry = {
  id: string;
  date: string;
  description: string;
  source: "payment" | "expense" | "deposit";
  lines: JournalLine[];
};

export const CHART_OF_ACCOUNTS: Account[] = [
  { code: "1100", name: "الصندوق", type: "asset" },
  { code: "1110", name: "البنك والتحويلات", type: "asset" },
  { code: "1200", name: "ذمم المستأجرين", type: "asset" },
  { code: "2100", name: "التزامات أخرى", type: "liability" },
  { code: "2200", name: "تأمينات المستأجرين", type: "liability" },
  { code: "3100", name: "حقوق الملكية", type: "equity" },
  { code: "4100", name: "إيراد الإيجارات", type: "income" },
  { code: "5100", name: "مصروف الصيانة", type: "expense" },
  { code: "5200", name: "مصروف الخدمات", type: "expense" },
  { code: "5300", name: "مصروف الإدارة", type: "expense" },
  { code: "5900", name: "مصروفات أخرى", type: "expense" },
];

const expenseAccounts: Record<Expense["category"], string> = {
  maintenance: "5100",
  utilities: "5200",
  management: "5300",
  other: "5900",
};

export function accountForPayment(payment: Payment): string {
  return cashAccount(payment.method);
}

export function buildJournal(state: EstateState): JournalEntry[] {
  const paymentEntries = state.payments.map((payment) => ({
    id: `payment-${payment.id}`,
    date: payment.date,
    description: `تحصيل إيجار ${payment.note || ""}`.trim(),
    source: "payment" as const,
    lines: [
      { accountCode: accountForPayment(payment), debit: payment.amount, credit: 0, memo: "استلام دفعة" },
      { accountCode: "4100", debit: 0, credit: payment.amount, memo: "إثبات إيراد الإيجار" },
    ],
  }));
  const expenseEntries = state.expenses.map((expense) => ({
    id: `expense-${expense.id}`,
    date: expense.date,
    description: expense.description,
    source: "expense" as const,
    lines: [
      { accountCode: expenseAccounts[expense.category], debit: expense.amount, credit: 0, memo: expense.description },
      { accountCode: cashAccount(expense.method ?? "cash"), debit: 0, credit: expense.amount, memo: "سداد مصروف" },
    ],
  }));
  const maintenanceInvoices = new Set(state.maintenances.map((item) => item.invoiceId).filter(Boolean));
  const invoiceEntries = state.invoices.flatMap((invoice) => {
    if (invoice.status === "draft") return [];
    const expenseAccount = maintenanceInvoices.has(invoice.id) ? "5100" : "5900";
    const payable = {
      id: `invoice-${invoice.id}-approval`,
      date: invoice.issueDate,
      description: `اعتماد فاتورة ${invoice.number}`,
      source: "expense" as const,
      lines: [
        { accountCode: expenseAccount, debit: invoice.amount, credit: 0, memo: invoice.description },
        { accountCode: "2100", debit: 0, credit: invoice.amount, memo: "التزام للمورد" },
      ],
    };
    if (invoice.status !== "paid") return [payable];
    return [
      payable,
      {
        id: `invoice-${invoice.id}-payment`,
        date: invoice.paymentDate,
        description: `سداد فاتورة ${invoice.number}`,
        source: "expense" as const,
        lines: [
          { accountCode: "2100", debit: invoice.amount, credit: 0, memo: "إقفال الالتزام" },
          { accountCode: cashAccount(invoice.paymentMethod), debit: 0, credit: invoice.amount, memo: "سداد للمورد" },
        ],
      },
    ];
  });
  const depositEntries = state.deposits.flatMap((deposit) => {
    const received: JournalEntry = {
      id: `deposit-${deposit.id}-receipt`,
      date: deposit.date,
      description: "استلام تأمين من مستأجر",
      source: "deposit",
      lines: [
        { accountCode: "1110", debit: deposit.amount, credit: 0, memo: "استلام التأمين" },
        { accountCode: "2200", debit: 0, credit: deposit.amount, memo: "التزام برد التأمين" },
      ],
    };
    if (deposit.status === "held") return [received];
    const settled: JournalEntry = {
      id: `deposit-${deposit.id}-${deposit.status}`,
      date: deposit.settledDate ?? deposit.date,
      description: deposit.status === "returned" ? "إعادة تأمين للمستأجر" : "تطبيق التأمين على الإيجار",
      source: "deposit",
      lines: [
        { accountCode: "2200", debit: deposit.amount, credit: 0, memo: "إقفال التزام التأمين" },
        deposit.status === "returned"
          ? { accountCode: "1110", debit: 0, credit: deposit.amount, memo: "رد التأمين" }
          : { accountCode: "4100", debit: 0, credit: deposit.amount, memo: "إيراد إيجار من التأمين" },
      ],
    };
    return [received, settled];
  });
  return [...paymentEntries, ...expenseEntries, ...invoiceEntries, ...depositEntries].sort((a, b) => b.date.localeCompare(a.date));
}

export function isBalanced(lines: JournalLine[]): boolean {
  const debit = lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = lines.reduce((sum, line) => sum + line.credit, 0);
  return Math.round(debit * 100) === Math.round(credit * 100) && debit > 0;
}

export function getTrialBalance(state: EstateState) {
  const totals = new Map(CHART_OF_ACCOUNTS.map((account) => [account.code, { debit: 0, credit: 0 }]));
  for (const entry of buildJournal(state)) {
    for (const line of entry.lines) {
      const total = totals.get(line.accountCode);
      if (!total) continue;
      total.debit += line.debit;
      total.credit += line.credit;
    }
  }
  return CHART_OF_ACCOUNTS.map((account) => {
    const total = totals.get(account.code)!;
    return { ...account, ...total, balance: total.debit - total.credit };
  });
}

export type BackupEnvelope = { format: "amlaki-backup"; version: 1; createdAt: string; data: EstateState; checksum: string };

function checksum(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function createBackup(state: EstateState, createdAt = new Date().toISOString()): BackupEnvelope {
  const data = JSON.stringify(state);
  return { format: "amlaki-backup", version: 1, createdAt, data: state, checksum: checksum(data) };
}

export function serializeBackup(state: EstateState): string {
  return JSON.stringify(createBackup(state), null, 2);
}

export function verifyBackup(value: unknown): EstateState {
  if (!value || typeof value !== "object") throw new Error("ملف النسخة الاحتياطية غير صالح.");
  const envelope = value as Partial<BackupEnvelope>;
  if (envelope.format !== "amlaki-backup" || envelope.version !== 1 || !envelope.data || typeof envelope.checksum !== "string") {
    throw new Error("هذه ليست نسخة احتياطية صالحة من أملاكي.");
  }
  const actual = checksum(JSON.stringify(envelope.data));
  if (actual !== envelope.checksum) throw new Error("فشل التحقق من سلامة النسخة الاحتياطية؛ لم يتم اعتمادها.");
  return envelope.data;
}
