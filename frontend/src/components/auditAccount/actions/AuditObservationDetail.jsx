import { useState } from "react";

function AuditObservationDetail({ title, observation, onSave, onClose }) {
  const [text, setText] = useState(observation?.observation || "");
  return <section className="audit-observations-panel audit-observation-detail"><div className="audit-observations-panel-header"><h3>{title}</h3><button type="button" onClick={onClose}>Fechar</button></div><label>Observação<textarea value={text} maxLength="4000" onChange={(event) => setText(event.target.value)} autoFocus /></label><small>{text.length}/4000 caracteres</small><footer><button type="button" onClick={onClose}>Cancelar</button><button type="button" disabled={!text.trim()} onClick={() => onSave(text.trim())}>Salvar</button></footer></section>;
}

export default AuditObservationDetail;
