import { Block, Field, LimitedTextarea } from "./InterchangeReportFields";

export default function InterchangeReportHospitalizationSection({
  reportDetails,
  onReportDetailChange,
}) {
  return (
    <Block n="5" title="Considerações sobre a internação" className="report-single-column">
      <Field label="Indicação de internação" className="report-detail-field">
        <LimitedTextarea
          value={reportDetails.DS_INDICACAO_CLINICA || ""}
          onChange={(value) => onReportDetailChange("DS_INDICACAO_CLINICA", value)}
        />
      </Field>
      <Field label="Evolução clínica" className="report-detail-field">
        <LimitedTextarea
          value={reportDetails.DS_EVOLUCAO_CLINICA || ""}
          onChange={(value) => onReportDetailChange("DS_EVOLUCAO_CLINICA", value)}
        />
      </Field>
      <Field
        label="Justificativa para utilização de leito de alto custo, UTI, isolamento, longa permanência"
        className="report-detail-field"
      >
        <LimitedTextarea
          value={reportDetails.DS_JUSTIFICATIVA || ""}
          onChange={(value) => onReportDetailChange("DS_JUSTIFICATIVA", value)}
        />
      </Field>
    </Block>
  );
}
