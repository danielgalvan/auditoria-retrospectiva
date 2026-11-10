import { getBillingItemsStatusLegend } from "./status/billingItemsStatusLegend";
import OccurrenceAlert from "../../../auditAccount/shared/OccurrenceAlert";
import BillingAccountOpinionButton from "../../../auditAccount/shared/BillingAccountOpinionButton";
import BillingAccountProtocolButton from "./BillingAccountProtocolButton";

export const BILLING_ITEMS_MIN_COLUMN_WIDTH = 75;
export const REQUIRED_BILLING_ITEMS_COLUMN_ID = "status";

export const BILLING_ITEM_COLUMNS = [
  {
    id: "status",
    label: "Status",
    accessor: "statusLegend",
    width: 90,
    minWidth: 90,
    kind: "status",
    sortType: "text",
  },
  {
    id: "alerts",
    label: "Alertas",
    title: "Glosas e ocorrências da conta",
    accessor: "occurrenceCount",
    width: 100,
    minWidth: 100,
    kind: "occurrences",
    sortType: "numeric",
  },
  {
    id: "number",
    label: "Conta",
    title: "Número da conta",
    accessor: "number",
    width: 85,
    sortType: "numeric",
  },
  { id: "guideNumber", label: "Guia", accessor: "guideNumber", width: 90, sortType: "numeric" },
  {
    id: "protocolNumber",
    label: "Protocolo",
    accessor: "protocolNumber",
    width: 110,
    sortType: "numeric",
  },
  { id: "batch", label: "Lote", accessor: "batch", width: 80, sortType: "numeric" },
  {
    id: "providerProtocolNumber",
    label: "Lote Prestador",
    title: "Número do protocolo informado pelo prestador",
    accessor: "providerProtocolNumber",
    width: 125,
    sortType: "numeric",
  },
  { id: "type", label: "Tipo", accessor: "type", width: 180, sortType: "text" },
  { id: "provider", label: "Prestador", accessor: "provider", width: 190, sortType: "text" },
  {
    id: "requestingProvider",
    label: "Prestador Solicitante",
    accessor: "requestingProvider",
    width: 190,
    sortType: "text",
  },
  {
    id: "calculatedValue",
    label: "Vlr. Calculado",
    title: "Valor calculado",
    accessor: "currentValue",
    width: 120,
    sortType: "currency",
  },
  {
    id: "releasedValue",
    label: "Vlr. Liberado",
    title: "Valor liberado",
    accessor: "releasedValue",
    width: 120,
    sortType: "currency",
  },
  {
    id: "auditedValue",
    label: "Vlr. glosado",
    title: "Valor glosado",
    accessor: "auditedValue",
    width: 120,
    kind: "discount",
    sortType: "currency",
  },
];

export const DEFAULT_BILLING_ITEM_COLUMN_ORDER = BILLING_ITEM_COLUMNS.map(({ id }) => id);
export const BILLING_ITEM_VALUE_COLUMN_ORDER = ["calculatedValue", "releasedValue", "auditedValue"];

const billingItemColumnIds = new Set(DEFAULT_BILLING_ITEM_COLUMN_ORDER);

export function getBillingItemColumnsInOrder(columnOrder) {
  const requestedIds = Array.isArray(columnOrder) ? columnOrder : [];
  const orderedIds = [
    REQUIRED_BILLING_ITEMS_COLUMN_ID,
    ...requestedIds.filter((id) => id !== REQUIRED_BILLING_ITEMS_COLUMN_ID),
  ];
  const uniqueIds = [...new Set(orderedIds)].filter((id) => billingItemColumnIds.has(id));
  const includedIds = new Set(uniqueIds);

  return [
    ...uniqueIds.map((id) => BILLING_ITEM_COLUMNS.find((column) => column.id === id)),
    ...BILLING_ITEM_COLUMNS.filter(({ id }) => !includedIds.has(id)),
  ];
}

export function migrateBillingItemColumnId(id) {
  if (id === "originalValue") return "calculatedValue";
  if (id === "currentValue") return "releasedValue";
  return id;
}

export function renderBillingItemCell(
  column,
  item,
  { auditNumber, onOpenOccurrences, onOpenAccountOpinions } = {},
) {
  if (column.kind === "status") {
    const status = getBillingItemsStatusLegend(item.statusLegend);
    return (
      status && (
        <span
          className="account-status-indicator"
          style={{ "--status-color": status.color }}
          title={status.label}
          aria-label={status.label}
        />
      )
    );
  }

  const value = item[column.accessor];

  if (column.kind === "occurrences") {
    return (
      <span className="billing-item-alert-actions billing-items-account-alert-actions">
        <OccurrenceAlert count={value} contextLabel="nesta conta" onClick={onOpenOccurrences} />
        <BillingAccountOpinionButton accountNumber={item.number} onClick={onOpenAccountOpinions} />
        <BillingAccountProtocolButton
          auditNumber={auditNumber}
          accountNumber={item.number}
          protocolNumber={item.protocolNumber}
        />
      </span>
    );
  }

  return value === null || value === undefined || value === "" ? "—" : value;
}
