import { useState } from "react";

import OccurrenceAttachmentsTab from "./OccurrenceAttachmentsTab";
import OccurrenceTypesTab from "./OccurrenceTypesTab";
import OccurrenceRulesPanel from "./OccurrenceRulesPanel";
import OccurrenceRuleFiltersPanel from "./OccurrenceRuleFiltersPanel";
import OccurrenceFilterItemsPanel from "./OccurrenceFilterItemsPanel";
import OccurrencesCatalogTab from "./OccurrencesCatalogTab";
import { OCCURRENCE_TYPES } from "./occurrenceTypes";
import { useOccurrenceCatalogData } from "./useOccurrenceCatalogData";
import { useOccurrenceHierarchy } from "./useOccurrenceHierarchy";
import "./OccurrencesPage.css";

const SECTIONS = ["occurrences", "types"];
const DETAIL_TABS = ["configuration", "attachments"];

function OccurrencesPage() {
  const [activeSection, setActiveSection] = useState("occurrences");
  const [activeOccurrenceDetailTab, setActiveOccurrenceDetailTab] = useState("configuration");
  const [selectedOccurrenceSequence, setSelectedOccurrenceSequence] = useState(null);
  const catalog = useOccurrenceCatalogData();
  const hierarchy = useOccurrenceHierarchy(selectedOccurrenceSequence);

  const selectedOccurrence = catalog.occurrences.find(
    (occurrence) => occurrence.sequence === selectedOccurrenceSequence,
  );
  const occurrenceType = OCCURRENCE_TYPES.find(
    (type) => type.code === selectedOccurrence?.occurrenceType,
  );

  function openOccurrenceDetails(event, occurrence) {
    if (event.target.closest("button, input, select, textarea, a")) return;
    hierarchy.resetForOpen();
    setActiveOccurrenceDetailTab("configuration");
    setSelectedOccurrenceSequence(occurrence.sequence);
  }

  function closeOccurrenceDetails() {
    hierarchy.resetForClose();
    setSelectedOccurrenceSequence(null);
    setActiveOccurrenceDetailTab("configuration");
  }

  function handleTabKeyDown(event, sections, currentAttribute, setCurrent, idPrefix) {
    const index = sections.indexOf(event.currentTarget.dataset[currentAttribute]);
    let nextIndex;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % sections.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + sections.length) % sections.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = sections.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const section = sections[nextIndex];
    setCurrent(section);
    document.getElementById(`${idPrefix}${section}-tab`)?.focus();
  }

  if (selectedOccurrence) {
    return (
      <section
        className="occurrences-catalog occurrence-detail"
        aria-label="Detalhes da ocorrência"
      >
        <header className="occurrence-detail-header">
          <button type="button" className="occurrence-detail-back" onClick={closeOccurrenceDetails}>
            ← Voltar
          </button>
          <h2>
            Ocorrência - {selectedOccurrence.code || selectedOccurrence.sequence} -{" "}
            {occurrenceType?.label || "Sem tipo"}
          </h2>
        </header>
        <nav
          className="occurrences-catalog-tabs occurrence-detail-tabs"
          role="tablist"
          aria-label="Seções da ocorrência"
        >
          {DETAIL_TABS.map((tab) => (
            <button
              id={`occurrence-detail-${tab}-tab`}
              key={tab}
              type="button"
              role="tab"
              data-tab={tab}
              aria-selected={activeOccurrenceDetailTab === tab}
              aria-controls={`occurrence-detail-${tab}-panel`}
              className={activeOccurrenceDetailTab === tab ? "is-active" : ""}
              tabIndex={activeOccurrenceDetailTab === tab ? 0 : -1}
              onClick={() => setActiveOccurrenceDetailTab(tab)}
              onKeyDown={(event) =>
                handleTabKeyDown(
                  event,
                  DETAIL_TABS,
                  "tab",
                  setActiveOccurrenceDetailTab,
                  "occurrence-detail-",
                )
              }
            >
              {tab === "configuration" ? "Configurações" : "Anexos"}
            </button>
          ))}
        </nav>
        <section
          id="occurrence-detail-configuration-panel"
          className="occurrence-detail-tab-panel"
          role="tabpanel"
          aria-labelledby="occurrence-detail-configuration-tab"
          hidden={activeOccurrenceDetailTab !== "configuration"}
        >
          <div
            className={`occurrence-detail-content${hierarchy.selectedRule ? " has-selected-rule" : ""}${hierarchy.selectedFilterSequence !== null ? " has-selected-filter" : ""}`}
          >
            <OccurrenceRulesPanel
              rules={hierarchy.occurrenceRules}
              loading={hierarchy.rulesLoading}
              error={hierarchy.rulesError}
              selectedSequence={hierarchy.selectedRuleSequence}
              onSelect={hierarchy.selectRule}
              onRetry={hierarchy.retryRules}
            />
            {hierarchy.selectedRule && (
              <OccurrenceRuleFiltersPanel
                filters={hierarchy.ruleFilters}
                loading={hierarchy.ruleFiltersLoading}
                error={hierarchy.ruleFiltersError}
                selectedSequence={hierarchy.selectedFilterSequence}
                onSelect={hierarchy.selectFilter}
                onRetry={hierarchy.retryRuleFilters}
              />
            )}
            {hierarchy.selectedRuleFilter && (
              <OccurrenceFilterItemsPanel
                filter={hierarchy.selectedRuleFilter}
                items={hierarchy.filterItems}
                loading={hierarchy.filterItemsLoading}
                error={hierarchy.filterItemsError}
                selectedItem={hierarchy.selectedFilterItem}
                selectedDetailsItem={
                  hierarchy.showFilterItemDetails ? hierarchy.selectedItem : null
                }
                onSelectItem={hierarchy.selectItem}
                onRetry={hierarchy.retryFilterItems}
                onShowDetails={() => hierarchy.setShowFilterItemDetails(true)}
                onShowGrid={() => hierarchy.setShowFilterItemDetails(false)}
              />
            )}
          </div>
        </section>
        <section
          id="occurrence-detail-attachments-panel"
          className="occurrence-detail-tab-panel"
          role="tabpanel"
          aria-labelledby="occurrence-detail-attachments-tab"
          hidden={activeOccurrenceDetailTab !== "attachments"}
        >
          <OccurrenceAttachmentsTab
            occurrenceSequence={selectedOccurrence.sequence}
            isActive={activeOccurrenceDetailTab === "attachments"}
          />
        </section>
      </section>
    );
  }

  return (
    <section className="occurrences-catalog" aria-label="Ocorrências">
      <header className="occurrences-catalog-header">
        <div>
          <h2>Ocorrências</h2>
          <p>Consulte ocorrências ativas do Tasy e os tipos disponíveis para classificá-las.</p>
        </div>
      </header>
      <nav className="occurrences-catalog-tabs" role="tablist" aria-label="Seções de ocorrências">
        {SECTIONS.map((section) => (
          <button
            id={`occurrences-${section}-tab`}
            key={section}
            type="button"
            role="tab"
            data-section={section}
            aria-selected={activeSection === section}
            aria-controls={`occurrences-${section}-panel`}
            className={activeSection === section ? "is-active" : ""}
            tabIndex={activeSection === section ? 0 : -1}
            onClick={() => setActiveSection(section)}
            onKeyDown={(event) =>
              handleTabKeyDown(event, SECTIONS, "section", setActiveSection, "occurrences-")
            }
          >
            {section === "occurrences" ? "Ocorrências" : "Tipos de Ocorrência"}
          </button>
        ))}
      </nav>
      <div
        id="occurrences-occurrences-panel"
        className="occurrences-catalog-tab-panel"
        role="tabpanel"
        aria-labelledby="occurrences-occurrences-tab"
        hidden={activeSection !== "occurrences"}
      >
        <OccurrencesCatalogTab catalog={catalog} onOpenOccurrence={openOccurrenceDetails} />
      </div>
      <div
        id="occurrences-types-panel"
        className="occurrences-catalog-tab-panel"
        role="tabpanel"
        aria-labelledby="occurrences-types-tab"
        hidden={activeSection !== "types"}
      >
        <OccurrenceTypesTab />
      </div>
    </section>
  );
}

export default OccurrencesPage;
