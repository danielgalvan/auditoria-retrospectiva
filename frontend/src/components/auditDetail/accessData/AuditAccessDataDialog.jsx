import AppDialog from "../../dialog/AppDialog";
import AccessDataTable from "./AccessDataTable";
import { useAuditAccessData } from "./useAuditAccessData";
import "./AuditAccessDataDialog.css";

const ACCESS_LOG_COLUMNS = [
  { key: "person", label: "Pessoa", format: formatText },
  { key: "accessType", label: "Acesso", format: formatText },
  { key: "minutes", label: "Minutos", format: formatMinutes },
  { key: "startedAt", label: "Data início", format: formatDateTime },
  { key: "finishedAt", label: "Data fim", format: formatDateTime },
];

const GROUP_SUMMARY_COLUMNS = [
  { key: "groupName", label: "Grupo", format: formatText },
  { key: "viewingMinutes", label: "Minutos visualização", format: formatMinutes },
  { key: "analysisMinutes", label: "Minutos análise", format: formatMinutes },
];

function AuditAccessDataDialog({ auditNumber, onClose }) {
  const { data, isLoading, error } = useAuditAccessData(auditNumber);

  return (
    <AppDialog
      title={`Visualizar dados de acesso — análise nº ${auditNumber}`}
      className="audit-access-data-dialog"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose}>
          OK
        </button>
      }
    >
      {isLoading ? (
        <p role="status">Carregando dados de acesso...</p>
      ) : error ? (
        <p className="audit-access-data-error" role="alert">
          {error}
        </p>
      ) : (
        <div className="audit-access-data-grid">
          <section className="audit-access-data-panel">
            <h3>Log por auditor</h3>
            <AccessDataTable
              label="Log por auditor"
              columns={ACCESS_LOG_COLUMNS}
              rows={data?.logByAuditor || []}
              emptyMessage="Nenhum acesso registrado."
              tableClassName="audit-access-data-log-table"
              getRowKey={(row, index) =>
                `${row.startedAt || "access"}-${row.groupSequence || "no-group"}-${index}`
              }
            />
          </section>

          <section className="audit-access-data-panel">
            <h3>Resumo por grupo</h3>
            <AccessDataTable
              label="Resumo por grupo"
              columns={GROUP_SUMMARY_COLUMNS}
              rows={data?.summaryByGroup || []}
              emptyMessage="Nenhum resumo por grupo encontrado."
              getRowKey={(row, index) =>
                `${row.groupSequence || row.groupName || "group"}-${row.orderSequence ?? index}`
              }
            />
          </section>

          <section className="audit-access-data-panel audit-access-data-totals">
            <h3>Tempo total</h3>
            <label>
              <span>Tempo total análise</span>
              <output>{formatDuration(data?.totalAnalysisMinutes)}</output>
            </label>
            <label>
              <span>Tempo total visualização</span>
              <output>{formatDuration(data?.totalViewingMinutes)}</output>
            </label>
          </section>
        </div>
      )}
    </AppDialog>
  );
}

function formatText(value) {
  return value == null || value === "" ? "—" : String(value).trim();
}

function formatMinutes(value) {
  const minutes = Number(value);
  return Number.isFinite(minutes)
    ? minutes.toLocaleString("pt-BR", { maximumFractionDigits: 2 })
    : "0";
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const formattedDate = date.toLocaleDateString("pt-BR");
  const formattedTime = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${formattedDate} ${formattedTime}`;
}

function formatDuration(value) {
  const minutes = Number(value);
  const totalSeconds = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes * 60)) : 0;
  const hours = Math.floor(totalSeconds / 3600);
  const remainingMinutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, remainingMinutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export default AuditAccessDataDialog;
