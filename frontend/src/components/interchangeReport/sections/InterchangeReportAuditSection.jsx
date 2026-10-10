import { Block, Field } from "./InterchangeReportFields";

export default function InterchangeReportAuditSection({ reportDetails, onReportDetailChange }) {
  return (
    <Block n="7" title="Auditoria">
      <Field label="Ações de auditoria já executadas" className="report-detail-field">
        <textarea
          className="report-justification-textarea"
          placeholder="Descreva as ações de auditoria realizadas..."
          value={reportDetails.DS_ACAO_AUDITORIA || ""}
          onChange={(event) => onReportDetailChange("DS_ACAO_AUDITORIA", event.target.value)}
        />
      </Field>
    </Block>
  );
}
