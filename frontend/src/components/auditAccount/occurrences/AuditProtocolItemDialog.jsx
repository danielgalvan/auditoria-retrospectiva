import { useCallback, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import AuditProtocolAttachmentDialog from "./AuditProtocolAttachmentDialog";
import { useTasySessionRenewal } from "../../../hooks/useTasySessionRenewal";
import { downloadOccurrenceProtocolAttachment } from "../../../services/audit/occurrenceProtocolsService";
import { isPreviewableAttachment } from "../../../utils/attachmentTypes";
import { getEffectiveProtocolAttachment } from "../../../utils/occurrenceProtocols";
import "./AuditProtocolItemDialog.css";

function AuditProtocolItemDialog({ item, protocols, onClose, standalone = false }) {
  const [selectedSequence, setSelectedSequence] = useState(protocols[0]?.sequence ?? null);
  const [isAttachmentDialogOpen, setIsAttachmentDialogOpen] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [isDownloadUnauthorized, setIsDownloadUnauthorized] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const selectedProtocol =
    protocols.find((protocol) => protocol.sequence === selectedSequence) || protocols[0] || null;
  const attachment = getEffectiveProtocolAttachment(selectedProtocol, item?.date);

  const downloadAttachment = useCallback(async () => {
    if (!selectedProtocol || !attachment?.hasFile || isDownloading) return;
    setIsDownloading(true);
    setDownloadError("");
    setIsDownloadUnauthorized(false);
    try {
      const blob = await downloadOccurrenceProtocolAttachment(
        selectedProtocol.sequence,
        attachment.sequence,
      );
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = attachment.fileName || attachment.displayName || "anexo";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setDownloadError(error.message || "Não foi possível baixar o anexo.");
      setIsDownloadUnauthorized(error.status === 401);
    } finally {
      setIsDownloading(false);
    }
  }, [attachment, isDownloading, selectedProtocol]);
  const {
    isSessionRenewing,
    renewTasyAndRetry: renewTasyAndRetryDownload,
    sessionRenewalError,
  } = useTasySessionRenewal(downloadAttachment);
  const hasStatusMessage = downloadError || sessionRenewalError || isDownloadUnauthorized;

  return (
    <>
      <AppDialog
        title={`Protocolo do item ${item?.number || item?.type || ""} — Atendimento: ${item?.date || "—"}`}
        subtitle={`Protocolo: ${selectedProtocol?.description || "Sem nome"} · Código: ${selectedProtocol?.code || "Sem código"}`}
        headerAction={
          attachment?.hasFile ? (
            isPreviewableAttachment(attachment) ? (
              <button type="button" onClick={() => setIsAttachmentDialogOpen(true)}>
                Visualizar anexo
              </button>
            ) : (
              <button type="button" disabled={isDownloading} onClick={downloadAttachment}>
                {isDownloading ? "Baixando..." : "Baixar anexo"}
              </button>
            )
          ) : null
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
        closeLabel="Fechar Protocolo do item"
      >
        {protocols.length > 1 && (
          <nav className="audit-protocol-item-dialog__protocols" aria-label="Protocolos do item">
            {protocols.map((protocol) => (
              <button
                type="button"
                key={protocol.sequence}
                className={protocol.sequence === selectedProtocol?.sequence ? "is-selected" : ""}
                aria-current={protocol.sequence === selectedProtocol?.sequence ? "true" : undefined}
                onClick={() => setSelectedSequence(protocol.sequence)}
              >
                <span>{protocol.code || "Sem código"}</span>
                <span>{protocol.description || "Sem nome"}</span>
              </button>
            ))}
          </nav>
        )}

        {selectedProtocol?.displayInformation?.length > 0 && (
          <div
            className="audit-protocol-item-dialog__information"
            aria-label="Informações do protocolo"
          >
            {selectedProtocol.displayInformation.map((field) => (
              <section key={field.label} className="audit-protocol-item-dialog__information-field">
                <h3>{field.label}</h3>
                <div>{field.content}</div>
              </section>
            ))}
          </div>
        )}

        {hasStatusMessage && (
          <div className="audit-protocol-item-dialog__status">
            {downloadError && (
              <p className="audit-protocol-item-dialog__warning" role="alert">
                {downloadError}
              </p>
            )}
            {sessionRenewalError && (
              <p className="audit-protocol-item-dialog__warning" role="alert">
                {sessionRenewalError}
              </p>
            )}
            {isDownloadUnauthorized && (
              <button
                type="button"
                className="audit-protocol-item-dialog__renew-session"
                disabled={isSessionRenewing}
                onClick={renewTasyAndRetryDownload}
              >
                {isSessionRenewing ? "Renovando sessão..." : "Tentar renovar sessão Tasy"}
              </button>
            )}
          </div>
        )}
      </AppDialog>
      {isAttachmentDialogOpen && selectedProtocol && attachment && (
        <AuditProtocolAttachmentDialog
          occurrenceSequence={selectedProtocol.sequence}
          attachment={attachment}
          onClose={() => setIsAttachmentDialogOpen(false)}
        />
      )}
    </>
  );
}

export default AuditProtocolItemDialog;
