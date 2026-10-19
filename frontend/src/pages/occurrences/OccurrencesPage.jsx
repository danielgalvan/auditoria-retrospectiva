import { useCallback, useEffect, useState } from "react";

import {
  getOccurrenceCatalog,
  updateOccurrenceConfiguration,
} from "../../services/admin/catalogs/occurrencesCatalogService";
import "./OccurrencesPage.css";

const SECTIONS = ["occurrences", "types"];
const OCCURRENCE_TYPES = [
  { code: "A", label: "Alertas" },
  { code: "P", label: "Protocolos" },
];
const EMPTY_CLASSIFICATION = "__sem_classificacao__";
const NO_OCCURRENCE_TYPE = "__sem_tipo__";

function normalizeFilterValue(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function OccurrencesPage() {
  const [activeSection, setActiveSection] = useState("occurrences");
  const [occurrences, setOccurrences] = useState([]);
  const [filters, setFilters] = useState({
    code: "",
    description: "",
    enabled: "all",
    classification: "",
    type: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [savingSequence, setSavingSequence] = useState(null);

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
                      <tr key={occurrence.sequence}>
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
        <div className="occurrences-catalog-table-wrap">
          <table className="occurrences-catalog-table">
            <thead>
              <tr>
                <th scope="col">Tipo de ocorrência</th>
              </tr>
            </thead>
            <tbody>
              {OCCURRENCE_TYPES.map((type) => (
                <tr key={type.code}>
                  <td>{type.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export default OccurrencesPage;
