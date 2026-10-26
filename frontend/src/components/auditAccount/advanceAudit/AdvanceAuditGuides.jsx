import { useMemo, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import AdvanceAuditGuideCard from "./AdvanceAuditGuideCard";
import AdvanceAuditDecisionDialog from "./AdvanceAuditDecisionDialog";
import AdvanceAuditOccurrencesDialog from "./AdvanceAuditOccurrencesDialog";
import "./AdvanceAuditGuides.css";

const EMPTY_GUIDES = [];
const EMPTY_ITEMS = [];
const EMPTY_OCCURRENCES = [];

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
  const guides = data.guides || EMPTY_GUIDES;
  const items = data.items || EMPTY_ITEMS;
  const occurrences = data.occurrences || EMPTY_OCCURRENCES;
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
            return (
              <AdvanceAuditGuideCard
                key={sequence}
                guide={guide}
                activeTab={activeTab}
                isExpanded={!collapsedGuides.has(sequence)}
                isReadOnly={isReadOnly}
                itemActionInProgress={itemActionInProgress}
                onToggle={() => toggleGuide(sequence)}
                onOpenDecision={openDecisionDialog}
                onUndoDecision={onUndoDecision}
                onSelectItemOccurrences={(guideSequence, item) =>
                  setSelectedOccurrenceItemKey({
                    guideSequence,
                    itemId: String(item.id),
                    itemType: item.sourceType,
                  })
                }
                onOpenGuideOccurrences={setSelectedGuideOccurrences}
              />
            );
          })}
        </div>
      )}
      {activeTab === "Aud. antecipada" && guides.length > 0 && (
        <AccountFooter items={[]} showValues={false} showBillingTotals={false} />
      )}
      {selectedDecisionItem && (
        <AdvanceAuditDecisionDialog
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

export default AdvanceAuditGuides;
