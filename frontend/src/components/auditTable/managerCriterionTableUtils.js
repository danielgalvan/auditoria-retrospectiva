export function getCriterionColumns(criterionType, valueType) {
  const columns = [
    { id: "status", label: "Status", sortType: "text", getValue: (audit) => audit.status },
    {
      id: "auditNumber",
      label: "Número",
      sortType: "number",
      getValue: (audit) => audit.auditNumber,
    },
    {
      id: "receivedDate",
      label: "Dt. recebimento",
      sortType: "date",
      getValue: (audit) => audit.receivedDate,
    },
    {
      id: "startDate",
      label: "Dt. início",
      sortType: "date",
      getValue: (audit) => audit.startDate,
    },
    {
      id: "releaseDate",
      label: "Dt. liberação",
      sortType: "date",
      getValue: (audit) => audit.releaseDate,
    },
    {
      id: "analysisDeadline",
      label: "Prazo análise",
      sortType: "date",
      getValue: (audit) => audit.analysisDeadline,
    },
  ];

  if (criterionType === "P") {
    columns.push({
      id: "matchedProcedure",
      label: "Procedimento correspondente",
      sortType: "text",
      getValue: (audit) => audit.matchedProcedure,
    });
  }

  columns.push(
    {
      id: "calculatedValue",
      label: valueType === "C" ? "Valor calculado (critério)" : "Valor calculado",
      sortType: "currency",
      getValue: (audit) => audit.calculatedValue,
      isCriterionValue: criterionType === "V" && valueType === "C",
    },
    {
      id: "discountedValue",
      label: "Valor glosado",
      sortType: "currency",
      getValue: (audit) => audit.discountedValue,
    },
    {
      id: "releasedValue",
      label: valueType === "L" ? "Valor liberado (critério)" : "Valor liberado",
      sortType: "currency",
      getValue: (audit) => audit.releasedValue,
      isCriterionValue: criterionType === "V" && valueType === "L",
    },
  );

  return columns;
}

export function renderCriterionCell(audit, column) {
  if (column.id === "matchedProcedure") {
    if (!audit.matchedProcedure) return "—";
    const additionalCount = Math.max(0, audit.matchedProcedureCount - 1);
    return `${audit.matchedProcedure}${
      additionalCount > 0 ? ` (+ ${additionalCount} outro${additionalCount === 1 ? "" : "s"})` : ""
    }`;
  }
  return audit[column.id] ?? "—";
}

export function sortCriterionAudits(audits, columns, criteria) {
  if (criteria.length === 0) return audits;
  const columnsById = new Map(columns.map((column) => [column.id, column]));
  const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

  return audits
    .map((audit, index) => ({ audit, index }))
    .sort((left, right) => {
      for (const criterion of criteria) {
        const column = columnsById.get(criterion.columnId);
        if (!column) continue;
        const leftValue = column.getValue(left.audit);
        const rightValue = column.getValue(right.audit);
        const leftEmpty = isEmpty(leftValue);
        const rightEmpty = isEmpty(rightValue);
        if (leftEmpty || rightEmpty) {
          if (leftEmpty !== rightEmpty) return leftEmpty ? 1 : -1;
          continue;
        }

        const comparison = compareValues(leftValue, rightValue, column.sortType, collator);
        if (comparison !== 0) return criterion.direction === "desc" ? -comparison : comparison;
      }
      return left.index - right.index;
    })
    .map(({ audit }) => audit);
}

function isEmpty(value) {
  return value === null || value === undefined || value === "" || value === "—";
}

function compareValues(left, right, type, collator) {
  if (type === "number") return Number(left) - Number(right);
  if (type === "date") {
    const parseDate = (value) => {
      const match = String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      return match ? new Date(+match[3], +match[2] - 1, +match[1]).getTime() : 0;
    };
    return parseDate(left) - parseDate(right);
  }
  if (type === "currency") return parseCurrency(left) - parseCurrency(right);
  return collator.compare(String(left), String(right));
}

function parseCurrency(value) {
  const normalized = String(value)
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}
