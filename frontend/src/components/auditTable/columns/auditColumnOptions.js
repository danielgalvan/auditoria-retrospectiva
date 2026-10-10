import { AUDIT_COLUMN_DEFINITIONS } from "./auditColumnDefinitions";
import { DEFAULT_VISIBLE_AUDIT_COLUMN_IDS, getVisibleAuditColumns } from "./auditColumnLayout";

export function getAuditColumnOptions() {
  return AUDIT_COLUMN_DEFINITIONS.map(
    ({
      id,
      label,
      title,
      required,
      defaultVisible,
      sortable,
      sortType,
      getSortValue,
      defaultWidth,
      minWidth,
    }) => ({
      id,
      label,
      title,
      required: Boolean(required),
      defaultVisible: Boolean(defaultVisible),
      sortable: Boolean(sortable),
      sortType,
      getSortValue,
      defaultWidth,
      minWidth,
    }),
  );
}

export function getMultiSortColumnOptions(
  visibleColumnIds = DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  columnOrder = visibleColumnIds,
) {
  return getVisibleAuditColumns(visibleColumnIds, columnOrder)
    .filter(({ sortable }) => sortable)
    .map(({ id, label }) => ({ id, label }));
}
