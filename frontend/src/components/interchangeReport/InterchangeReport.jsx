import { useRef, useState } from "react";
import { useParams } from "react-router-dom";

import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import { downloadInterchangeReportPdf } from "../../services/interchange/reports/interchangeReportInterfaceService";
import AppDialog from "../dialog/AppDialog";
import "./InterchangeReport.css";
import { InterchangeReportGeneralSections } from "./sections/InterchangeReportGeneralSections";
import { InterchangeReportAnalysisSections } from "./sections/InterchangeReportAnalysisSections";
import { useInterchangeReport } from "./hooks/useInterchangeReport";

function InterchangeReport() {
  const { auditNumber } = useParams();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const reportFormRef = useRef(null);
  const report = useInterchangeReport(auditNumber);
  const isRoleReadOnly = useAuthenticatedSessionValue("profileRole", "") === "V";

  usePopupParentGuard();

  async function handleDelete() {
    if (await report.deleteReport()) setIsDeleteDialogOpen(false);
  }

  return (
    <section className="interchange-report">
      <div className="interchange-report-sticky-header">
        <header className="interchange-report-title">
          <h1>Relatório de Intercâmbio – Auditoria nº {String(auditNumber).padStart(4, "0")}</h1>
          <div className="interchange-report-header-actions">
            {report.hasSavedReport && (
              <>
                <button type="button" onClick={() => window.print()}>
                  Imprimir
                </button>
                <button type="button" onClick={() => downloadInterchangeReportPdf(auditNumber)}>
                  Gerar PDF
                </button>
                <button
                  type="button"
                  className="delete-report-button"
                  onClick={() => setIsDeleteDialogOpen(true)}
                  disabled={report.isDeleting || isRoleReadOnly}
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
                isRoleReadOnly || !report.isNewForm || report.isSaving || !report.hasUnsavedChanges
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
        disabled={!report.isNewForm || isRoleReadOnly}
      >
        <InterchangeReportGeneralSections
          analysisData={report.analysisData}
          dateValidation={report.dateValidation}
          procedureOrigins={report.procedureOrigins}
          onAddProcedure={report.addProcedure}
          onRemoveProcedure={report.removeProcedure}
          onUpdateAnalysisData={report.updateAnalysisData}
          onUpdateProcedure={report.updateProcedure}
        />
        <InterchangeReportAnalysisSections
          dateValidation={report.dateValidation}
          notApplicableUtilizations={report.notApplicableUtilizations}
          procedureAnswers={report.procedureAnswers}
          reportDetails={report.reportDetails}
          reportDoctors={report.reportDoctors}
          isNurse={report.isNurse}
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

export default InterchangeReport;
