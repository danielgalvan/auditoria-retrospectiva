import { useState } from "react";
import { getReadOnlyAuditMessage } from "../../utils/auditEditability";

function InternalAuditMessageDetail({
  message,
  onSave,
  onClose,
  onConfirmRead,
  isReadOnly = false,
  isViewOnly = false,
}) {
  const [text, setText] = useState(message?.message || "");
  const isEditing = Boolean(message?.sequence);
  const isReplacing = isEditing && message?.released;
  const title = isViewOnly
    ? "Visualizar mensagem"
    : isReplacing
      ? "Criar nova versão"
      : isEditing
        ? "Editar rascunho"
        : "Nova mensagem";

  return (
    <section className="internal-messages-card">
      <div className="internal-messages-card-header">
        <h2>{title}</h2>
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      </div>
      <div className="internal-message-editor">
        <label htmlFor="internal-message-text">Mensagem</label>
        {isViewOnly ? (
          <div
            id="internal-message-text"
            className="internal-message-view-content"
            role="textbox"
            aria-label="Mensagem"
            aria-readonly="true"
          >
            {text}
          </div>
        ) : (
          <textarea
            id="internal-message-text"
            value={text}
            maxLength="4000"
            placeholder="Escreva uma mensagem interna..."
            onChange={(event) => setText(event.target.value)}
            autoFocus
            disabled={isReadOnly}
          />
        )}
        {isViewOnly && message?.canConfirmRead && (
          <div className="internal-message-editor-actions">
            <button type="button" onClick={onConfirmRead}>
              Confirmar leitura
            </button>
          </div>
        )}
        {isViewOnly && message?.readConfirmed && (
          <p className="internal-messages-feedback" role="status">
            {message.groupRecipientCount > 0
              ? "Leitura confirmada pelo grupo."
              : "Leitura confirmada."}
          </p>
        )}
        {isReplacing && !isViewOnly && (
          <p className="internal-message-replacement-note">
            Ao salvar, a mensagem atual ficará cancelada e esta versão será criada como rascunho
            para liberação manual.
          </p>
        )}
        {!isViewOnly && <small>{text.length}/4000 caracteres</small>}
        {!isViewOnly && (
          <div className="internal-message-editor-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={isReadOnly || !text.trim()}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
              onClick={() => onSave(text)}
            >
              {isReplacing ? "Salvar como rascunho" : "Salvar"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default InternalAuditMessageDetail;
