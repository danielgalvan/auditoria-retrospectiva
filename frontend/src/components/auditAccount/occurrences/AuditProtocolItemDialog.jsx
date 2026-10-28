import { useCallback, useMemo, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import AuditProtocolAttachmentDialog from "./AuditProtocolAttachmentDialog";
import OccurrenceFilterItemDetails from "../../occurrences/OccurrenceFilterItemDetails";
import { useTasySessionRenewal } from "../../../hooks/useTasySessionRenewal";
import { downloadOccurrenceProtocolAttachment } from "../../../services/audit/occurrenceProtocolsService";
import { isPreviewableAttachment } from "../../../utils/attachmentTypes";
import {
  getApplicableProtocolRule,
  getEffectiveProtocolAttachment,
  getMatchingProtocolItems,
} from "../../../utils/occurrenceProtocols";
import "./AuditProtocolItemDialog.css";

function AuditProtocolItemDialog({ item, protocols, onClose, standalone = false }) {
  const [selectedSequence, setSelectedSequence] = useState(protocols[0]?.sequence ?? null);
  const [isAttachmentDialogOpen, setIsAttachmentDialogOpen] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [isDownloadUnauthorized, setIsDownloadUnauthorized] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const selectedProtocol =
    protocols.find((protocol) => protocol.sequence === selectedSequence) || protocols[0] || null;
  const { rule, outsideValidity } = getApplicableProtocolRule(selectedProtocol, item?.date);
  const matchingItems = useMemo(
    () => (rule ? getMatchingProtocolItems(item, { rules: [rule] }) : []),
    [item, rule],
  );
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

  return (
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
      className={`audit-protocol-item-dialog${standalone ? " audit-protocol-item-dialog--standalone" : ""}`}
      backdropClassName={standalone ? "audit-protocol-item-dialog__standalone-backdrop" : ""}
      onClose={onClose}
      closeLabel="Fechar Protocolo do item"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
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

      <div className="audit-protocol-item-dialog__content">
        <section className="audit-protocol-item-dialog__details" aria-label="Detalhe do item">
          <header>
            <h3>Detalhe do item</h3>
          </header>
          {outsideValidity && (
            <p className="audit-protocol-item-dialog__warning" role="status">
              Este Protocolo está fora de vigência na data do atendimento.
            </p>
          )}
          {!attachment && (
            <p className="audit-protocol-item-dialog__empty" role="status">
              Não há anexo disponível até a data do atendimento.
            </p>
          )}
          {attachment && !attachment.hasFile && (
            <p className="audit-protocol-item-dialog__empty" role="status">
              O anexo não possui arquivo disponível.
            </p>
          )}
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
          {!rule && (
            <p className="audit-protocol-item-dialog__empty" role="status">
              Não há regra iniciada até a data do atendimento.
            </p>
          )}
          {rule && matchingItems.length === 0 && (
            <p className="audit-protocol-item-dialog__empty" role="status">
              O item não consta na regra aplicável na data do atendimento.
            </p>
          )}
          {matchingItems.map((protocolItem, index) => (
            <OccurrenceFilterItemDetails
              item={protocolItem}
              key={`${protocolItem.type}-${protocolItem.sequence}-${index}`}
            />
          ))}
        </section>
      </div>
      {isAttachmentDialogOpen && selectedProtocol && attachment && (
        <AuditProtocolAttachmentDialog
          occurrenceSequence={selectedProtocol.sequence}
          attachment={attachment}
          onClose={() => setIsAttachmentDialogOpen(false)}
        />
      )}
    </AppDialog>
  );
}

export default AuditProtocolItemDialog;
