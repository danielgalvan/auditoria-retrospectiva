import {
  AUDIT_COLUMN_DEFINITIONS,
  MIN_AUDIT_COLUMN_WIDTH,
  REQUIRED_AUDIT_COLUMN_ID,
} from "./auditColumnDefinitions";

const AUDIT_COLUMNS_BY_ID = new Map(AUDIT_COLUMN_DEFINITIONS.map((column) => [column.id, column]));
export const DEFAULT_AUDIT_COLUMN_ORDER = AUDIT_COLUMN_DEFINITIONS.map(({ id }) => id);
export const DEFAULT_VISIBLE_AUDIT_COLUMN_IDS = AUDIT_COLUMN_DEFINITIONS.filter(
  ({ defaultVisible }) => defaultVisible,
).map(({ id }) => id);

export function getDefaultAuditColumnLayout() {
  return {
    columnOrder: [...DEFAULT_AUDIT_COLUMN_ORDER],
    visibleColumnIds: [...DEFAULT_VISIBLE_AUDIT_COLUMN_IDS],
    columnWidths: {},
  };
}

export function normalizeAuditColumnLayout(preference) {
  const candidate = preference && typeof preference === "object" ? preference : {};
  const hasSavedProviderProtocolColumn =
    Array.isArray(candidate.columnOrder) &&
    candidate.columnOrder.includes("providerProtocolNumber");
  const hasSavedBeneficiaryTypeColumn =
    Array.isArray(candidate.columnOrder) && candidate.columnOrder.includes("beneficiaryType");
  const hasSavedAttendanceDateColumn =
    Array.isArray(candidate.columnOrder) && candidate.columnOrder.includes("attendanceDate");
  const columnOrder = getAuditColumnsInOrder(candidate.columnOrder).map(({ id }) => id);
  const requestedVisibleIds = new Set(
    Array.isArray(candidate.visibleColumnIds)
      ? candidate.visibleColumnIds
      : DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  );
  // Preserve the previous combined Prestador column's visibility when loading saved layouts.
  if (requestedVisibleIds.has("provider") && !requestedVisibleIds.has("providerCode")) {
    requestedVisibleIds.add("providerCode");
  }
  if (Array.isArray(candidate.visibleColumnIds) && !hasSavedProviderProtocolColumn) {
    requestedVisibleIds.add("providerProtocolNumber");
  }
  if (Array.isArray(candidate.visibleColumnIds) && !hasSavedBeneficiaryTypeColumn) {
    requestedVisibleIds.add("beneficiaryType");
  }
  if (Array.isArray(candidate.visibleColumnIds) && !hasSavedAttendanceDateColumn) {
    requestedVisibleIds.add("attendanceDate");
  }
  const visibleColumnIds = columnOrder.filter(
    (id) => id === REQUIRED_AUDIT_COLUMN_ID || requestedVisibleIds.has(id),
  );
  const widthsById = new Map(
    AUDIT_COLUMN_DEFINITIONS.map(({ id, minWidth }) => [id, minWidth ?? MIN_AUDIT_COLUMN_WIDTH]),
  );
  const columnWidths = Object.fromEntries(
    Object.entries(
      candidate.columnWidths && typeof candidate.columnWidths === "object"
        ? candidate.columnWidths
        : {},
    )
      .filter(
        ([id, width]) => widthsById.has(id) && Number.isFinite(Number(width)) && Number(width) > 0,
      )
      .map(([id, width]) => [
        id,
        Math.min(800, Math.max(widthsById.get(id), Math.round(Number(width)))),
      ]),
  );

  return { columnOrder, visibleColumnIds, columnWidths };
}

export function getAuditColumnsInOrder(columnOrder = DEFAULT_AUDIT_COLUMN_ORDER) {
  const requestedIds = Array.isArray(columnOrder) ? columnOrder : [];
  const migratedIds = [...requestedIds];
  const providerIndex = migratedIds.indexOf("provider");
  if (providerIndex >= 0 && !migratedIds.includes("providerCode")) {
    migratedIds.splice(providerIndex, 0, "providerCode");
  }
  if (!migratedIds.includes("providerProtocolNumber")) {
    const batchIndex = migratedIds.indexOf("batch");
    const insertionIndex = batchIndex < 0 ? migratedIds.length : batchIndex + 1;
    migratedIds.splice(insertionIndex, 0, "providerProtocolNumber");
  }
  const orderedIds = [
    REQUIRED_AUDIT_COLUMN_ID,
    ...migratedIds.filter((id) => id !== REQUIRED_AUDIT_COLUMN_ID),
  ];
  const uniqueIds = [...new Set(orderedIds)].filter((id) => AUDIT_COLUMNS_BY_ID.has(id));
  const includedIds = new Set(uniqueIds);

  return [
    ...uniqueIds.map((id) => AUDIT_COLUMNS_BY_ID.get(id)),
    ...AUDIT_COLUMN_DEFINITIONS.filter(({ id }) => !includedIds.has(id)),
  ];
}

export function getVisibleAuditColumns(
  visibleColumnIds = DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  columnOrder = DEFAULT_AUDIT_COLUMN_ORDER,
) {
  const visibleIds = new Set(Array.isArray(visibleColumnIds) ? visibleColumnIds : []);
  return getAuditColumnsInOrder(columnOrder).filter(
    ({ id, required }) => required || visibleIds.has(id),
  );
}
