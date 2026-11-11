import { useLocation, useNavigate } from "react-router-dom";
import AppDialog from "../../components/dialog/AppDialog";
import "./Audit.css";
import AuditTable from "../../components/auditTable/AuditTable";
import ManagerCriterionFinalization from "../../components/auditTable/ManagerCriterionFinalization";
import { AUDIT_LIST_REFRESH_STATE_KEY } from "../../services/audit/listing/auditSelectionService";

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
        <ManagerCriterionFinalization
          onCompleted={() =>
            navigate("/", { replace: true, state: { [AUDIT_LIST_REFRESH_STATE_KEY]: true } })
          }
        />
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
