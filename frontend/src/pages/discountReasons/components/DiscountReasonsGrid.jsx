import { useDiscountReasonSelection } from "../useDiscountReasonSelection";
import DiscountReasonsBulkActions from "./DiscountReasonsBulkActions";

import CatalogFilterPreferenceFeedback from "../../../components/catalogs/CatalogFilterPreferenceFeedback";

function DiscountReasonsGrid({
  title,
  catalog,
  visibleCatalog,
  loading,
  error,
  feedback,
  loadError,
  saveError,
  isSavingFilters,
  onRetryLoadFilters,
  onRetrySaveFilters,
  onFilterChange,
  onRetryCatalog,
  onReasonChange,
  onBulkChange,
  onOpenDetail,
  filter,
  statusFilter,
  opinionFilter,
  busySequence,
  bulkBusy,
}) {
  const selection = useDiscountReasonSelection(visibleCatalog, onBulkChange);
  const {
    selectedSequences,
    allVisibleSelected,
    someVisibleSelected,
    toggleReason,
    toggleVisible,
  } = selection;

  return (
    <>
      <header className="discount-reasons-header">
        <div>
          <h2>{title}</h2>
          <p>Catálogo de motivos do Tasy; motivos sem configuração permanecem inativos.</p>
        </div>
        <button
          type="button"
          disabled={selectedSequences.length !== 1}
          title={
            selectedSequences.length === 1
              ? "Acessar os dados do motivo selecionado"
              : "Selecione um único motivo"
          }
          onClick={() => onOpenDetail(selectedSequences[0])}
        >
          Detalhe
        </button>
      </header>
      <div className="discount-reasons-toolbar">
        <label>
          <span>Filtrar</span>
          <input
            type="search"
            value={filter}
            onChange={(event) => onFilterChange("filter", event.target.value)}
            placeholder="Descrição, código ou parecer"
          />
        </label>
        <label>
          <span>Situação</span>
          <select
            value={statusFilter}
            onChange={(event) => onFilterChange("statusFilter", event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="active">Ativos</option>
            <option value="inactive">Inativos</option>
          </select>
        </label>
        <label>
          <span>Parecer</span>
          <select
            value={opinionFilter}
            onChange={(event) => onFilterChange("opinionFilter", event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="required">Obrigatório</option>
            <option value="optional">Opcional</option>
          </select>
        </label>
      </div>
      <CatalogFilterPreferenceFeedback
        className="discount-reasons-message"
        loadError={loadError}
        saveError={saveError}
        isSaving={isSavingFilters}
        onRetryLoad={onRetryLoadFilters}
        onRetrySave={onRetrySaveFilters}
      />
      {error && (
        <div className="discount-reasons-message is-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetryCatalog}>
            Tentar novamente
          </button>
        </div>
      )}
      {feedback && (
        <p className="discount-reasons-message is-success" role="status">
          {feedback}
        </p>
      )}
      <DiscountReasonsBulkActions selection={selection} bulkBusy={bulkBusy} />
      {loading ? (
        <p className="discount-reasons-empty" role="status">
          Carregando motivos...
        </p>
      ) : visibleCatalog.length === 0 ? (
        <p className="discount-reasons-empty">
          {catalog.length
            ? "Nenhum motivo corresponde aos filtros."
            : "Nenhum motivo ativo foi encontrado no Tasy."}
        </p>
      ) : (
        <div className="discount-reasons-table-wrap">
          <table className="discount-reasons-table">
            <thead>
              <tr>
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label="Selecionar motivos visíveis"
                    checked={allVisibleSelected}
                    ref={(element) => {
                      if (element) {
                        element.indeterminate = !allVisibleSelected && someVisibleSelected;
                      }
                    }}
                    onChange={(event) => toggleVisible(event.target.checked)}
                  />
                </th>
                <th scope="col">Código</th>
                <th scope="col">Motivo</th>
                <th scope="col">Ativo</th>
                <th scope="col">Obriga parecer</th>
                <th scope="col">Parecer padrão</th>
                <th scope="col">Alterado por</th>
              </tr>
            </thead>
            <tbody>
              {visibleCatalog.map((reason) => (
                <tr key={reason.sequence}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar motivo ${reason.sequence}`}
                      checked={selectedSequences.includes(reason.sequence)}
                      onChange={() => toggleReason(reason.sequence)}
                    />
                  </td>
                  <td>{reason.sequence}</td>
                  <td>{reason.description}</td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Ativo na interface: ${reason.description}`}
                      checked={reason.active}
                      disabled={busySequence === reason.sequence || bulkBusy}
                      onChange={(event) => onReasonChange(reason, { active: event.target.checked })}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Obriga parecer: ${reason.description}`}
                      checked={reason.requiresOpinion}
                      disabled={busySequence === reason.sequence || bulkBusy}
                      onChange={(event) =>
                        onReasonChange(reason, { requiresOpinion: event.target.checked })
                      }
                    />
                  </td>
                  <td
                    className="discount-reasons-opinion"
                    title={reason.opinion || "Sem parecer cadastrado"}
                  >
                    {reason.opinion || "—"}
                  </td>
                  <td>{reason.updatedBy || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default DiscountReasonsGrid;
