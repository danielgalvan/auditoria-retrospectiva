import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../../../utils/auditEditability";
import "../../../shared/StandardButton.css";

function AuditObservationDetail({ title, observation, onSave, onClose, isReadOnly = false }) {
  const [text, setText] = useState(observation?.observation || "");
  return (
    <section className="audit-observations-panel audit-observation-detail">
      <div className="audit-observations-panel-header">
        <h3>{title}</h3>
        <button type="button" className="standard-action-button" onClick={onClose}>
          Fechar
        </button>
      </div>
      <label>
        Observação
        <textarea
          value={text}
          maxLength="4000"
          onChange={(event) => setText(event.target.value)}
          autoFocus
          disabled={isReadOnly}
        />
      </label>
      <small>{text.length}/4000 caracteres</small>
      <footer>
        <button type="button" className="standard-action-button" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="standard-action-button"
          disabled={!text.trim() || isReadOnly}
          title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
          onClick={() => onSave(text.trim())}
        >
          Salvar
        </button>
      </footer>
    </section>
  );
}

export default AuditObservationDetail;
