import { useMemo, useState } from "react";

import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import OccurrenceAlert from "../shared/OccurrenceAlert";
import AdvanceAuditGlosaDialog from "./AdvanceAuditGlosaDialog";
import AdvanceAuditOccurrencesDialog from "./AdvanceAuditOccurrencesDialog";
import "./AdvanceAuditGuides.css";

const numberFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });

function AdvanceAuditGuides({
  data = {},
  isLoading = false,
  error = "",
  activeTab,
  title,
  isReadOnly = false,
  actionError = "",
  onDismissActionError,
  onGlossItem,
  onUndoGlossItem,
  onToggleOccurrence,
  itemActionInProgress = "",
  occurrenceActionInProgress = "",
}) {
  const [collapsedGuides, setCollapsedGuides] = useState(() => new Set());
  const [selectedGlosaItem, setSelectedGlosaItem] = useState(null);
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
            const authorizedQuantity = sumQuantity(guide.items, "authorizedQuantity");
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
                    {formatQuantity(requestedQuantity)} | Qtd. autorizada:{" "}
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
                            ? [7, 12, 11, 32, 14, 14, 10]
                            : [8, 13, 37, 15, 15, 12]
                          ).map((width, index) => (
                            <col key={index} style={{ width: `${width}%` }} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr>
                            <th className="billing-item-occurrence-alert-cell">Alertas</th>
                            {activeTab === "Aud. antecipada" && <th>Tipo</th>}
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Qtd. solicitada</th>
                            <th>Qtd. autorizada</th>
                            <th>Ações</th>
                          </tr>
                        </thead>
                        <tbody>
                          {guide.items.length === 0 ? (
                            <tr>
                              <td
                                className="empty-guide-cell"
                                colSpan={activeTab === "Aud. antecipada" ? 7 : 6}
                              >
                                Esta guia não possui itens.
                              </td>
                            </tr>
                          ) : (
                            guide.items.map((item) => (
                              <tr key={`${item.sourceType}-${item.id}`}>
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
                                <td>{formatQuantity(item.authorizedQuantity)}</td>
                                <td className="billing-item-actions-cell advance-audit-actions-cell">
                                  <ItemDiscountActions
                                    item={{
                                      ...item,
                                      discountedItemQuantity:
                                        String(item.status || "").toUpperCase() === "M"
                                          ? Math.max(
                                              1,
                                              (Number(item.requestedQuantity) || 0) -
                                                (Number(item.authorizedQuantity) || 0),
                                            )
                                          : 0,
                                    }}
                                    onDiscountItem={(selectedItem) =>
                                      selectedItem.revertDiscount
                                        ? onUndoGlossItem?.(selectedItem)
                                        : setSelectedGlosaItem(selectedItem)
                                    }
                                    isReadOnly={isReadOnly}
                                    forceGlossAction
                                    hideHistory
                                    isBusy={itemActionInProgress === String(item.id)}
                                  />
                                </td>
                              </tr>
                            ))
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
      {selectedGlosaItem && (
        <AdvanceAuditGlosaDialog
          item={selectedGlosaItem}
          onClose={() => setSelectedGlosaItem(null)}
          onConfirm={(details) => onGlossItem?.(selectedGlosaItem, details)}
          isSaving={itemActionInProgress === String(selectedGlosaItem.id)}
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
