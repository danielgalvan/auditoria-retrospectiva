import "./AuditMessageDetail.css";
import { useAuditMessageCatalogs } from "../hooks/useAuditMessageCatalogs";
import { EditableField, EditableSelect, AuditorField } from "./AuditMessageFields";
import { useAuditMessageDraft } from "../hooks/useAuditMessageDraft";

function AuditMessageDetail({ direction, message, onClose, onSave, isReadOnly = false }) {
  const { auditorTypes, councilUfs } = useAuditMessageCatalogs();
  const { draft, saveError, isSaving, isSent, readOnly, handleChange, handleSave } =
    useAuditMessageDraft({ direction, message, onSave, isReadOnly });

  return (
    <section className="audit-message-detail-panel">
      <div className="audit-messages-panel-header">
        <h2>Detalhe de {isSent ? "envio" : "recebimento"}</h2>
        <div className="audit-message-detail-actions">
          {!readOnly && (
            <button
              type="button"
              className="audit-messages-action-button"
              onClick={handleSave}
              disabled={isSaving}
            >
              {isSaving ? "Salvando..." : "Salvar"}
            </button>
          )}
          <button type="button" className="audit-messages-action-button" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
      <form className="audit-message-detail-form" onSubmit={(event) => event.preventDefault()}>
        <div className="audit-message-detail-grid audit-message-detail-basic-grid">
          <EditableField
            label="Conta médica"
            name="account_number"
            value={draft.account_number}
            onChange={handleChange}
            readOnly={readOnly}
          />
          <EditableField
            label="Guia TISS prestador"
            name="provider_guide"
            value={draft.provider_guide}
            onChange={handleChange}
            readOnly={readOnly}
          />
          <EditableField
            label="Guia TISS operadora"
            name="operator_guide"
            value={draft.operator_guide}
            onChange={handleChange}
            readOnly={readOnly}
          />
          <EditableField
            label="Número do Documento 1"
            name="document_number_1"
            value={draft.document_number_1}
            onChange={handleChange}
            readOnly={readOnly}
          />
          <EditableField
            label="Número do Documento 2"
            name="document_number_2"
            value={draft.document_number_2}
            onChange={handleChange}
            readOnly={readOnly}
          />
          <EditableField
            label="Lote prestador"
            name="provider_batch"
            value={draft.provider_batch}
            onChange={handleChange}
            readOnly={readOnly}
          />
        </div>

        <fieldset className="audit-message-detail-section">
          <legend>Dados Unimed origem</legend>
          <div className="audit-message-detail-grid audit-message-detail-origin-grid">
            <EditableSelect
              label="Tipo de auditor"
              name="origin_auditor_type"
              value={draft.origin_auditor_type}
              options={auditorTypes}
              onChange={handleChange}
              readOnly={readOnly}
            />
            <AuditorField
              label="Nome auditor origem"
              codeName="origin_auditor_code"
              nameName="origin_auditor"
              draft={draft}
              onChange={handleChange}
              readOnly={readOnly}
            />
            <EditableField
              label="Número conselho"
              name="origin_council_number"
              value={draft.origin_council_number}
              onChange={handleChange}
              readOnly={readOnly}
            />
            <EditableSelect
              label="UF conselho"
              name="origin_council_uf"
              value={draft.origin_council_uf}
              options={councilUfs}
              onChange={handleChange}
              readOnly={readOnly}
            />
          </div>
        </fieldset>

        <fieldset className="audit-message-detail-section">
          <legend>Dados Unimed destino</legend>
          <div className="audit-message-detail-grid audit-message-detail-destination-grid">
            <EditableSelect
              label="Tipo de auditor"
              name="destination_auditor_type"
              value={draft.destination_auditor_type}
              options={auditorTypes}
              onChange={handleChange}
              readOnly={readOnly}
            />
            <EditableField
              label="Nome auditor destino"
              name="destination_auditor"
              value={draft.destination_auditor}
              onChange={handleChange}
              readOnly={readOnly}
            />
            <EditableField
              label="Número conselho"
              name="destination_council_number"
              value={draft.destination_council_number}
              onChange={handleChange}
              readOnly={readOnly}
            />
            <EditableSelect
              label="UF conselho"
              name="destination_council_uf"
              value={draft.destination_council_uf}
              options={councilUfs}
              onChange={handleChange}
              readOnly={readOnly}
            />
          </div>
        </fieldset>

        <label className="audit-message-detail-field audit-message-detail-message">
          <span>Mensagem auditoria</span>
          <textarea
            name="message"
            value={draft.message}
            onChange={handleChange}
            readOnly={readOnly}
            rows={6}
          />
        </label>
        {saveError && <p role="alert">{saveError}</p>}
      </form>
    </section>
  );
}

export default AuditMessageDetail;
