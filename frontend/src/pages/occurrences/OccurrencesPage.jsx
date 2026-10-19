import { useCallback, useEffect, useState } from "react";

import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";
import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import OccurrenceTypesTab from "./OccurrenceTypesTab";
import { OCCURRENCE_TYPES } from "./occurrenceTypes";
import {
  getOccurrenceCatalog,
  getOccurrenceFilterItems,
  getOccurrenceRuleFilters,
  getOccurrenceRules,
  updateOccurrenceConfiguration,
} from "../../services/admin/catalogs/occurrencesCatalogService";
import "./OccurrencesPage.css";

const SECTIONS = ["occurrences", "types"];
const EMPTY_CLASSIFICATION = "__sem_classificacao__";
const NO_OCCURRENCE_TYPE = "__sem_tipo__";
const INITIAL_OCCURRENCE_FILTERS = {
  code: "",
  description: "",
  enabled: "all",
  classification: "",
  type: "",
};
const PROCEDURE_COLUMNS = [
  { key: "procedureCode", label: "Código procedimento" },
  { key: "procedureDescription", label: "Procedimento" },
  { key: "procedureGroup", label: "Grupo procedimento" },
  { key: "specialty", label: "Especialidade" },
  { key: "area", label: "Área" },
  { key: "structure", label: "Estrutura" },
];
const MATERIAL_COLUMNS = [
  { key: "structureCode", label: "Código estrutura" },
  { key: "structure", label: "Estrutura" },
  { key: "materialCode", label: "Código material" },
  { key: "materialDescription", label: "Material" },
];

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function formatCodeAndDescription(code, description) {
  const displayedCode = displayValue(code);
  const displayedDescription = displayValue(description);

  if (displayedCode === "—") return displayedDescription;
  if (displayedDescription === "—") return displayedCode;
  return `${displayedCode} - ${displayedDescription}`;
}

function formatMaterialCodeAndSequence(code, sequence, description) {
  const identifier = [code, sequence]
    .map(displayValue)
    .filter((value) => value !== "—")
    .join("/");
  const displayedDescription = displayValue(description);

  if (!identifier) return displayedDescription;
  if (displayedDescription === "—") return identifier;
  return `${identifier} - ${displayedDescription}`;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(amount);
}

function getFilterItemDetailRows(item) {
  if (item.type === "P") {
    return [
      [
        ["Procedimento", formatCodeAndDescription(item.procedureCode, item.procedureDescription)],
        [
          "Grupo procedimento",
          formatCodeAndDescription(item.procedureGroupCode, item.procedureGroup),
        ],
        ["Especialidade", formatCodeAndDescription(item.specialtyCode, item.specialty)],
        ["Área procedimento", formatCodeAndDescription(item.areaCode, item.area)],
        ["Estrutura", formatCodeAndDescription(item.structureCode, item.structure)],
      ],
      [
        ["Tipo despesa procedimento", item.expenseTypeDescription],
        ["Grupo de receita", item.revenueGroup],
        ["Grupo de serviço", item.serviceGroup],
      ],
      [
        ["Tipo de valor", item.valueTypeDescription],
        ["Valor mínimo item", formatCurrency(item.minimumValue)],
        ["Valor máximo item", formatCurrency(item.maximumValue)],
        ["Dia semana", item.weekdayDescription],
        ["Feriado", item.holidayDescription],
        ["Tipo feriado", item.holidayTypeDescription],
        ["Hora inicial", item.startTime],
        ["Hora final", item.endTime],
      ],
      [
        ["Via acesso", item.accessRouteDescription],
        ["Prestador de alto custo", item.highCostProviderDescription],
        ["Tipo de rede", item.networkTypeDescription],
        ["Técnica utilizada", item.techniqueDescription],
        ["Acréscimo urgência/emergência", item.emergencyAdditionDescription],
      ],
      [
        ["Dente", item.toothDescription],
        ["Face do dente", item.toothFaceDescription],
        ["Região boca", item.mouthRegionDescription],
      ],
    ];
  }

  return [
    [
      ["Tipo despesa material", item.expenseTypeDescription],
      ["Estrutura", formatCodeAndDescription(item.structureCode, item.structure)],
      ["Grupo material", item.materialGroup],
      [
        "Material",
        formatMaterialCodeAndSequence(
          item.materialCode,
          item.materialSequence,
          item.materialDescription,
        ),
      ],
    ],
    [
      ["Tipo prestador fornecedor", item.providerTypeDescription],
      ["Tipo relação prestador fornecedor", item.providerRelationshipTypeDescription],
      ["Dia semana", item.weekdayDescription],
      ["Feriado", item.holidayDescription],
      ["Tipo feriado", item.holidayTypeDescription],
      ["Hora inicial", item.startTime],
      ["Hora final", item.endTime],
    ],
    [
      ["Consistência de valor", item.valueTypeDescription],
      ["Valor mínimo item", formatCurrency(item.minimumValue)],
      ["Valor máximo item", formatCurrency(item.maximumValue)],
      ["Valor unitário", item.unitValueDescription],
    ],
    [
      ["Prestador de alto custo", item.highCostProviderDescription],
      ["Material TUSS", item.materialTussDescription],
      ["Pacote PTU", item.ptuPackageDescription],
      ["Acréscimo urgência/emergência", item.emergencyAdditionDescription],
    ],
  ];
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function normalizeFilterValue(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function OccurrencesPage() {
  const [activeSection, setActiveSection] = useState("occurrences");
  const [occurrences, setOccurrences] = useState([]);
  const filterPreference = useCatalogFilterPreferences({
    context: "occurrences",
    initialFilters: INITIAL_OCCURRENCE_FILTERS,
  });
  const filters = { ...INITIAL_OCCURRENCE_FILTERS, ...filterPreference.filters };
  const setFilters = filterPreference.setFilters;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [savingSequence, setSavingSequence] = useState(null);
  const [selectedOccurrenceSequence, setSelectedOccurrenceSequence] = useState(null);
  const [occurrenceRules, setOccurrenceRules] = useState([]);
  const [selectedRuleSequence, setSelectedRuleSequence] = useState(null);
  const [ruleFilters, setRuleFilters] = useState([]);
  const [selectedFilterSequence, setSelectedFilterSequence] = useState(null);
  const [filterItems, setFilterItems] = useState([]);
  const [selectedFilterItem, setSelectedFilterItem] = useState(null);
  const [showFilterItemDetails, setShowFilterItemDetails] = useState(false);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState("");
  const [rulesRetryCount, setRulesRetryCount] = useState(0);
  const [ruleFiltersLoading, setRuleFiltersLoading] = useState(false);
  const [ruleFiltersError, setRuleFiltersError] = useState("");
  const [ruleFiltersRetryCount, setRuleFiltersRetryCount] = useState(0);
  const [filterItemsLoading, setFilterItemsLoading] = useState(false);
  const [filterItemsError, setFilterItemsError] = useState("");
  const [filterItemsRetryCount, setFilterItemsRetryCount] = useState(0);

  const loadOccurrences = useCallback(async (isActive = () => true) => {
    if (isActive()) setLoading(true);
    setError("");
    try {
      const catalog = await getOccurrenceCatalog();
      if (isActive()) setOccurrences(catalog);
    } catch (loadError) {
      if (isActive()) {
        setError(loadError.message || "Não foi possível carregar as ocorrências.");
      }
    } finally {
      if (isActive()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return loadOccurrences(() => active);
      return undefined;
    });

    return () => {
      active = false;
    };
  }, [loadOccurrences]);

  useEffect(() => {
    if (selectedOccurrenceSequence === null) return undefined;

    let active = true;
    getOccurrenceRules(selectedOccurrenceSequence)
      .then((rules) => {
        if (active) {
          setOccurrenceRules(rules);
          if (rules.length > 0) {
            setRuleFiltersLoading(true);
            setSelectedRuleSequence(rules[0].sequence);
          }
        }
      })
      .catch((loadError) => {
        if (active) {
          setRulesError(loadError.message || "Não foi possível carregar as regras da ocorrência.");
        }
      })
      .finally(() => {
        if (active) setRulesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedOccurrenceSequence, rulesRetryCount]);

  useEffect(() => {
    if (selectedOccurrenceSequence === null || selectedRuleSequence === null) return undefined;

    let active = true;
    getOccurrenceRuleFilters(selectedOccurrenceSequence, selectedRuleSequence)
      .then((filters) => {
        if (active) {
          setRuleFilters(filters);
          if (filters.length > 0 && filters[0].sequence != null) {
            setFilterItemsLoading(true);
            setSelectedFilterSequence(filters[0].sequence);
          }
        }
      })
      .catch((loadError) => {
        if (active) {
          setRuleFiltersError(
            loadError.message || "Não foi possível carregar os filtros da regra.",
          );
        }
      })
      .finally(() => {
        if (active) setRuleFiltersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedOccurrenceSequence, selectedRuleSequence, ruleFiltersRetryCount]);

  useEffect(() => {
    if (
      selectedOccurrenceSequence === null ||
      selectedRuleSequence === null ||
      selectedFilterSequence === null
    ) {
      return undefined;
    }

    let active = true;
    getOccurrenceFilterItems(
      selectedOccurrenceSequence,
      selectedRuleSequence,
      selectedFilterSequence,
    )
      .then((items) => {
        if (active) setFilterItems(items);
      })
      .catch((loadError) => {
        if (active) {
          setFilterItemsError(loadError.message || "Não foi possível carregar os itens do filtro.");
        }
      })
      .finally(() => {
        if (active) setFilterItemsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    selectedOccurrenceSequence,
    selectedRuleSequence,
    selectedFilterSequence,
    filterItemsRetryCount,
  ]);

  const showEmptyState = !loading && !error && occurrences.length === 0;
  const showTable = !loading && occurrences.length > 0;
  const classifications = [...new Set(occurrences.map((item) => item.classification || ""))].sort(
    (left, right) => left.localeCompare(right, "pt-BR"),
  );
  const filteredOccurrences = occurrences.filter((occurrence) => {
    const matchesCode = normalizeFilterValue(occurrence.code).includes(
      normalizeFilterValue(filters.code),
    );
    const matchesDescription = normalizeFilterValue(occurrence.description).includes(
      normalizeFilterValue(filters.description),
    );
    const matchesEnabled =
      filters.enabled === "all" ||
      (filters.enabled === "enabled" ? occurrence.enabled : !occurrence.enabled);
    const matchesClassification =
      !filters.classification ||
      (filters.classification === EMPTY_CLASSIFICATION
        ? !occurrence.classification
        : occurrence.classification === filters.classification);
    const matchesType =
      !filters.type ||
      (filters.type === NO_OCCURRENCE_TYPE
        ? !occurrence.occurrenceType
        : occurrence.occurrenceType === filters.type);

    return (
      matchesCode && matchesDescription && matchesEnabled && matchesClassification && matchesType
    );
  });
  const selectedOccurrence = occurrences.find(
    (occurrence) => occurrence.sequence === selectedOccurrenceSequence,
  );
  const selectedRule = occurrenceRules.find((rule) => rule.sequence === selectedRuleSequence);
  const selectedRuleFilter = ruleFilters.find(
    (filter) => filter.sequence === selectedFilterSequence,
  );
  const selectedItem = filterItems.find(
    (item) =>
      item.sequence === selectedFilterItem?.sequence && item.type === selectedFilterItem?.type,
  );
  const showSelectedItemDetails = selectedItem && showFilterItemDetails;

  function updateFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function clearFilters() {
    setFilters({
      code: "",
      description: "",
      enabled: "all",
      classification: "",
      type: "",
    });
  }

  async function saveConfiguration(occurrence, changes) {
    const configuration = {
      occurrenceType:
        "occurrenceType" in changes ? changes.occurrenceType : occurrence.occurrenceType,
      enabled: "enabled" in changes ? changes.enabled : occurrence.enabled,
    };

    setSavingSequence(occurrence.sequence);
    setError("");
    setFeedback("");
    try {
      const updated = await updateOccurrenceConfiguration(occurrence.sequence, configuration);
      setOccurrences((current) =>
        current.map((item) =>
          item.sequence === occurrence.sequence
            ? {
                ...item,
                occurrenceType: updated.occurrenceType,
                enabled: updated.enabled,
              }
            : item,
        ),
      );
      setFeedback("Configuração da ocorrência salva.");
    } catch (saveError) {
      setError(saveError.message || "Não foi possível salvar a configuração da ocorrência.");
    } finally {
      setSavingSequence(null);
    }
  }

  function openOccurrenceDetails(event, occurrence) {
    if (event.target.closest("button, input, select, textarea, a")) return;
    setOccurrenceRules([]);
    setSelectedRuleSequence(null);
    setRuleFilters([]);
    setSelectedFilterSequence(null);
    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setRuleFiltersLoading(false);
    setFilterItemsLoading(false);
    setRulesError("");
    setRuleFiltersError("");
    setFilterItemsError("");
    setRulesLoading(true);
    setSelectedOccurrenceSequence(occurrence.sequence);
  }

  function closeOccurrenceDetails() {
    setSelectedOccurrenceSequence(null);
    setOccurrenceRules([]);
    setSelectedRuleSequence(null);
    setRuleFilters([]);
    setSelectedFilterSequence(null);
    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setRulesError("");
    setRuleFiltersError("");
    setFilterItemsError("");
    setRulesLoading(false);
    setRuleFiltersLoading(false);
    setFilterItemsLoading(false);
  }

  function selectOccurrenceRule(rule) {
    if (selectedRuleSequence === rule.sequence) return;

    setRuleFilters([]);
    setSelectedFilterSequence(null);
    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setFilterItemsLoading(false);
    setRuleFiltersError("");
    setFilterItemsError("");
    setRuleFiltersLoading(true);
    setSelectedRuleSequence(rule.sequence);
  }

  function selectRuleFilter(filter) {
    if (selectedFilterSequence === filter.sequence) return;

    setFilterItems([]);
    setSelectedFilterItem(null);
    setShowFilterItemDetails(false);
    setFilterItemsError("");
    setFilterItemsLoading(true);
    setSelectedFilterSequence(filter.sequence);
  }

  function selectFilterItem(item) {
    setSelectedFilterItem({ sequence: item.sequence, type: item.type });
  }

  function handleTabKeyDown(event) {
    const index = SECTIONS.indexOf(event.currentTarget.dataset.section);
    let nextIndex;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % SECTIONS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + SECTIONS.length) % SECTIONS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = SECTIONS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const section = SECTIONS[nextIndex];
    setActiveSection(section);
    document.getElementById(`occurrences-${section}-tab`)?.focus();
  }

  if (selectedOccurrence) {
    const occurrenceType = OCCURRENCE_TYPES.find(
      (type) => type.code === selectedOccurrence.occurrenceType,
    );
    const itemType = selectedItem?.type === "M" ? "material" : "procedimento";
    const detailRows = showSelectedItemDetails ? getFilterItemDetailRows(selectedItem) : [];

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
        <div
          className={`occurrence-detail-content${selectedRule ? " has-selected-rule" : ""}${selectedFilterSequence !== null ? " has-selected-filter" : ""}`}
        >
          <section className="occurrence-rules-panel" aria-labelledby="occurrence-rules-title">
            <header className="occurrence-rules-header">
              <h3 id="occurrence-rules-title">Regras</h3>
              {!rulesLoading && !rulesError && (
                <span className="occurrence-rules-count">{occurrenceRules.length}</span>
              )}
            </header>

            {rulesLoading && (
              <p className="occurrences-catalog-empty" role="status">
                Carregando regras...
              </p>
            )}

            {rulesError && (
              <div className="occurrences-catalog-message is-error" role="alert">
                <span>{rulesError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setRulesError("");
                    setRulesLoading(true);
                    setRulesRetryCount((current) => current + 1);
                  }}
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {!rulesLoading && !rulesError && occurrenceRules.length === 0 && (
              <p className="occurrences-catalog-empty">Nenhuma regra cadastrada.</p>
            )}

            {!rulesLoading && !rulesError && occurrenceRules.length > 0 && (
              <div className="occurrence-rules-table-wrap">
                <table className="occurrence-rules-table">
                  <thead>
                    <tr>
                      <th scope="col">Situação</th>
                      <th scope="col">Regra</th>
                      <th scope="col">Início vigência</th>
                      <th scope="col">Fim vigência</th>
                    </tr>
                  </thead>
                  <tbody>
                    {occurrenceRules.map((rule, index) => (
                      <tr
                        key={
                          rule.sequence || `${rule.name}-${rule.validFrom || "sem-inicio"}-${index}`
                        }
                        tabIndex={0}
                        aria-selected={selectedRuleSequence === rule.sequence}
                        className={selectedRuleSequence === rule.sequence ? "is-selected" : ""}
                        title="Selecione para consultar os filtros da regra"
                        onClick={() => selectOccurrenceRule(rule)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            selectOccurrenceRule(rule);
                          }
                        }}
                      >
                        <td>
                          <span
                            className={`occurrence-rule-status${rule.current ? " is-current" : " is-expired"}`}
                          >
                            {rule.current ? "Vigente" : "Não vigente"}
                          </span>
                        </td>
                        <td>{rule.name || "—"}</td>
                        <td>{formatDate(rule.validFrom)}</td>
                        <td>{rule.validTo ? formatDate(rule.validTo) : "Sem fim"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {selectedRule && (
            <section className="occurrence-rules-panel" aria-labelledby="occurrence-filters-title">
              <header className="occurrence-rules-header">
                <h3 id="occurrence-filters-title">Filtros</h3>
                {!ruleFiltersLoading && !ruleFiltersError && (
                  <span className="occurrence-rules-count">{ruleFilters.length}</span>
                )}
              </header>

              {ruleFiltersLoading && (
                <p className="occurrences-catalog-empty" role="status">
                  Carregando filtros...
                </p>
              )}

              {ruleFiltersError && (
                <div className="occurrences-catalog-message is-error" role="alert">
                  <span>{ruleFiltersError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRuleFiltersError("");
                      setRuleFiltersLoading(true);
                      setRuleFiltersRetryCount((current) => current + 1);
                    }}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              {!ruleFiltersLoading && !ruleFiltersError && ruleFilters.length === 0 && (
                <p className="occurrences-catalog-empty">Nenhum filtro cadastrado.</p>
              )}

              {!ruleFiltersLoading && !ruleFiltersError && ruleFilters.length > 0 && (
                <div className="occurrence-rules-table-wrap">
                  <table className="occurrence-rules-table">
                    <thead>
                      <tr>
                        <th scope="col">Situação</th>
                        <th scope="col">Filtro</th>
                        <th scope="col">Tipo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ruleFilters.map((filter) => (
                        <tr
                          key={filter.sequence}
                          tabIndex={0}
                          aria-selected={selectedFilterSequence === filter.sequence}
                          className={
                            selectedFilterSequence === filter.sequence ? "is-selected" : ""
                          }
                          title="Selecione para consultar os itens do filtro"
                          onClick={() => selectRuleFilter(filter)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              selectRuleFilter(filter);
                            }
                          }}
                        >
                          <td>
                            <span
                              className={`occurrence-rule-status${filter.active ? " is-current" : " is-expired"}`}
                            >
                              {filter.active ? "Ativo" : "Inativo"}
                            </span>
                          </td>
                          <td>{filter.name || "—"}</td>
                          <td>{filter.type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {showSelectedItemDetails ? (
            <section
              className="occurrence-rules-panel occurrence-filter-items-panel occurrence-filter-item-detail-view"
              aria-label={`Detalhes do ${itemType}`}
            >
              <header className="occurrence-item-detail-header">
                <button
                  type="button"
                  className="occurrence-detail-back"
                  title="Voltar para a grade de itens"
                  onClick={() => setShowFilterItemDetails(false)}
                >
                  Grid
                </button>
              </header>
              <div className="occurrence-item-detail-content">
                <dl className="occurrence-filter-item-details">
                  {detailRows.map((row, rowIndex) => (
                    <div
                      className="occurrence-filter-item-details-row"
                      key={`detail-row-${rowIndex}`}
                      style={{ "--field-count": row.length }}
                    >
                      {row.map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{displayValue(value)}</dd>
                        </div>
                      ))}
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          ) : (
            selectedRuleFilter && (
              <section
                className="occurrence-rules-panel occurrence-filter-items-panel"
                aria-labelledby="occurrence-items-title"
              >
                <header className="occurrence-rules-header">
                  <div className="occurrence-filter-item-heading">
                    <h3 id="occurrence-items-title">
                      {selectedRuleFilter.type === "Procedimento"
                        ? "Procedimentos"
                        : selectedRuleFilter.type === "Material"
                          ? "Materiais"
                          : "Itens do filtro"}
                    </h3>
                    {!filterItemsLoading && !filterItemsError && (
                      <span className="occurrence-rules-count">{filterItems.length}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="occurrence-filter-item-detail-button"
                    disabled={!selectedItem}
                    onClick={() => setShowFilterItemDetails(true)}
                  >
                    Ver detalhes
                  </button>
                </header>

                {filterItemsLoading ? (
                  <p className="occurrences-catalog-empty" role="status">
                    Carregando itens...
                  </p>
                ) : filterItemsError ? (
                  <div className="occurrences-catalog-message is-error" role="alert">
                    <span>{filterItemsError}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterItemsError("");
                        setFilterItemsLoading(true);
                        setFilterItemsRetryCount((current) => current + 1);
                      }}
                    >
                      Tentar novamente
                    </button>
                  </div>
                ) : filterItems.length === 0 ? (
                  <p className="occurrences-catalog-empty">
                    Nenhum procedimento ou material cadastrado.
                  </p>
                ) : (
                  <div className="occurrence-filter-item-groups">
                    {[
                      { type: "P", title: "Procedimentos", columns: PROCEDURE_COLUMNS },
                      { type: "M", title: "Materiais", columns: MATERIAL_COLUMNS },
                    ].map((group) => {
                      const items = filterItems.filter((item) => item.type === group.type);
                      if (items.length === 0) return null;

                      return (
                        <div className="occurrence-rules-table-wrap" key={group.type}>
                          {filterItems.some((item) => item.type !== filterItems[0].type) && (
                            <h4 className="occurrence-filter-item-group-title">
                              {group.title} ({items.length})
                            </h4>
                          )}
                          <table className="occurrence-rules-table occurrence-filter-items-table">
                            <thead>
                              <tr>
                                {group.columns.map((column) => (
                                  <th scope="col" key={column.key}>
                                    {column.label}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {items.map((item) => (
                                <tr
                                  key={`${item.type}-${item.sequence}`}
                                  tabIndex={0}
                                  aria-selected={
                                    selectedFilterItem?.sequence === item.sequence &&
                                    selectedFilterItem?.type === item.type
                                  }
                                  className={
                                    selectedFilterItem?.sequence === item.sequence &&
                                    selectedFilterItem?.type === item.type
                                      ? "is-selected"
                                      : ""
                                  }
                                  title="Selecione para consultar os detalhes"
                                  onClick={() => selectFilterItem(item)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      selectFilterItem(item);
                                    }
                                  }}
                                >
                                  {group.columns.map((column) => (
                                    <td key={column.key}>{displayValue(item[column.key])}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )
          )}
        </div>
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
        <button
          id="occurrences-occurrences-tab"
          type="button"
          role="tab"
          data-section="occurrences"
          aria-selected={activeSection === "occurrences"}
          aria-controls="occurrences-occurrences-panel"
          className={activeSection === "occurrences" ? "is-active" : ""}
          tabIndex={activeSection === "occurrences" ? 0 : -1}
          onClick={() => setActiveSection("occurrences")}
          onKeyDown={handleTabKeyDown}
        >
          Ocorrências
        </button>
        <button
          id="occurrences-types-tab"
          type="button"
          role="tab"
          data-section="types"
          aria-selected={activeSection === "types"}
          aria-controls="occurrences-types-panel"
          className={activeSection === "types" ? "is-active" : ""}
          tabIndex={activeSection === "types" ? 0 : -1}
          onClick={() => setActiveSection("types")}
          onKeyDown={handleTabKeyDown}
        >
          Tipos de Ocorrência
        </button>
      </nav>

      <div
        id="occurrences-occurrences-panel"
        className="occurrences-catalog-tab-panel"
        role="tabpanel"
        aria-labelledby="occurrences-occurrences-tab"
        hidden={activeSection !== "occurrences"}
      >
        {error && (
          <div className="occurrences-catalog-message is-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadOccurrences()}>
              Tentar novamente
            </button>
          </div>
        )}

        {feedback && (
          <p className="occurrences-catalog-message is-success" role="status">
            {feedback}
          </p>
        )}

        {loading && (
          <p className="occurrences-catalog-empty" role="status">
            Carregando ocorrências...
          </p>
        )}

        {showEmptyState && (
          <p className="occurrences-catalog-empty">Nenhuma ocorrência ativa encontrada.</p>
        )}

        {showTable && (
          <>
            <div className="occurrences-catalog-filters" aria-label="Filtros de ocorrências">
              <label>
                Código
                <input
                  type="search"
                  value={filters.code}
                  onChange={(event) => updateFilter("code", event.target.value)}
                  placeholder="Filtrar código"
                />
              </label>
              <label>
                Ocorrência
                <input
                  type="search"
                  value={filters.description}
                  onChange={(event) => updateFilter("description", event.target.value)}
                  placeholder="Filtrar ocorrência"
                />
              </label>
              <label>
                Habilitado
                <select
                  value={filters.enabled}
                  onChange={(event) => updateFilter("enabled", event.target.value)}
                >
                  <option value="all">Todos</option>
                  <option value="enabled">Habilitadas</option>
                  <option value="disabled">Desabilitadas</option>
                </select>
              </label>
              <label>
                Classificação
                <select
                  value={filters.classification}
                  onChange={(event) => updateFilter("classification", event.target.value)}
                >
                  <option value="">Todas</option>
                  {classifications.map((classification) => (
                    <option
                      key={classification || EMPTY_CLASSIFICATION}
                      value={classification || EMPTY_CLASSIFICATION}
                    >
                      {classification || "Sem classificação"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tipo
                <select
                  value={filters.type}
                  onChange={(event) => updateFilter("type", event.target.value)}
                >
                  <option value="">Todos</option>
                  <option value={NO_OCCURRENCE_TYPE}>Sem tipo</option>
                  {OCCURRENCE_TYPES.map((type) => (
                    <option key={type.code} value={type.code}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={clearFilters}>
                Limpar filtros
              </button>
            </div>

            <CatalogFilterPreferenceFeedback
              className="occurrences-catalog-message"
              loadError={filterPreference.loadError}
              saveError={filterPreference.saveError}
              isSaving={filterPreference.isSaving}
              onRetryLoad={filterPreference.retryLoad}
              onRetrySave={filterPreference.retrySave}
            />

            {filteredOccurrences.length === 0 ? (
              <p className="occurrences-catalog-empty" role="status">
                Nenhuma ocorrência corresponde aos filtros.
              </p>
            ) : (
              <div className="occurrences-catalog-table-wrap">
                <table className="occurrences-catalog-table">
                  <thead>
                    <tr>
                      <th scope="col">Código</th>
                      <th scope="col">Ocorrência</th>
                      <th scope="col">Classificação</th>
                      <th scope="col">Tipo de ocorrência</th>
                      <th scope="col">Habilitada</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOccurrences.map((occurrence) => (
                      <tr
                        key={occurrence.sequence}
                        tabIndex={0}
                        title="Dê duplo clique para abrir esta ocorrência"
                        onDoubleClick={(event) => openOccurrenceDetails(event, occurrence)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") openOccurrenceDetails(event, occurrence);
                        }}
                      >
                        <td>{occurrence.code || "—"}</td>
                        <td>{occurrence.description || "—"}</td>
                        <td>{occurrence.classification || "—"}</td>
                        <td>
                          <select
                            aria-label={`Tipo de ocorrência: ${occurrence.description}`}
                            value={occurrence.occurrenceType || ""}
                            disabled={savingSequence !== null}
                            onChange={(event) =>
                              void saveConfiguration(occurrence, {
                                occurrenceType: event.target.value || null,
                              })
                            }
                          >
                            <option value="" disabled={occurrence.enabled}>
                              Selecione
                            </option>
                            {OCCURRENCE_TYPES.map((type) => (
                              <option key={type.code} value={type.code}>
                                {type.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Habilitada: ${occurrence.description}`}
                            checked={occurrence.enabled}
                            disabled={savingSequence !== null || !occurrence.occurrenceType}
                            title={
                              occurrence.occurrenceType
                                ? ""
                                : "Selecione um tipo para habilitar a ocorrência."
                            }
                            onChange={(event) =>
                              void saveConfiguration(occurrence, { enabled: event.target.checked })
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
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
