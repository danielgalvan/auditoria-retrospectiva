import { useCallback, useEffect, useRef, useState } from "react";

import {
  deleteAuditTablePreference,
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../../../../services/audit/preferences/auditTablePreferencesService";
import {
  BILLING_ITEM_COLUMNS,
  BILLING_ITEM_VALUE_COLUMN_ORDER,
  BILLING_ITEMS_MIN_COLUMN_WIDTH,
  DEFAULT_BILLING_ITEM_COLUMN_ORDER,
  getBillingItemColumnsInOrder,
  migrateBillingItemColumnId,
} from "../billingItemColumns";
const MAX_COLUMN_WIDTH = 800;
const BILLING_ITEMS_LAYOUT_VERSION = 2;
const PREFERENCE_CONTEXT = "billing_items";
const SAVE_DEBOUNCE_MS = 500;

export function useBillingItemsPreferences() {
  const [preference, setPreference] = useState(createDefaultPreference);
  const [ready, setReady] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);
  const saveQueueRef = useRef(Promise.resolve());
  const revisionRef = useRef(0);
  const restoringRef = useRef(false);

  useEffect(() => {
    let active = true;

    getAuditTablePreference("layout", "user", PREFERENCE_CONTEXT)
      .then((result) => {
        if (!active) return;

        setPreference(normalizeBillingItemsPreference(result.preference));
        setCanPersist(true);
        setDirty(false);
        setError(null);
        setReady(true);
      })
      .catch((loadError) => {
        if (!active) return;
        setCanPersist(false);
        setError(
          `Não foi possível carregar as preferências dos itens faturados: ${loadError.message}`,
        );
        setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !canPersist || !dirty || restoringRef.current) return undefined;

    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      const snapshot = preference;
      const revision = revisionRef.current;
      setIsSaving(true);
      setError(null);

      const saveOperation = saveQueueRef.current
        .catch(() => undefined)
        .then(() => saveAuditTablePreference("layout", "user", snapshot, PREFERENCE_CONTEXT));
      saveQueueRef.current = saveOperation;

      saveOperation
        .then(() => {
          if (revisionRef.current === revision) {
            setDirty(false);
          }
        })
        .catch((saveError) => {
          setError(
            `Não foi possível salvar as preferências dos itens faturados: ${saveError.message}`,
          );
        })
        .finally(() => setIsSaving(false));
    }, SAVE_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [canPersist, dirty, preference, ready]);

  const updatePreference = useCallback(
    (changes) => {
      if (!ready || !canPersist || restoringRef.current) return;
      revisionRef.current += 1;
      setPreference((current) => normalizeBillingItemsPreference({ ...current, ...changes }));
      setDirty(true);
    },
    [canPersist, ready],
  );

  const setColumnOrder = useCallback(
    (columnOrder) => updatePreference({ columnOrder }),
    [updatePreference],
  );

  const setColumnWidth = useCallback(
    (columnId, width) => {
      updatePreference({
        columnWidths: { ...preference.columnWidths, [columnId]: width },
      });
    },
    [preference.columnWidths, updatePreference],
  );

  const setSort = useCallback(
    (sortColumnId, sortDirection) => {
      updatePreference({ sortColumnId, sortDirection });
    },
    [updatePreference],
  );

  const restoreDefaults = useCallback(async () => {
    if (!ready || !canPersist || restoringRef.current) return;
    restoringRef.current = true;
    setIsRestoring(true);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    try {
      await saveQueueRef.current.catch(() => undefined);
      await deleteAuditTablePreference("layout", "user", PREFERENCE_CONTEXT, true);
      revisionRef.current += 1;
      setPreference(createDefaultPreference());
      setDirty(false);
      setError(null);
    } catch (restoreError) {
      setError(`Não foi possível restaurar o padrão: ${restoreError.message}`);
    } finally {
      restoringRef.current = false;
      setIsRestoring(false);
    }
  }, [canPersist, ready]);

  return {
    ...preference,
    ready,
    canPersist,
    isSaving,
    isRestoring,
    error,
    setColumnOrder,
    setColumnWidth,
    setSort,
    restoreDefaults,
  };
}

function createDefaultPreference() {
  return {
    version: BILLING_ITEMS_LAYOUT_VERSION,
    columnOrder: DEFAULT_BILLING_ITEM_COLUMN_ORDER,
    columnWidths: {},
    sortColumnId: null,
    sortDirection: null,
  };
}

export function normalizeBillingItemsPreference(value = {}) {
  value = value ?? {};
  const hasSavedColumnOrder = Array.isArray(value.columnOrder);
  const shouldResetValueColumnOrder =
    hasSavedColumnOrder && value.version !== BILLING_ITEMS_LAYOUT_VERSION;
  const migratedColumnOrder = (
    hasSavedColumnOrder ? value.columnOrder : DEFAULT_BILLING_ITEM_COLUMN_ORDER
  ).map(migrateBillingItemColumnId);

  if (!migratedColumnOrder.includes("providerProtocolNumber")) {
    const batchIndex = migratedColumnOrder.indexOf("batch");
    if (batchIndex >= 0) {
      migratedColumnOrder.splice(batchIndex + 1, 0, "providerProtocolNumber");
    }
  }

  if (shouldResetValueColumnOrder) {
    const valueColumnIds = new Set(BILLING_ITEM_VALUE_COLUMN_ORDER);
    const insertionIndex = migratedColumnOrder.findIndex((id) => valueColumnIds.has(id));
    const otherColumnIds = migratedColumnOrder.filter((id) => !valueColumnIds.has(id));
    otherColumnIds.splice(Math.max(insertionIndex, 0), 0, ...BILLING_ITEM_VALUE_COLUMN_ORDER);
    migratedColumnOrder.splice(0, migratedColumnOrder.length, ...otherColumnIds);
  }

  const columnOrder = getBillingItemColumnsInOrder(migratedColumnOrder).map(({ id }) => id);
  const requestedWidths =
    value.columnWidths && typeof value.columnWidths === "object" ? value.columnWidths : {};
  const columnWidths = {};
  Object.entries(requestedWidths).forEach(([savedId, width]) => {
    const id = migrateBillingItemColumnId(savedId);
    if (
      !BILLING_ITEM_COLUMNS.some((column) => column.id === id) ||
      !Number.isFinite(Number(width)) ||
      (savedId !== id && Object.hasOwn(columnWidths, id))
    ) {
      return;
    }

    const column = BILLING_ITEM_COLUMNS.find((item) => item.id === id);
    columnWidths[id] = Math.min(
      MAX_COLUMN_WIDTH,
      Math.max(column.minWidth || BILLING_ITEMS_MIN_COLUMN_WIDTH, Math.round(width)),
    );
  });

  const sortColumnId = migrateBillingItemColumnId(value.sortColumnId);
  const validSort =
    BILLING_ITEM_COLUMNS.some(({ id }) => id === sortColumnId) &&
    ["asc", "desc"].includes(value.sortDirection);

  return {
    version: BILLING_ITEMS_LAYOUT_VERSION,
    columnOrder,
    columnWidths,
    sortColumnId: validSort ? sortColumnId : null,
    sortDirection: validSort ? value.sortDirection : null,
  };
}
