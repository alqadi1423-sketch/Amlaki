import {
  formatDate,
  formatMoney,
  getContractBalance,
  today,
  type EstateState,
  RIYAL,
} from "./estate";

export type AlertRow = {
  id: string;
  title: string;
  detail: string;
  tone: "red" | "amber" | "green";
  icon:
    | "alert-circle-outline"
    | "time-outline"
    | "document-text-outline"
    | "construct-outline"
    | "shield-checkmark-outline";
  route: string;
};

export function getEstateAlerts(state: EstateState, asOf = today()): AlertRow[] {
  const rows: AlertRow[] = [];
  for (const contract of state.contracts) {
    const balance = getContractBalance(contract, state.payments, asOf);
    const tenant =
      state.tenants.find((item) => item.id === contract.tenantId)?.name ??
      "مستأجر";
    if (balance.overdue > 0)
      rows.push({
        id: `overdue-${contract.id}`,
        title: `متأخرات ${tenant}`,
        detail: `${formatMoney(balance.overdue)} ${RIYAL} · حتى ${formatDate(asOf)}`,
        tone: "red",
        icon: "alert-circle-outline",
        route: `/(tabs)/contracts?contract=${contract.id}`,
      });
    const end = new Date(`${contract.endDate}T12:00:00Z`).getTime();
    const days = Math.ceil(
      (end - new Date(`${asOf}T12:00:00Z`).getTime()) / 86400000,
    );
    if (days >= 0 && days <= 30)
      rows.push({
        id: `contract-${contract.id}`,
        title: `العقد يقترب من الانتهاء: ${tenant}`,
        detail: `ينتهي في ${formatDate(contract.endDate)} · خلال ${days} يومًا`,
        tone: "amber",
        icon: "time-outline",
        route: `/(tabs)/contracts?contract=${contract.id}`,
      });
  }
  for (const invoice of state.invoices.filter(
    (item) => item.status === "unpaid" || item.status === "overdue",
  ))
    rows.push({
      id: `invoice-${invoice.id}`,
      title: `فاتورة غير مسددة ${invoice.number}`,
      detail: `${formatMoney(invoice.amount)} ${RIYAL} · تستحق ${formatDate(invoice.dueDate)}`,
      tone: invoice.status === "overdue" ? "red" : "amber",
      icon: "document-text-outline",
      route: "/(tabs)/operations",
    });
  for (const maintenance of state.maintenances.filter(
    (item) => item.status === "open" || item.status === "in_progress",
  )) {
    const property =
      state.properties.find((item) => item.id === maintenance.propertyId)?.name ??
      "عقار";
    const overdue = maintenance.date < asOf;
    rows.push({
      id: `maintenance-${maintenance.id}`,
      title: `${overdue ? "صيانة متأخرة" : "صيانة مفتوحة"}: ${maintenance.title}`,
      detail: `${property} · ${maintenance.status === "in_progress" ? "قيد التنفيذ" : "مفتوح"} · منذ ${formatDate(maintenance.date)}`,
      tone: overdue || maintenance.priority === "high" ? "red" : "amber",
      icon: "construct-outline",
      route: "/(tabs)/operations",
    });
  }
  for (const insurance of state.insurances) {
    const property =
      state.properties.find((item) => item.id === insurance.propertyId)?.name ??
      "عقار";
    const days = Math.ceil(
      (new Date(`${insurance.expiryDate}T12:00:00Z`).getTime() -
        new Date(`${asOf}T12:00:00Z`).getTime()) /
        86400000,
    );
    if (days < 0 || days <= 30)
      rows.push({
        id: `insurance-${insurance.id}`,
        title: days < 0 ? `وثيقة تأمين منتهية: ${insurance.policyNumber}` : `وثيقة تأمين تقترب من الانتهاء: ${insurance.policyNumber}`,
        detail: `${property} · تنتهي في ${formatDate(insurance.expiryDate)}${days < 0 ? "" : ` · خلال ${days} يومًا`}`,
        tone: days < 0 ? "red" : "amber",
        icon: "shield-checkmark-outline",
        route: "/(tabs)/operations",
      });
  }
  // Stable sort: urgent (red) first, then amber, keeping insertion order within each tone.
  const rank = { red: 0, amber: 1, green: 2 } as const;
  return rows.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
