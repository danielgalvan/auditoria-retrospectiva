import { useState } from "react";

function InternalAuditMessageDetail({ message, onSave, onClose }) {
  const [text, setText] = useState(message?.message || "");
  const isEditing = Boolean(message?.sequence);

  return (
    <section className="internal-messages-card">
      <div className="internal-messages-card-header">
        <h2>{isEditing ? "Editar rascunho" : "Nova mensagem"}</h2>
        <button type="button" onClick={onClose}>Fechar</button>
      </div>
      <div className="internal-message-editor">
        <label htmlFor="internal-message-text">Mensagem</label>
        <textarea id="internal-message-text" value={text} maxLength="4000" placeholder="Escreva uma mensagem interna..." onChange={(event) => setText(event.target.value)} autoFocus />
        <small>{text.length}/4000 caracteres</small>
        <div className="internal-message-editor-actions">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button type="button" disabled={!text.trim()} onClick={() => onSave(text)}>Salvar</button>
        </div>
      </div>
    </section>
  );
}

export default InternalAuditMessageDetail;
