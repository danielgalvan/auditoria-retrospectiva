import { useLocation, useNavigate } from "react-router-dom";
import './Audit.css';
import AuditTable from "../../components/auditTable/AuditTable";

function Audit() {
  const { state } = useLocation();
  const navigate = useNavigate();

  function closeInfoDialog() {
    navigate("/", { replace: true });
  }

  return (
    <div className="audit">
      <div className="page-header">
        <h1>Listagem de Auditorias</h1>
      </div>

      <AuditTable />

      {state?.infoMessage && (
        <div className="audit-alert-backdrop">
          <section
            className="audit-alert-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="audit-alert-title"
            aria-describedby="audit-alert-message"
          >
            <h2 id="audit-alert-title">Atenção</h2>
            <p id="audit-alert-message">{state.infoMessage}</p>
            <footer>
              <button type="button" onClick={closeInfoDialog} autoFocus>
                OK
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

export default Audit;
