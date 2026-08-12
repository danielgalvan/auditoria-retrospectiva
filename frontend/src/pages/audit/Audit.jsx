import './Audit.css';
import AuditTable from "../../components/auditTable/AuditTable";

function Audit() {
  return (
    <div className="audit">
      <div className="page-header">
        <h1>Listagem de Auditorias</h1>
      </div>

      <AuditTable />
    </div>
  );
}

export default Audit;