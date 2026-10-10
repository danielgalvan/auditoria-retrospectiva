import AppDialog from "../../../dialog/AppDialog";
import AuditGroupDetailsTable from "./AuditGroupDetailsTable";
import { useAuditGroupDetails } from "./useAuditGroupDetails";
import "./AuditGroupDetailsDialog.css";

function AuditGroupDetailsDialog({ auditNumber, onClose }) {
  const { rows, isLoading, error } = useAuditGroupDetails(auditNumber);

  return (
    <AppDialog
      title={`Detalhes dos grupos — análise nº ${auditNumber}`}
      className="audit-group-details-dialog"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {isLoading ? (
        <p role="status">Carregando detalhes dos grupos...</p>
      ) : error ? (
        <p className="audit-group-details-error" role="alert">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p role="status">Nenhum registro de grupo encontrado para esta análise.</p>
      ) : (
        <AuditGroupDetailsTable rows={rows} />
      )}
    </AppDialog>
  );
}

export default AuditGroupDetailsDialog;
