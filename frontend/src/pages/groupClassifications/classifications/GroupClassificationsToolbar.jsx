import { Link } from "react-router-dom";

function GroupClassificationsToolbar({
  filter,
  statusFilter,
  selectedClassification,
  busySequence,
  onFilterChange,
  onStatusFilterChange,
  onChangeStatus,
  onRequestDelete,
}) {
  return (
    <div className="group-classifications-toolbar">
      <div className="group-classifications-filters">
        <label className="group-classifications-filter">
          <span>Filtrar</span>
          <input
            type="search"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder="Descrição ou código"
          />
        </label>
        <label className="group-classifications-filter">
          <span>Situação</span>
          <select
            aria-label="Filtrar por situação"
            value={statusFilter}
            onChange={(event) => onStatusFilterChange(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="active">Ativos</option>
            <option value="unconfigured">Não Configurados</option>
            <option value="inactive">Inativos</option>
          </select>
        </label>
      </div>

      <div
        className="group-classification-actions"
        role="toolbar"
        aria-label="Ações da classificação"
      >
        {selectedClassification && (
          <>
            {selectedClassification.enabled ? (
              <>
                <Link
                  className="group-classification-button is-primary"
                  to={`/cadastros/grupos/${selectedClassification.classificationSequence}`}
                >
                  Configurar grupos
                </Link>
                <button
                  className="group-classification-button"
                  type="button"
                  disabled={busySequence === selectedClassification.classificationSequence}
                  onClick={() => onChangeStatus(selectedClassification)}
                >
                  Inativar
                </button>
              </>
            ) : (
              <button
                className="group-classification-button is-primary"
                type="button"
                disabled={busySequence === selectedClassification.classificationSequence}
                onClick={() => onChangeStatus(selectedClassification)}
              >
                {selectedClassification.configurationSequence !== null ? "Reativar" : "Habilitar"}
              </button>
            )}
            {selectedClassification.configurationSequence !== null && (
              <button
                className="group-classification-button is-danger"
                type="button"
                disabled={busySequence === selectedClassification.classificationSequence}
                onClick={() => onRequestDelete(selectedClassification)}
              >
                Voltar para não configurado
              </button>
            )}
            {busySequence === selectedClassification.classificationSequence && (
              <span className="group-classification-saving">Salvando...</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default GroupClassificationsToolbar;
