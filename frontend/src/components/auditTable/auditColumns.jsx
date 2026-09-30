import { AuditCurrencyCell, AuditDiscountCell, AuditStatusCell } from "./AuditColumnCells";

export const REQUIRED_AUDIT_COLUMN_ID = "status";
export const MIN_AUDIT_COLUMN_WIDTH = 75;

export const AUDIT_COLUMN_DEFINITIONS = [
  {
    id: "status",
    label: "Status",
    title: "Situação da auditoria",
    required: true,
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.status,
    defaultWidth: 56,
    minWidth: 56,
    cellClassName: "audit-status-cell",
    renderCell: (audit) => <AuditStatusCell status={audit.status} />,
  },
  {
    id: "auditNumber",
    label: "Número",
    title: "Número da auditoria",
    defaultVisible: true,
    sortable: true,
    sortType: "number",
    getSortValue: (audit) => audit.nrSeqAnalise,
    renderCell: (audit) => audit.nrSeqAnalise,
  },
  {
    id: "responsible",
    label: "Responsável",
    title: "Responsável pela auditoria",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.responsible,
    renderCell: (audit) => audit.responsible,
  },
  {
    id: "batch",
    label: "Lote",
    title: "Número do lote",
    defaultVisible: true,
    sortable: true,
    sortType: "number",
    getSortValue: (audit) => audit.batch,
    renderCell: (audit) => audit.batch,
  },
  {
    id: "batchProtocol",
    label: "Protocolo do lote",
    title: "Protocolo do lote",
    defaultVisible: true,
    sortable: true,
    sortType: "number",
    getSortValue: (audit) => audit.protocol,
    renderCell: (audit) => audit.protocol,
  },
  {
    id: "operatorGuide",
    label: "Nº guia (operadora)",
    title: "Número da guia da operadora",
    defaultVisible: true,
    sortable: true,
    sortType: "number",
    getSortValue: (audit) => audit.operatorGuide,
    renderCell: (audit) => audit.operatorGuide,
  },
  {
    id: "accountType",
    label: "Tipo da conta",
    title: "Tipo da conta",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.accountType,
    renderCell: (audit) => audit.accountType,
  },
  {
    id: "guideType",
    label: "Tipo da guia",
    title: "Tipo da guia",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.type,
    renderCell: (audit) => audit.type,
  },
  {
    id: "group",
    label: "Grupo responsável",
    title: "Grupo responsável",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.group,
    headerClassName: "group-column",
    cellClassName: "group-column",
    defaultWidth: 180,
    minWidth: MIN_AUDIT_COLUMN_WIDTH,
    getCellTitle: (audit) => audit.group || undefined,
    renderCell: (audit) => <span className="group-value">{audit.group}</span>,
  },
  {
    id: "providerCode",
    label: "Cód. prestador",
    title: "Código do prestador",
    defaultVisible: true,
    sortable: true,
    sortType: "number",
    getSortValue: (audit) => audit.providerCode,
    defaultWidth: 110,
    minWidth: MIN_AUDIT_COLUMN_WIDTH,
    renderCell: (audit) => audit.providerCode || "—",
  },
  {
    id: "provider",
    label: "Prestador",
    title: "Prestador",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.provider,
    headerClassName: "provider-column",
    cellClassName: "provider-column",
    defaultWidth: 220,
    minWidth: MIN_AUDIT_COLUMN_WIDTH,
    getCellTitle: (audit) => audit.provider || undefined,
    renderCell: (audit) => <span className="provider-value">{audit.provider}</span>,
  },
  {
    id: "beneficiary",
    label: "Beneficiário",
    title: "Beneficiário",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.beneficiary,
    renderCell: (audit) => audit.beneficiary,
  },
  {
    id: "cardNumber",
    label: "Nº carteirinha",
    title: "Número da carteirinha do beneficiário",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.cardNumber,
    renderCell: (audit) => audit.cardNumber || "—",
  },
  {
    id: "receivedDate",
    label: "Dt. recebimento",
    title: "Data de recebimento",
    defaultVisible: true,
    sortable: true,
    sortType: "date",
    getSortValue: (audit) => audit.receivedDate,
    renderCell: (audit) => audit.receivedDate,
  },
  {
    id: "startDate",
    label: "Dt. início",
    title: "Data de início",
    defaultVisible: true,
    sortable: true,
    sortType: "date",
    getSortValue: (audit) => audit.startDate,
    renderCell: (audit) => audit.startDate,
  },
  {
    id: "releasedDate",
    label: "Dt. liberação",
    title: "Data de liberação",
    defaultVisible: true,
    sortable: true,
    sortType: "date",
    getSortValue: (audit) => audit.endDate,
    renderCell: (audit) => audit.endDate,
  },
  {
    id: "analysisDeadline",
    label: "Prazo da análise",
    title: "Data limite para análise",
    defaultVisible: true,
    sortable: true,
    sortType: "date",
    getSortValue: (audit) => audit.analysisDeadline,
    renderCell: (audit) => audit.analysisDeadline,
  },
  {
    id: "calculatedValue",
    label: "Vl. calculado",
    title: "Valor calculado",
    defaultVisible: true,
    sortable: true,
    sortType: "currency",
    getSortValue: (audit) => audit.calculatedValue,
    cellClassName: "financial-cell",
    minWidth: MIN_AUDIT_COLUMN_WIDTH,
    renderCell: (audit) => <AuditCurrencyCell value={audit.calculatedValue} />,
  },
  {
    id: "discountedValue",
    label: "Vl. glosa",
    title: "Valor de glosa",
    defaultVisible: true,
    sortable: true,
    sortType: "currency",
    getSortValue: (audit) => audit.discountedValue,
    cellClassName: "financial-cell",
    minWidth: MIN_AUDIT_COLUMN_WIDTH,
    renderCell: (audit) => <AuditDiscountCell value={audit.discountedValue} />,
  },
  {
    id: "releasedValue",
    label: "Vl. liberado",
    title: "Valor liberado",
    defaultVisible: true,
    sortable: true,
    sortType: "currency",
    getSortValue: (audit) => audit.releasedValue,
    cellClassName: "financial-cell",
    minWidth: MIN_AUDIT_COLUMN_WIDTH,
    renderCell: (audit) => <AuditCurrencyCell value={audit.releasedValue} variant="final" />,
  },
  {
    id: "analysisOrigin",
    label: "Origem da análise",
    title: "Origem da análise",
    defaultVisible: true,
    sortable: true,
    getSortValue: (audit) => audit.analysisOrigin,
    renderCell: (audit) => audit.analysisOrigin,
  },
];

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
