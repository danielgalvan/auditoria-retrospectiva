import { useMemo, useState } from "react";

import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import OccurrenceAlert from "../shared/OccurrenceAlert";
import AdvanceAuditGlosaDialog from "./AdvanceAuditGlosaDialog";
import AdvanceAuditOccurrencesDialog from "./AdvanceAuditOccurrencesDialog";
import "./AdvanceAuditGuides.css";

const numberFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });
// Status colors and labels from Tasy domain 1832 (the guide item IE_STATUS domain).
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

function AdvanceAuditGuides({
  data = {},
  isLoading = false,
  error = "",
  activeTab,
  title,
  isReadOnly = false,
  actionError = "",
  onDismissActionError,
  onSaveDecision,
  onUndoDecision,
  onOpenDecision,
  onToggleOccurrence,
  itemActionInProgress = "",
  occurrenceActionInProgress = "",
}) {
  const [collapsedGuides, setCollapsedGuides] = useState(() => new Set());
  const [selectedDecisionItem, setSelectedDecisionItem] = useState(null);
  const [selectedOccurrenceItemKey, setSelectedOccurrenceItemKey] = useState(null);
  const [selectedGuideOccurrences, setSelectedGuideOccurrences] = useState(null);
  const guides = data.guides || [];
  const items = data.items || [];
  const occurrences = data.occurrences || [];
  const guideItems = useMemo(() => groupItemsByGuide(items), [items]);
  const guideOccurrences = useMemo(() => groupOccurrencesByGuide(occurrences), [occurrences]);
  const visibleGuides = useMemo(() => {
    const filtered = guides.map((guide) => {
      const allGuideItems = guideItems.get(String(guide.sequence)) || [];
      const filteredItems = isCategoryTab(activeTab)
        ? allGuideItems.filter((item) => item.category === activeTab)
        : allGuideItems;
      return {
        ...guide,
        items: filteredItems,
        guideOccurrences: guideOccurrences.get(String(guide.sequence)) || [],
      };
    });
    return isCategoryTab(activeTab) ? filtered.filter((guide) => guide.items.length > 0) : filtered;
  }, [activeTab, guideItems, guideOccurrences, guides]);
  const selectedOccurrenceItem = selectedOccurrenceItemKey
    ? (() => {
        const guide = visibleGuides.find(
          (entry) => String(entry.sequence) === selectedOccurrenceItemKey.guideSequence,
        );
        const item = guide?.items.find(
          (entry) =>
            String(entry.id) === selectedOccurrenceItemKey.itemId &&
            entry.sourceType === selectedOccurrenceItemKey.itemType,
        );
        return guide && item ? { guide, item } : null;
      })()
    : null;

  function toggleGuide(sequence) {
    setCollapsedGuides((current) => {
      const next = new Set(current);
      if (next.has(sequence)) next.delete(sequence);
      else next.add(sequence);
      return next;
    });
  }

  async function openDecisionDialog(item) {
    try {
      const currentItem = onOpenDecision ? await onOpenDecision(item) : item;
      if (currentItem) setSelectedDecisionItem(currentItem);
    } catch {
      // O chamador apresenta a falha de atualização no estado da aba.
    }
  }

  if (visibleGuides.length === 0 && !error) return null;

  return (
    <section className="advance-audit-guides" aria-label={title || "Guias da auditoria antecipada"}>
      {title && <h2 className="advance-audit-guides-title">{title}</h2>}
      {isLoading && <p className="advance-audit-state">Carregando guias de autorização...</p>}
      {!isLoading && error && (
        <p className="advance-audit-state is-error" role="alert">
          {error}
        </p>
      )}
      {actionError && (
        <p className="advance-audit-state is-error" role="alert">
          {actionError}
          {onDismissActionError && (
            <button type="button" onClick={onDismissActionError} aria-label="Fechar mensagem">
              ×
            </button>
          )}
        </p>
      )}
      {!isLoading && !error && visibleGuides.length === 0 && (
        <p className="advance-audit-state">
          {isCategoryTab(activeTab)
            ? `Nenhum item de ${activeTab.toLowerCase()} nas guias de autorização deste beneficiário.`
            : "Não há guias de autorização para o beneficiário desta análise."}
        </p>
      )}
      {!isLoading && !error && visibleGuides.length > 0 && (
        <div className="advance-audit-guide-list">
          {visibleGuides.map((guide) => {
            const sequence = String(guide.sequence);
            const isExpanded = !collapsedGuides.has(sequence);
            const requestedQuantity = sumQuantity(guide.items, "requestedQuantity");
            const glossedQuantity = sumGlossedQuantity(guide.items);
            const authorizedQuantity = sumQuantity(guide.items, "authorizedQuantity");
            const guideCanChangeDecision = !guide.authorizedAt || String(guide.status) === "2";
            return (
              <article
                key={sequence}
                className={`advance-audit-guide${isExpanded ? " is-expanded" : ""}`}
              >
                <button
                  type="button"
                  className="advance-audit-guide-header"
                  onClick={() => toggleGuide(sequence)}
                  aria-expanded={isExpanded}
                >
                  <span className="advance-audit-guide-heading">
                    <span className="advance-audit-guide-arrow" aria-hidden="true">
                      ›
                    </span>
                    <strong>Guia {guide.guideNumber || sequence}</strong>
                    {guide.providerGuideNumber &&
                      guide.providerGuideNumber !== guide.guideNumber && (
                        <span> — Guia prestador {guide.providerGuideNumber}</span>
                      )}
                    {guide.provider && <span> — Prestador: {guide.provider}</span>}
                    <span className="advance-audit-badge">Auditoria antecipada</span>
                  </span>
                  <span className="advance-audit-guide-summary">
                    Itens: {guide.items.length} | Qtd. solicitada:{" "}
                    {formatQuantity(requestedQuantity)} | Qtd. glosada:{" "}
                    {formatQuantity(glossedQuantity)} | Qtd. autorizada:{" "}
                    {formatQuantity(authorizedQuantity)}
                  </span>
                </button>
                {isExpanded && (
                  <div className="advance-audit-guide-content">
                    {activeTab === "Aud. antecipada" && guide.guideOccurrences.length > 0 && (
                      <div className="advance-audit-guide-actions">
                        <button type="button" onClick={() => setSelectedGuideOccurrences(guide)}>
                          Glosas/Ocorrências da Guia
                        </button>
                      </div>
                    )}
                    <GuideMetadata guide={guide} />
                    {activeTab !== "Aud. antecipada" && guide.guideOccurrences.length > 0 && (
                      <OccurrencePanel
                        occurrences={guide.guideOccurrences}
                        title="Ocorrências da guia"
                      />
                    )}
                    <div className="advance-audit-table-wrap account-item-table-scroll">
                      <table
                        className={`account-guide-table account-general-items-table advance-audit-table${activeTab === "Aud. antecipada" ? " advance-audit-table--with-category" : ""}`}
                      >
                        <colgroup>
                          {(activeTab === "Aud. antecipada"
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
                            {activeTab === "Aud. antecipada" && <th>Tipo</th>}
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Qtd. solicitada</th>
                            <th>Qtd. glosada</th>
                            <th>Qtd. autorizada</th>
                            <th>Analisado</th>
                            {activeTab !== "Aud. antecipada" && <th>Ações</th>}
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
                            guide.items.map((item) => {
                              const decisionApplied = Boolean(item.releasedAt);
                              const decisionTitle = [
                                item.releasedAt
                                  ? `Decisão registrada em ${formatDate(item.releasedAt)}`
                                  : "",
                                item.releasedBy ? `por ${item.releasedBy}` : "",
                              ]
                                .filter(Boolean)
                                .join(" ");
                              const statusCode = String(item.status || "")
                                .trim()
                                .toUpperCase();
                              const itemStatus = ADVANCE_ITEM_STATUS_COLORS[statusCode];
                              const statusLabel = itemStatus
                                ? `${itemStatus.label} (${statusCode})`
                                : `Status Tasy: ${statusCode || "não informado"}`;
                              return (
                                <tr key={`${item.sourceType}-${item.id}`}>
                                  <td className="advance-audit-status-cell">
                                    <span
                                      className="advance-audit-status-dot"
                                      style={{
                                        "--status-color": itemStatus?.color || "#a4a4a4",
                                      }}
                                      title={statusLabel}
                                      aria-label={statusLabel}
                                    />
                                  </td>
                                  <td className="billing-item-occurrence-alert-cell advance-audit-alert-cell">
                                    {item.occurrences.length > 0 ? (
                                      <OccurrenceAlert
                                        count={item.occurrences.length}
                                        contextLabel="nesta guia"
                                        onClick={() =>
                                          setSelectedOccurrenceItemKey({
                                            guideSequence: sequence,
                                            itemId: String(item.id),
                                            itemType: item.sourceType,
                                          })
                                        }
                                      />
                                    ) : (
                                      <span className="advance-audit-no-occurrences">—</span>
                                    )}
                                  </td>
                                  {activeTab === "Aud. antecipada" && <td>{item.category}</td>}
                                  <td>{item.code || "—"}</td>
                                  <td title={item.description || undefined}>
                                    <span className="advance-audit-description">
                                      {item.description || "—"}
                                    </span>
                                  </td>
                                  <td>{formatQuantity(item.requestedQuantity)}</td>
                                  <td>
                                    {formatQuantity(
                                      decisionApplied
                                        ? Math.max(
                                            0,
                                            (Number(item.requestedQuantity) || 0) -
                                              (Number(item.authorizedQuantity) || 0),
                                          )
                                        : 0,
                                    )}
                                  </td>
                                  <td>{formatQuantity(item.authorizedQuantity)}</td>
                                  <td title={decisionTitle || undefined}>
                                    {decisionApplied ? "S" : "N"}
                                  </td>
                                  {activeTab !== "Aud. antecipada" && (
                                    <td className="billing-item-actions-cell advance-audit-actions-cell">
                                      <ItemDiscountActions
                                        item={{
                                          ...item,
                                          discountedItemQuantity: decisionApplied
                                            ? Math.max(
                                                1,
                                                (Number(item.requestedQuantity) || 0) -
                                                  (Number(item.authorizedQuantity) || 0),
                                              )
                                            : 0,
                                        }}
                                        onDiscountItem={(selectedItem) =>
                                          selectedItem.revertDiscount
                                            ? onUndoDecision?.(selectedItem)
                                            : openDecisionDialog(selectedItem)
                                        }
                                        isReadOnly={isReadOnly || !guideCanChangeDecision}
                                        hideHistory
                                        revertActionLabel="Desfazer decisão"
                                        isBusy={itemActionInProgress === String(item.id)}
                                      />
                                    </td>
                                  )}
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      {activeTab === "Aud. antecipada" && guides.length > 0 && (
        <AccountFooter items={[]} showValues={false} showBillingTotals={false} />
      )}
      {selectedDecisionItem && (
        <AdvanceAuditGlosaDialog
          item={selectedDecisionItem}
          onClose={() => setSelectedDecisionItem(null)}
          onConfirm={(details) => onSaveDecision?.(selectedDecisionItem, details)}
          isSaving={itemActionInProgress === String(selectedDecisionItem.id)}
        />
      )}
      {selectedOccurrenceItem && (
        <AdvanceAuditOccurrencesDialog
          item={selectedOccurrenceItem.item}
          isReadOnly={isReadOnly}
          occurrenceActionInProgress={occurrenceActionInProgress}
          onToggleOccurrence={(occurrence, active) =>
            onToggleOccurrence?.(selectedOccurrenceItem.item, occurrence, active)
          }
          onClose={() => setSelectedOccurrenceItemKey(null)}
        />
      )}
      {selectedGuideOccurrences && (
        <AdvanceAuditOccurrencesDialog
          item={{
            description: `Guia ${selectedGuideOccurrences.guideNumber || selectedGuideOccurrences.sequence}`,
            occurrences: selectedGuideOccurrences.guideOccurrences,
          }}
          dialogTitle={`Glosas e ocorrências da guia ${selectedGuideOccurrences.guideNumber || selectedGuideOccurrences.sequence}`}
          occurrenceListTitle="Glosas e ocorrências da guia"
          showAnalysisStatus={false}
          onClose={() => setSelectedGuideOccurrences(null)}
        />
      )}
    </section>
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
      <OccurrenceList occurrences={occurrences} />
    </div>
  );
}

function OccurrenceList({ occurrences }) {
  return (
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
  );
}

function groupItemsByGuide(items) {
  const grouped = new Map();
  items.forEach((item) => {
    const key = String(item.guideSequence);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  });
  return grouped;
}

function groupOccurrencesByGuide(occurrences) {
  const grouped = new Map();
  occurrences
    .filter((occurrence) => !occurrence.procedureItemId && !occurrence.materialItemId)
    .forEach((occurrence) => {
      const key = String(occurrence.guideSequence);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(occurrence);
    });
  return grouped;
}

function isCategoryTab(tab) {
  return tab !== "Aud. antecipada" && tab !== "Conta geral";
}

function sumQuantity(items, field) {
  return items.reduce((sum, item) => sum + (Number(item[field]) || 0), 0);
}

function sumGlossedQuantity(items) {
  return items.reduce((sum, item) => {
    if (!item.releasedAt) return sum;
    const requested = Number(item.requestedQuantity) || 0;
    const authorized = Number(item.authorizedQuantity) || 0;
    return sum + Math.max(0, requested - authorized);
  }, 0);
}

function formatQuantity(value) {
  return numberFormatter.format(Number(value) || 0);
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

export default AdvanceAuditGuides;
