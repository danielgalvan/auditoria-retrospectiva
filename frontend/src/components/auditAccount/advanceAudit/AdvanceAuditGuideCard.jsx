import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import OccurrenceAlert from "../shared/OccurrenceAlert";
import { formatQuantity } from "../../../utils/quantity";
import {
  getAdvanceAuditItemQuantities,
  sumAdvanceAuditItemQuantities,
} from "./advanceAuditCalculations";

const ADVANCE_ITEM_STATUS_COLORS = {
  A: { color: "#f2be00", label: "Auditoria médica" },
  D: { color: "#000000", label: "Cancelado" },
  I: { color: "#0080ff", label: "Aguardando autorização de intercâmbio" },
  K: { color: "#e63535", label: "Negado pelo usuário" },
  L: { color: "#b6f04e", label: "Liberado pelo usuário" },
  M: { color: "#ef2f9f", label: "Negado pelo auditor" },
  N: { color: "#ff8a00", label: "Negado pelo sistema" },
  P: { color: "#7bcc00", label: "Liberado pelo auditor" },
  S: { color: "#65c800", label: "Liberado pelo sistema" },
  U: { color: "#a4a4a4", label: "Usuário (aguardando ação)" },
};

function AdvanceAuditGuideCard({
  guide,
  activeTab,
  isExpanded,
  isReadOnly,
  itemActionInProgress,
  onToggle,
  onOpenDecision,
  onUndoDecision,
  onSelectItemOccurrences,
  onOpenGuideOccurrences,
}) {
  const sequence = String(guide.sequence);
  const isAdvanceAuditTab = activeTab === "Aud. antecipada";
  const quantities = sumAdvanceAuditItemQuantities(guide.items);
  const canChangeDecision = !guide.authorizedAt || String(guide.status) === "2";

  return (
    <article className={`advance-audit-guide${isExpanded ? " is-expanded" : ""}`}>
      <button
        type="button"
        className="advance-audit-guide-header"
        onClick={onToggle}
        aria-expanded={isExpanded}
      >
        <span className="advance-audit-guide-heading">
          <span className="advance-audit-guide-arrow" aria-hidden="true">
            ›
          </span>
          <strong>Guia {guide.guideNumber || sequence}</strong>
          {guide.providerGuideNumber && guide.providerGuideNumber !== guide.guideNumber && (
            <span> — Guia prestador {guide.providerGuideNumber}</span>
          )}
          {guide.provider && <span> — Prestador: {guide.provider}</span>}
          <span className="advance-audit-badge">Auditoria antecipada</span>
        </span>
        <span className="advance-audit-guide-summary">
          Itens: {guide.items.length} | Qtd. solicitada: {formatQuantity(quantities.requested)} |
          Qtd. glosada: {formatQuantity(quantities.discounted)} | Qtd. autorizada:{" "}
          {formatQuantity(quantities.authorized)}
        </span>
      </button>
      {isExpanded && (
        <div className="advance-audit-guide-content">
          {isAdvanceAuditTab && guide.guideOccurrences.length > 0 && (
            <div className="advance-audit-guide-actions">
              <button type="button" onClick={() => onOpenGuideOccurrences(guide)}>
                Glosas/Ocorrências da Guia
              </button>
            </div>
          )}
          <GuideMetadata guide={guide} />
          {!isAdvanceAuditTab && guide.guideOccurrences.length > 0 && (
            <OccurrencePanel occurrences={guide.guideOccurrences} title="Ocorrências da guia" />
          )}
          <div className="advance-audit-table-wrap account-item-table-scroll">
            <table
              className={`account-guide-table account-general-items-table advance-audit-table${isAdvanceAuditTab ? " advance-audit-table--with-category" : ""}`}
            >
              <colgroup>
                {(isAdvanceAuditTab
                  ? [4, 8, 10, 9, 25, 11, 10, 12, 11]
                  : [4, 7, 10, 28, 12, 11, 13, 7, 8]
                ).map((width, index) => (
                  <col key={index} style={{ width: `${width}%` }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th className="advance-audit-status-cell">Status</th>
                  <th className="billing-item-occurrence-alert-cell">Alertas</th>
                  {isAdvanceAuditTab && <th>Tipo</th>}
                  <th>Código</th>
                  <th>Descrição</th>
                  <th>Qtd. solicitada</th>
                  <th>Qtd. glosada</th>
                  <th>Qtd. autorizada</th>
                  <th>Analisado</th>
                  {!isAdvanceAuditTab && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {guide.items.length === 0 ? (
                  <tr>
                    <td className="empty-guide-cell" colSpan={9}>
                      Esta guia não possui itens.
                    </td>
                  </tr>
                ) : (
                  guide.items.map((item) => (
                    <AdvanceAuditGuideItemRow
                      key={`${item.sourceType}-${item.id}`}
                      item={item}
                      guideSequence={sequence}
                      isAdvanceAuditTab={isAdvanceAuditTab}
                      isReadOnly={isReadOnly || !canChangeDecision}
                      itemActionInProgress={itemActionInProgress}
                      onOpenDecision={onOpenDecision}
                      onUndoDecision={onUndoDecision}
                      onSelectOccurrences={onSelectItemOccurrences}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </article>
  );
}

function AdvanceAuditGuideItemRow({
  item,
  guideSequence,
  isAdvanceAuditTab,
  isReadOnly,
  itemActionInProgress,
  onOpenDecision,
  onUndoDecision,
  onSelectOccurrences,
}) {
  const quantities = getAdvanceAuditItemQuantities(item);
  const statusCode = String(item.status || "")
    .trim()
    .toUpperCase();
  const status = ADVANCE_ITEM_STATUS_COLORS[statusCode];
  const statusLabel = status
    ? `${status.label} (${statusCode})`
    : `Status Tasy: ${statusCode || "não informado"}`;
  const decisionTitle = [
    item.releasedAt ? `Decisão registrada em ${formatDate(item.releasedAt)}` : "",
    item.releasedBy ? `por ${item.releasedBy}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <tr>
      <td className="advance-audit-status-cell">
        <span
          className="advance-audit-status-dot"
          style={{ "--status-color": status?.color || "#a4a4a4" }}
          title={statusLabel}
          aria-label={statusLabel}
        />
      </td>
      <td className="billing-item-occurrence-alert-cell advance-audit-alert-cell">
        {item.occurrences.length > 0 ? (
          <OccurrenceAlert
            count={item.occurrences.length}
            contextLabel="nesta guia"
            onClick={() => onSelectOccurrences(guideSequence, item)}
          />
        ) : (
          <span className="advance-audit-no-occurrences">—</span>
        )}
      </td>
      {isAdvanceAuditTab && <td>{item.category}</td>}
      <td>{item.code || "—"}</td>
      <td title={item.description || undefined}>
        <span className="advance-audit-description">{item.description || "—"}</span>
      </td>
      <td>{formatQuantity(quantities.requested)}</td>
      <td>{formatQuantity(quantities.discounted)}</td>
      <td>{formatQuantity(quantities.authorized)}</td>
      <td title={decisionTitle || undefined}>{quantities.hasDecision ? "S" : "N"}</td>
      {!isAdvanceAuditTab && (
        <td className="billing-item-actions-cell advance-audit-actions-cell">
          <ItemDiscountActions
            item={item}
            onDiscountItem={(selectedItem) =>
              selectedItem.revertDiscount
                ? onUndoDecision?.(selectedItem)
                : onOpenDecision?.(selectedItem)
            }
            isReadOnly={isReadOnly}
            canRevert={quantities.hasDecision}
            hideHistory
            revertActionLabel="Desfazer decisão"
            isBusy={itemActionInProgress === String(item.id)}
          />
        </td>
      )}
    </tr>
  );
}

function GuideMetadata({ guide }) {
  const values = [
    ["Solicitada em", formatDate(guide.requestedAt)],
    ["Autorizada em", formatDate(guide.authorizedAt)],
    ["Emissão", formatDate(guide.issuedAt)],
    ["Validade da senha", formatDate(guide.passwordExpiresAt)],
  ].filter(([, value]) => value);
  if (values.length === 0) return null;
  return (
    <dl className="advance-audit-guide-metadata">
      {values.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OccurrencePanel({ occurrences, title }) {
  return (
    <div className="advance-audit-guide-occurrences">
      <strong>{title}</strong>
      <ul className="advance-audit-occurrence-list">
        {occurrences.map((occurrence, index) => (
          <li key={`${occurrence.type}-${occurrence.id}-${index}`}>
            <strong>
              {occurrence.type === "G" ? "Glosa" : "Ocorrência"}
              {occurrence.code && ` ${occurrence.code}`}
            </strong>
            {occurrence.description && <span>{occurrence.description}</span>}
            {occurrence.notes && <small>{occurrence.notes}</small>}
            {occurrence.externalMessage && <small>{occurrence.externalMessage}</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: value.includes("T") ? "short" : undefined,
  }).format(date);
}

export default AdvanceAuditGuideCard;
