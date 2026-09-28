import { useState } from "react";

import { useAuditMessageCatalogs } from "./useAuditMessageCatalogs";
import { useAuditorAutocomplete } from "./useAuditorAutocomplete";

function buildDraft(message) {
  return {
    account_number: message.account_number || "",
    provider_guide: message.provider_guide || "",
    operator_guide: message.operator_guide || "",
    document_number_1: message.document_number_1 || "",
    document_number_2: message.document_number_2 || "",
    provider_batch: message.provider_batch || "",
    origin_auditor_type: String(message.origin_auditor_type || ""),
    origin_auditor_code: message.origin_auditor_code || "",
    origin_auditor: message.origin_auditor || "",
    origin_council_number: message.origin_council_number || "",
    origin_council_uf: message.origin_council_uf || "",
    destination_auditor_type: String(message.destination_auditor_type || ""),
    destination_auditor: message.destination_auditor || "",
    destination_council_number: message.destination_council_number || "",
    destination_council_uf: message.destination_council_uf || "",
    message: message.message || "",
  };
}

function EditableField({ label, name, value, onChange, readOnly, className = "" }) {
  return (
    <label className={`audit-message-detail-field ${className}`}>
      <span>{label}</span>
      <input name={name} value={value} onChange={onChange} readOnly={readOnly} />
    </label>
  );
}

function EditableSelect({ label, name, value, options = [], onChange, readOnly }) {
  return (
    <label className="audit-message-detail-field">
      <span>{label}</span>
      <select name={name} value={value} onChange={onChange} disabled={readOnly}>
        <option value="">---</option>
        {value && !options.some((option) => String(option.value) === String(value)) && (
          <option value={value}>{value}</option>
        )}
        {options.map((option) => (
          <option key={option.value} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function AuditorField({ label, codeName, nameName, draft, onChange, readOnly }) {
  const autocomplete = useAuditorAutocomplete(
    draft[codeName],
    draft[nameName],
    readOnly,
    (auditor) => {
      onChange({ target: { name: codeName, value: auditor?.value || "" } });
      onChange({ target: { name: nameName, value: auditor?.label || "" } });
      if (auditor) {
        onChange({ target: { name: "origin_council_number", value: auditor.councilNumber || "" } });
        onChange({ target: { name: "origin_council_uf", value: auditor.councilUf || "" } });
      }
    },
  );

  return (
    <label className="audit-message-detail-field audit-message-detail-auditor">
      <span>{label}</span>
      <div>
        <div className="audit-message-auditor-autocomplete">
          <input
            value={autocomplete.search}
            onChange={(event) => autocomplete.change(event.target.value)}
            readOnly={readOnly}
            autoComplete="off"
            aria-label={label}
          />
          {autocomplete.shouldSearch && autocomplete.suggestions.length > 0 && (
            <ul role="listbox" aria-label="Sugestões de auditor">
              {autocomplete.suggestions.map((auditor) => (
                <li
                  key={auditor.value}
                  role="option"
                  aria-selected="false"
                  onMouseDown={() => autocomplete.select(auditor)}
                >
                  {auditor.value} – {auditor.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </label>
  );
}

function AuditMessageDetail({ direction, message, onClose, onSave, isReadOnly = false }) {
  const [draft, setDraft] = useState(() => buildDraft(message));
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { auditorTypes, councilUfs } = useAuditMessageCatalogs();
  const isSent = direction === "sent";
  const readOnly = isReadOnly || !isSent || message.status === "S";

  function handleChange(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
    setSaveError("");
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveError("");
    try {
      await onSave?.(draft);
    } catch (error) {
      setSaveError(error.message || "Não foi possível salvar a mensagem.");
    } finally {
      setIsSaving(false);
    }
  }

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
