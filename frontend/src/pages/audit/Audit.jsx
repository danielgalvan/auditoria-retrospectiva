import { useLocation, useNavigate } from "react-router-dom";
import AppDialog from "../../components/dialog/AppDialog";
import "./Audit.css";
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
        <AppDialog
          title="Atenção"
          dialogRole="alertdialog"
          footer={
            <button type="button" onClick={closeInfoDialog} autoFocus>
              OK
            </button>
          }
        >
          <p>{state.infoMessage}</p>
        </AppDialog>
      )}
    </div>
  );
}

export default Audit;
