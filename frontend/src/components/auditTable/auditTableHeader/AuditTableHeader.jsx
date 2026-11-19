import { AUDIT_STATUS_LEGENDS } from "../../../constants/auditStatuses";
import "../../shared/StandardButton.css";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";
import "./AuditTableHeader.css";

function AuditTableHeader({
  title = "Auditorias Técnicas",
  onOrganizeColumns,
  organizeColumnsDisabled = false,
  onConfigureMultiSort,
  multiSortDisabled = false,
}) {
  return (
    <div className="audit-table-header">
      <h4>{title}</h4>
      <div className="audit-table-header-actions">
        <button
          type="button"
          className="standard-button"
          onClick={onOrganizeColumns}
          disabled={organizeColumnsDisabled}
        >
          Organizar colunas
        </button>
        <button
          type="button"
          className="standard-button"
          onClick={onConfigureMultiSort}
          disabled={multiSortDisabled}
        >
          Ordenação múltipla
        </button>
        <StatusLegend statuses={AUDIT_STATUS_LEGENDS} />
      </div>
    </div>
  );
}

export default AuditTableHeader;
