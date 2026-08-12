import "./AuditTableHeader.css";

function AuditTableHeader({ total }) {
  return (
    <div className="audit-table-header">
      <h4>Auditorias Técnicas</h4>

      <span className="record-count">
        {total} registros encontrados
      </span>
    </div>
  );
}

export default AuditTableHeader;