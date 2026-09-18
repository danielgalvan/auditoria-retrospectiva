import { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";

import { downloadInterchangeReportPdf } from "../../services/interchangeReportInterfaceService";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import AuditReadOnlyMessage from "../auditReadOnly/AuditReadOnlyMessage";
import AppDialog from "../dialog/AppDialog";
import { InterchangeReportAccountSections } from "./InterchangeReportAccountSections";
import { InterchangeReportAnalysisSections } from "./InterchangeReportAnalysisSections";
import { useInterchangeReport } from "./useInterchangeReport";
import "./InterchangeReport.css";

function InterchangeReport() {
  const { auditNumber } = useParams();
  const { search } = useLocation();
  const { isReadOnly } = useAuditEditability(auditNumber);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const reportFormRef = useRef(null);
  const accountNumber = new URLSearchParams(search).get("nr_seq_conta");
  const report = useInterchangeReport(auditNumber, accountNumber);

  useParentWindowGuard();

  async function handleDelete() {
    if (await report.deleteReport()) setIsDeleteDialogOpen(false);
  }

  return (
    <section className="interchange-report">
      <div className="interchange-report-sticky-header">
        <header className="interchange-report-title">
          <h1>
            Relatório de Intercâmbio – Auditoria nº {String(auditNumber).padStart(4, "0")}
            {accountNumber && <> – Conta nº {accountNumber}</>}
          </h1>
          <AuditReadOnlyMessage isReadOnly={isReadOnly} />
          <div className="interchange-report-header-actions">
            {report.hasSavedReport && (
              <>
                <button type="button" onClick={() => window.print()}>
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => downloadInterchangeReportPdf(auditNumber, accountNumber)}
                >
                  Gerar PDF
                </button>
                <button
                  type="button"
                  className="delete-report-button"
                  onClick={() => setIsDeleteDialogOpen(true)}
                  disabled={report.isDeleting || isReadOnly}
                >
                  Excluir
                </button>
              </>
            )}
            <button
              type="button"
              className="save-report-button"
              onClick={() => report.saveReport(reportFormRef.current)}
              disabled={
                isReadOnly ||
                !report.isNewForm ||
                report.isSaving ||
                !accountNumber ||
                !report.hasUnsavedChanges
              }
            >
              {report.isSaving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </header>
        {report.validationMessage && (
          <p className="report-validation-message" role="alert">
            {report.validationMessage}
          </p>
        )}
      </div>

      <fieldset
        ref={reportFormRef}
        key={report.formVersion}
        className="report-readonly"
        disabled={isReadOnly || !report.isNewForm}
      >
        <InterchangeReportAccountSections
          accountData={report.accountData}
          dateValidation={report.dateValidation}
          procedureOrigins={report.procedureOrigins}
          onAddProcedure={report.addProcedure}
          onRemoveProcedure={report.removeProcedure}
          onUpdateAccountData={report.updateAccountData}
          onUpdateProcedure={report.updateProcedure}
        />
        <InterchangeReportAnalysisSections
          dateValidation={report.dateValidation}
          notApplicableUtilizations={report.notApplicableUtilizations}
          procedureAnswers={report.procedureAnswers}
          reportDetails={report.reportDetails}
          reportDoctors={report.reportDoctors}
          onDateValidationClear={() => report.setDateValidation(null)}
          onNotApplicableUtilizationsChange={report.setNotApplicableUtilizations}
          onProcedureAnswersChange={report.setProcedureAnswers}
          onReportDetailChange={report.updateReportDetail}
        />
      </fieldset>

      {isDeleteDialogOpen && (
        <AppDialog
          title="Excluir relatório"
          className="delete-report-dialog"
          footer={
            <>
              <button
                type="button"
                onClick={() => setIsDeleteDialogOpen(false)}
                disabled={report.isDeleting}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="confirm-delete-report"
                onClick={handleDelete}
                disabled={report.isDeleting}
              >
                {report.isDeleting ? "Excluindo..." : "Excluir"}
              </button>
            </>
          }
        >
          <p>Excluir este relatório? Os dados salvos serão removidos.</p>
        </AppDialog>
      )}
    </section>
  );
}

function useParentWindowGuard() {
  useEffect(() => {
    if (!window.opener) return undefined;
    const closeWhenParentIsUnavailable = () => {
      if (window.opener.closed) return window.close();
      try {
        if (new URL(window.opener.location.href).pathname === "/login") window.close();
      } catch {
        window.close();
      }
    };
    closeWhenParentIsUnavailable();
    const intervalId = window.setInterval(closeWhenParentIsUnavailable, 1000);
    return () => window.clearInterval(intervalId);
  }, []);
}

export default InterchangeReport;
