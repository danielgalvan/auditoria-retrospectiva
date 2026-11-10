import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";
import { EMPTY_CLASSIFICATION, NO_OCCURRENCE_TYPE } from "./useOccurrenceCatalogData";
import { OCCURRENCE_TYPES } from "./occurrenceTypes";

function OccurrencesCatalogTab({ catalog, onOpenOccurrence }) {
  const showEmptyState = !catalog.loading && !catalog.error && catalog.occurrences.length === 0;
  const showTable = !catalog.loading && catalog.occurrences.length > 0;

  return (
    <>
      {catalog.error && (
        <div className="occurrences-catalog-message is-error" role="alert">
          <span>{catalog.error}</span>
          <button type="button" onClick={() => void catalog.loadOccurrences()}>
            Tentar novamente
          </button>
        </div>
      )}
      {catalog.feedback && (
        <p className="occurrences-catalog-message is-success" role="status">
          {catalog.feedback}
        </p>
      )}
      {catalog.loading && (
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
                value={catalog.filters.code}
                onChange={(event) => catalog.updateFilter("code", event.target.value)}
                placeholder="Filtrar código"
              />
            </label>
            <label>
              Ocorrência
              <input
                type="search"
                value={catalog.filters.description}
                onChange={(event) => catalog.updateFilter("description", event.target.value)}
                placeholder="Filtrar ocorrência"
              />
            </label>
            <label>
              Habilitado
              <select
                value={catalog.filters.enabled}
                onChange={(event) => catalog.updateFilter("enabled", event.target.value)}
              >
                <option value="all">Todos</option>
                <option value="enabled">Habilitadas</option>
                <option value="disabled">Desabilitadas</option>
              </select>
            </label>
            <label>
              Classificação
              <select
                value={catalog.filters.classification}
                onChange={(event) => catalog.updateFilter("classification", event.target.value)}
              >
                <option value="">Todas</option>
                {catalog.classifications.map((classification) => (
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
                value={catalog.filters.type}
                onChange={(event) => catalog.updateFilter("type", event.target.value)}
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
            <button type="button" onClick={catalog.clearFilters}>
              Limpar filtros
            </button>
          </div>

          <CatalogFilterPreferenceFeedback
            className="occurrences-catalog-message"
            loadError={catalog.filterPreference.loadError}
            saveError={catalog.filterPreference.saveError}
            isSaving={catalog.filterPreference.isSaving}
            onRetryLoad={catalog.filterPreference.retryLoad}
            onRetrySave={catalog.filterPreference.retrySave}
          />

          {catalog.filteredOccurrences.length === 0 ? (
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
                  {catalog.filteredOccurrences.map((occurrence) => {
                    const canOpenAttachments = occurrence.occurrenceType === "P";

                    return (
                      <tr
                        key={occurrence.sequence}
                        tabIndex={canOpenAttachments ? 0 : -1}
                        title={
                          canOpenAttachments
                            ? "Dê duplo clique para abrir os anexos do protocolo"
                            : undefined
                        }
                        onDoubleClick={(event) => {
                          if (canOpenAttachments) onOpenOccurrence(event, occurrence);
                        }}
                        onKeyDown={(event) => {
                          if (canOpenAttachments && event.key === "Enter") {
                            onOpenOccurrence(event, occurrence);
                          }
                        }}
                      >
                        <td>{occurrence.code || "—"}</td>
                        <td>{occurrence.description || "—"}</td>
                        <td>{occurrence.classification || "—"}</td>
                        <td>
                          <select
                            aria-label={`Tipo de ocorrência: ${occurrence.description}`}
                            value={occurrence.occurrenceType || ""}
                            disabled={catalog.savingSequence !== null}
                            onChange={(event) =>
                              void catalog.saveConfiguration(occurrence, {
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
                            disabled={catalog.savingSequence !== null || !occurrence.occurrenceType}
                            title={
                              occurrence.occurrenceType
                                ? ""
                                : "Selecione um tipo para habilitar a ocorrência."
                            }
                            onChange={(event) =>
                              void catalog.saveConfiguration(occurrence, {
                                enabled: event.target.checked,
                              })
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default OccurrencesCatalogTab;
