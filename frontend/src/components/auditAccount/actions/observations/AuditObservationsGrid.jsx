import { getReadOnlyAuditMessage } from "../../../../utils/auditEditability";
import { formatDateTime } from "../../../../utils/dateTime";
import "../../../shared/StandardButton.css";

function AuditObservationsGrid({
  title,
  observations,
  isLoading,
  dateField,
  selected,
  onSelect,
  onAdd,
  onEdit,
  onDelete,
  isReadOnly = false,
}) {
  const readOnlyTitle = isReadOnly ? getReadOnlyAuditMessage() : undefined;
  return (
    <section className="audit-observations-panel">
      <div className="audit-observations-panel-header">
        <h3>{title}</h3>
        <div>
          <button
            type="button"
            className="standard-action-button"
            onClick={onAdd}
            disabled={isReadOnly}
            title={readOnlyTitle}
          >
            Adicionar
          </button>
          <button
            type="button"
            className="standard-action-button"
            disabled={!selected || isReadOnly}
            onClick={onEdit}
            title={readOnlyTitle}
          >
            Editar
          </button>
          <button
            type="button"
            className="standard-action-button audit-observations-delete"
            disabled={!selected || isReadOnly}
            onClick={onDelete}
            title={readOnlyTitle}
          >
            Excluir
          </button>
        </div>
      </div>
      {isLoading ? (
        <p>Carregando observações...</p>
      ) : observations.length === 0 ? (
        <p>Nenhuma observação encontrada.</p>
      ) : (
        <div className="audit-observations-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Data</th>
                <th>Observação</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((observation) => (
                <tr
                  key={observation.sequence}
                  className={selected?.sequence === observation.sequence ? "is-selected" : ""}
                  onClick={() => onSelect(observation)}
                  tabIndex={0}
                >
                  <td>{observation.userDisplayName || observation.username || "—"}</td>
                  <td>{formatDateTime(observation[dateField])}</td>
                  <td title={observation.observation}>{observation.observationGrid || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default AuditObservationsGrid;
