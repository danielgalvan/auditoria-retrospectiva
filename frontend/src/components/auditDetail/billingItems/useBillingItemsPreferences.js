import { useCallback, useEffect, useRef, useState } from "react";

import {
  deleteAuditTablePreference,
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../../services/auditTablePreferencesService";
import {
  BILLING_ITEM_COLUMNS,
  BILLING_ITEM_VALUE_COLUMN_ORDER,
  BILLING_ITEMS_MIN_COLUMN_WIDTH,
  DEFAULT_BILLING_ITEM_COLUMN_ORDER,
  getBillingItemColumnsInOrder,
  migrateBillingItemColumnId,
} from "./billingItemColumns";
import {
  getBillingItemsUserScopeKey,
  getLegacyBillingItemsConnectionScopeKey,
} from "./billingItemsPreferenceScope";

const MAX_COLUMN_WIDTH = 800;
const BILLING_ITEMS_LAYOUT_VERSION = 2;
const PREFERENCE_CONTEXT = "billing_items";
const SAVE_DEBOUNCE_MS = 500;

export function useBillingItemsPreferences(auditNumber) {
  const initialAuditNumberRef = useRef(auditNumber);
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

        const legacy = result.found ? null : loadLegacyPreference(initialAuditNumberRef.current);
        setPreference(
          normalizeBillingItemsPreference(result.found ? result.preference : legacy?.preference),
        );
        setCanPersist(true);
        setDirty(Boolean(legacy));
        setError(null);
        setReady(true);

        if (result.found) removeLegacyPreferences();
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
            removeLegacyPreferences();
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
      removeLegacyPreferences();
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
  const hasSavedColumnOrder = Array.isArray(value.columnOrder);
  const shouldResetValueColumnOrder =
    hasSavedColumnOrder && value.version !== BILLING_ITEMS_LAYOUT_VERSION;
  const migratedColumnOrder = (
    hasSavedColumnOrder ? value.columnOrder : DEFAULT_BILLING_ITEM_COLUMN_ORDER
  ).map(migrateBillingItemColumnId);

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

    columnWidths[id] = Math.min(
      MAX_COLUMN_WIDTH,
      Math.max(BILLING_ITEMS_MIN_COLUMN_WIDTH, Math.round(width)),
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

function loadLegacyPreference(auditNumber) {
  try {
    const layout =
      window.localStorage.getItem(getLegacyLayoutKey()) ||
      window.localStorage.getItem(getOldConnectionLayoutKey());
    const sort = window.localStorage.getItem(getLegacySortKey());
    let sessionSort = null;
    if (auditNumber) {
      const oldTableState = JSON.parse(
        window.sessionStorage.getItem(`audit-billing-items-table:${auditNumber}`) || "null",
      );
      if (oldTableState?.sortColumnId) {
        sessionSort = {
          sortColumnId: migrateBillingItemColumnId(oldTableState.sortColumnId),
          sortDirection: oldTableState.sortDirection,
        };
      }
    }
    if (!layout && !sort && !sessionSort) return null;
    return {
      preference: {
        ...(layout ? JSON.parse(layout) : {}),
        ...(sessionSort || {}),
        ...(sort ? JSON.parse(sort) : {}),
      },
    };
  } catch {
    return null;
  }
}

function removeLegacyPreferences() {
  try {
    window.localStorage.removeItem(getLegacyLayoutKey());
    window.localStorage.removeItem(getOldConnectionLayoutKey());
    window.localStorage.removeItem(getLegacySortKey());
  } catch {
    // Uma falha ao limpar o legado não afeta a preferência persistida no servidor.
  }
}

function getLegacyLayoutKey() {
  return `audit-billing-items-column-layout:${getBillingItemsUserScopeKey()}`;
}

function getOldConnectionLayoutKey() {
  return `audit-billing-items-column-layout:${getLegacyBillingItemsConnectionScopeKey()}`;
}

function getLegacySortKey() {
  return `audit-billing-items-sort:${getBillingItemsUserScopeKey()}`;
}
