import InterchangeReportAuditSection from "./InterchangeReportAuditSection";
import InterchangeReportHospitalizationSection from "./InterchangeReportHospitalizationSection";
import InterchangeReportProcedureQuestions from "./InterchangeReportProcedureQuestions";
import InterchangeReportTeamSection from "./InterchangeReportTeamSection";
import InterchangeReportUtilizationSection from "./InterchangeReportUtilizationSection";

export function InterchangeReportAnalysisSections({
  dateValidation,
  notApplicableUtilizations,
  procedureAnswers,
  reportDetails,
  reportDoctors,
  isNurse,
  onDateValidationClear,
  onNotApplicableUtilizationsChange,
  onProcedureAnswersChange,
  onReportDetailChange,
}) {
  return (
    <>
      <InterchangeReportProcedureQuestions
        dateValidation={dateValidation}
        procedureAnswers={procedureAnswers}
        reportDetails={reportDetails}
        onDateValidationClear={onDateValidationClear}
        onProcedureAnswersChange={onProcedureAnswersChange}
        onReportDetailChange={onReportDetailChange}
      />
      <InterchangeReportHospitalizationSection
        reportDetails={reportDetails}
        onReportDetailChange={onReportDetailChange}
      />
      <InterchangeReportUtilizationSection
        notApplicableUtilizations={notApplicableUtilizations}
        reportDetails={reportDetails}
        onNotApplicableUtilizationsChange={onNotApplicableUtilizationsChange}
        onReportDetailChange={onReportDetailChange}
      />
      <InterchangeReportAuditSection
        reportDetails={reportDetails}
        onReportDetailChange={onReportDetailChange}
      />
      <InterchangeReportTeamSection
        doctors={reportDoctors}
        isNurse={isNurse}
        reportDetails={reportDetails}
        onReportDetailChange={onReportDetailChange}
      />
    </>
  );
}
