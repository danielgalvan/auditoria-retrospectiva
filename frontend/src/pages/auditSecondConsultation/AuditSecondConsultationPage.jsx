import "./AuditSecondConsultationPage.css";
import "../audit/Audit.css";
import AuditTable from "../../components/auditTable/AuditTable";

function AuditSecondConsultationPage() {
  return (
    <div className="audit second-consultation-page">
      <div className="page-header">
        <div>
          <h1>Listagem de Auditorias Segunda Consulta</h1>
          <p>Análises direcionadas aos grupos configurados para segunda consulta.</p>
        </div>
      </div>
      <AuditTable secondConsultation />
    </div>
  );
}

export default AuditSecondConsultationPage;
