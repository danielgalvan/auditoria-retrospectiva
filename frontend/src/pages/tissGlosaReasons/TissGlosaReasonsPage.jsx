import { useMemo, useState } from "react";

import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";
import { useCatalogFilterPreferences } from "../../hooks/useCatalogFilterPreferences";
import { normalizeFilterText } from "../../utils/normalizeFilterText";
import { useTissGlosaReasonsCatalog } from "./useTissGlosaReasonsCatalog";
import "./TissGlosaReasonsPage.css";

const INITIAL_FILTERS = {
  codeFilter: "",
  descriptionFilter: "",
  enabledFilter: "all",
};

function TissGlosaReasonsPage() {
  const { catalog, loading, saving, error, feedback, loadCatalog, setEnabled, setRequiresOpinion } =
    useTissGlosaReasonsCatalog();
  const filterPreference = useCatalogFilterPreferences({
    context: "tiss_glosa_reasons",
    initialFilters: INITIAL_FILTERS,
  });
  const [selectedSequences, setSelectedSequences] = useState([]);

  const codeFilter = String(filterPreference.filters.codeFilter ?? "");
  const descriptionFilter = String(filterPreference.filters.descriptionFilter ?? "");
  const enabledFilter = String(filterPreference.filters.enabledFilter ?? "all");

  const visibleCatalog = useMemo(() => {
    const normalizedCode = normalizeFilterText(codeFilter);
    const normalizedDescription = normalizeFilterText(descriptionFilter);
    return catalog.filter((reason) => {
      const codeMatches =
        !normalizedCode || normalizeFilterText(reason.code).includes(normalizedCode);
      const descriptionMatches =
        !normalizedDescription ||
        normalizeFilterText(reason.description).includes(normalizedDescription);
      const enabledMatches =
        enabledFilter === "all" || (enabledFilter === "enabled" ? reason.enabled : !reason.enabled);
      return codeMatches && descriptionMatches && enabledMatches;
    });
  }, [catalog, codeFilter, descriptionFilter, enabledFilter]);

  const visibleSequences = visibleCatalog.map((reason) => reason.sequence);
  const allVisibleSelected =
    visibleSequences.length > 0 &&
    visibleSequences.every((sequence) => selectedSequences.includes(sequence));
  const someVisibleSelected = visibleSequences.some((sequence) =>
    selectedSequences.includes(sequence),
  );

  function updateFilter(name, value) {
    filterPreference.setFilters((current) => ({ ...current, [name]: value }));
  }

  function toggleVisibleSelection(checked) {
    setSelectedSequences((current) =>
      checked
        ? [...new Set([...current, ...visibleSequences])]
        : current.filter((sequence) => !visibleSequences.includes(sequence)),
    );
  }

  function toggleSelection(sequence) {
    setSelectedSequences((current) =>
      current.includes(sequence)
        ? current.filter((selected) => selected !== sequence)
        : [...current, sequence],
    );
  }

  async function applyEnabled(enabled) {
    const saved = await setEnabled(selectedSequences, enabled);
    if (saved) setSelectedSequences([]);
  }

  async function applyRequiresOpinion(requiresOpinion) {
    const saved = await setRequiresOpinion(selectedSequences, requiresOpinion);
    if (saved) setSelectedSequences([]);
  }

  function clearFilters() {
    filterPreference.setFilters(INITIAL_FILTERS);
  }

  return (
    <section className="card-container tiss-glosa-reasons">
      <header className="tiss-glosa-reasons-header">
        <div>
          <h2>Motivos TISS para Glosa</h2>
          <p>
            Habilite os motivos que poderão ser usados nas glosas e defina quando o parecer será
            obrigatório.
          </p>
        </div>
      </header>

      <div className="tiss-glosa-reasons-filters">
        <label>
          <span>Código TISS</span>
          <input
            value={codeFilter}
            onChange={(event) => updateFilter("codeFilter", event.target.value)}
            placeholder="Filtrar código"
          />
        </label>
        <label>
          <span>Descrição</span>
          <input
            value={descriptionFilter}
            onChange={(event) => updateFilter("descriptionFilter", event.target.value)}
            placeholder="Filtrar descrição"
          />
        </label>
        <label>
          <span>Habilitação</span>
          <select
            value={enabledFilter}
            onChange={(event) => updateFilter("enabledFilter", event.target.value)}
          >
            <option value="all">Todas</option>
            <option value="enabled">Habilitados</option>
            <option value="disabled">Desabilitados</option>
          </select>
        </label>
        <button type="button" className="tiss-glosa-reasons-clear" onClick={clearFilters}>
          Limpar filtros
        </button>
      </div>

      <CatalogFilterPreferenceFeedback
        className="tiss-glosa-reasons-message"
        loadError={filterPreference.loadError}
        saveError={filterPreference.saveError}
        isSaving={filterPreference.isSaving}
        onRetryLoad={filterPreference.retryLoad}
        onRetrySave={filterPreference.retrySave}
      />

      {error && (
        <div className="tiss-glosa-reasons-message is-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => loadCatalog()}>
            Tentar novamente
          </button>
        </div>
      )}
      {feedback && (
        <p className="tiss-glosa-reasons-message is-success" role="status">
          {feedback}
        </p>
      )}

      <div className="tiss-glosa-reasons-bulk-actions">
        <span>{selectedSequences.length} selecionado(s)</span>
        <button
          type="button"
          disabled={saving || selectedSequences.length === 0}
          onClick={() => void applyEnabled(true)}
        >
          Habilitar selecionados
        </button>
        <button
          type="button"
          disabled={saving || selectedSequences.length === 0}
          onClick={() => void applyEnabled(false)}
        >
          Desabilitar selecionados
        </button>
        <button
          type="button"
          disabled={saving || selectedSequences.length === 0}
          onClick={() => void applyRequiresOpinion(true)}
        >
          Obrigar parecer selecionados
        </button>
        <button
          type="button"
          disabled={saving || selectedSequences.length === 0}
          onClick={() => void applyRequiresOpinion(false)}
        >
          Dispensar parecer selecionados
        </button>
      </div>

      {loading ? (
        <p className="tiss-glosa-reasons-empty" role="status">
          Carregando motivos TISS...
        </p>
      ) : visibleCatalog.length === 0 ? (
        <p className="tiss-glosa-reasons-empty">
          {catalog.length
            ? "Nenhum motivo corresponde aos filtros."
            : "Nenhum motivo encontrado para a versão TISS atual."}
        </p>
      ) : (
        <div className="tiss-glosa-reasons-table-wrap">
          <table className="tiss-glosa-reasons-table">
            <thead>
              <tr>
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label="Selecionar motivos visíveis"
                    checked={allVisibleSelected}
                    ref={(element) => {
                      if (element)
                        element.indeterminate = !allVisibleSelected && someVisibleSelected;
                    }}
                    onChange={(event) => toggleVisibleSelection(event.target.checked)}
                  />
                </th>
                <th scope="col">Código TISS</th>
                <th scope="col">Descrição</th>
                <th scope="col">Habilitado</th>
                <th scope="col">Obriga parecer</th>
              </tr>
            </thead>
            <tbody>
              {visibleCatalog.map((reason) => (
                <tr key={reason.sequence}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar motivo ${reason.code} - ${reason.description}`}
                      checked={selectedSequences.includes(reason.sequence)}
                      onChange={() => toggleSelection(reason.sequence)}
                    />
                  </td>
                  <td>{reason.code}</td>
                  <td>{reason.description}</td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Habilitado: ${reason.description}`}
                      checked={reason.enabled}
                      disabled={saving}
                      onChange={(event) => void setEnabled([reason.sequence], event.target.checked)}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Obriga parecer: ${reason.description}`}
                      checked={Boolean(reason.requiresOpinion)}
                      disabled={saving}
                      onChange={(event) =>
                        void setRequiresOpinion([reason.sequence], event.target.checked)
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default TissGlosaReasonsPage;
