import { AUDIT_STATUS_LEGENDS } from "../../../constants/auditStatuses";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";
import "./AuditTableHeader.css";

function AuditTableHeader() {
  return (
    <div className="audit-table-header">
      <h4>Auditorias Técnicas</h4>
      <StatusLegend statuses={AUDIT_STATUS_LEGENDS} />
    </div>
  );
}

export default AuditTableHeader;
