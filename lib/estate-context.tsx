import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import {
  createDemoState,
  deleteRecord,
  emptyState,
  parseEstateState,
  saveRecord,
  type EntityKind,
  type EstateState,
} from "./estate";
import type { Activity } from "./estate";
import { createBackup } from "./accounting";

/** Prototype only: unencrypted on-device storage; no backend sync or authentication. */
export const ESTATE_STORAGE_KEY = "amlaki.estate.v1";
export const ESTATE_PRE_RESTORE_BACKUP_KEY = "amlaki.estate.pre-restore.v1";
/**
 * The whole workspace lives in one AsyncStorage value. Android cannot read a
 * single row much larger than ~2MB, so the activity log keeps only recent entries.
 */
export const MAX_ACTIVITIES = 1000;

const ENTITY_LABELS: Record<EntityKind, string> = {
  property: "عقار",
  unit: "وحدة",
  tenant: "مستأجر",
  contract: "عقد",
  payment: "دفعة",
  expense: "مصروف",
  supplier: "مورد",
  maintenance: "طلب صيانة",
  invoice: "فاتورة",
  deposit: "تأمين",
  insurance: "وثيقة تأمين",
};
const COLLECTION_OF: Record<EntityKind, keyof EstateState> = {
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
};
const activityId = () =>
  `activity-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export function appendActivity(activities: Activity[], activity: Activity): Activity[] {
  return [...activities, activity].slice(-MAX_ACTIVITIES);
}

type EstateSnapshot = {
  state: EstateState;
  ready: boolean;
  error: string | null;
};
type EstateContextValue = EstateSnapshot & {
  save: (kind: EntityKind, record: Record<string, unknown>) => Promise<void>;
  remove: (kind: EntityKind, id: string) => Promise<void>;
  reset: (mode: "empty" | "demo") => Promise<void>;
  restore: (next: EstateState) => Promise<void>;
};
export type LocalEstateStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};
type InitialResult = {
  state: EstateState;
  error: string | null;
  blocked: boolean;
};
const EstateContext = createContext<EstateContextValue | undefined>(undefined);

async function loadInitialState(
  storage: LocalEstateStorage,
): Promise<InitialResult> {
  let raw: string | null;
  try {
    raw = await storage.getItem(ESTATE_STORAGE_KEY);
  } catch {
    return {
      state: emptyState(),
      blocked: true,
      error:
        "تعذّر قراءة البيانات المحلية. لم نغيّر البيانات المحفوظة. أغلق التطبيق وحاول مجدداً، أو استخدم إعادة التهيئة إذا كنت تقبل استبدالها.",
    };
  }
  if (raw !== null) {
    try {
      return {
        state: parseEstateState(JSON.parse(raw)),
        error: null,
        blocked: false,
      };
    } catch {
      return {
        state: emptyState(),
        blocked: true,
        error:
          "البيانات المحلية غير قابلة للقراءة أو تحتوي سجلات غير صالحة. لم يتم استبدالها. يمكنك إعادة فتح التطبيق، أو إعادة التهيئة لاستبدال البيانات.",
      };
    }
  }
  const demo = createDemoState();
  try {
    // First launch must persist successfully before exposing the demo to the UI.
    await storage.setItem(ESTATE_STORAGE_KEY, JSON.stringify(demo));
    return { state: demo, error: null, blocked: false };
  } catch {
    return {
      state: emptyState(),
      blocked: true,
      error:
        "تعذّر حفظ بيانات البداية. تحقق من مساحة الجهاز ثم أعد فتح التطبيق، أو جرّب إعادة التهيئة.",
    };
  }
}

/**
 * One local store per provider. Injectable storage allows deterministic tests.
 * Initialization is idempotent; ALL mutations await it and share one FIFO queue.
 * No effect-driven writes, and no UI state commits before durable persistence.
 */
export function createEstateStore(storage: LocalEstateStorage = AsyncStorage) {
  let snapshot: EstateSnapshot = {
    state: emptyState(),
    ready: false,
    error: null,
  };
  let blocked = false;
  let initialization: Promise<void> | null = null;
  let queue: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (next: EstateSnapshot) => {
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const initialize = (): Promise<void> => {
    if (!initialization) {
      initialization = loadInitialState(storage).then((result) => {
        blocked = result.blocked;
        publish({ state: result.state, ready: true, error: result.error });
      });
    }
    return initialization;
  };
  const enqueue = (operation: () => Promise<void>): Promise<void> => {
    const next = queue.then(async () => {
      await initialize();
      await operation();
    });
    // A failed mutation does not poison subsequent saves or reset attempts.
    queue = next.catch(() => undefined);
    return next.catch((cause: unknown) => {
      // Shared error is reserved for initialization failures; forms handle these.
      const message =
        cause instanceof Error
          ? cause.message
          : "تعذّر تنفيذ العملية. حاول مجدداً.";
      throw new Error(message);
    });
  };
  const persist = async (next: EstateState): Promise<void> => {
    try {
      await storage.setItem(ESTATE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      throw new Error(
        "تعذّر حفظ البيانات على الجهاز. لم تُطبّق التغييرات. تحقق من المساحة المتاحة ثم حاول مجدداً.",
      );
    }
    publish({ state: next, ready: true, error: null });
  };
  const save = (
    kind: EntityKind,
    record: Record<string, unknown>,
  ): Promise<void> => {
    // Capture form values at invocation, not after older queued writes finish.
    const input =
      record && typeof record === "object" && !Array.isArray(record)
        ? { ...record }
        : record;
    return enqueue(async () => {
      if (blocked)
        throw new Error(
          "لا يمكن الحفظ لأن البيانات المحلية لم تُحمّل بصورة سليمة. أعد فتح التطبيق أو أعد التهيئة أولاً لاستبدالها.",
        );
      const next = saveRecord(snapshot.state, kind, input);
      const creating = input.id === undefined;
      const collection = next[COLLECTION_OF[kind]] as { id: string }[];
      const activity: Activity = {
        id: activityId(),
        at: new Date().toISOString(),
        action: creating ? "create" : "update",
        entity: kind,
        // A new record is appended, so its generated id is the last one.
        entityId: creating ? (collection[collection.length - 1]?.id ?? "") : String(input.id),
        summary: `${creating ? "إضافة" : "تعديل"} ${ENTITY_LABELS[kind]}`,
      };
      await persist({ ...next, activities: appendActivity(next.activities, activity) });
    });
  };
  const remove = (kind: EntityKind, id: string): Promise<void> =>
    enqueue(async () => {
      if (blocked)
        throw new Error(
          "لا يمكن الحذف لأن البيانات المحلية لم تُحمّل بصورة سليمة. أعد فتح التطبيق أو أعد التهيئة أولاً.",
        );
      const next = deleteRecord(snapshot.state, kind, id);
      const activity: Activity = {
        id: activityId(),
        at: new Date().toISOString(),
        action: "delete",
        entity: kind,
        entityId: id,
        summary: `حذف ${ENTITY_LABELS[kind]}`,
      };
      await persist({ ...next, activities: appendActivity(next.activities, activity) });
    });
  const reset = (mode: "empty" | "demo"): Promise<void> =>
    enqueue(async () => {
      if (mode !== "empty" && mode !== "demo")
        throw new Error("اختر إعادة التهيئة ببيانات فارغة أو بيانات تجريبية.");
      const next = mode === "demo" ? createDemoState() : emptyState();
      next.activities = [{
        id: `activity-${Date.now().toString(36)}`,
        at: new Date().toISOString(),
        action: "reset",
        entity: "workspace",
        entityId: mode,
        summary: mode === "demo" ? "إعادة تحميل البيانات التجريبية" : "بدء مساحة عمل فارغة",
      }];
      await persist(next);
      blocked = false;
    });
  const restore = (next: EstateState): Promise<void> =>
    enqueue(async () => {
      if (blocked)
        throw new Error(
          "لا يمكن الاستعادة لأن البيانات الحالية لم تُحمّل بصورة سليمة. أعد فتح التطبيق أو استخدم إعادة التهيئة أولاً.",
        );
      const validated = parseEstateState(next);
      try {
        await storage.setItem(
          ESTATE_PRE_RESTORE_BACKUP_KEY,
          JSON.stringify(createBackup(snapshot.state)),
        );
        const activity: Activity = {
          id: activityId(),
          at: new Date().toISOString(),
          action: "restore",
          entity: "backup",
          entityId: "restore",
          summary: "استعادة نسخة احتياطية بعد التحقق",
        };
        await persist({ ...validated, activities: appendActivity(validated.activities, activity) });
      } catch (cause) {
        throw cause instanceof Error
          ? cause
          : new Error("تعذّرت استعادة النسخة. بقيت البيانات الحالية دون تغيير.");
      }
    });
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    initialize,
    save,
    remove,
    reset,
    restore,
  };
}

export function EstateProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => createEstateStore());
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  useEffect(() => {
    void store.initialize();
  }, [store]);
  return (
    <EstateContext.Provider
      value={{ ...snapshot, save: store.save, remove: store.remove, reset: store.reset, restore: store.restore }}
    >
      {children}
    </EstateContext.Provider>
  );
}

export function useEstate(): EstateContextValue {
  const value = useContext(EstateContext);
  if (!value) throw new Error("يجب استخدام بيانات أملاكي داخل EstateProvider.");
  return value;
}
