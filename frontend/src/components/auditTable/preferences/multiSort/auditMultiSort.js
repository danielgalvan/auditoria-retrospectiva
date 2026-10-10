import { getAuditColumnOptions } from "../../auditColumns";

export const DEFAULT_AUDIT_MULTI_SORT = [];

export function normalizeAuditMultiSort(preference, visibleColumnIds) {
  const visibleIds = new Set(visibleColumnIds || []);
  const sortableIds = new Set(
    getAuditColumnOptions()
      .filter(({ id, sortable }) => sortable && visibleIds.has(id))
      .map(({ id }) => id),
  );
  const requestedCriteria = Array.isArray(preference?.criteria) ? preference.criteria : [];
  const usedIds = new Set();

  return requestedCriteria.reduce((criteria, candidate) => {
    const columnId = candidate?.columnId;
    if (!sortableIds.has(columnId) || usedIds.has(columnId)) return criteria;
    usedIds.add(columnId);
    criteria.push({
      columnId,
      direction: candidate.direction === "desc" ? "desc" : "asc",
    });
    return criteria;
  }, []);
}

export function sortAuditsByCriteria(audits, criteria) {
  if (!Array.isArray(criteria) || criteria.length === 0) return audits;

  const columns = new Map(getAuditColumnOptions().map((column) => [column.id, column]));
  const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

  return audits
    .map((audit, index) => ({ audit, index }))
    .sort((left, right) => {
      for (const criterion of criteria) {
        const column = columns.get(criterion.columnId);
        if (!column?.getSortValue) continue;

        const leftValue = column.getSortValue(left.audit);
        const rightValue = column.getSortValue(right.audit);
        const leftEmpty =
          leftValue === null || leftValue === undefined || leftValue === "" || leftValue === "—";
        const rightEmpty =
          rightValue === null ||
          rightValue === undefined ||
          rightValue === "" ||
          rightValue === "—";
        if (leftEmpty || rightEmpty) {
          if (leftEmpty !== rightEmpty) return leftEmpty ? 1 : -1;
          continue;
        }

        const comparison =
          column.sortType === "number" || column.sortType === "currency"
            ? compareNumbers(leftValue, rightValue, column.sortType)
            : column.sortType === "date"
              ? compareDates(leftValue, rightValue)
              : collator.compare(String(leftValue), String(rightValue));

        if (comparison !== 0) return criterion.direction === "desc" ? -comparison : comparison;
      }
      return left.index - right.index;
    })
    .map(({ audit }) => audit);
}

function compareNumbers(left, right, type) {
  const parse = (value) => {
    const normalized =
      type === "currency"
        ? String(value)
            .replace(/[^\d,.-]/g, "")
            .replace(/\./g, "")
            .replace(",", ".")
        : String(value).trim();
    const number = Number(normalized);
    return Number.isFinite(number) ? number : null;
  };
  const leftNumber = parse(left);
  const rightNumber = parse(right);
  if (leftNumber === null || rightNumber === null) return 0;
  return leftNumber - rightNumber;
}

function compareDates(left, right) {
  const parse = (value) => {
    const match = String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime() : 0;
  };
  return parse(left) - parse(right);
}
