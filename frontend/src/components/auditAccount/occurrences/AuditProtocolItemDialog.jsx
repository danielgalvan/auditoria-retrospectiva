import { useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import AuditProtocolAttachmentPreview from "./AuditProtocolAttachmentPreview";
import {
  getProtocolAttachmentsAfterServiceDate,
  toOccurrenceDay,
} from "../../../utils/occurrenceProtocols";
import "./AuditProtocolItemDialog.css";

function AuditProtocolItemDialog({ item, protocols, onClose, standalone = false }) {
  const [selectedAttachmentKey, setSelectedAttachmentKey] = useState("");
  const attachmentEntries = protocols.flatMap((protocol) =>
    getProtocolAttachmentsAfterServiceDate(protocol, item?.date).map((attachment) => ({
      key: `${protocol.sequence}:${attachment.sequence}`,
      protocol,
      attachment,
    })),
  );
  const selectedEntry =
    attachmentEntries.find((entry) => entry.key === selectedAttachmentKey) ||
    attachmentEntries[0] ||
    null;

  function formatAttachmentDate(value) {
    const day = toOccurrenceDay(value);
    if (!day) return "Data não informada";
    const [year, month, date] = day.split("-").map(Number);
    return new Intl.DateTimeFormat("pt-BR").format(new Date(year, month - 1, date));
  }

  return (
    <AppDialog
      title={`Protocolo do item ${item?.number || item?.type || ""} — Atendimento: ${item?.date || "—"}`}
      subtitle={
        selectedEntry
          ? `Protocolo: ${selectedEntry.protocol.description || "Sem nome"} · Código: ${selectedEntry.protocol.code || "Sem código"}`
          : "Nenhum anexo disponível"
      }
      footer={
        standalone ? (
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        ) : null
      }
      className={`audit-protocol-item-dialog${standalone ? " audit-protocol-item-dialog--standalone" : ""}`}
      backdropClassName={standalone ? "audit-protocol-item-dialog__standalone-backdrop" : ""}
      onClose={onClose}
      showCloseButton={!standalone}
      closeLabel="Fechar Protocolo do item"
    >
      <div className="audit-protocol-item-dialog__layout">
        <nav className="audit-protocol-item-dialog__attachments" aria-label="Anexos disponíveis">
          <h3>Anexos ({attachmentEntries.length})</h3>
          {attachmentEntries.length > 0 ? (
            <div className="audit-protocol-item-dialog__attachment-list">
              {attachmentEntries.map(({ key, protocol, attachment }) => (
                <button
                  type="button"
                  key={key}
                  className={key === selectedEntry?.key ? "is-selected" : ""}
                  aria-pressed={key === selectedEntry?.key}
                  onClick={() => setSelectedAttachmentKey(key)}
                >
                  <span className="audit-protocol-item-dialog__attachment-name">
                    {attachment.displayName || attachment.fileName || "Anexo sem nome"}
                  </span>
                  <span>{formatAttachmentDate(attachment.attachedAt)}</span>
                  {protocols.length > 1 && (
                    <small>{protocol.description || protocol.code || "Protocolo sem nome"}</small>
                  )}
                  {attachment.hasFile === false && <small>Arquivo indisponível</small>}
                </button>
              ))}
            </div>
          ) : (
            <p>Não há anexos posteriores à data do atendimento para os protocolos deste item.</p>
          )}
        </nav>
        <div className="audit-protocol-item-dialog__preview-panel">
          {selectedEntry ? (
            <AuditProtocolAttachmentPreview
              key={selectedEntry.key}
              occurrenceSequence={selectedEntry.protocol.sequence}
              attachment={selectedEntry.attachment}
            />
          ) : (
            <p>Não há anexo para visualizar.</p>
          )}
        </div>
      </div>
    </AppDialog>
  );
}

export default AuditProtocolItemDialog;
